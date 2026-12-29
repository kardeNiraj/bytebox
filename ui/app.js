// Bytebox — Dynamic UI client driven by /api/tools schemas
import { renderBase64Studio } from "./tools/base64-studio.js";
import { renderColorStudio } from "./tools/color-studio.js";
import { renderCronBuilder } from "./tools/cron-builder.js";
import { renderCsvExplorer } from "./tools/csv-explorer.js";
import { renderDiffCompare } from "./tools/diff-compare.js";
import { renderEnvStudio } from "./tools/env-studio.js";
import { renderHashGenerator } from "./tools/hash-generator.js";
import { renderIconGenerator } from "./tools/icon-generator.js";
import { renderImageOptimizer } from "./tools/image-optimizer.js";
import { renderJsonStudio } from "./tools/json-studio.js";
import { renderJwtInspector } from "./tools/jwt-inspector.js";
import { renderPdfStudio } from "./tools/pdf-studio.js";
import { renderQrStudio } from "./tools/qr-studio.js";
import { renderRegexPlayground } from "./tools/regex-playground.js";
import { renderTimestampConverter } from "./tools/timestamp-converter.js";
import { renderTypeGenerator } from "./tools/type-generator.js";
import { renderUrlInspector } from "./tools/url-inspector.js";

const TOOL_RENDERERS = {
  "base64-studio": renderBase64Studio,
  "color-studio": renderColorStudio,
  "cron-builder": renderCronBuilder,
  "csv-explorer": renderCsvExplorer,
  "diff-compare": renderDiffCompare,
  "env-studio": renderEnvStudio,
  "hash-generator": renderHashGenerator,
  "icon-generator": renderIconGenerator,
  "image-optimizer": renderImageOptimizer,
  "json-studio": renderJsonStudio,
  "jwt-inspector": renderJwtInspector,
  "pdf-studio": renderPdfStudio,
  "qr-studio": renderQrStudio,
  "regex-playground": renderRegexPlayground,
  "timestamp-converter": renderTimestampConverter,
  "type-generator": renderTypeGenerator,
  "url-inspector": renderUrlInspector,
};

