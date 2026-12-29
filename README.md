# Bytebox

> **Quietly powerful.** A local-first, self-hostable developer and document utility workbench powered by a **Rust** backend, **Python** document tools, and a minimal dark interface.

![Bytebox — JSON Studio](docs/screenshots/json-studio.png)

---

## Overview

**Bytebox** brings together **18 everyday utilities** across development, documents, design, DevOps, and productivity in a single, distraction-free workspace. Every tool runs locally in your browser or inside a self-contained container — no accounts, no tracking, and no external SaaS dependencies.

- **Hybrid Rust + Python runtime:** An `axum` HTTP server (`bytebox-backend`) handles static assets, file uploads (`input/<tool_name>/`), output streaming (`output/<tool_name>/`), and native Rust tools, while a persistent Python worker (`python -m toolkit.worker`) keeps `weasyprint`, `pypdf`, `Pillow`, and `segno` warm in memory.
- **Unified workspace:** Consistent layout, keyboard-friendly controls, live metrics, and one-click copy, download, or server-side export across every tool.
- **Deep-linkable:** Every utility is directly addressable via URL hash (e.g. `/#json-studio`, `/#pdf-studio`, `/#qr-studio`).

---

## Toolkit (18 Utilities)

| Category | Tool | Runtime | Capabilities |
| :--- | :--- | :--- | :--- |
| **Developer** | **JSON Studio** | `rust` | Format, minify, validate, syntax errors, collapsible tree view, copy/download |
| **Developer** | **JWT Inspector** | `rust` | Decode Base64URL header & payload, inspect `exp`/`iat`/`nbf`, structure checks (never verifies/exposes secrets) |
| **Developer** | **Diff & Text Compare** | `rust` | Line-level LCS diff, additions/removals highlights, Side-by-side & Unified views, `.diff` export |
| **Developer** | **Regex Playground** | `rust` | Live regex matching, match highlighting, numbered/named capture groups, replacement preview |
| **Developer** | **Base64 Studio** | `rust` | Encode/decode UTF-8 text and binary files, Standard & URL-safe alphabets |
| **Developer** | **Timestamp Converter** | `rust` | Unix seconds/milliseconds ↔ readable dates, timezone conversion, reverse ISO parsing |
| **Developer** | **URL Inspector** | `rust` | Parse schemes/hosts/paths, edit query parameters, encode/decode components, rebuild URLs |
| **Developer** | **Hash Generator** | `rust` | Compute SHA-256, SHA-384, and SHA-512 for text or binary files, checksum verifier |
| **Documents** | **Markdown to PDF** | `python` | Convert Markdown (including Pandoc multiline/simple tables, GFM tables & checkboxes) to styled A4/Letter PDF |
| **Documents** | **PDF Studio** | `python` | Merge, split, rotate (`90°`/`180°`/`270°`), reorder, and extract PDF pages with a visual page organizer |
| **Documents** | **Image Optimizer** | `python` | Compress, resize (aspect-ratio preserved), convert PNG/JPEG/WebP, compare before/after sizes |
| **Documents** | **CSV Explorer** | `rust` | Auto-detect delimiters, filter rows, toggle column visibility, sort columns, export modified CSV |
| **Design** | **Color Studio** | `rust` | Convert HEX/RGB/HSL, check WCAG AA & AAA contrast ratios, preview combinations, generate palettes |
| **Design** | **Icon Generator** | `client` | Generate multi-platform icons (`favicon.ico`, iOS `AppIcon.appiconset`, macOS `.iconset`, Android `mipmap-*`, Windows MSIX/tiles) + `manifest.json` as a ZIP package client-side |
| **Design** | **Type Generator** | `rust` | Infer TypeScript interfaces, Rust `serde` structs, Go structs, Python dataclasses & Java classes from JSON |
| **DevOps** | **ENV Studio** | `rust` | Parse, edit, validate & compare `.env` files with secret masking enabled by default |
| **DevOps** | **Cron Builder** | `rust` | Visual 5-field cron schedule editor, human-readable translation & next 5 execution timestamps |
| **Productivity** | **QR Studio** | `python` | Generate scannable SVG/PNG QR codes for URLs, Wi-Fi, vCard contacts, email & text |

---

## Screenshots

