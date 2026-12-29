use crate::models::{FileEntry, RunToolRequest, ToolResult, ToolSchema};
use crate::registry::ToolRegistry;
use axum::extract::{Multipart, Path, Request, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{json, Value};
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tower_http::services::{ServeDir, ServeFile};

pub type SharedState = Arc<ToolRegistry>;

pub fn build_router(state: SharedState) -> Router {
    let ui_dir = state.paths().ui_dir.clone();
    let styles_dir = ui_dir.join("styles");

    Router::new()
        .route("/api/health", get(health))
        .route("/api/tools", get(list_tools))
        .route("/api/tools/{name}", get(get_tool))
        .route("/api/tools/{name}/upload", post(upload_input))
        .route("/api/tools/{name}/inputs", get(list_inputs))
        .route("/api/tools/{name}/inputs/{filename}", get(download_input))
        .route("/api/tools/{name}/run", post(run_tool))
        .route("/api/tools/{name}/outputs", get(list_outputs))
        .route("/api/tools/{name}/outputs/{filename}", get(download_output))
        .nest_service("/styles", ServeDir::new(styles_dir))
        .fallback_service(ServeDir::new(ui_dir))
        .layer(CorsLayer::permissive())
        .with_state(state)
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

async fn list_tools(State(reg): State<SharedState>) -> Json<Vec<ToolSchema>> {
    Json(reg.list_tools())
}

async fn get_tool(
    State(reg): State<SharedState>,
    Path(name): Path<String>,
) -> Result<Json<ToolSchema>, (StatusCode, Json<Value>)> {
    match reg.get(&name) {
        Some(tool) => Ok(Json(tool.schema())),
        None => Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        )),
    }
}

async fn upload_input(
    State(reg): State<SharedState>,
    Path(name): Path<String>,
    mut multipart: Multipart,
) -> Result<(StatusCode, Json<FileEntry>), (StatusCode, Json<Value>)> {
    if reg.get(&name).is_none() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        ));
    }

    while let Ok(Some(field)) = multipart.next_field().await {
        let filename = match field.file_name() {
            Some(f) => f.to_string(),
            None => continue,
        };
        let bytes = field.bytes().await.map_err(|e| {
            (
                StatusCode::BAD_REQUEST,
                Json(json!({ "error": format!("Failed to read upload: {e}") })),
            )
        })?;
        let entry = reg.save_upload(&name, &filename, &bytes).await.map_err(|e| {
            (
                StatusCode::BAD_REQUEST,
                Json(json!({ "error": e.to_string() })),
            )
        })?;
        return Ok((StatusCode::CREATED, Json(entry)));
    }

    Err((
        StatusCode::BAD_REQUEST,
        Json(json!({ "error": "No file field found in multipart upload" })),
    ))
}

async fn list_inputs(
    State(reg): State<SharedState>,
    Path(name): Path<String>,
) -> Result<Json<Vec<FileEntry>>, (StatusCode, Json<Value>)> {
    if reg.get(&name).is_none() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        ));
    }
    let entries = reg
        .list_dir_entries(&reg.paths().input_dir, &name)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })?;
    Ok(Json(entries))
}

async fn download_input(
    State(reg): State<SharedState>,
    Path((name, filename)): Path<(String, String)>,
    request: Request,
) -> Result<Response, (StatusCode, Json<Value>)> {
    if reg.get(&name).is_none() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        ));
    }
    let safe_name = crate::registry::sanitize_filename(&filename).map_err(|e| {
        (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": e.to_string() })),
        )
    })?;
    let file_path = reg.paths().input_dir.join(&name).join(safe_name);
    if !file_path.is_file() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Input file not found: {filename}") })),
        ));
    }

    ServeFile::new(&file_path)
        .try_call(request)
        .await
        .map(IntoResponse::into_response)
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })
}

async fn run_tool(
    State(reg): State<SharedState>,
    Path(name): Path<String>,
    Json(payload): Json<RunToolRequest>,
) -> Result<Json<ToolResult>, (StatusCode, Json<Value>)> {
    match reg.run(&name, payload.args).await {
        Some(res) => Ok(Json(res)),
        None => Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        )),
    }
}

async fn list_outputs(
    State(reg): State<SharedState>,
    Path(name): Path<String>,
) -> Result<Json<Vec<FileEntry>>, (StatusCode, Json<Value>)> {
    if reg.get(&name).is_none() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        ));
    }
    let entries = reg
        .list_dir_entries(&reg.paths().output_dir, &name)
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })?;
    Ok(Json(entries))
}

async fn download_output(
    State(reg): State<SharedState>,
    Path((name, filename)): Path<(String, String)>,
    request: Request,
) -> Result<Response, (StatusCode, Json<Value>)> {
    if reg.get(&name).is_none() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Unknown tool '{name}'") })),
        ));
    }
    let file_path = reg.resolve_output_file(&name, &filename).map_err(|e| {
        (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": e.to_string() })),
        )
    })?;

    if !file_path.is_file() {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("Output file not found: {filename}") })),
        ));
    }

    ServeFile::new(&file_path)
        .try_call(request)
        .await
        .map(IntoResponse::into_response)
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })
}
