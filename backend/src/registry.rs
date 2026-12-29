use crate::models::{AppPaths, FileEntry, ToolResult, ToolSchema};
use anyhow::{Context, Result};
use async_trait::async_trait;
use serde_json::Value;
use std::collections::{BTreeMap, HashMap};
use std::path::{Component, Path, PathBuf};
use std::process::Stdio;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, ChildStdout, Command};
use tokio::sync::Mutex;

/// Trait implemented by both native Rust tools and Python-bridged tools.
#[async_trait]
pub trait ToolExecutor: Send + Sync {
    fn schema(&self) -> ToolSchema;
    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult;
}

struct WorkerProc {
    _child: Child,
    stdin: ChildStdin,
    stdout: BufReader<ChildStdout>,
}

/// Persistent Python worker process that keeps `weasyprint` and `toolkit` warm in memory.
pub struct PythonWorker {
    paths: AppPaths,
    proc: Mutex<Option<WorkerProc>>,
}

impl PythonWorker {
    pub fn new(paths: AppPaths) -> Self {
        Self {
            paths,
            proc: Mutex::new(None),
        }
    }

    async fn spawn(&self) -> Result<WorkerProc> {
        let mut child = Command::new(&self.paths.python_bin)
            .current_dir(&self.paths.root)
            .arg("-m")
            .arg("toolkit.worker")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .with_context(|| format!("Failed to spawn Python worker {:?}", self.paths.python_bin))?;

        let stdin = child.stdin.take().context("Missing worker stdin")?;
        let stdout = BufReader::new(child.stdout.take().context("Missing worker stdout")?);
        Ok(WorkerProc {
            _child: child,
            stdin,
            stdout,
        })
    }

