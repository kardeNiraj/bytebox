use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use crate::tools::base64_studio::b64_decode;
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct JwtInspectorTool;

impl JwtInspectorTool {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl ToolExecutor for JwtInspectorTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "jwt-inspector".to_string(),
            title: "JWT Inspector".to_string(),
            description: "Decode JWT headers and payloads, inspect expiry, and validate token structure without verifying signatures.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![ToolParam {
                name: "token".to_string(),
                label: "JWT Token".to_string(),
                param_type: "string".to_string(),
                description: "Dot-separated JWT string (header.payload.signature)".to_string(),
                required: true,
                default: None,
                choices: vec![],
            }],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let raw = match args.get("token").and_then(|v| v.as_str()) {
            Some(s) if !s.trim().is_empty() => s.trim().strip_prefix("Bearer ").unwrap_or(s.trim()),
            _ => {
                return ToolResult {
                    tool: "jwt-inspector".to_string(),
                    success: false,
                    message: "Missing required parameter: token".to_string(),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let parts: Vec<&str> = raw.split('.').collect();
        if parts.len() != 3 {
            return ToolResult {
                tool: "jwt-inspector".to_string(),
                success: false,
                message: format!("Invalid JWT structure: expected 3 segments, found {}", parts.len()),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let header_bytes = match b64_decode(parts[0]) {
            Ok(b) => b,
            Err(e) => {
                return ToolResult {
                    tool: "jwt-inspector".to_string(),
                    success: false,
                    message: format!("Invalid header encoding: {e}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };
        let payload_bytes = match b64_decode(parts[1]) {
            Ok(b) => b,
            Err(e) => {
                return ToolResult {
                    tool: "jwt-inspector".to_string(),
                    success: false,
                    message: format!("Invalid payload encoding: {e}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let header: Value = match serde_json::from_slice(&header_bytes) {
            Ok(v) => v,
            Err(e) => {
                return ToolResult {
                    tool: "jwt-inspector".to_string(),
                    success: false,
                    message: format!("Invalid header JSON: {e}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };
        let payload: Value = match serde_json::from_slice(&payload_bytes) {
            Ok(v) => v,
            Err(e) => {
                return ToolResult {
                    tool: "jwt-inspector".to_string(),
                    success: false,
                    message: format!("Invalid payload JSON: {e}"),
                    output_path: None,
                    metadata: HashMap::new(),
                };
            }
        };

        let report = json!({
            "signature_verified": false,
            "note": "Decoding inspects Base64URL segments only; signature was not verified.",
            "header": header,
            "payload": payload,
            "has_signature_segment": !parts[2].is_empty(),
        });

        let out_dir = paths.output_dir.join("jwt-inspector");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "jwt-inspector".to_string(),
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
        let file_name = format!("jwt_{ts}.json");
        let dest = out_dir.join(&file_name);
        let serialized = serde_json::to_string_pretty(&report).unwrap_or_default();

        if let Err(err) = tokio::fs::write(&dest, serialized.as_bytes()).await {
            return ToolResult {
                tool: "jwt-inspector".to_string(),
                success: false,
                message: format!("Failed to write output file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(serialized.len()));

        ToolResult {
            tool: "jwt-inspector".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
