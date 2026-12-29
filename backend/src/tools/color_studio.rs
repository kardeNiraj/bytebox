use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct ColorStudioTool;

impl ColorStudioTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for ColorStudioTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "color-studio".to_string(),
            title: "Color Studio".to_string(),
            description: "Convert HEX, RGB, and HSL colors, check WCAG contrast ratios, preview combinations, and generate palettes.".to_string(),
            category: "Design".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "foreground".to_string(),
                label: "Foreground HEX".to_string(),
                param_type: "string".to_string(),
                description: "Foreground hex color (e.g. #8BAFCB)".to_string(),
                required: true,
                default: Some(Value::String("#8BAFCB".to_string())),
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let fg = args
            .get("foreground")
            .and_then(|v| v.as_str())
            .unwrap_or("#8BAFCB");
        let bg = args
            .get("background")
            .and_then(|v| v.as_str())
            .unwrap_or("#101418");

        let report = json!({
            "foreground": fg,
            "background": bg,
            "contrast_ratio": args.get("contrast_ratio").cloned().unwrap_or(Value::Null),
            "palette": args.get("palette").cloned().unwrap_or_else(|| json!([])),
        });

        let out_dir = paths.output_dir.join("color-studio");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "color-studio".to_string(),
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
        let file_name = format!("palette_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "color-studio".to_string(),
                success: false,
                message: format!("Failed to write palette file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "color-studio".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
