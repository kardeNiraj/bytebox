// ENV Studio — Parse, edit, validate, and compare .env files (secrets masked by default)

const SAMPLE_ENV = `# Bytebox runtime config
HOST=0.0.0.0
PORT=8080
TOOLKIT_ROOT=/app
API_SECRET_KEY=demo_secret_do_not_commit
DATABASE_URL=postgres://user:pass@localhost:5432/hub`;

const SAMPLE_COMPARE_ENV = `HOST=127.0.0.1
PORT=8080
TOOLKIT_ROOT=/app
LOG_LEVEL=info`;

function parseEnvText(raw) {
  const entries = [];
  const warnings = [];
  const seen = new Map();

  const lines = raw.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const clean = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed;
    const eqIdx = clean.indexOf("=");
    if (eqIdx === -1) {
      warnings.push(`Line ${idx + 1}: missing '=' separator`);
      return;
    }

    const key = clean.slice(0, eqIdx).trim();
    let val = clean.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    }

    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      warnings.push(`Line ${idx + 1}: invalid key name '${key}'`);
    }
    if (seen.has(key)) {
      warnings.push(`Line ${idx + 1}: duplicate key '${key}' (first seen on line ${seen.get(key)})`);
    } else {
      seen.set(key, idx + 1);
    }

    entries.push({ key, value: val, line: idx + 1 });
  });

  return { entries, warnings };
}

function serializeEnv(entries) {
  return entries
    .filter((e) => e.key.trim() !== "")
    .map((e) => {
      const v = String(e.value ?? "");
      const needsQuotes = /\s|#|"|'/.test(v);
      const formatted = needsQuotes ? `"${v.replaceAll('"', '\\"')}"` : v;
      return `${e.key.trim()}=${formatted}`;
    })
    .join("\n");
}

function compareEnv(baseEntries, targetEntries) {
  const baseMap = new Map(baseEntries.map((e) => [e.key, e.value]));
  const targetMap = new Map(targetEntries.map((e) => [e.key, e.value]));
  const allKeys = Array.from(new Set([...baseMap.keys(), ...targetMap.keys()])).sort();

  const diffs = [];
  for (const key of allKeys) {
    const inBase = baseMap.has(key);
    const inTarget = targetMap.has(key);
    if (inBase && !inTarget) {
      diffs.push({ key, status: "missing_in_target", baseVal: baseMap.get(key), targetVal: null });
    } else if (!inBase && inTarget) {
      diffs.push({ key, status: "added_in_target", baseVal: null, targetVal: targetMap.get(key) });
    } else if (baseMap.get(key) !== targetMap.get(key)) {
      diffs.push({ key, status: "changed", baseVal: baseMap.get(key), targetVal: targetMap.get(key) });
    } else {
      diffs.push({ key, status: "equal", baseVal: baseMap.get(key), targetVal: targetMap.get(key) });
    }
  }
  return diffs;
}

