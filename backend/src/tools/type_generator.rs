use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct TypeGeneratorTool;

impl TypeGeneratorTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for TypeGeneratorTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "type-generator".to_string(),
            title: "Type Generator".to_string(),
            description: "Convert JSON samples into TypeScript interfaces, Rust structs, Go structs, Python dataclasses, and Java classes.".to_string(),
            category: "Design".to_string(),
            runtime: "rust".to_string(),
            params: vec![
                ToolParam {
                    name: "language".to_string(),
                    label: "Target Language".to_string(),
                    param_type: "select".to_string(),
                    description: "Output language".to_string(),
                    required: true,
                    default: Some(Value::String("typescript".to_string())),
                    choices: vec![
                        "typescript".to_string(),
                        "rust".to_string(),
                        "go".to_string(),
                        "python".to_string(),
                        "java".to_string(),
                    ],
                },
                ToolParam {
                    name: "code".to_string(),
                    label: "Generated Code".to_string(),
                    param_type: "string".to_string(),
                    description: "Generated type definitions".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
            ],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let code = match args.get("code").and_then(|v| v.as_str()) {
            Some(s) if !s.trim().is_empty() => s,
            _ => {
                return ToolResult {
                    tool: "type-generator".to_string(),
                    success: false,
                    message: "Missing required parameter: code".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let lang = args
            .get("language")
            .and_then(|v| v.as_str())
            .unwrap_or("typescript");
        let ext = match lang {
            "rust" => "rs",
            "go" => "go",
            "python" => "py",
            "java" => "java",
            _ => "ts",
        };

        let out_dir = paths.output_dir.join("type-generator");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "type-generator".to_string(),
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
        let file_name = format!("types_{ts}.{ext}");
        let dest = out_dir.join(&file_name);

        if let Err(err) = tokio::fs::write(&dest, code.as_bytes()).await {
            return ToolResult {
                tool: "type-generator".to_string(),
                success: false,
                message: format!("Failed to write file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(code.len()));

        ToolResult {
            tool: "type-generator".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
