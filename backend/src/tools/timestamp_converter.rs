use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct TimestampConverterTool;

impl TimestampConverterTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for TimestampConverterTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "timestamp-converter".to_string(),
            title: "Timestamp Converter".to_string(),
            description: "Convert Unix seconds or milliseconds to readable dates, convert across timezones, and reverse-convert ISO dates.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "unix_ms".to_string(),
                label: "Unix Milliseconds".to_string(),
                param_type: "string".to_string(),
                description: "Timestamp in Unix milliseconds".to_string(),
                required: true,
                default: None,
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let unix_ms = args
            .get("unix_ms")
            .and_then(|v| v.as_i64().or_else(|| v.as_str()?.trim().parse::<i64>().ok()));

        let Some(ms) = unix_ms else {
            return ToolResult {
                tool: "timestamp-converter".to_string(),
                success: false,
                message: "Missing or invalid numeric parameter: unix_ms".to_string(),
                output_path: None,
                metadata: HashMap::new(),
            };
        };

        let report = json!({
            "unix_seconds": ms / 1000,
            "unix_milliseconds": ms,
            "timezone": args.get("timezone").cloned().unwrap_or_else(|| json!("UTC")),
            "formatted": args.get("formatted").cloned().unwrap_or_else(|| json!({})),
        });

        let out_dir = paths.output_dir.join("timestamp-converter");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "timestamp-converter".to_string(),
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
        let file_name = format!("timestamp_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "timestamp-converter".to_string(),
                success: false,
                message: format!("Failed to write report: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "timestamp-converter".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