    pub async fn call(&self, tool: &str, args: &HashMap<String, Value>) -> ToolResult {
        let req_line = match serde_json::to_string(&serde_json::json!({
            "tool": tool,
            "args": args,
        })) {
            Ok(s) => format!("{s}\n"),
            Err(err) => {
                return ToolResult {
                    tool: tool.to_string(),
                    success: false,
                    message: format!("Failed to serialize request: {err}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let mut guard = self.proc.lock().await;

        // Try up to 2 times (handles lazy spawn or restarting a crashed worker)
        for attempt in 0..2 {
            if guard.is_none() {
                match self.spawn().await {
                    Ok(p) => *guard = Some(p),
                    Err(err) => {
                        return ToolResult {
                            tool: tool.to_string(),
                            success: false,
                            message: err.to_string(),
                            output_path: None,
                            metadata: HashMap::new(),
                        };
                    }
                }
            }

            let worker = guard.as_mut().unwrap();
            if worker.stdin.write_all(req_line.as_bytes()).await.is_ok()
                && worker.stdin.flush().await.is_ok()
            {
                let mut resp_line = String::new();
                if let Ok(n) = worker.stdout.read_line(&mut resp_line).await
                    && n > 0
                {
                    if let Ok(parsed) = serde_json::from_str::<ToolResult>(&resp_line) {
                        return parsed;
                    }
                    return ToolResult {
                        tool: tool.to_string(),
                        success: false,
                        message: format!("Invalid worker response: {}", resp_line.trim()),
                        output_path: None,
                        metadata: HashMap::new(),
                    };
                }
            }

            // Worker closed/errored; drop it and retry once if on first attempt
            *guard = None;
            if attempt == 1 {
                break;
            }
        }

        ToolResult {
            tool: tool.to_string(),
            success: false,
            message: "Python worker failed to respond".to_string(),
            output_path: None,
            metadata: HashMap::new(),
        }
    }
}

/// Bridges any Python tool registered in `toolkit` (`python -m toolkit list/run`).
pub struct PythonToolBridge {
    schema: ToolSchema,
    worker: Arc<PythonWorker>,
}

impl PythonToolBridge {
    pub fn new(mut schema: ToolSchema, worker: Arc<PythonWorker>) -> Self {
        schema.runtime = "python".to_string();
        Self { schema, worker }
    }
}

#[async_trait]
impl ToolExecutor for PythonToolBridge {
    fn schema(&self) -> ToolSchema {
        self.schema.clone()
    }

    async fn execute(&self, args: HashMap<String, Value>, _paths: &AppPaths) -> ToolResult {
        self.worker.call(&self.schema.name, &args).await
    }
}

/// Central registry holding both Rust-native and Python-bridged tools.
pub struct ToolRegistry {
    paths: AppPaths,
    python_worker: Arc<PythonWorker>,
    tools: BTreeMap<String, Arc<dyn ToolExecutor>>,
}

impl ToolRegistry {
    pub fn new(paths: AppPaths) -> Self {
        let python_worker = Arc::new(PythonWorker::new(paths.clone()));
        Self {
            paths,
            python_worker,
            tools: BTreeMap::new(),
        }
    }

    pub fn paths(&self) -> &AppPaths {
        &self.paths
    }

    pub fn register(&mut self, tool: Arc<dyn ToolExecutor>) {
        let name = tool.schema().name;
        self.tools.insert(name, tool);
    }

    /// Discover Python tools exposed by `python -m toolkit list`.
    pub async fn discover_python_tools(&mut self) -> Result<usize> {
        let output = Command::new(&self.paths.python_bin)
            .current_dir(&self.paths.root)
            .arg("-m")
            .arg("toolkit")
            .arg("list")
            .output()
            .await
            .with_context(|| {
                format!("Failed to execute {:?}", self.paths.python_bin)
            })?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            anyhow::bail!("`python -m toolkit list` failed: {}", stderr.trim());
        }

        let schemas: Vec<ToolSchema> = serde_json::from_slice(&output.stdout)
            .context("Failed to parse JSON from `python -m toolkit list`")?;

        let count = schemas.len();
        for schema in schemas {
            self.register(Arc::new(PythonToolBridge::new(
                schema,
                Arc::clone(&self.python_worker),
            )));
        }
        Ok(count)
    }

    pub fn list_tools(&self) -> Vec<ToolSchema> {
        self.tools.values().map(|t| t.schema()).collect()
    }

    pub fn get(&self, name: &str) -> Option<Arc<dyn ToolExecutor>> {
        self.tools.get(name).cloned()
    }

    pub async fn run(&self, name: &str, args: HashMap<String, Value>) -> Option<ToolResult> {
        let tool = self.tools.get(name)?;
        Some(tool.execute(args, &self.paths).await)
    }

    /// Store an uploaded file into `input/<tool_name>/<safe_filename>`.
    pub async fn save_upload(
        &self,
        tool_name: &str,
        filename: &str,
        bytes: &[u8],
    ) -> Result<FileEntry> {
        let safe_name = sanitize_filename(filename)?;
        let dir = self.paths.input_dir.join(tool_name);
        tokio::fs::create_dir_all(&dir).await?;
        let dest = dir.join(&safe_name);
        tokio::fs::write(&dest, bytes).await?;
        Ok(FileEntry {
            name: safe_name,
            size_bytes: bytes.len() as u64,
            path: dest.to_string_lossy().into_owned(),
        })
    }

    pub async fn list_dir_entries(&self, base: &Path, tool_name: &str) -> Result<Vec<FileEntry>> {
        let dir = base.join(tool_name);
        if !dir.is_dir() {
            return Ok(Vec::new());
        }
        let mut entries = Vec::new();
        let mut rd = tokio::fs::read_dir(&dir).await?;
        while let Some(entry) = rd.next_entry().await? {
            let meta = entry.metadata().await?;
            if meta.is_file() {
                entries.push(FileEntry {
                    name: entry.file_name().to_string_lossy().into_owned(),
                    size_bytes: meta.len(),
                    path: entry.path().to_string_lossy().into_owned(),
                });
            }
        }
        entries.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(entries)
    }

    pub fn resolve_output_file(&self, tool_name: &str, filename: &str) -> Result<PathBuf> {
        let safe_name = sanitize_filename(filename)?;
        Ok(self.paths.output_dir.join(tool_name).join(safe_name))
    }
}

pub fn sanitize_filename(raw: &str) -> Result<String> {
    let file_name = Path::new(raw)
        .file_name()
        .and_then(|s| s.to_str())
        .context("Invalid filename")?;

    let mut comps = Path::new(file_name).components();
    match (comps.next(), comps.next()) {
        (Some(Component::Normal(_)), None) if !file_name.is_empty() => Ok(file_name.to_string()),
        _ => anyhow::bail!("Unsafe filename: {raw}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_strips_traversal() {
        assert_eq!(sanitize_filename("../../evil/notes.md").unwrap(), "notes.md");
        assert!(sanitize_filename("..").is_err());
        assert!(sanitize_filename("").is_err());
    }

    #[tokio::test]
    async fn python_bridge_discovers_and_runs_md2pdf() {
        let project_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .to_path_buf();
        let paths = AppPaths::from_root(project_root);
        let mut reg = ToolRegistry::new(paths);

        let count = reg.discover_python_tools().await.unwrap();
        assert!(count >= 1);
        let tools = reg.list_tools();
        let md2pdf = tools.iter().find(|t| t.name == "md2pdf").unwrap();
        assert_eq!(md2pdf.runtime, "python");

        let mut args = HashMap::new();
        args.insert(
            "input_path".to_string(),
            Value::String("Vietnam_November_2027_Detailed_Itinerary.md".to_string()),
        );
        args.insert("save_html".to_string(), Value::Bool(false));

        let res = reg.run("md2pdf", args).await.unwrap();
        assert!(res.success, "md2pdf failed: {}", res.message);
        let out = PathBuf::from(res.output_path.unwrap());
        assert!(out.is_file());
        assert!(!out.with_extension("html").exists());
        let _ = std::fs::remove_file(&out);
    }
}