### Diff & Text Compare
![Bytebox — Diff & Text Compare](docs/screenshots/diff-compare.png)

### Regex Playground
![Bytebox — Regex Playground](docs/screenshots/regex-playground.png)

### Markdown to PDF
![Bytebox — Markdown to PDF](docs/screenshots/md2pdf.png)

### Color Studio
![Bytebox — Color Studio](docs/screenshots/color-studio.png)

### Icon Generator
![Bytebox — Icon Generator](docs/screenshots/icon-generator.png)

### Cron Builder
![Bytebox — Cron Builder](docs/screenshots/cron-builder.png)

### QR Studio
![Bytebox — QR Studio](docs/screenshots/qr-studio.png)

---

## Architecture

```
bytebox/
├── backend/                  # Rust Axum HTTP server & native Rust tools
│   ├── Cargo.toml
│   └── src/
│       ├── main.rs           # Server bootstrap & tool registration
│       ├── models.rs         # ToolSchema, ToolParam, ToolResult, AppPaths
│       ├── registry.rs       # ToolExecutor trait, PythonWorker (warm stdio JSON-RPC)
│       ├── routes.rs         # /api/tools/* endpoints & static serving
│       └── tools/            # Native Rust tool implementations
├── toolkit/                  # Python toolkit package
│   ├── base.py               # BaseTool + input/<tool>/ & output/<tool>/ helpers
│   ├── hub.py                # Toolkit facade & registry
│   ├── worker.py             # Persistent stdin/stdout JSON-lines worker
│   └── tools/                # Python tools (md2pdf, pdf_studio, image_optimizer, qr_studio)
├── ui/                       # Vanilla ES module frontend + Design System CSS
│   ├── index.html
│   ├── app.js
│   ├── styles/               # tokens.css, base.css, components.css, app.css, tools.css
│   └── tools/                # Per-tool interactive UI modules
├── docker/
│   ├── entrypoint.sh         # Launches bytebox-backend (:8080) + Nginx (:$PORT)
│   └── nginx.conf            # Serves /app/ui and proxies /api/ -> 127.0.0.1:8080
├── tests/                    # Python regression tests
├── Dockerfile                # Multi-stage build (Rust builder + Debian/Python/Nginx runtime)
└── render.yaml               # Render Blueprint for free Docker deployment
```

---

## Quick Start

### 1. Run with Docker (Recommended)
```bash
docker build -t bytebox .
docker run -d --name bytebox -p 3000:3000 \
  -v "$(pwd)/input:/app/input" \
  -v "$(pwd)/output:/app/output" \
  bytebox
```
Open **http://localhost:3000**.

### 2. Run Locally (Without Docker)
Prerequisites: **Rust** (`cargo`), **Python 3.11+**, and **Pango** (`brew install pango` on macOS for WeasyPrint).

```bash
# 1. Set up Python environment
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

# 2. Start the Rust backend (serves both /api/* and ui/ on port 8080)
cargo run --manifest-path backend/Cargo.toml
```
Open **http://localhost:8080**.

### 3. Deploy to Render (Free Tier + Custom Domain)
1. Push this repository to GitHub.
2. In **Render**, create a **New + → Blueprint** (or **Web Service**) pointing to the repo — `render.yaml` and `Dockerfile` are detected automatically.
3. Attach your custom domain under **Settings → Custom Domains** (free automatic TLS).

---

## Adding a New Tool

- **Python tool:** Subclass `BaseTool` in `toolkit/tools/<my_tool>.py` and register it in `Toolkit.__init__()` in `toolkit/hub.py`. The Rust backend automatically discovers it via `python -m toolkit list`.
- **Rust tool:** Implement `ToolExecutor` in `backend/src/tools/<my_tool>.rs` and register it in `backend/src/main.rs`.
- **Custom UI (optional):** Add `ui/tools/<my_tool>.js` and register it in `TOOL_RENDERERS` inside `ui/app.js` (otherwise Bytebox renders a schema-driven form automatically).

---

## Running Tests

```bash
# Rust lints & unit/integration tests
cd backend && cargo clippy --all-targets -- -D warnings && cargo test

# Python regression tests
.venv/bin/python3 -m unittest discover -s tests -v

# Frontend JS syntax check
for f in ui/*.js ui/tools/*.js; do node --check "$f"; done
```
