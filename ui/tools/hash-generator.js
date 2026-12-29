// Hash Generator — SHA-256, SHA-384, and SHA-512 for text and files

const SAMPLE_TEXT = "Bytebox — Local Developer Toolbox";

function toHex(buffer, uppercase) {
  const bytes = new Uint8Array(buffer);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return uppercase ? hex.toUpperCase() : hex;
}

function formatByteSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function computeAllHashes(bytes, uppercase) {
  if (!window.crypto?.subtle) {
    throw new Error("Web Crypto API requires localhost or HTTPS.");
  }
  const [sha256, sha384, sha512] = await Promise.all([
    crypto.subtle.digest("SHA-256", bytes),
    crypto.subtle.digest("SHA-384", bytes),
    crypto.subtle.digest("SHA-512", bytes),
  ]);
  return {
    "SHA-256": toHex(sha256, uppercase),
    "SHA-384": toHex(sha384, uppercase),
    "SHA-512": toHex(sha512, uppercase),
  };
}

export function renderHashGenerator({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    text: SAMPLE_TEXT,
    file: null, // { name, bytes }
    uppercase: false,
    expected: "",
    digests: null,
    error: null,
    copiedAlg: null,
    saveStatus: null,
  };

  function getActiveBytes() {
    return localState.file ? localState.file.bytes : new TextEncoder().encode(localState.text);
  }

  async function recompute(shouldRender = true) {
    const bytes = getActiveBytes();
    if (bytes.length === 0) {
      localState.digests = null;
      localState.error = null;
      if (shouldRender) render();
      return;
    }
    try {
      localState.digests = await computeAllHashes(bytes, localState.uppercase);
      localState.error = null;
    } catch (err) {
      localState.digests = null;
      localState.error = err.message;
    }
    if (shouldRender) render();
  }

  function matchExpected() {
    const target = localState.expected.trim().toLowerCase();
    if (!target || !localState.digests) return null;
    for (const [alg, hex] of Object.entries(localState.digests)) {
      if (hex.toLowerCase() === target) {
        return { matched: true, alg };
      }
    }
    return { matched: false, alg: null };
  }

  function render() {
    const bytes = getActiveBytes();
    const match = matchExpected();

    const digestRows = localState.digests
      ? Object.entries(localState.digests)
          .map(
            ([alg, hex]) => `
              <div class="file-row" style="flex-direction:column; align-items:stretch; gap:var(--space-xs);">
                <div class="row-sm" style="justify-content:space-between;">
                  <span class="technical-label" style="color:var(--accent);">${alg}</span>
                  <button type="button" class="btn btn-sm btn-secondary" data-copy-hash="${alg}">
                    ${localState.copiedAlg === alg ? "Copied" : "Copy"}
                  </button>
                </div>
                <div class="technical-label" style="color:var(--text-primary); word-break:break-all;">${escapeHtml(hex)}</div>
              </div>
            `
          )
          .join("")
      : `<div class="empty-state">${
          localState.error ? escapeHtml(localState.error) : "Enter text or upload a file to compute hashes."
        }</div>`;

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
          <span class="status ${localState.digests ? "status-operational" : "status-info"}">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${localState.digests ? "Computed" : "Ready"}</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Source</span>
          <span class="metric-value" style="overflow:hidden;text-overflow:ellipsis;">${localState.file ? escapeHtml(localState.file.name) : "Text input"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Input size</span>
          <span class="metric-value">${formatByteSize(bytes.length)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Algorithms</span>
          <span class="metric-value">SHA-256 / 384 / 512</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Input</h2>
            <div class="toolbar-group">
              <button type="button" class="flag-chip ${localState.uppercase ? "is-active" : ""}" id="hash-upper-btn">
                UPPERCASE
              </button>
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload file
                <input type="file" id="hash-upload" hidden />
              </label>
              <button type="button" class="btn btn-sm btn-ghost" id="hash-sample-btn">Sample</button>
              <button type="button" class="btn btn-sm btn-ghost" id="hash-clear-btn">Clear</button>
            </div>
          </div>

          ${
            localState.file
              ? `<div class="file-row is-selected">
                  <div class="file-row-info">
                    <span class="file-row-name">${escapeHtml(localState.file.name)}</span>
                  </div>
                  <span class="file-row-meta">${formatByteSize(localState.file.bytes.length)}</span>
                  <button type="button" class="btn btn-sm btn-ghost" id="hash-drop-file">Remove</button>
                </div>`
              : `<textarea
                  id="hash-input"
                  class="code-editor"
                  style="min-height: 180px;"
                  spellcheck="false"
                  aria-label="Text to hash"
                  placeholder="Enter text or upload any file…"
                >${escapeHtml(localState.text)}</textarea>`
          }

          <div class="field">
            <label class="field-label" for="hash-verify">Verify against expected checksum (optional)</label>
            <input
              id="hash-verify"
              type="text"
              class="input technical-label"
              value="${escapeHtml(localState.expected)}"
              placeholder="Paste expected SHA-256 / SHA-384 / SHA-512 hex…"
              spellcheck="false"
            />
            ${
              match
                ? `<div class="feedback-box ${match.matched ? "is-success" : "is-error"}" style="margin-top:var(--space-xs);">
                    ${match.matched ? `Matches ${match.alg}` : "Does not match any computed digest"}
                   </div>`
                : ""
            }
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Digests</h2>
          </div>

          <div class="file-list">${digestRows}</div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="hash-copy-json" ${!localState.digests ? "disabled" : ""}>
                ${localState.copiedAlg === "json" ? "Copied" : "Copy JSON"}
              </button>
              <button type="button" class="btn btn-sm btn-secondary" id="hash-download-btn" ${!localState.digests ? "disabled" : ""}>
                Download .json
              </button>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="hash-save-btn" ${!localState.digests ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(bytes);
  }

  function bindEvents(bytes) {
    const inputEl = document.getElementById("hash-input");
    inputEl?.addEventListener("input", async () => {
      localState.text = inputEl.value;
      localState.copiedAlg = null;
      localState.saveStatus = null;
      await recompute(true);
      const restored = document.getElementById("hash-input");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    const verifyEl = document.getElementById("hash-verify");
    verifyEl?.addEventListener("input", () => {
      localState.expected = verifyEl.value;
      render();
      const restored = document.getElementById("hash-verify");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById("hash-upper-btn")?.addEventListener("click", async () => {
      localState.uppercase = !localState.uppercase;
      await recompute(true);
    });

    document.getElementById("hash-upload")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const buf = await f.arrayBuffer();
      localState.file = { name: f.name, bytes: new Uint8Array(buf) };
      localState.saveStatus = null;
      await recompute(true);
    });

    document.getElementById("hash-drop-file")?.addEventListener("click", async () => {
      localState.file = null;
      await recompute(true);
    });

    document.getElementById("hash-sample-btn")?.addEventListener("click", async () => {
      localState.file = null;
      localState.text = SAMPLE_TEXT;
      localState.saveStatus = null;
      await recompute(true);
    });

    document.getElementById("hash-clear-btn")?.addEventListener("click", async () => {
      localState.file = null;
      localState.text = "";
      localState.expected = "";
      localState.saveStatus = null;
      await recompute(true);
    });

    container.querySelectorAll("[data-copy-hash]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const alg = btn.dataset.copyHash;
        if (!localState.digests?.[alg]) return;
        await navigator.clipboard.writeText(localState.digests[alg]);
        localState.copiedAlg = alg;
        render();
      });
    });

    document.getElementById("hash-copy-json")?.addEventListener("click", async () => {
      if (!localState.digests) return;
      await navigator.clipboard.writeText(JSON.stringify(localState.digests, null, 2));
      localState.copiedAlg = "json";
      render();
    });

    document.getElementById("hash-download-btn")?.addEventListener("click", () => {
      if (!localState.digests) return;
      const report = {
        source: localState.file ? localState.file.name : "text",
        size_bytes: bytes.length,
        digests: localState.digests,
      };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "hashes.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("hash-save-btn")?.addEventListener("click", async () => {
      if (!localState.digests) return;
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              source: localState.file ? localState.file.name : "text",
              size_bytes: bytes.length,
              digests: localState.digests,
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

  recompute(true);
}
