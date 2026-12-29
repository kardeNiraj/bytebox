use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct CsvExplorerTool;

impl CsvExplorerTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for CsvExplorerTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "csv-explorer".to_string(),
            title: "CSV Explorer".to_string(),
            description: "Import CSV files, inspect rows, filter columns, sort data, and export modified CSV.".to_string(),
            category: "Documents".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "csv".to_string(),
                label: "CSV Content".to_string(),
                param_type: "string".to_string(),
                description: "Modified CSV text to export".to_string(),
                required: true,
                default: None,
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let csv_text = match args.get("csv").and_then(|v| v.as_str()) {
            Some(s) if !s.trim().is_empty() => s,
            _ => {
                return ToolResult {
                    tool: "csv-explorer".to_string(),
                    success: false,
                    message: "Missing required parameter: csv".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let stem = args
            .get("source")
            .and_then(|v| v.as_str())
            .and_then(|s| Path::new(s).file_stem()?.to_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("export");

        let out_dir = paths.output_dir.join("csv-explorer");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "csv-explorer".to_string(),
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
        let file_name = format!("{stem}_{ts}.csv");
        let dest = out_dir.join(&file_name);

        if let Err(err) = tokio::fs::write(&dest, csv_text.as_bytes()).await {
            return ToolResult {
                tool: "csv-explorer".to_string(),
                success: false,
                message: format!("Failed to write CSV file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(csv_text.len()));

        ToolResult {
            tool: "csv-explorer".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
