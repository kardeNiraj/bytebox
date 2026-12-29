use crate::models::{AppPaths, ToolParam, ToolResult, ToolSchema};
use crate::registry::ToolExecutor;
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct Base64StudioTool;

impl Base64StudioTool {
    pub fn new() -> Self {
        Self
    }
}

fn b64_encode(input: &[u8], url_safe: bool) -> String {
    const STD: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const URL: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let alphabet = if url_safe { URL } else { STD };

    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;

        out.push(alphabet[((n >> 18) & 63) as usize] as char);
        out.push(alphabet[((n >> 12) & 63) as usize] as char);
        if chunk.len() > 1 {
            out.push(alphabet[((n >> 6) & 63) as usize] as char);
        } else if !url_safe {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(alphabet[(n & 63) as usize] as char);
        } else if !url_safe {
            out.push('=');
        }
    }
    out
}

pub fn b64_decode(input: &str) -> Result<Vec<u8>, String> {
    let cleaned: String = input.chars().filter(|c| !c.is_whitespace()).collect();
    if cleaned.is_empty() {
        return Ok(Vec::new());
    }
    let mut s = cleaned.replace('-', "+").replace('_', "/");
    match s.len() % 4 {
        0 => {}
        2 => s.push_str("=="),
        3 => s.push('='),
        _ => return Err("Invalid Base64 length".to_string()),
    }

    const TABLE: [i8; 256] = {
        let mut t = [-1i8; 256];
        let mut i = 0u8;
        while i < 26 {
            t[(b'A' + i) as usize] = i as i8;
            t[(b'a' + i) as usize] = (i + 26) as i8;
            i += 1;
        }
        let mut d = 0u8;
        while d < 10 {
            t[(b'0' + d) as usize] = (d + 52) as i8;
            d += 1;
        }
        t[b'+' as usize] = 62;
        t[b'/' as usize] = 63;
        t
    };

    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len() * 3 / 4);
    for chunk in bytes.as_chunks::<4>().0 {
        let a = TABLE[chunk[0] as usize];
        let b = TABLE[chunk[1] as usize];
        if a < 0 || b < 0 {
            return Err("Invalid Base64 character".to_string());
        }
        out.push(((a as u8) << 2) | ((b as u8) >> 4));
        if chunk[2] != b'=' {
            let c = TABLE[chunk[2] as usize];
            if c < 0 {
                return Err("Invalid Base64 character".to_string());
            }
            out.push(((b as u8) << 4) | ((c as u8) >> 2));
            if chunk[3] != b'=' {
                let d = TABLE[chunk[3] as usize];
                if d < 0 {
                    return Err("Invalid Base64 character".to_string());
                }
                out.push(((c as u8) << 6) | (d as u8));
            }
        }
    }
    Ok(out)
}

#[async_trait]
impl ToolExecutor for Base64StudioTool {
    fn schema(&self) -> ToolSchema {
        ToolSchema {
            name: "base64-studio".to_string(),
            title: "Base64 Studio".to_string(),
            description: "Encode and decode text or binary files with UTF-8 and URL-safe Base64 support.".to_string(),
            category: "Developer".to_string(),
            runtime: "rust".to_string(),
            params: vec![
                ToolParam {
                    name: "mode".to_string(),
                    label: "Mode".to_string(),
                    param_type: "select".to_string(),
                    description: "Encode or decode".to_string(),
                    required: false,
                    default: Some(Value::String("encode".to_string())),
                    choices: vec!["encode".to_string(), "decode".to_string()],
                },
                ToolParam {
                    name: "content".to_string(),
                    label: "Input Content".to_string(),
                    param_type: "string".to_string(),
                    description: "Text or Base64 string".to_string(),
                    required: true,
                    default: None,
                    choices: vec![],
                },
            ],
        }
    }

    async fn execute(&self, args: HashMap<String, Value>, paths: &AppPaths) -> ToolResult {
        let mode = args
            .get("mode")
            .and_then(|v| v.as_str())
            .unwrap_or("encode");
        let url_safe = args
            .get("url_safe")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let content = args.get("content").and_then(|v| v.as_str()).unwrap_or("");

        let (bytes, ext) = if mode == "decode" {
            match b64_decode(content) {
                Ok(decoded) => {
                    let is_utf8 = std::str::from_utf8(&decoded).is_ok();
                    (decoded, if is_utf8 { "txt" } else { "bin" })
                }
                Err(err) => {
                    return ToolResult {
                        tool: "base64-studio".to_string(),
                        success: false,
                        message: err,
                        output_path: None,
                        metadata: HashMap::new(),
                    };
                }
            }
        } else {
            (b64_encode(content.as_bytes(), url_safe).into_bytes(), "b64.txt")
        };

        let out_dir = paths.output_dir.join("base64-studio");
        if let Err(err) = tokio::fs::create_dir_all(&out_dir).await {
            return ToolResult {
                tool: "base64-studio".to_string(),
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
        let file_name = format!("base64_{ts}.{ext}");
        let dest = out_dir.join(&file_name);

        if let Err(err) = tokio::fs::write(&dest, &bytes).await {
            return ToolResult {
                tool: "base64-studio".to_string(),
                success: false,
                message: format!("Failed to write output file: {err}"),
                output_path: None,
                metadata: HashMap::new(),
            };
        }

        let mut metadata = HashMap::new();
        metadata.insert("size_bytes".to_string(), Value::from(bytes.len()));

        ToolResult {
            tool: "base64-studio".to_string(),
            success: true,
            message: format!("Saved {file_name}"),
            output_path: Some(dest.to_string_lossy().into_owned()),
            metadata,
        }
    }
}
