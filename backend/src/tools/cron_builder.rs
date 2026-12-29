use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct CronBuilderTool;

impl CronBuilderTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for CronBuilderTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "cron-builder".to_string(),
            title: "Cron Builder".to_string(),
            description: "Configure 5-field cron schedules visually, translate expressions into readable descriptions, and preview upcoming runs.".to_string(),
            category: "DevOps".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "expression".to_string(),
                label: "Cron Expression".to_string(),
                param_type: "string".to_string(),
                description: "5-field cron expression (min hour dom month dow)".to_string(),
                required: true,
                default: Some(Value::String("0 9 * * 1-5".to_string())),
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let expr = match args.get("expression").and_then(|v| v.as_str()) {
            Some(s) if s.split_whitespace().count() == 5 => s.trim(),
            _ => {
                return ToolResult {
                    tool: "cron-builder".to_string(),
                    success: false,
                    message: "Expected a 5-field cron expression".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let report = json!({
            "expression": expr,
            "description": args.get("description").cloned().unwrap_or_else(|| json!("")),
            "next_runs": args.get("next_runs").cloned().unwrap_or_else(|| json!([])),
        });

        let out_dir = paths.output_dir.join("cron-builder");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "cron-builder".to_string(),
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
        let file_name = format!("cron_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "cron-builder".to_string(),
                success: false,
                message: format!("Failed to write report: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "cron-builder".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
