use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct IconGeneratorTool;

impl IconGeneratorTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for IconGeneratorTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "icon-generator".to_string(),
            title: "Icon Generator".to_string(),
            description: "Generate multi-platform favicons, Apple touch, Android/PWA, and Windows tile icons as a structured ZIP package client-side.".to_string(),
            category: "Design".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "app_name".to_string(),
                label: "App Name".to_string(),
                param_type: "string".to_string(),
                description: "Application name used in generated manifest.json.".to_string(),
                required: false,
                default: Some(Value::String("Bytebox App".to_string())),
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let app_name = args
            .get("app_name")
            .and_then(|v| v.as_str())
            .unwrap_or("Bytebox App");
        let short_name = args
            .get("short_name")
            .and_then(|v| v.as_str())
            .unwrap_or(app_name);
        let theme_color = args
            .get("theme_color")
            .and_then(|v| v.as_str())
            .unwrap_or("#101418");

        let manifest = json!({
            "name": app_name,
            "short_name": short_name,
            "theme_color": theme_color,
            "background_color": theme_color,
            "display": "standalone",
            "icons": [
                { "src": "/android/android-chrome-192x192.png", "sizes": "192x192", "type": "image/png" },
                { "src": "/android/android-chrome-512x512.png", "sizes": "512x512", "type": "image/png" },
                { "src": "/android/maskable-icon-512x512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
            ]
        });

        let out_dir = paths.output_dir.join("icon-generator");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "icon-generator".to_string(),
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
        let filename = format!("manifest_{ts}.json");
        let out_path = out_dir.join(&filename);
        let pretty = serde_json::to_string_pretty(&manifest).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&out_path, pretty.as_bytes()).await {
            return ToolResult {
                tool: "icon-generator".to_string(),
                success: false,
                message: format!("Failed to write manifest: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(pretty.len()));
        metadata.insert("app_name".to_string(), Value::from(app_name));

        ToolResult {
            tool: "icon-generator".to_string(),
            success: true,
            message: format!("Saved {filename}"),
            output_path: Some(out_path.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
