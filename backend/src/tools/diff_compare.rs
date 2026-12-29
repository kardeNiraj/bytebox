use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct DiffCompareTool;

impl DiffCompareTool {
    pub fn new() -> Self {
        Self
    }
}

enum DiffOp<'a> {
    Equal(&'a str),
    Remove(&'a str),
    Add(&'a str),
}

fn compute_line_diff<'a>(left: &'a str, right: &'a str) -> Vec<DiffOp<'a>> {
    let a: Vec<&str> = left.lines().collect();
    let b: Vec<&str> = right.lines().collect();
    let n = a.len();
    let m = b.len();

    let mut dp = vec![vec![0usize; m + 1]; n + 1];
    for i in (0..n).rev() {
        for j in (0..m).rev() {
            dp[i][j] = if a[i] == b[j] {
                dp[i + 1][j + 1] + 1
            } else {
                dp[i + 1][j].max(dp[i][j + 1])
            };
        }
    }

    let mut ops = Vec::with_capacity(n + m);
    let (mut i, mut j) = (0, 0);
    while i < n && j < m {
        if a[i] == b[j] {
            ops.push(DiffOp::Equal(a[i]));
            i += 1;
            j += 1;
        } else if dp[i + 1][j] >= dp[i][j + 1] {
            ops.push(DiffOp::Remove(a[i]));
            i += 1;
        } else {
            ops.push(DiffOp::Add(b[j]));
            j += 1;
        }
    }
    while i < n {
        ops.push(DiffOp::Remove(a[i]));
        i += 1;
    }
    while j < m {
        ops.push(DiffOp::Add(b[j]));
        j += 1;
    }
    ops
}

#[async_trait]
impl ToolExecutor for DiffCompareTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "diff-compare".to_string(),
            title: "Diff & Text Compare".to_string(),
            description: "Compare two text inputs or files, highlight additions and removals, and switch between side-by-side and unified views.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![
                ToolParam {
                    name: "left".to_string(),
                    label: "Original Text".to_string(),
                    param_type: "string".to_string(),
                    description: "Original / baseline text".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
                ToolParam {
                    name: "right".to_string(),
                    label: "Modified Text".to_string(),
                    param_type: "string".to_string(),
                    description: "Modified / target text".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
            ],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let left = args.get("left").and_then(|v| v.as_str()).unwrap_or("");
        let right = args.get("right").and_then(|v| v.as_str()).unwrap_or("");

        let ops = compute_line_diff(left, right);
        let mut added = 0usize;
        let mut removed = 0usize;
        let mut body = String::from("--- original\n+++ modified\n");

        for op in &ops {
            match op {
                DiffOp::Equal(line) => {
                    body.push(' ');
                    body.push_str(line);
                    body.push('\n');
                }
                DiffOp::Remove(line) => {
                    removed += 1;
                    body.push('-');
                    body.push_str(line);
                    body.push('\n');
                }
                DiffOp::Add(line) => {
                    added += 1;
                    body.push('+');
                    body.push_str(line);
                    body.push('\n');
                }
            }
        }

        let out_dir = paths.output_dir.join("diff-compare");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "diff-compare".to_string(),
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
        let file_name = format!("diff_{ts}.diff");
        let dest = out_dir.join(&file_name);

        if let Err(err) = tokio::fs::write(&dest, body.as_bytes()).await {
            return ToolResult {
                tool: "diff-compare".to_string(),
                success: false,
                message: format!("Failed to write diff file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("additions".to_string(), Value::from(added));
        metadata.insert("removals".to_string(), Value::from(removed));
        metadata.insert("size_bytes".to_string(), Value::from(body.len()));

        ToolResult {
            tool: "diff-compare".to_string(),
            success: true,
            message: format!("Saved {file_name} (+{added} / -{removed})"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
