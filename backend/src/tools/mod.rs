pub mod base64_studio;
pub mod color_studio;
pub mod cron_builder;
pub mod csv_explorer;
pub mod diff_compare;
pub mod env_studio;
pub mod hash_generator;
pub mod icon_generator;
pub mod json_studio;
pub mod jwt_inspector;
pub mod regex_playground;
pub mod timestamp_converter;
pub mod type_generator;
pub mod url_inspector;

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::AppPaths;
    use crate::registry::ToolExecutor;
    use serde_json::{json, Value};
    use std::collections::HashMap;
    use std::path::PathBuf;

    fn temp_paths(tag: &str) -> AppPaths {
        let root = std::env::temp_dir().join(format!("uh_test_{tag}_{}", std::process::id()));
        let _ = std::fs::create_dir_all(&root);
        AppPaths::from_root(root)
    }

    fn cleanup(paths: &AppPaths) {
        let _ = std::fs::remove_dir_all(&paths.root);
    }

    #[tokio::test]
    async fn all_rust_tools_execute_and_write_outputs() {
        let paths = temp_paths("all_rust");

        let cases: Vec<(Box<dyn ToolExecutor>, HashMap<String, Value>)> = vec![
            (
                Box::new(json_studio::JsonStudioTool::new()),
                HashMap::from([
                    ("content".into(), json!(r#"{"a":1}"#)),
                    ("mode".into(), json!("format")),
                ]),
            ),
            (
                Box::new(jwt_inspector::JwtInspectorTool::new()),
                HashMap::from([(
                    "token".into(),
                    json!("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig"),
                )]),
            ),
            (
                Box::new(diff_compare::DiffCompareTool::new()),
                HashMap::from([("left".into(), json!("a\nb")), ("right".into(), json!("a\nc"))]),
            ),
            (
                Box::new(regex_playground::RegexPlaygroundTool::new()),
                HashMap::from([
                    ("pattern".into(), json!(r"\d+")),
                    ("text".into(), json!("x1y2")),
                ]),
            ),
            (
                Box::new(base64_studio::Base64StudioTool::new()),
                HashMap::from([
                    ("mode".into(), json!("encode")),
                    ("content".into(), json!("hello")),
                ]),
            ),
            (
                Box::new(timestamp_converter::TimestampConverterTool::new()),
                HashMap::from([("unix_ms".into(), json!("1798528420000"))]),
            ),
            (
                Box::new(url_inspector::UrlInspectorTool::new()),
                HashMap::from([("url".into(), json!("https://example.com/a?b=1"))]),
            ),
            (
                Box::new(hash_generator::HashGeneratorTool::new()),
                HashMap::from([
                    ("source".into(), json!("text")),
                    ("digests".into(), json!({"SHA-256":"abc"})),
                ]),
            ),
            (
                Box::new(csv_explorer::CsvExplorerTool::new()),
                HashMap::from([("csv".into(), json!("a,b\n1,2"))]),
            ),
            (
                Box::new(color_studio::ColorStudioTool::new()),
                HashMap::from([
                    ("foreground".into(), json!("#8BAFCB")),
                    ("background".into(), json!("#101418")),
                ]),
            ),
            (
                Box::new(type_generator::TypeGeneratorTool::new()),
                HashMap::from([
                    ("language".into(), json!("typescript")),
                    ("code".into(), json!("export interface Root { id: number; }")),
                ]),
            ),
            (
                Box::new(env_studio::EnvStudioTool::new()),
                HashMap::from([("env".into(), json!("PORT=8080"))]),
            ),
            (
                Box::new(cron_builder::CronBuilderTool::new()),
                HashMap::from([("expression".into(), json!("0 9 * * 1-5"))]),
            ),
            (
                Box::new(icon_generator::IconGeneratorTool::new()),
                HashMap::from([("app_name".into(), json!("Bytebox"))]),
            ),
        ];

        for (tool, args) in cases {
            let name = tool.schema().name;
            let res = tool.execute(args, &paths).await;
            assert!(res.success, "Tool {name} failed: {}", res.message);
            let out = PathBuf::from(res.output_path.expect("missing output_path"));
            assert!(out.is_file(), "Tool {name} did not create {:?}", out);
        }

        cleanup(&paths);
    }

    #[tokio::test]
    async fn base64_decode_rejects_invalid_input() {
        let paths = temp_paths("b64_err");
        let tool = base64_studio::Base64StudioTool::new();
        let res = tool
            .execute(
                HashMap::from([
                    ("mode".into(), json!("decode")),
                    ("content".into(), json!("!not_base64!")),
                ]),
                &paths,
            )
            .await;
        assert!(!res.success);
        cleanup(&paths);
    }
}
