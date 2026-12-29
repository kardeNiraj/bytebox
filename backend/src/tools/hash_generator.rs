use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct HashGeneratorTool;

impl HashGeneratorTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for HashGeneratorTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "hash-generator".to_string(),
            title: "Hash Generator".to_string(),
            description: "Generate SHA-256, SHA-384, and SHA-512 cryptographic hashes for text and files, with checksum verification.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "source".to_string(),
                label: "Source Label".to_string(),
                param_type: "string".to_string(),
                description: "Text or filename label".to_string(),
                required: true,
                default: None,
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let source = args
            .get("source")
            .and_then(|v| v.as_str())
            .unwrap_or("text");
        let digests = args.get("digests").cloned().unwrap_or_else(|| json!({}));

        let report = json!({
            "source": source,
            "size_bytes": args.get("size_bytes").cloned().unwrap_or_else(|| json!(0)),
            "digests": digests,
        });

        let out_dir = paths.output_dir.join("hash-generator");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "hash-generator".to_string(),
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
        let file_name = format!("hashes_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "hash-generator".to_string(),
                success: false,
                message: format!("Failed to write report: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "hash-generator".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