const ICONS = {
  fileText: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`,
  braces: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/></svg>`,
  keyRound: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></svg>`,
  gitCompare: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/></svg>`,
  regex: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3v10"/><path d="m12.67 5.5 8.66 5"/><path d="m12.67 10.5 8.66-5"/><path d="M9 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-2z"/></svg>`,
  binary: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><rect x="14" y="14" width="4" height="6" rx="2"/><rect x="6" y="4" width="4" height="6" rx="2"/><path d="M6 20h4"/><path d="M14 10h4"/><path d="M6 14h2v6"/><path d="M14 4h2v6"/></svg>`,
  clock: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  link: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  hash: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/></svg>`,
  layers: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>`,
  image: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
  table: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/></svg>`,
  palette: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
  code: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  sliders: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/></svg>`,
  calendar: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>`,
  qrCode: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></svg>`,
  terminal: `<svg class="icon icon-nav" viewBox="0 0 24 24" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>`,
  upload: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>`,
  file: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>`,
  play: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
  download: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
  externalLink: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`,
  refresh: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`,
};

const state = {
  tools: [],
  sidebarQuery: "",
  activeToolName: null,
  inputs: [],
  outputs: [],
  formValues: {},
  isRunning: false,
  isUploading: false,
  feedback: null, // { ok: boolean, message: string }
};

const els = {
  status: document.getElementById("backend-status"),
  countBadge: document.getElementById("tools-count-badge"),
  sidebarFilter: document.getElementById("sidebar-filter"),
  sidebar: document.getElementById("sidebar"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  mobileNavToggle: document.getElementById("mobile-nav-toggle"),
  nav: document.getElementById("tool-nav"),
  workspace: document.getElementById("workspace"),
};

function setMobileNavOpen(open) {
  els.sidebar?.classList.toggle("is-open", open);
  els.sidebarBackdrop?.classList.toggle("is-open", open);
  els.mobileNavToggle?.setAttribute("aria-expanded", String(open));
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function apiJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}

function setStatus(kind, label) {
  els.status.className = `status ${kind}`;
  els.status.innerHTML = `<span class="status-dot" aria-hidden="true"></span><span>${escapeHtml(label)}</span>`;
}

function activeTool() {
  return state.tools.find((t) => t.name === state.activeToolName) || null;
}

function renderSidebar() {
  if (!state.tools.length) {
    els.nav.innerHTML = `<div class="supporting-text muted-text">No tools registered</div>`;
    return;
  }

  if (els.countBadge) {
    els.countBadge.textContent = `${state.tools.length} tools`;
  }

  const q = state.sidebarQuery.trim().toLowerCase();
  const filteredTools = q
    ? state.tools.filter(
        (t) =>
          (t.title || t.name).toLowerCase().includes(q) ||
          (t.category || "").toLowerCase().includes(q)
      )
    : state.tools;

  if (!filteredTools.length) {
    els.nav.innerHTML = `<div class="supporting-text muted-text" style="padding:var(--space-sm);">No matching tools</div>`;
    return;
  }

  const groups = new Map();
  for (const tool of filteredTools) {
    const cat = tool.category || "General";
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(tool);
  }

  els.nav.innerHTML = Array.from(groups.entries())
    .map(([category, tools]) => {
      const itemsHtml = tools
        .map((tool) => {
          const isActive = tool.name === state.activeToolName;
          const icon =
            tool.name === "json-studio"
              ? ICONS.braces
              : tool.name === "jwt-inspector"
                ? ICONS.keyRound
                : tool.name === "diff-compare"
                  ? ICONS.gitCompare
                  : tool.name === "regex-playground"
                    ? ICONS.regex
                    : tool.name === "base64-studio"
                      ? ICONS.binary
                      : tool.name === "timestamp-converter"
                        ? ICONS.clock
                        : tool.name === "url-inspector"
                          ? ICONS.link
                          : tool.name === "hash-generator"
                            ? ICONS.hash
                            : tool.name === "pdf-studio"
                              ? ICONS.layers
                              : tool.name === "image-optimizer"
                                ? ICONS.image
                                : tool.name === "csv-explorer"
                                  ? ICONS.table
                                  : tool.name === "color-studio"
                                    ? ICONS.palette
                                    : tool.name === "icon-generator"
                                      ? ICONS.image
                                      : tool.name === "type-generator"
                                      ? ICONS.code
                                      : tool.name === "env-studio"
                                        ? ICONS.sliders
                                        : tool.name === "cron-builder"
                                          ? ICONS.calendar
                                          : tool.name === "qr-studio"
                                            ? ICONS.qrCode
                                            : tool.category === "Documents"
                                              ? ICONS.fileText
                                              : ICONS.terminal;
          const shortRuntime = tool.runtime === "python" ? "py" : "rs";
          return `
            <button
              type="button"
              class="nav-item ${isActive ? "is-active" : ""}"
              data-tool="${escapeHtml(tool.name)}"
              title="${escapeHtml(tool.title || tool.name)}"
            >
              ${icon}
              <span class="nav-item-label">${escapeHtml(tool.title || tool.name)}</span>
              <span class="nav-item-meta">${shortRuntime}</span>
            </button>
          `;
        })
        .join("");

      return `
        <div class="sidebar-section">
          <div class="nav-group-label">${escapeHtml(category)}</div>
          ${itemsHtml}
        </div>
      `;
    })
    .join("");

  els.nav.querySelectorAll("[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => selectTool(btn.dataset.tool));
  });
}

function renderParamField(param) {
  const value = state.formValues[param.name] ?? param.default ?? "";
  const id = `param-${param.name}`;

  if (param.param_type === "file_path") {
    const selectedName = value ? String(value) : "";
    const inputRows = state.inputs.length
      ? state.inputs
          .map((file) => {
            const selected = selectedName === file.name;
            return `
              <div class="file-row ${selected ? "is-selected" : ""}">
                <div class="file-row-info">
                  ${ICONS.file}
                  <span class="file-row-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
                </div>
                <span class="file-row-meta">${formatBytes(file.size_bytes)}</span>
                <button
                  type="button"
                  class="btn btn-sm ${selected ? "btn-primary" : "btn-secondary"}"
                  data-select-input="${escapeHtml(file.name)}"
                  data-param="${escapeHtml(param.name)}"
                >
                  ${selected ? "Selected" : "Use file"}
                </button>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state">No files uploaded to <code>input/${escapeHtml(state.activeToolName)}/</code> yet.</div>`;

    return `
      <div class="field">
        <label class="field-label" for="${id}-upload">${escapeHtml(param.label)}${param.required ? " *" : ""}</label>
        <div class="dropzone" id="upload-dropzone">
          <input
            id="${id}-upload"
            class="dropzone-input"
            type="file"
            aria-label="Upload ${escapeHtml(param.label)}"
          />
          ${ICONS.upload}
          <div class="card-title">${state.isUploading ? "Uploading…" : "Drop a file here or click to upload"}</div>
          <div class="supporting-text">Stored in <code>input/${escapeHtml(state.activeToolName)}/</code></div>
        </div>
        <div class="file-list" style="margin-top: var(--space-sm);">${inputRows}</div>
        ${param.description ? `<span class="field-hint">${escapeHtml(param.description)}</span>` : ""}
      </div>
    `;
  }

  if (param.param_type === "select") {
    const options = (param.choices || [])
      .map(
        (c) =>
          `<option value="${escapeHtml(c)}" ${String(value) === String(c) ? "selected" : ""}>${escapeHtml(c)}</option>`
      )
      .join("");
    return `
      <div class="field">
        <label class="field-label" for="${id}">${escapeHtml(param.label)}</label>
        <select id="${id}" class="select" data-param-input="${escapeHtml(param.name)}">
          ${options}
        </select>
        ${param.description ? `<span class="field-hint">${escapeHtml(param.description)}</span>` : ""}
      </div>
    `;
  }

  if (param.param_type === "boolean") {
    const checked = Boolean(value);
    return `
      <div class="field">
        <label class="toggle-row" for="${id}">
          <div class="stack-xs">
            <span class="field-label" style="color: var(--text-primary);">${escapeHtml(param.label)}</span>
            ${param.description ? `<span class="field-hint">${escapeHtml(param.description)}</span>` : ""}
          </div>
          <input
            id="${id}"
            type="checkbox"
            class="toggle-input"
            data-param-bool="${escapeHtml(param.name)}"
            ${checked ? "checked" : ""}
          />
        </label>
      </div>
    `;
  }

  return `
    <div class="field">
      <label class="field-label" for="${id}">${escapeHtml(param.label)}${param.required ? " *" : ""}</label>
      <input
        id="${id}"
        type="text"
        class="input"
        value="${escapeHtml(value ?? "")}"
        placeholder="${escapeHtml(param.description || "")}"
        data-param-input="${escapeHtml(param.name)}"
      />
      ${param.description ? `<span class="field-hint">${escapeHtml(param.description)}</span>` : ""}
    </div>
  `;
}

