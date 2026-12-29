// Image Optimizer — Compress, resize, convert PNG/JPEG/WebP, and compare before/after sizes

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function renderImageOptimizer({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    inputs: [],
    outputs: [],
    selectedFile: "",
    format: "webp",
    quality: 82,
    maxWidth: "",
    maxHeight: "",
    beforePreviewUrl: null,
    beforeMeta: null, // { width, height, format, size_bytes }
    lastResult: null, // { output_filename, before_bytes, after_bytes, saved_percent, width, height, format }
    isBusy: false,
    feedback: null,
  };

  async function loadLists() {
    const [inputs, outputs] = await Promise.all([
      apiJson(`/api/tools/${encodeURIComponent(tool.name)}/inputs`),
      apiJson(`/api/tools/${encodeURIComponent(tool.name)}/outputs`),
    ]);
    localState.inputs = inputs;
    localState.outputs = outputs;
    if (!localState.selectedFile && inputs.length > 0) {
      await selectInputFile(inputs[0].name, false);
    }
  }

  async function selectInputFile(filename, shouldRender = true) {
    localState.selectedFile = filename;
    localState.beforePreviewUrl = `/api/tools/${encodeURIComponent(tool.name)}/inputs/${encodeURIComponent(filename)}`;
    localState.lastResult = null;
    try {
      const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ args: { action: "inspect", file: filename } }),
      });
      if (res.success) {
        localState.beforeMeta = res.metadata;
      }
    } catch {
      localState.beforeMeta = null;
    }
    if (shouldRender) render();
  }

  function render() {
    const beforeBytes = localState.lastResult?.before_bytes ?? localState.beforeMeta?.size_bytes ?? null;
    const afterBytes = localState.lastResult?.after_bytes ?? null;
    const savedPct = localState.lastResult?.saved_percent ?? null;

    const savingsLabel =
      savedPct === null
        ? "—"
        : savedPct >= 0
          ? `-${savedPct.toFixed(1)}%`
          : `+${Math.abs(savedPct).toFixed(1)}%`;
    const savingsClass = savedPct === null ? "" : savedPct >= 0 ? "is-success" : "is-warning";

    const inputRows = localState.inputs.length
      ? localState.inputs
          .map((f) => {
            const isSel = f.name === localState.selectedFile;
            return `
              <div class="file-row ${isSel ? "is-selected" : ""}">
                <div class="file-row-info">
                  <span class="file-row-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
                </div>
                <span class="file-row-meta">${formatBytes(f.size_bytes)}</span>
                <button type="button" class="btn btn-sm ${isSel ? "btn-primary" : "btn-secondary"}" data-img-select="${escapeHtml(f.name)}">
                  ${isSel ? "Selected" : "Use"}
                </button>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state">Upload a PNG, JPEG, or WebP image to optimize.</div>`;

    const outputRows = localState.outputs.length
      ? localState.outputs
          .slice()
          .reverse()
          .map((f) => {
            const url = `/api/tools/${encodeURIComponent(tool.name)}/outputs/${encodeURIComponent(f.name)}`;
            return `
              <div class="file-row">
                <div class="file-row-info">
                  <span class="file-row-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
                </div>
                <span class="file-row-meta">${formatBytes(f.size_bytes)}</span>
                <div class="file-row-actions">
                  <a class="btn btn-sm btn-ghost" href="${url}" target="_blank" rel="noopener">Open</a>
                  <a class="btn btn-sm btn-secondary" href="${url}" download="${escapeHtml(f.name)}">Download</a>
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state">No optimized images yet.</div>`;

    const afterUrl = localState.lastResult?.output_filename
      ? `/api/tools/${encodeURIComponent(tool.name)}/outputs/${encodeURIComponent(localState.lastResult.output_filename)}`
      : null;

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
          <span class="runtime-tag">${escapeHtml(tool.runtime || "python")}</span>
          <span class="status status-operational">
            <span class="status-dot" aria-hidden="true"></span>
            <span>Operational</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Original size</span>
          <span class="metric-value">${formatBytes(beforeBytes)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Optimized size</span>
          <span class="metric-value">${formatBytes(afterBytes)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Size reduction</span>
          <span class="metric-value ${savingsClass}">${savingsLabel}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Input & settings</h2>
            <label class="btn btn-sm btn-primary" style="cursor:pointer;">
              Upload image
              <input type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" id="img-upload-input" hidden />
            </label>
          </div>

          <div class="file-list">${inputRows}</div>

          <div class="diff-inputs-grid">
            <div class="field">
              <label class="field-label" for="img-format">Target format</label>
              <select id="img-format" class="select">
                <option value="webp" ${localState.format === "webp" ? "selected" : ""}>WebP</option>
                <option value="jpeg" ${localState.format === "jpeg" ? "selected" : ""}>JPEG</option>
                <option value="png" ${localState.format === "png" ? "selected" : ""}>PNG</option>
                <option value="original" ${localState.format === "original" ? "selected" : ""}>Keep original</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="img-quality">Quality (<span id="img-quality-val">${localState.quality}</span>%)</label>
              <input
                id="img-quality"
                type="range"
                min="10"
                max="100"
                value="${localState.quality}"
                style="width:100%; accent-color: var(--accent); margin-top: 8px;"
              />
            </div>
          </div>

          <div class="diff-inputs-grid">
            <div class="field">
              <label class="field-label" for="img-max-w">Max width (px, optional)</label>
              <input id="img-max-w" type="number" min="1" class="input technical-label" value="${escapeHtml(localState.maxWidth)}" placeholder="auto" />
            </div>
            <div class="field">
              <label class="field-label" for="img-max-h">Max height (px, optional)</label>
              <input id="img-max-h" type="number" min="1" class="input technical-label" value="${escapeHtml(localState.maxHeight)}" placeholder="auto" />
            </div>
          </div>

          ${
            localState.feedback
              ? `<div class="feedback-box ${localState.feedback.ok ? "is-success" : "is-error"}">${escapeHtml(localState.feedback.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <span class="supporting-text muted-text">Aspect ratio preserved automatically</span>
            <button type="button" class="btn btn-primary" id="img-run-btn" ${!localState.selectedFile || localState.isBusy ? "disabled" : ""}>
              ${localState.isBusy ? "Optimizing…" : "Optimize image"}
            </button>
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Before / After comparison</h2>
          </div>

          <div class="img-compare-grid">
            <div class="img-preview-box">
              <div class="row-sm" style="justify-content:space-between;">
                <span class="technical-label">Before</span>
                <span class="file-row-meta">${
                  localState.beforeMeta ? `${localState.beforeMeta.width}×${localState.beforeMeta.height} · ${formatBytes(beforeBytes)}` : "—"
                }</span>
              </div>
              <div class="img-preview-frame">
                ${
                  localState.beforePreviewUrl
                    ? `<img src="${localState.beforePreviewUrl}" alt="Original preview" />`
                    : `<span class="supporting-text muted-text">Preview available on upload</span>`
                }
              </div>
            </div>

            <div class="img-preview-box">
              <div class="row-sm" style="justify-content:space-between;">
                <span class="technical-label">After</span>
                <span class="file-row-meta">${
                  localState.lastResult ? `${localState.lastResult.width}×${localState.lastResult.height} · ${formatBytes(afterBytes)}` : "—"
                }</span>
              </div>
              <div class="img-preview-frame">
                ${
                  afterUrl
                    ? `<img src="${afterUrl}" alt="Optimized preview" />`
                    : `<span class="supporting-text muted-text">Run optimization to preview</span>`
                }
              </div>
            </div>
          </div>

          <div class="field">
            <span class="field-label">Generated outputs</span>
            <div class="file-list">${outputRows}</div>
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    document.getElementById("img-upload-input")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (localState.beforePreviewUrl) URL.revokeObjectURL(localState.beforePreviewUrl);
      localState.beforePreviewUrl = URL.createObjectURL(file);
      localState.isBusy = true;
      localState.feedback = null;
      render();
      try {
        const body = new FormData();
        body.append("file", file);
        const uploaded = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/upload`, {
          method: "POST",
          body,
        });
        await loadLists();
        await selectInputFile(uploaded.name, false);
        localState.feedback = { ok: true, message: `Uploaded ${uploaded.name}` };
      } catch (err) {
        localState.feedback = { ok: false, message: err.message };
      } finally {
        localState.isBusy = false;
        render();
      }
    });

    container.querySelectorAll("[data-img-select]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        localState.beforePreviewUrl = null;
        await selectInputFile(btn.dataset.imgSelect, true);
      });
    });

    document.getElementById("img-format")?.addEventListener("change", (e) => {
      localState.format = e.target.value;
    });

    const qualityEl = document.getElementById("img-quality");
    qualityEl?.addEventListener("input", () => {
      localState.quality = Number(qualityEl.value);
      const valEl = document.getElementById("img-quality-val");
      if (valEl) valEl.textContent = String(localState.quality);
    });

    document.getElementById("img-max-w")?.addEventListener("input", (e) => {
      localState.maxWidth = e.target.value;
    });

    document.getElementById("img-max-h")?.addEventListener("input", (e) => {
      localState.maxHeight = e.target.value;
    });

    document.getElementById("img-run-btn")?.addEventListener("click", async () => {
      if (!localState.selectedFile) return;
      localState.isBusy = true;
      localState.feedback = null;
      render();
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              action: "optimize",
              file: localState.selectedFile,
              format: localState.format,
              quality: String(localState.quality),
              max_width: localState.maxWidth || null,
              max_height: localState.maxHeight || null,
            },
          }),
        });
        localState.feedback = { ok: res.success, message: res.message };
        if (res.success) {
          localState.lastResult = res.metadata;
          await loadLists();
        }
      } catch (err) {
        localState.feedback = { ok: false, message: err.message };
      } finally {
        localState.isBusy = false;
        render();
      }
    });
  }

  loadLists().then(render);
}
