use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct RegexPlaygroundTool;

impl RegexPlaygroundTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for RegexPlaygroundTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "regex-playground".to_string(),
            title: "Regex Playground".to_string(),
            description: "Live regular expression testing with match highlighting, capture groups, and replacement preview.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![
                ToolParam {
                    name: "pattern".to_string(),
                    label: "Pattern".to_string(),
                    param_type: "string".to_string(),
                    description: "Regular expression pattern".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
                ToolParam {
                    name: "flags".to_string(),
                    label: "Flags".to_string(),
                    param_type: "string".to_string(),
                    description: "Regex flags (e.g. gm)".to_string(),
                    required: false,
                    default: Some(Value::String("gm".to_string())),
                    choices: vec![],
                },
                ToolParam {
                    name: "text".to_string(),
                    label: "Test String".to_string(),
                    param_type: "string".to_string(),
                    description: "Input text to test against".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
            ],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let pattern = args.get("pattern").and_then(|v| v.as_str()).unwrap_or("");
        let flags = args.get("flags").and_then(|v| v.as_str()).unwrap_or("gm");
        let text = args.get("text").and_then(|v| v.as_str()).unwrap_or("");
        let replacement = args.get("replacement").and_then(|v| v.as_str()).unwrap_or("");
        let matches = args.get("matches").cloned().unwrap_or_else(|| json!([]));
        let replaced = args.get("replaced").and_then(|v| v.as_str()).unwrap_or("");

        if pattern.is_empty() {
            return ToolResult {
                tool: "regex-playground".to_string(),
                success: false,
                message: "Missing required parameter: pattern".to_string(),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let report = json!({
            "pattern": pattern,
            "flags": flags,
            "replacement": replacement,
            "text": text,
            "matches": matches,
            "replaced": replaced,
        });

        let out_dir = paths.output_dir.join("regex-playground");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "regex-playground".to_string(),
                success: false,
                message: format!("Failed to create output directory: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let file_name = format!("regex_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "regex-playground".to_string(),
                success: false,
                message: format!("Failed to write report: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "regex-playground".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