function renderOutputsCard(tool) {
  const outputRows = state.outputs.length
    ? state.outputs
        .slice()
        .reverse()
        .map((file) => {
          const fileUrl = `/api/tools/${encodeURIComponent(tool.name)}/outputs/${encodeURIComponent(file.name)}`;
          return `
            <div class="file-row">
              <div class="file-row-info">
                ${ICONS.file}
                <span class="file-row-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
              </div>
              <span class="file-row-meta">${formatBytes(file.size_bytes)}</span>
              <div class="file-row-actions">
                <a class="btn btn-sm btn-ghost btn-icon" href="${fileUrl}" target="_blank" rel="noopener" title="Open in new tab" aria-label="Open ${escapeHtml(file.name)}">
                  ${ICONS.externalLink}
                </a>
                <a class="btn btn-sm btn-secondary btn-icon" href="${fileUrl}" download="${escapeHtml(file.name)}" title="Download" aria-label="Download ${escapeHtml(file.name)}">
                  ${ICONS.download}
                </a>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="empty-state">No outputs generated yet.</div>`;

  const feedbackHtml = state.feedback
    ? `<div class="feedback-box ${state.feedback.ok ? "is-success" : "is-error"}">${escapeHtml(state.feedback.message)}</div>`
    : "";

  return `
    <section id="outputs-card" class="card">
      <div class="card-header">
        <div class="stack-xs">
          <h2 class="card-title">Generated outputs</h2>
          <p class="supporting-text">Saved under <code>output/${escapeHtml(tool.name)}/</code></p>
        </div>
        <button type="button" class="btn btn-sm btn-ghost btn-icon" id="refresh-outputs-btn" title="Refresh outputs" aria-label="Refresh outputs">
          ${ICONS.refresh}
        </button>
      </div>
      ${feedbackHtml}
      <div class="file-list">${outputRows}</div>
    </section>
  `;
}

function renderWorkspace() {
  const tool = activeTool();
  if (!tool) {
    els.workspace.innerHTML = `<div class="empty-state">Select a utility from the sidebar to begin.</div>`;
    return;
  }

  const customRenderer = TOOL_RENDERERS[tool.name];
  if (customRenderer) {
    customRenderer({ tool, container: els.workspace, apiJson, escapeHtml });
    return;
  }

  const paramsHtml = (tool.params || []).map(renderParamField).join("");

  els.workspace.innerHTML = `
    <div class="workspace-header">
      <div class="stack-xs">
        <div class="breadcrumb">
          <span>${escapeHtml(tool.category || "General")}</span>
          <span>/</span>
          <span class="breadcrumb-current">${escapeHtml(tool.title || tool.name)}</span>
        </div>
        <h1 class="page-heading">${escapeHtml(tool.title || tool.name)}</h1>
        <p class="card-description">${escapeHtml(tool.description || "")}</p>
      </div>
      <div class="workspace-meta">
        <span class="runtime-tag">${escapeHtml(tool.runtime || "tool")}</span>
        <span class="status status-operational">
          <span class="status-dot" aria-hidden="true"></span>
          <span>Operational</span>
        </span>
      </div>
    </div>

    <div class="workspace-grid">
      <form id="tool-form" class="card">
        <div class="card-header">
          <div class="stack-xs">
            <h2 class="card-title">Parameters</h2>
            <p class="supporting-text">Configure inputs and run <code>${escapeHtml(tool.name)}</code></p>
          </div>
        </div>

        <div class="stack-md">${paramsHtml}</div>

        <div class="card-footer">
          <span class="supporting-text muted-text">Category: ${escapeHtml(tool.category || "General")}</span>
          <button
            type="submit"
            class="btn btn-primary ${state.isRunning ? "is-loading" : ""}"
            ${state.isRunning ? "disabled" : ""}
          >
            ${state.isRunning ? '<span class="spinner" aria-hidden="true"></span><span>Running…</span>' : `${ICONS.play}<span>Run ${escapeHtml(tool.title || tool.name)}</span>`}
          </button>
        </div>
      </form>

      ${renderOutputsCard(tool)}
    </div>
  `;

  bindWorkspaceEvents(tool);
}

function bindWorkspaceEvents(tool) {
  // File upload input & drag-and-drop
  const dropzone = document.getElementById("upload-dropzone");
  const uploadInput = dropzone?.querySelector('input[type="file"]');
  if (dropzone && uploadInput) {
    uploadInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (file) await handleUpload(tool.name, file);
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", async (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file) await handleUpload(tool.name, file);
    });
  }

  // Select an existing input file (update DOM in place to avoid full workspace re-render)
  els.workspace.querySelectorAll("[data-select-input]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const paramName = btn.dataset.param;
      const fileName = btn.dataset.selectInput;
      state.formValues[paramName] = fileName;

      els.workspace.querySelectorAll(`[data-select-input][data-param="${CSS.escape(paramName)}"]`).forEach((b) => {
        const isSelected = b.dataset.selectInput === fileName;
        b.textContent = isSelected ? "Selected" : "Use file";
        b.classList.toggle("btn-primary", isSelected);
        b.classList.toggle("btn-secondary", !isSelected);
        b.closest(".file-row")?.classList.toggle("is-selected", isSelected);
      });
    });
  });

  // Text / select params
  els.workspace.querySelectorAll("[data-param-input]").forEach((el) => {
    el.addEventListener("input", () => {
      state.formValues[el.dataset.paramInput] = el.value;
    });
    el.addEventListener("change", () => {
      state.formValues[el.dataset.paramInput] = el.value;
    });
  });

  // Boolean params
  els.workspace.querySelectorAll("[data-param-bool]").forEach((el) => {
    el.addEventListener("change", () => {
      state.formValues[el.dataset.paramBool] = el.checked;
    });
  });

  // Refresh outputs (only re-render outputs card)
  document.getElementById("refresh-outputs-btn")?.addEventListener("click", async () => {
    await refreshFiles(tool.name);
    updateOutputsCard(tool);
  });

  // Submit / run tool
  document.getElementById("tool-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleRun(tool);
  });
}

