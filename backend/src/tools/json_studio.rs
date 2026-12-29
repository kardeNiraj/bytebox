use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct JsonStudioTool;

impl JsonStudioTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for JsonStudioTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "json-studio".to_string(),
            title: "JSON Studio".to_string(),
            description: "Format, validate, minify, and inspect JSON with collapsible tree view and syntax error diagnostics.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![
                ToolParam {
                    name: "content".to_string(),
                    label: "JSON Input".to_string(),
                    param_type: "string".to_string(),
                    description: "Raw JSON text to format or minify".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
                ToolParam {
                    name: "mode".to_string(),
                    label: "Mode".to_string(),
                    param_type: "select".to_string(),
                    description: "Formatting mode".to_string(),
                    required: false,
                    default: Some(Value::String("format".to_string())),
                    choices: vec!["format".to_string(), "minify".to_string()],
                },
            ],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let raw = match args.get("content").and_then(|v| v.as_str()) {
            Some(s) if !s.trim().is_empty() => s,
            _ => {
                return ToolResult {
                    tool: "json-studio".to_string(),
                    success: false,
                    message: "Missing required parameter: content".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let mode = args
            .get("mode")
            .and_then(|v| v.as_str())
            .unwrap_or("format");

        let parsed: Value = match serde_json::from_str(raw) {
            Ok(v) => v,
            Err(err) => {
                return ToolResult {
                    tool: "json-studio".to_string(),
                    success: false,
                    message: format!("Invalid JSON: {err}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let serialized = match mode {
            "minify" => serde_json::to_string(&parsed),
            _ => serde_json::to_string_pretty(&parsed),
        };

        let output_text = match serialized {
            Ok(s) => s,
            Err(err) => {
                return ToolResult {
                    tool: "json-studio".to_string(),
                    success: false,
                    message: format!("Serialization error: {err}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let out_dir = paths.output_dir.join("json-studio");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "json-studio".to_string(),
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
        let file_name = format!("json_{ts}.json");
        let dest = out_dir.join(&file_name);

        if let Err(err) = tokio::fs::write(&dest, output_text.as_bytes()).await {
            return ToolResult {
                tool: "json-studio".to_string(),
                success: false,
                message: format!("Failed to write output file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(output_text.len()));

        ToolResult {
            tool: "json-studio".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