export function renderEnvStudio({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    raw: SAMPLE_ENV,
    compareRaw: SAMPLE_COMPARE_ENV,
    mode: "editor", // "editor" | "compare"
    maskSecrets: true,
    revealedKeys: new Set(),
    copiedTarget: null,
    saveStatus: null,
  };

  function isRevealed(key) {
    return !localState.maskSecrets || localState.revealedKeys.has(key);
  }

  function render() {
    const parsed = parseEnvText(localState.raw);
    const compareParsed = parseEnvText(localState.compareRaw);
    const diffs = compareEnv(parsed.entries, compareParsed.entries);
    const changedOrMissing = diffs.filter((d) => d.status !== "equal").length;

    const statusBadge = parsed.warnings.length
      ? `<span class="status status-warning"><span class="status-dot"></span><span>${parsed.warnings.length} warning(s)</span></span>`
      : `<span class="status status-operational"><span class="status-dot"></span><span>Valid</span></span>`;

    const entryRows = parsed.entries.length
      ? parsed.entries
          .map((e, idx) => {
            const revealed = isRevealed(e.key);
            return `
              <div class="row-sm">
                <input
                  type="text"
                  class="input technical-label"
                  value="${escapeHtml(e.key)}"
                  data-env-key="${idx}"
                  aria-label="Variable key ${idx + 1}"
                />
                <input
                  type="${revealed ? "text" : "password"}"
                  class="input technical-label"
                  value="${escapeHtml(e.value)}"
                  data-env-val="${idx}"
                  aria-label="Variable value ${idx + 1}"
                />
                <button type="button" class="btn btn-sm btn-secondary" data-env-reveal="${escapeHtml(e.key)}">
                  ${revealed ? "Hide" : "Show"}
                </button>
                <button type="button" class="btn btn-sm btn-ghost" data-env-del="${idx}" title="Remove variable">×</button>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state">No variables parsed. Paste .env content or click "+ Add variable".</div>`;

    const diffRows = diffs
      .map((d) => {
        const statusCls =
          d.status === "equal"
            ? "status-operational"
            : d.status === "changed"
              ? "status-warning"
              : "status-error";
        const statusLabel =
          d.status === "equal"
            ? "Match"
            : d.status === "changed"
              ? "Different"
              : d.status === "missing_in_target"
                ? "Missing in B"
                : "Extra in B";
        const fmtVal = (v) => (v === null ? "—" : isRevealed(d.key) ? v : "••••••••");
        return `
          <div class="file-row">
            <span class="technical-label" style="color:var(--text-primary); min-width:140px;">${escapeHtml(d.key)}</span>
            <span class="file-row-meta">A: ${escapeHtml(fmtVal(d.baseVal))} · B: ${escapeHtml(fmtVal(d.targetVal))}</span>
            <span class="status ${statusCls}"><span class="status-dot"></span><span>${statusLabel}</span></span>
          </div>
        `;
      })
      .join("");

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
          ${statusBadge}
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Variables</span>
          <span class="metric-value">${parsed.entries.length}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Warnings</span>
          <span class="metric-value ${parsed.warnings.length ? "is-warning" : "is-success"}">${parsed.warnings.length}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Secrets</span>
          <span class="metric-value">${localState.maskSecrets ? "Masked" : "Revealed"}</span>
        </div>
      </div>

      <div class="toolbar">
        <div class="segmented" role="tablist">
          <button type="button" role="tab" class="segmented-btn ${localState.mode === "editor" ? "is-active" : ""}" data-env-mode="editor">Parse & Edit</button>
          <button type="button" role="tab" class="segmented-btn ${localState.mode === "compare" ? "is-active" : ""}" data-env-mode="compare">Compare (.env A vs B)</button>
        </div>
        <div class="toolbar-group">
          <button type="button" class="flag-chip ${localState.maskSecrets ? "is-active" : ""}" id="env-mask-toggle">
            ${localState.maskSecrets ? "Secrets masked" : "Mask secrets"}
          </button>
          <button type="button" class="btn btn-sm btn-ghost" id="env-sample-btn">Sample</button>
          <button type="button" class="btn btn-sm btn-ghost" id="env-clear-btn">Clear</button>
        </div>
      </div>

      ${
        localState.mode === "editor"
          ? `
        <div class="workspace-grid">
          <section class="card">
            <div class="toolbar">
              <h2 class="card-title">Raw .env</h2>
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload .env
                <input type="file" id="env-upload-a" hidden />
              </label>
            </div>
            <textarea
              id="env-raw-input"
              class="code-editor"
              spellcheck="false"
              aria-label="Raw .env content"
              placeholder="KEY=value"
            >${localState.maskSecrets ? escapeHtml(parsed.entries.map((e) => `${e.key}=${isRevealed(e.key) ? e.value : "••••••••"}`).join("\n")) : escapeHtml(localState.raw)}</textarea>
            <span class="field-hint">${
              localState.maskSecrets
                ? "Raw editor shows masked placeholders while secret masking is enabled. Unmask or edit fields on the right."
                : "Editing raw .env directly."
            }</span>
            ${
              parsed.warnings.length
                ? `<div class="feedback-box is-error">${parsed.warnings.map(escapeHtml).join(" · ")}</div>`
                : ""
            }
          </section>

          <section class="card">
            <div class="toolbar">
              <h2 class="card-title">Variables (${parsed.entries.length})</h2>
              <button type="button" class="btn btn-sm btn-secondary" id="env-add-btn">+ Add variable</button>
            </div>

            <div class="stack-sm" style="max-height: 360px; overflow: auto;">${entryRows}</div>

            ${
              localState.saveStatus
                ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
                : ""
            }

            <div class="card-footer">
              <div class="toolbar-group">
                <button type="button" class="btn btn-sm btn-secondary" id="env-copy-btn">
                  ${localState.copiedTarget === "env" ? "Copied" : "Copy .env"}
                </button>
                <button type="button" class="btn btn-sm btn-secondary" id="env-download-btn">
                  Download .env
                </button>
              </div>
              <button type="button" class="btn btn-sm btn-primary" id="env-save-btn" ${!parsed.entries.length ? "disabled" : ""}>
                Save to output
              </button>
            </div>
          </section>
        </div>
      `
          : `
        <div class="workspace-grid">
          <section class="card">
            <div class="toolbar">
              <h2 class="card-title">Target .env (B)</h2>
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload B
                <input type="file" id="env-upload-b" hidden />
              </label>
            </div>
            <textarea
              id="env-compare-input"
              class="code-editor"
              spellcheck="false"
              placeholder="Paste .env.example or second .env…"
            >${escapeHtml(localState.compareRaw)}</textarea>
          </section>

          <section class="card">
            <div class="toolbar">
              <h2 class="card-title">Key comparison (${changedOrMissing} difference(s))</h2>
            </div>
            <div class="file-list" style="max-height: 380px; overflow:auto;">${diffRows}</div>
          </section>
        </div>
      `
      }
    `;

    bindEvents(parsed);
  }

  function bindEvents(parsed) {
    container.querySelectorAll("[data-env-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.mode = btn.dataset.envMode;
        render();
      });
    });

    document.getElementById("env-mask-toggle")?.addEventListener("click", () => {
      localState.maskSecrets = !localState.maskSecrets;
      localState.revealedKeys.clear();
      render();
    });

    document.getElementById("env-sample-btn")?.addEventListener("click", () => {
      localState.raw = SAMPLE_ENV;
      localState.compareRaw = SAMPLE_COMPARE_ENV;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("env-clear-btn")?.addEventListener("click", () => {
      localState.raw = "";
      localState.compareRaw = "";
      localState.saveStatus = null;
      render();
    });

    const rawEl = document.getElementById("env-raw-input");
    if (rawEl) {
      rawEl.readOnly = localState.maskSecrets;
      if (!localState.maskSecrets) {
        rawEl.addEventListener("input", () => {
          localState.raw = rawEl.value;
          localState.saveStatus = null;
          render();
          const restored = document.getElementById("env-raw-input");
          if (restored) {
            restored.focus();
            restored.setSelectionRange(restored.value.length, restored.value.length);
          }
        });
      }
    }

    document.getElementById("env-upload-a")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      localState.raw = await f.text();
      localState.saveStatus = null;
      render();
    });

    document.getElementById("env-upload-b")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      localState.compareRaw = await f.text();
      render();
    });

    document.getElementById("env-compare-input")?.addEventListener("input", (e) => {
      localState.compareRaw = e.target.value;
      render();
      const restored = document.getElementById("env-compare-input");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    container.querySelectorAll("[data-env-key], [data-env-val]").forEach((el) => {
      el.addEventListener("change", () => {
        const idx = Number(el.dataset.envKey ?? el.dataset.envVal);
        if (el.dataset.envKey !== undefined) parsed.entries[idx].key = el.value;
        if (el.dataset.envVal !== undefined) parsed.entries[idx].value = el.value;
        localState.raw = serializeEnv(parsed.entries);
        render();
      });
    });

    container.querySelectorAll("[data-env-reveal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.envReveal;
        if (localState.revealedKeys.has(k)) localState.revealedKeys.delete(k);
        else localState.revealedKeys.add(k);
        render();
      });
    });

    container.querySelectorAll("[data-env-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.envDel);
        parsed.entries.splice(idx, 1);
        localState.raw = serializeEnv(parsed.entries);
        render();
      });
    });

    document.getElementById("env-add-btn")?.addEventListener("click", () => {
      parsed.entries.push({ key: "NEW_VAR", value: "value" });
      localState.raw = serializeEnv(parsed.entries);
      render();
    });

    document.getElementById("env-copy-btn")?.addEventListener("click", async () => {
      await navigator.clipboard.writeText(serializeEnv(parsed.entries));
      localState.copiedTarget = "env";
      render();
    });

    document.getElementById("env-download-btn")?.addEventListener("click", () => {
      const blob = new Blob([serializeEnv(parsed.entries)], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = ".env.normalized";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("env-save-btn")?.addEventListener("click", async () => {
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ args: { env: serializeEnv(parsed.entries) } }),
        });
        localState.saveStatus = { ok: res.success, message: res.message };
      } catch (err) {
        localState.saveStatus = { ok: false, message: err.message };
      }
      render();
    });
  }

  render();
}