function updateOutputsCard(tool) {
  const existing = document.getElementById("outputs-card");
  if (!existing) {
    renderWorkspace();
    return;
  }
  const wrapper = document.createElement("div");
  wrapper.innerHTML = renderOutputsCard(tool);
  const next = wrapper.firstElementChild;
  existing.replaceWith(next);
  document.getElementById("refresh-outputs-btn")?.addEventListener("click", async () => {
    await refreshFiles(tool.name);
    updateOutputsCard(tool);
  });
}

async function handleUpload(toolName, file) {
  state.isUploading = true;
  state.feedback = null;
  renderWorkspace();

  try {
    const body = new FormData();
    body.append("file", file);
    const uploaded = await apiJson(`/api/tools/${encodeURIComponent(toolName)}/upload`, {
      method: "POST",
      body,
    });

    const tool = activeTool();
    const fileParam = tool?.params?.find((p) => p.param_type === "file_path");
    if (fileParam) {
      state.formValues[fileParam.name] = uploaded.name;
    }
    await refreshFiles(toolName);
    state.feedback = { ok: true, message: `Uploaded ${uploaded.name}` };
  } catch (err) {
    state.feedback = { ok: false, message: err.message };
  } finally {
    state.isUploading = false;
    renderWorkspace();
  }
}

