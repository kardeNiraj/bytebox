// URL Inspector — Encode/decode URLs, inspect query parameters, parse paths, and rebuild URLs

const SAMPLE_URL =
  "https://api.bytebox.dev:8443/v1/documents/export?format=pdf&page_size=A4&tags=travel%2Cvietnam#preview";

function parseUrlSafe(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return { empty: true, valid: false, error: null };
  try {
    const u = new URL(trimmed);
    const params = [];
    u.searchParams.forEach((value, key) => params.push({ key, value }));
    return {
      empty: false,
      valid: true,
      url: u,
      scheme: u.protocol.replace(/:$/, ""),
      host: u.hostname,
      port: u.port,
      pathname: u.pathname,
      hash: u.hash,
      params,
    };
  } catch (err) {
    return { empty: false, valid: false, error: err.message };
  }
}

export function renderUrlInspector({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    rawUrl: SAMPLE_URL,
    codecInput: "travel,vietnam & friends",
    codecMode: "encode", // "encode" | "decode"
    copiedTarget: null,
    saveStatus: null,
  };

  function computeCodec(text, mode) {
    if (!text) return { ok: true, value: "" };
    try {
      return {
        ok: true,
        value: mode === "encode" ? encodeURIComponent(text) : decodeURIComponent(text),
      };
    } catch (err) {
      return { ok: false, value: err.message };
    }
  }

  function rebuildFromParts(parts) {
    try {
      const u = new URL(`${parts.scheme || "https"}://${parts.host || "example.com"}`);
      if (parts.port) u.port = parts.port;
      u.pathname = parts.pathname || "/";
      u.hash = parts.hash || "";
      const sp = new URLSearchParams();
      for (const p of parts.params) {
        if (p.key !== "") sp.append(p.key, p.value ?? "");
      }
      u.search = sp.toString();
      localState.rawUrl = u.toString();
    } catch {
      // Ignore incomplete intermediate edits
    }
  }

  function render() {
    const parsed = parseUrlSafe(localState.rawUrl);
    const codec = computeCodec(localState.codecInput, localState.codecMode);

    const statusBadge = parsed.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : parsed.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid URL</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid URL</span></span>`;

    const paramRows = parsed.valid
      ? parsed.params
          .map(
            (p, idx) => `
              <div class="row-sm" data-param-row="${idx}">
                <input
                  type="text"
                  class="input technical-label"
                  value="${escapeHtml(p.key)}"
                  placeholder="key"
                  data-qkey="${idx}"
                  aria-label="Query key ${idx + 1}"
                />
                <input
                  type="text"
                  class="input technical-label"
                  value="${escapeHtml(p.value)}"
                  placeholder="value"
                  data-qval="${idx}"
                  aria-label="Query value ${idx + 1}"
                />
                <button type="button" class="btn btn-sm btn-ghost" data-qdel="${idx}" title="Remove parameter">×</button>
              </div>
            `
          )
          .join("")
      : "";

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
          <span class="metric-label">Scheme</span>
          <span class="metric-value">${parsed.valid ? escapeHtml(parsed.scheme) : "—"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Host</span>
          <span class="metric-value" style="overflow:hidden;text-overflow:ellipsis;">${parsed.valid ? escapeHtml(parsed.host) : "—"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Query params</span>
          <span class="metric-value">${parsed.valid ? parsed.params.length : 0}</span>
        </div>
      </div>

      <section class="card">
        <div class="toolbar">
          <h2 class="card-title">URL input</h2>
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm btn-ghost" id="url-sample-btn">Sample</button>
            <button type="button" class="btn btn-sm btn-ghost" id="url-clear-btn">Clear</button>
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="url-raw-input">Full URL</label>
          <input
            id="url-raw-input"
            type="text"
            class="input technical-label ${!parsed.empty && !parsed.valid ? "is-error" : ""}"
            value="${escapeHtml(localState.rawUrl)}"
            placeholder="https://example.com/path?key=value#section"
            spellcheck="false"
          />
          ${
            !parsed.empty && !parsed.valid
              ? `<span class="field-error">Enter a full URL including scheme (e.g. https://).</span>`
              : ""
          }
        </div>
      </section>

      <div class="workspace-grid">
        <section class="card">
          <h2 class="card-title">Path & components</h2>
          ${
            !parsed.valid
              ? `<div class="empty-state">Enter a valid URL above to inspect and edit its components.</div>`
              : `
                <div class="stack-md">
                  <div class="diff-inputs-grid">
                    <div class="field">
                      <label class="field-label" for="url-part-scheme">Scheme</label>
                      <input id="url-part-scheme" type="text" class="input technical-label" value="${escapeHtml(parsed.scheme)}" />
                    </div>
                    <div class="field">
                      <label class="field-label" for="url-part-port">Port</label>
                      <input id="url-part-port" type="text" class="input technical-label" value="${escapeHtml(parsed.port)}" placeholder="default" />
                    </div>
                  </div>
                  <div class="field">
                    <label class="field-label" for="url-part-host">Host</label>
                    <input id="url-part-host" type="text" class="input technical-label" value="${escapeHtml(parsed.host)}" />
                  </div>
                  <div class="field">
                    <label class="field-label" for="url-part-path">Path</label>
                    <input id="url-part-path" type="text" class="input technical-label" value="${escapeHtml(parsed.pathname)}" />
                  </div>
                  <div class="field">
                    <label class="field-label" for="url-part-hash">Hash / Fragment</label>
                    <input id="url-part-hash" type="text" class="input technical-label" value="${escapeHtml(parsed.hash)}" placeholder="#section" />
                  </div>
                </div>
              `
          }

          <hr class="divider" style="margin: var(--space-sm) 0;" />

          <div class="toolbar">
            <h3 class="card-heading">Encode / Decode component</h3>
            <div class="segmented" role="tablist">
              <button type="button" role="tab" class="segmented-btn ${localState.codecMode === "encode" ? "is-active" : ""}" data-codec-mode="encode">Encode</button>
              <button type="button" role="tab" class="segmented-btn ${localState.codecMode === "decode" ? "is-active" : ""}" data-codec-mode="decode">Decode</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="url-codec-in">Input</label>
            <input id="url-codec-in" type="text" class="input technical-label" value="${escapeHtml(localState.codecInput)}" />
          </div>
          <div class="field">
            <label class="field-label" for="url-codec-out">Result</label>
            <div class="row-sm">
              <input id="url-codec-out" type="text" class="input technical-label ${codec.ok ? "" : "is-error"}" value="${escapeHtml(codec.value)}" readonly />
              <button type="button" class="btn btn-sm btn-secondary" id="url-copy-codec" ${!codec.ok ? "disabled" : ""}>
                ${localState.copiedTarget === "codec" ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Query parameters</h2>
            <button type="button" class="btn btn-sm btn-secondary" id="url-add-param" ${!parsed.valid ? "disabled" : ""}>
              + Add param
            </button>
          </div>

          ${
            !parsed.valid
              ? `<div class="empty-state">Query parameters will appear here once a valid URL is entered.</div>`
              : parsed.params.length
                ? `<div class="stack-sm">${paramRows}</div>`
                : `<div class="empty-state">No query parameters. Click "+ Add param" to append one.</div>`
          }

          ${
            parsed.valid
              ? `<div class="field">
                  <span class="field-label">Rebuilt URL</span>
                  <pre class="code-output" style="min-height: 76px; max-height: 140px; white-space: pre-wrap; word-break: break-all;">${escapeHtml(parsed.url.toString())}</pre>
                </div>`
              : ""
          }

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="url-copy-btn" ${!parsed.valid ? "disabled" : ""}>
                ${localState.copiedTarget === "url" ? "Copied" : "Copy URL"}
              </button>
              <button type="button" class="btn btn-sm btn-secondary" id="url-copy-json" ${!parsed.valid ? "disabled" : ""}>
                ${localState.copiedTarget === "json" ? "Copied" : "Copy JSON"}
              </button>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="url-save-btn" ${!parsed.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(parsed, codec);
  }

  function bindEvents(parsed, codec) {
    const rawInput = document.getElementById("url-raw-input");
    rawInput?.addEventListener("input", () => {
      localState.rawUrl = rawInput.value;
      localState.saveStatus = null;
      render();
      const restored = document.getElementById("url-raw-input");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById("url-sample-btn")?.addEventListener("click", () => {
      localState.rawUrl = SAMPLE_URL;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("url-clear-btn")?.addEventListener("click", () => {
      localState.rawUrl = "";
      localState.saveStatus = null;
      render();
    });

    if (parsed.valid) {
      const syncParts = () => {
        rebuildFromParts({
          scheme: document.getElementById("url-part-scheme")?.value ?? parsed.scheme,
          host: document.getElementById("url-part-host")?.value ?? parsed.host,
          port: document.getElementById("url-part-port")?.value ?? parsed.port,
          pathname: document.getElementById("url-part-path")?.value ?? parsed.pathname,
          hash: document.getElementById("url-part-hash")?.value ?? parsed.hash,
          params: parsed.params,
        });
      };

      ["url-part-scheme", "url-part-host", "url-part-port", "url-part-path", "url-part-hash"].forEach(
        (id) => {
          document.getElementById(id)?.addEventListener("change", () => {
            syncParts();
            render();
          });
        }
      );

      container.querySelectorAll("[data-qkey], [data-qval]").forEach((el) => {
        el.addEventListener("change", () => {
          const idx = Number(el.dataset.qkey ?? el.dataset.qval);
          if (el.dataset.qkey !== undefined) parsed.params[idx].key = el.value;
          if (el.dataset.qval !== undefined) parsed.params[idx].value = el.value;
          syncParts();
          render();
        });
      });

      container.querySelectorAll("[data-qdel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.qdel);
          parsed.params.splice(idx, 1);
          syncParts();
          render();
        });
      });

      document.getElementById("url-add-param")?.addEventListener("click", () => {
        parsed.params.push({ key: "param", value: "value" });
        syncParts();
        render();
      });
    }

    container.querySelectorAll("[data-codec-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.codecMode = btn.dataset.codecMode;
        render();
      });
    });

    const codecIn = document.getElementById("url-codec-in");
    codecIn?.addEventListener("input", () => {
      localState.codecInput = codecIn.value;
      const next = computeCodec(localState.codecInput, localState.codecMode);
      const outEl = document.getElementById("url-codec-out");
      if (outEl) {
        outEl.value = next.value;
        outEl.classList.toggle("is-error", !next.ok);
      }
      const copyBtn = document.getElementById("url-copy-codec");
      if (copyBtn) copyBtn.disabled = !next.ok;
    });

    document.getElementById("url-copy-codec")?.addEventListener("click", async () => {
      if (!codec.ok) return;
      await navigator.clipboard.writeText(codec.value);
      localState.copiedTarget = "codec";
      render();
    });

    document.getElementById("url-copy-btn")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      await navigator.clipboard.writeText(parsed.url.toString());
      localState.copiedTarget = "url";
      render();
    });

    document.getElementById("url-copy-json")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      const payload = {
        url: parsed.url.toString(),
        scheme: parsed.scheme,
        host: parsed.host,
        port: parsed.port || null,
        path: parsed.pathname,
        hash: parsed.hash || null,
        query_params: parsed.params,
      };
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      localState.copiedTarget = "json";
      render();
    });

    document.getElementById("url-save-btn")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              url: parsed.url.toString(),
              components: {
                scheme: parsed.scheme,
                host: parsed.host,
                port: parsed.port || null,
                path: parsed.pathname,
                hash: parsed.hash || null,
              },
              query_params: parsed.params,
            },
          }),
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
