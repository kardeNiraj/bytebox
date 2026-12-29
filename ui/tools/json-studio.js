// JSON Studio — Format, validate, minify, and inspect JSON with collapsible tree view

const SAMPLE_JSON = JSON.stringify(
  {
    name: "Bytebox",
    version: "1.0.0",
    active: true,
    pillars: ["Developer", "Documents", "Design", "Productivity"],
    runtime: { backend: "rust", tools: ["md2pdf", "json-studio"] },
  },
  null,
  2
);

function countProperties(value) {
  if (Array.isArray(value)) {
    return value.reduce((sum, item) => sum + countProperties(item), 0);
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value);
    return keys.length + keys.reduce((sum, k) => sum + countProperties(value[k]), 0);
  }
  return 0;
}

function formatByteSize(str) {
  const bytes = new Blob([str]).size;
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function parseJson(raw) {
  if (!raw.trim()) {
    return { empty: true, valid: false, value: null, error: null };
  }
  try {
    return { empty: false, valid: true, value: JSON.parse(raw), error: null };
  } catch (err) {
    return { empty: false, valid: false, value: null, error: err.message };
  }
}

function renderTreeValue(val, keyName, isRoot, depth, escapeHtml) {
  const isObj = val !== null && typeof val === "object";
  const keyHtml =
    keyName !== null
      ? `<span class="tree-key">"${escapeHtml(keyName)}"</span><span class="tree-punct">: </span>`
      : "";

  if (!isObj) {
    let valHtml = "";
    if (typeof val === "string") {
      valHtml = `<span class="tree-str">"${escapeHtml(val)}"</span>`;
    } else if (typeof val === "number") {
      valHtml = `<span class="tree-num">${val}</span>`;
    } else if (typeof val === "boolean") {
      valHtml = `<span class="tree-bool">${val}</span>`;
    } else {
      valHtml = `<span class="tree-null">null</span>`;
    }
    return `
      <div class="tree-node ${isRoot ? "tree-root" : ""}">
        <div class="tree-row">
          <span class="tree-spacer"></span>
          <span>${keyHtml}${valHtml}</span>
        </div>
      </div>
    `;
  }

  const isArr = Array.isArray(val);
  const entries = isArr ? val.map((v, i) => [null, v]) : Object.entries(val);
  const openChar = isArr ? "[" : "{";
  const closeChar = isArr ? "]" : "}";
  const countLabel = isArr ? `${entries.length} items` : `${entries.length} keys`;

  if (entries.length === 0) {
    return `
      <div class="tree-node ${isRoot ? "tree-root" : ""}">
        <div class="tree-row">
          <span class="tree-spacer"></span>
          <span>${keyHtml}<span class="tree-punct">${openChar}${closeChar}</span></span>
        </div>
      </div>
    `;
  }

  const collapsed = depth >= 2;
  const childrenHtml = entries
    .map(([k, v]) => renderTreeValue(v, k, false, depth + 1, escapeHtml))
    .join("");

  return `
    <div class="tree-node ${isRoot ? "tree-root" : ""}" data-tree-branch>
      <div class="tree-row">
        <button type="button" class="tree-toggle" data-tree-toggle aria-expanded="${!collapsed}" title="Toggle node">
          ${collapsed ? "▸" : "▾"}
        </button>
        <span>
          ${keyHtml}<span class="tree-punct">${openChar}</span><span class="tree-meta">${countLabel}</span>
        </span>
      </div>
      <div class="tree-children" style="display: ${collapsed ? "none" : "block"};">
        ${childrenHtml}
        <div class="tree-node"><span class="tree-punct">${closeChar}</span></div>
      </div>
    </div>
  `;
}

export function renderJsonStudio({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    raw: SAMPLE_JSON,
    mode: "format", // "format" | "minify"
    view: "formatted", // "formatted" | "tree"
    copied: false,
    saveStatus: null,
  };

  function getOutputText(parsed) {
    if (!parsed.valid) return "";
    return localState.mode === "minify"
      ? JSON.stringify(parsed.value)
      : JSON.stringify(parsed.value, null, 2);
  }

  function render() {
    const parsed = parseJson(localState.raw);
    const outputText = getOutputText(parsed);
    const propCount = parsed.valid ? countProperties(parsed.value) : 0;

    let statusClass = "status-info";
    let statusText = "Ready";
    let validationText = "Empty";
    let validationClass = "";

    if (!parsed.empty) {
      if (parsed.valid) {
        statusClass = "status-operational";
        statusText = "Valid";
        validationText = "Valid";
        validationClass = "is-success";
      } else {
        statusClass = "status-error";
        statusText = "Syntax error";
        validationText = "Invalid";
        validationClass = "is-error";
      }
    }

    const rightContent = !parsed.valid
      ? `<div class="empty-state">${
          parsed.empty
            ? "Enter or upload JSON on the left to inspect it."
            : escapeHtml(parsed.error)
        }</div>`
      : localState.view === "tree"
        ? `<div class="tree-container" id="json-tree">${renderTreeValue(parsed.value, null, true, 0, escapeHtml)}</div>`
        : `<pre class="code-output" id="json-output">${escapeHtml(outputText)}</pre>`;

    container.innerHTML = `
      <div class="workspace-header">
        <div class="stack-xs">
          <div class="breadcrumb">
            <span>${escapeHtml(tool.category)}</span>
            <span>/</span>
            <span class="breadcrumb-current">${escapeHtml(tool.title)}</span>
          </div>
          <h1 class="page-heading">${escapeHtml(tool.title)}</h1>
          <p class="card-description">${escapeHtml(tool.description)}</p>
        </div>
        <div class="workspace-meta">
          <span class="runtime-tag">${escapeHtml(tool.runtime || "rust")}</span>
          <span class="status ${statusClass}" id="json-status">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${statusText}</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Input size</span>
          <span class="metric-value" id="json-metric-size">${formatByteSize(localState.raw)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Properties</span>
          <span class="metric-value" id="json-metric-props">${propCount}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Validation</span>
          <span class="metric-value ${validationClass}" id="json-metric-valid">${validationText}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Input JSON</h2>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm ${localState.mode === "format" ? "btn-primary" : "btn-secondary"}" id="json-format-btn">Format</button>
              <button type="button" class="btn btn-sm ${localState.mode === "minify" ? "btn-primary" : "btn-secondary"}" id="json-minify-btn">Minify</button>
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload
                <input type="file" accept=".json,application/json,text/plain" id="json-upload-input" hidden />
              </label>
              <button type="button" class="btn btn-sm btn-ghost" id="json-sample-btn">Sample</button>
              <button type="button" class="btn btn-sm btn-ghost" id="json-clear-btn">Clear</button>
            </div>
          </div>

          <textarea
            id="json-input"
            class="code-editor ${!parsed.empty && !parsed.valid ? "is-error" : ""}"
            spellcheck="false"
            aria-label="JSON Input"
            placeholder='{"name": "Bytebox"}'
          >${escapeHtml(localState.raw)}</textarea>

          <div id="json-error-banner" class="feedback-box is-error" style="display: ${!parsed.empty && !parsed.valid ? "flex" : "none"};">
            ${!parsed.empty && !parsed.valid ? escapeHtml(parsed.error) : ""}
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <div class="toolbar-group">
              <h2 class="card-title">Output</h2>
              <div class="segmented" role="tablist" aria-label="Output view">
                <button type="button" role="tab" class="segmented-btn ${localState.view === "formatted" ? "is-active" : ""}" data-view="formatted">Formatted</button>
                <button type="button" role="tab" class="segmented-btn ${localState.view === "tree" ? "is-active" : ""}" data-view="tree">Tree</button>
              </div>
            </div>
            ${
              localState.view === "tree" && parsed.valid
                ? `<div class="toolbar-group">
                    <button type="button" class="btn btn-sm btn-ghost" id="tree-expand-all">Expand all</button>
                    <button type="button" class="btn btn-sm btn-ghost" id="tree-collapse-all">Collapse all</button>
                   </div>`
                : ""
            }
          </div>

          <div id="json-right-panel">${rightContent}</div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="json-copy-btn" ${!parsed.valid ? "disabled" : ""}>
                ${localState.copied ? "Copied" : "Copy output"}
              </button>
              <button type="button" class="btn btn-sm btn-secondary" id="json-download-btn" ${!parsed.valid ? "disabled" : ""}>
                Download JSON
              </button>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="json-save-btn" ${!parsed.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function refreshLiveDiagnostics() {
    const parsed = parseJson(localState.raw);
    const propCount = parsed.valid ? countProperties(parsed.value) : 0;

    document.getElementById("json-metric-size").textContent = formatByteSize(localState.raw);
    document.getElementById("json-metric-props").textContent = String(propCount);

    const validEl = document.getElementById("json-metric-valid");
    const statusEl = document.getElementById("json-status");
    const inputEl = document.getElementById("json-input");
    const errEl = document.getElementById("json-error-banner");
    const rightEl = document.getElementById("json-right-panel");

    if (parsed.empty) {
      validEl.textContent = "Empty";
      validEl.className = "metric-value";
      statusEl.className = "status status-info";
      statusEl.innerHTML = `<span class="status-dot"></span><span>Ready</span>`;
      inputEl.classList.remove("is-error");
      errEl.style.display = "none";
      rightEl.innerHTML = `<div class="empty-state">Enter or upload JSON on the left to inspect it.</div>`;
    } else if (parsed.valid) {
      validEl.textContent = "Valid";
      validEl.className = "metric-value is-success";
      statusEl.className = "status status-operational";
      statusEl.innerHTML = `<span class="status-dot"></span><span>Valid</span>`;
      inputEl.classList.remove("is-error");
      errEl.style.display = "none";
      if (localState.view === "tree") {
        rightEl.innerHTML = `<div class="tree-container" id="json-tree">${renderTreeValue(parsed.value, null, true, 0, escapeHtml)}</div>`;
        bindTreeToggles();
      } else {
        rightEl.innerHTML = `<pre class="code-output" id="json-output">${escapeHtml(getOutputText(parsed))}</pre>`;
      }
    } else {
      validEl.textContent = "Invalid";
      validEl.className = "metric-value is-error";
      statusEl.className = "status status-error";
      statusEl.innerHTML = `<span class="status-dot"></span><span>Syntax error</span>`;
      inputEl.classList.add("is-error");
      errEl.textContent = parsed.error;
      errEl.style.display = "flex";
      rightEl.innerHTML = `<div class="empty-state">${escapeHtml(parsed.error)}</div>`;
    }

    const disabled = !parsed.valid;
    document.getElementById("json-copy-btn").disabled = disabled;
    document.getElementById("json-download-btn").disabled = disabled;
    document.getElementById("json-save-btn").disabled = disabled;
  }

  function bindTreeToggles() {
    container.querySelectorAll("[data-tree-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const branch = btn.closest("[data-tree-branch]");
        const children = branch?.querySelector(":scope > .tree-children");
        if (!children) return;
        const expanded = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", String(!expanded));
        btn.textContent = expanded ? "▸" : "▾";
        children.style.display = expanded ? "none" : "block";
      });
    });
  }

  function bindEvents() {
    const textarea = document.getElementById("json-input");
    textarea?.addEventListener("input", () => {
      localState.raw = textarea.value;
      localState.copied = false;
      localState.saveStatus = null;
      refreshLiveDiagnostics();
    });

    document.getElementById("json-format-btn")?.addEventListener("click", () => {
      localState.mode = "format";
      const parsed = parseJson(localState.raw);
      if (parsed.valid) localState.raw = JSON.stringify(parsed.value, null, 2);
      render();
    });

    document.getElementById("json-minify-btn")?.addEventListener("click", () => {
      localState.mode = "minify";
      const parsed = parseJson(localState.raw);
      if (parsed.valid) localState.raw = JSON.stringify(parsed.value);
      render();
    });

    document.getElementById("json-sample-btn")?.addEventListener("click", () => {
      localState.raw = SAMPLE_JSON;
      localState.mode = "format";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("json-clear-btn")?.addEventListener("click", () => {
      localState.raw = "";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("json-upload-input")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      localState.raw = await file.text();
      localState.saveStatus = null;
      render();
    });

    container.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.view = btn.dataset.view;
        render();
      });
    });

    document.getElementById("tree-expand-all")?.addEventListener("click", () => {
      container.querySelectorAll("[data-tree-branch]").forEach((branch) => {
        const btn = branch.querySelector(":scope > .tree-row > [data-tree-toggle]");
        const children = branch.querySelector(":scope > .tree-children");
        if (btn && children) {
          btn.setAttribute("aria-expanded", "true");
          btn.textContent = "▾";
          children.style.display = "block";
        }
      });
    });

    document.getElementById("tree-collapse-all")?.addEventListener("click", () => {
      container.querySelectorAll("[data-tree-branch]").forEach((branch) => {
        const btn = branch.querySelector(":scope > .tree-row > [data-tree-toggle]");
        const children = branch.querySelector(":scope > .tree-children");
        if (btn && children) {
          btn.setAttribute("aria-expanded", "false");
          btn.textContent = "▸";
          children.style.display = "none";
        }
      });
    });

    document.getElementById("json-copy-btn")?.addEventListener("click", async () => {
      const parsed = parseJson(localState.raw);
      if (!parsed.valid) return;
      await navigator.clipboard.writeText(getOutputText(parsed));
      localState.copied = true;
      render();
    });

    document.getElementById("json-download-btn")?.addEventListener("click", () => {
      const parsed = parseJson(localState.raw);
      if (!parsed.valid) return;
      const blob = new Blob([getOutputText(parsed)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = localState.mode === "minify" ? "formatted.min.json" : "formatted.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("json-save-btn")?.addEventListener("click", async () => {
      const parsed = parseJson(localState.raw);
      if (!parsed.valid) return;
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ args: { content: localState.raw, mode: localState.mode } }),
        });
        localState.saveStatus = { ok: res.success, message: res.message };
      } catch (err) {
        localState.saveStatus = { ok: false, message: err.message };
      }
      render();
    });

    bindTreeToggles();
  }

  render();
}