async function handleRun(tool) {
  const args = {};
  for (const param of tool.params || []) {
    const val = state.formValues[param.name];
    if (val !== undefined && val !== null && val !== "") {
      args[param.name] = val;
    }
  }

  state.isRunning = true;
  state.feedback = null;
  renderWorkspace();

  try {
    const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ args }),
    });
    state.feedback = { ok: res.success, message: res.message };
    await refreshFiles(tool.name);
  } catch (err) {
    state.feedback = { ok: false, message: err.message };
  } finally {
    state.isRunning = false;
    renderWorkspace();
  }
}

async function refreshFiles(toolName) {
  const [inputs, outputs] = await Promise.all([
    apiJson(`/api/tools/${encodeURIComponent(toolName)}/inputs`),
    apiJson(`/api/tools/${encodeURIComponent(toolName)}/outputs`),
  ]);
  state.inputs = inputs;
  state.outputs = outputs;
}

async function selectTool(toolName) {
  state.activeToolName = toolName;
  if (window.location.hash !== `#${toolName}`) {
    history.replaceState(null, "", `#${toolName}`);
  }
  state.feedback = null;
  state.formValues = {};

  const tool = activeTool();
  for (const param of tool?.params || []) {
    if (param.default !== null && param.default !== undefined) {
      state.formValues[param.name] = param.default;
    }
  }

  renderSidebar();
  setMobileNavOpen(false);
  await refreshFiles(toolName);

  // Pre-select the first available input file if none is set
  const fileParam = tool?.params?.find((p) => p.param_type === "file_path");
  if (fileParam && !state.formValues[fileParam.name] && state.inputs.length > 0) {
    state.formValues[fileParam.name] = state.inputs[0].name;
  }

  renderWorkspace();
}

async function init() {
  els.mobileNavToggle?.addEventListener("click", () => {
    const isOpen = els.sidebar?.classList.contains("is-open");
    setMobileNavOpen(!isOpen);
  });

  els.sidebarBackdrop?.addEventListener("click", () => setMobileNavOpen(false));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMobileNavOpen(false);
  });

  els.sidebarFilter?.addEventListener("input", () => {
    state.sidebarQuery = els.sidebarFilter.value;
    renderSidebar();
  });

  try {
    await apiJson("/api/health");
    setStatus("status-operational", "Operational");
    state.tools = await apiJson("/api/tools");
    if (state.tools.length > 0) {
      const hashName = window.location.hash.replace(/^#/, "");
      const initial = state.tools.some((t) => t.name === hashName)
        ? hashName
        : state.tools[0].name;
      await selectTool(initial);
    } else {
      renderSidebar();
      renderWorkspace();
    }
  } catch (err) {
    setStatus("status-error", "Offline");
    els.workspace.innerHTML = `<div class="feedback-box is-error">Unable to reach backend: ${escapeHtml(err.message)}</div>`;
  }
}

init();
