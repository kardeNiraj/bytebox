mod models;
mod registry;
mod routes;
mod tools;

use crate::models::AppPaths;
use crate::registry::ToolRegistry;
use crate::routes::build_router;
use crate::tools::base64_studio::Base64StudioTool;
use crate::tools::color_studio::ColorStudioTool;
use crate::tools::cron_builder::CronBuilderTool;
use crate::tools::csv_explorer::CsvExplorerTool;
use crate::tools::diff_compare::DiffCompareTool;
use crate::tools::env_studio::EnvStudioTool;
use crate::tools::hash_generator::HashGeneratorTool;
use crate::tools::icon_generator::IconGeneratorTool;
use crate::tools::json_studio::JsonStudioTool;
use crate::tools::jwt_inspector::JwtInspectorTool;
use crate::tools::regex_playground::RegexPlaygroundTool;
use crate::tools::timestamp_converter::TimestampConverterTool;
use crate::tools::type_generator::TypeGeneratorTool;
use crate::tools::url_inspector::UrlInspectorTool;
use std::path::PathBuf;
use std::sync::Arc;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let root = std::env::var("TOOLKIT_ROOT")
        .map(PathBuf::from)
        .unwrap_or_else(|_| {
            let cwd = std::env::current_dir().expect("Failed to read current working directory");
            // If launched from inside `backend/`, resolve parent project root
            if cwd.ends_with("backend") && cwd.parent().is_some_and(|p| p.join("toolkit").is_dir()) {
                cwd.parent().unwrap().to_path_buf()
            } else {
                cwd
            }
        });

    let paths = AppPaths::from_root(root);
    let mut registry = ToolRegistry::new(paths);

    // Register native Rust tools
    registry.register(Arc::new(JsonStudioTool::new()));
    registry.register(Arc::new(JwtInspectorTool::new()));
    registry.register(Arc::new(DiffCompareTool::new()));
    registry.register(Arc::new(RegexPlaygroundTool::new()));
    registry.register(Arc::new(Base64StudioTool::new()));
    registry.register(Arc::new(TimestampConverterTool::new()));
    registry.register(Arc::new(UrlInspectorTool::new()));
    registry.register(Arc::new(HashGeneratorTool::new()));
    registry.register(Arc::new(CsvExplorerTool::new()));
    registry.register(Arc::new(ColorStudioTool::new()));
    registry.register(Arc::new(IconGeneratorTool::new()));
    registry.register(Arc::new(TypeGeneratorTool::new()));
    registry.register(Arc::new(EnvStudioTool::new()));
    registry.register(Arc::new(CronBuilderTool::new()));

    match registry.discover_python_tools().await {
        Ok(n) => tracing::info!("Discovered {n} Python tool(s) from toolkit"),
        Err(err) => tracing::warn!("Could not discover Python tools: {err}"),
    }

    let host = std::env::var("HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);

    let addr = format!("{host}:{port}");
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!("Bytebox backend listening on http://{addr}");

    let app = build_router(Arc::new(registry));
    axum::serve(listener, app).await?;
    Ok(())
}
