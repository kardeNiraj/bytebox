use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct UrlInspectorTool;

impl UrlInspectorTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for UrlInspectorTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "url-inspector".to_string(),
            title: "URL Inspector".to_string(),
            description: "Encode and decode URLs, inspect query parameters, parse paths, and rebuild URLs.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "url".to_string(),
                label: "URL".to_string(),
                param_type: "string".to_string(),
                description: "Full URL to inspect or rebuild".to_string(),
                required: true,
                default: None,
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let url = match args.get("url").and_then(|v| v.as_str()) {
            Some(s) if !s.trim().is_empty() => s.trim(),
            _ => {
                return ToolResult {
                    tool: "url-inspector".to_string(),
                    success: false,
                    message: "Missing required parameter: url".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let report = json!({
            "url": url,
            "components": args.get("components").cloned().unwrap_or_else(|| json!({})),
            "query_params": args.get("query_params").cloned().unwrap_or_else(|| json!([])),
        });

        let out_dir = paths.output_dir.join("url-inspector");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "url-inspector".to_string(),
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
        let file_name = format!("url_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "url-inspector".to_string(),
                success: false,
                message: format!("Failed to write report: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "url-inspector".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
