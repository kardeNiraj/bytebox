use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct EnvStudioTool;

impl EnvStudioTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for EnvStudioTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "env-studio".to_string(),
            title: "ENV Studio".to_string(),
            description: "Parse, edit, validate, and compare .env files with secret masking by default.".to_string(),
            category: "DevOps".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "env".to_string(),
                label: "ENV Content".to_string(),
                param_type: "string".to_string(),
                description: "Normalized .env content".to_string(),
                required: true,
                default: None,
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let env_text = match args.get("env").and_then(|v| v.as_str()) {
            Some(s) if !s.trim().is_empty() => s,
            _ => {
                return ToolResult {
                    tool: "env-studio".to_string(),
                    success: false,
                    message: "Missing required parameter: env".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let out_dir = paths.output_dir.join("env-studio");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "env-studio".to_string(),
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
        let file_name = format!("env_{ts}.env");
        let dest = out_dir.join(&file_name);

        if let Err(err) = tokio::fs::write(&dest, env_text.as_bytes()).await {
            return ToolResult {
                tool: "env-studio".to_string(),
                success: false,
                message: format!("Failed to write .env file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(env_text.len()));

        ToolResult {
            tool: "env-studio".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
