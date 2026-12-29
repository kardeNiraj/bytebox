// Base64 Studio — Encode/decode UTF-8 text and binary files (Standard & URL-safe)

const SAMPLE_TEXT = "Bytebox — Local Developer Toolbox (₹99,000 / Phở)";

function bytesToBase64(bytes, urlSafe) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  let b64 = btoa(bin);
  if (urlSafe) {
    b64 = b64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }
  return b64;
}

function base64ToBytes(str) {
  const cleaned = str.replace(/\s+/g, "");
  if (!cleaned) return new Uint8Array(0);
  const std = cleaned.replaceAll("-", "+").replaceAll("_", "/");
  const mod = std.length % 4;
  if (mod === 1) throw new Error("Invalid Base64 length");
  const padded = mod === 0 ? std : std + "=".repeat(4 - mod);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function formatByteSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function renderBase64Studio({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    mode: "encode", // "encode" | "decode"
    urlSafe: false,
    textInput: SAMPLE_TEXT,
    binaryFile: null, // { name, bytes }
    copied: false,
    saveStatus: null,
  };

  function computeResult() {
    if (localState.mode === "encode") {
      const bytes = localState.binaryFile
        ? localState.binaryFile.bytes
        : new TextEncoder().encode(localState.textInput);
      const outputText = bytes.length ? bytesToBase64(bytes, localState.urlSafe) : "";
      return {
        valid: true,
        empty: bytes.length === 0,
        inputBytes: bytes.length,
        outputBytes: outputText.length,
        outputText,
        decodedBytes: null,
        isBinaryOutput: false,
        error: null,
      };
    }

    // Decode mode
    if (!localState.textInput.trim()) {
      return {
        valid: false,
        empty: true,
        inputBytes: 0,
        outputBytes: 0,
        outputText: "",
        decodedBytes: null,
        isBinaryOutput: false,
        error: null,
      };
    }

    try {
      const decodedBytes = base64ToBytes(localState.textInput);
      let outputText = "";
      let isBinaryOutput = false;
      try {
        outputText = new TextDecoder("utf-8", { fatal: true }).decode(decodedBytes);
      } catch {
        isBinaryOutput = true;
        outputText = `[Binary payload: ${formatByteSize(decodedBytes.length)}]`;
      }
      return {
        valid: true,
        empty: false,
        inputBytes: localState.textInput.trim().length,
        outputBytes: decodedBytes.length,
        outputText,
        decodedBytes,
        isBinaryOutput,
        error: null,
      };
    } catch (err) {
      return {
        valid: false,
        empty: false,
        inputBytes: localState.textInput.length,
        outputBytes: 0,
        outputText: "",
        decodedBytes: null,
        isBinaryOutput: false,
        error: `Invalid Base64: ${err.message}`,
      };
    }
  }

  function render() {
    const res = computeResult();

    const statusBadge = res.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : res.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid Base64</span></span>`;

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
          <span id="b64-status">${statusBadge}</span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Mode</span>
          <span class="metric-value">${localState.mode === "encode" ? "Encode" : "Decode"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Input size</span>
          <span class="metric-value" id="b64-in-size">${formatByteSize(res.inputBytes)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Output size</span>
          <span class="metric-value" id="b64-out-size">${formatByteSize(res.outputBytes)}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <div class="toolbar-group">
              <div class="segmented" role="tablist" aria-label="Base64 mode">
                <button type="button" role="tab" class="segmented-btn ${localState.mode === "encode" ? "is-active" : ""}" data-b64-mode="encode">Encode</button>
                <button type="button" role="tab" class="segmented-btn ${localState.mode === "decode" ? "is-active" : ""}" data-b64-mode="decode">Decode</button>
              </div>
              <button type="button" class="flag-chip ${localState.urlSafe ? "is-active" : ""}" id="b64-urlsafe-btn" title="URL-safe alphabet (- and _)">
                URL-safe
              </button>
            </div>
            <div class="toolbar-group">
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload file
                <input type="file" id="b64-upload" hidden />
              </label>
              <button type="button" class="btn btn-sm btn-ghost" id="b64-sample-btn">Sample</button>
              <button type="button" class="btn btn-sm btn-ghost" id="b64-swap-btn" ${localState.binaryFile || !res.valid || res.isBinaryOutput ? "disabled" : ""}>Swap</button>
              <button type="button" class="btn btn-sm btn-ghost" id="b64-clear-btn">Clear</button>
            </div>
          </div>

          ${
            localState.binaryFile
              ? `<div class="file-row is-selected">
                  <div class="file-row-info">
                    <span class="file-row-name">${escapeHtml(localState.binaryFile.name)}</span>
                  </div>
                  <span class="file-row-meta">${formatByteSize(localState.binaryFile.bytes.length)} (binary)</span>
                  <button type="button" class="btn btn-sm btn-ghost" id="b64-drop-file">Remove</button>
                </div>`
              : `<textarea
                  id="b64-input"
                  class="code-editor ${!res.empty && !res.valid ? "is-error" : ""}"
                  spellcheck="false"
                  aria-label="Base64 Input"
                  placeholder="${localState.mode === "encode" ? "Enter UTF-8 text or upload any file…" : "Paste Base64 string to decode…"}"
                >${escapeHtml(localState.textInput)}</textarea>`
          }

          <div id="b64-error-box" class="feedback-box is-error" style="display:${!res.empty && !res.valid ? "flex" : "none"};">
            ${!res.empty && !res.valid ? escapeHtml(res.error) : ""}
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">${localState.mode === "encode" ? "Base64 output" : "Decoded output"}</h2>
          </div>

          <div id="b64-output-wrap">
            ${
              res.empty || !res.valid
                ? `<div class="empty-state">${res.empty ? "Output will appear here." : escapeHtml(res.error)}</div>`
                : `<pre class="code-output" id="b64-output">${escapeHtml(res.outputText)}</pre>`
            }
          </div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="b64-copy-btn" ${res.empty || !res.valid || res.isBinaryOutput ? "disabled" : ""}>
                ${localState.copied ? "Copied" : "Copy output"}
              </button>
              <button type="button" class="btn btn-sm btn-secondary" id="b64-download-btn" ${res.empty || !res.valid ? "disabled" : ""}>
                Download
              </button>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="b64-save-btn" ${res.empty || !res.valid || localState.binaryFile ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function refreshLive() {
    const res = computeResult();
    document.getElementById("b64-in-size").textContent = formatByteSize(res.inputBytes);
    document.getElementById("b64-out-size").textContent = formatByteSize(res.outputBytes);

    const statusEl = document.getElementById("b64-status");
    statusEl.innerHTML = res.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : res.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid Base64</span></span>`;

    const inputEl = document.getElementById("b64-input");
    inputEl?.classList.toggle("is-error", !res.empty && !res.valid);

    const errBox = document.getElementById("b64-error-box");
    errBox.style.display = !res.empty && !res.valid ? "flex" : "none";
    errBox.textContent = !res.empty && !res.valid ? res.error : "";

    document.getElementById("b64-output-wrap").innerHTML =
      res.empty || !res.valid
        ? `<div class="empty-state">${res.empty ? "Output will appear here." : escapeHtml(res.error)}</div>`
        : `<pre class="code-output" id="b64-output">${escapeHtml(res.outputText)}</pre>`;

    document.getElementById("b64-copy-btn").disabled = res.empty || !res.valid || res.isBinaryOutput;
    document.getElementById("b64-download-btn").disabled = res.empty || !res.valid;
    document.getElementById("b64-save-btn").disabled = res.empty || !res.valid || Boolean(localState.binaryFile);
    document.getElementById("b64-swap-btn").disabled = Boolean(localState.binaryFile) || !res.valid || res.isBinaryOutput;
  }

  function bindEvents() {
    const inputEl = document.getElementById("b64-input");
    inputEl?.addEventListener("input", () => {
      localState.textInput = inputEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      refreshLive();
    });

    container.querySelectorAll("[data-b64-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.mode = btn.dataset.b64Mode;
        localState.binaryFile = null;
        localState.saveStatus = null;
        render();
      });
    });

    document.getElementById("b64-urlsafe-btn")?.addEventListener("click", () => {
      localState.urlSafe = !localState.urlSafe;
      render();
    });

    document.getElementById("b64-upload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (localState.mode === "encode") {
        const buf = await file.arrayBuffer();
        localState.binaryFile = { name: file.name, bytes: new Uint8Array(buf) };
      } else {
        localState.binaryFile = null;
        localState.textInput = await file.text();
      }
      localState.saveStatus = null;
      render();
    });

    document.getElementById("b64-drop-file")?.addEventListener("click", () => {
      localState.binaryFile = null;
      render();
    });

    document.getElementById("b64-sample-btn")?.addEventListener("click", () => {
      localState.binaryFile = null;
      localState.mode = "encode";
      localState.textInput = SAMPLE_TEXT;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("b64-swap-btn")?.addEventListener("click", () => {
      const res = computeResult();
      if (!res.valid || res.isBinaryOutput) return;
      localState.textInput = res.outputText;
      localState.mode = localState.mode === "encode" ? "decode" : "encode";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("b64-clear-btn")?.addEventListener("click", () => {
      localState.binaryFile = null;
      localState.textInput = "";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("b64-copy-btn")?.addEventListener("click", async () => {
      const res = computeResult();
      if (!res.valid || res.isBinaryOutput) return;
      await navigator.clipboard.writeText(res.outputText);
      localState.copied = true;
      render();
    });

    document.getElementById("b64-download-btn")?.addEventListener("click", () => {
      const res = computeResult();
      if (!res.valid) return;
      const blob =
        localState.mode === "decode" && res.decodedBytes
          ? new Blob([res.decodedBytes], { type: res.isBinaryOutput ? "application/octet-stream" : "text/plain" })
          : new Blob([res.outputText], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        localState.mode === "encode"
          ? "encoded.b64.txt"
          : res.isBinaryOutput
            ? "decoded.bin"
            : "decoded.txt";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("b64-save-btn")?.addEventListener("click", async () => {
      const res = computeResult();
      if (!res.valid || localState.binaryFile) return;
      try {
        const apiRes = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              mode: localState.mode,
              url_safe: localState.urlSafe,
              content: localState.textInput,
            },
          }),
        });
        localState.saveStatus = { ok: apiRes.success, message: apiRes.message };
      } catch (err) {
        localState.saveStatus = { ok: false, message: err.message };
      }
      render();
    });
  }

  render();
}
