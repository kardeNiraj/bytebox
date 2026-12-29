use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::PathBuf;

/// Filesystem paths shared across the backend and tool executors.
#[derive(Debug, Clone)]
pub struct AppPaths {
    pub root: PathBuf,
    pub python_bin: PathBuf,
    pub input_dir: PathBuf,
    pub output_dir: PathBuf,
    pub ui_dir: PathBuf,
}

impl AppPaths {
    pub fn from_root(root: PathBuf) -> Self {
        let venv_python = root.join(".venv/bin/python3");
        let python_bin = if venv_python.is_file() {
            venv_python
        } else {
            PathBuf::from("python3")
        };

        Self {
            input_dir: root.join("input"),
            output_dir: root.join("output"),
            ui_dir: root.join("ui"),
            python_bin,
            root,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolParam {
    pub name: String,
    pub label: String,
    pub param_type: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub required: bool,
    #[serde(default)]
    pub default: Option<Value>,
    #[serde(default)]
    pub choices: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolSchema {
    pub name: String,
    pub title: String,
    pub description: String,
    pub category: String,
    #[serde(default = "default_runtime")]
    pub runtime: String,
    #[serde(default)]
    pub params: Vec<ToolParam>,
}

fn default_runtime() -> String {
    "rust".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolResult {
    pub tool: String,
    pub success: bool,
    pub message: String,
    #[serde(default)]
    pub output_path: Option<String>,
    #[serde(default)]
    pub metadata: HashMap<String, Value>,
}

#[derive(Debug, Deserialize)]
pub struct RunToolRequest {
    #[serde(default)]
    pub args: HashMap<String, Value>,
}

#[derive(Debug, Serialize)]
pub struct FileEntry {
    pub name: String,
    pub size_bytes: u64,
    pub path: String,
}
