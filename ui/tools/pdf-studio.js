// PDF Studio — Merge, split, rotate, reorder, and extract PDF pages with visual organizer

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function renderPdfStudio({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    inputs: [],
    outputs: [],
    pages: [], // [{ uid, file, page, width, height, rotate, selected }]
    splitFile: "",
    splitRanges: "",
    isBusy: false,
    feedback: null,
  };

  let uidCounter = 1;

  async function loadLists() {
    const [inputs, outputs] = await Promise.all([
      apiJson(`/api/tools/${encodeURIComponent(tool.name)}/inputs`),
      apiJson(`/api/tools/${encodeURIComponent(tool.name)}/outputs`),
    ]);
    localState.inputs = inputs;
    localState.outputs = outputs;
    if (!localState.splitFile && inputs.length > 0) {
      localState.splitFile = inputs[0].name;
    }
  }

  async function inspectAndAppendFile(filename) {
    const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ args: { action: "inspect", file: filename } }),
    });
    if (!res.success) {
      localState.feedback = { ok: false, message: res.message };
      return;
    }
    const inspected = res.metadata?.pages || [];
    for (const p of inspected) {
      localState.pages.push({
        uid: uidCounter++,
        file: p.file,
        page: p.page,
        width: p.width,
        height: p.height,
        rotate: p.rotation || 0,
        selected: true,
      });
    }
    if (!localState.splitFile) localState.splitFile = filename;
    localState.feedback = { ok: true, message: res.message };
  }

  function render() {
    const selectedPages = localState.pages.filter((p) => p.selected);
    const loadedFiles = new Set(localState.pages.map((p) => p.file));

    const inputRows = localState.inputs.length
      ? localState.inputs
          .map(
            (f) => `
              <div class="file-row">
                <div class="file-row-info">
                  <span class="file-row-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
                </div>
                <span class="file-row-meta">${formatBytes(f.size_bytes)}</span>
                <button type="button" class="btn btn-sm btn-secondary" data-add-pdf="${escapeHtml(f.name)}">
                  Add pages
                </button>
              </div>
            `
          )
          .join("")
      : `<div class="empty-state">Upload one or more PDF files to begin.</div>`;

    const pageCards = localState.pages.length
      ? localState.pages
          .map(
            (p, idx) => `
              <div class="page-card ${p.selected ? "is-selected" : "is-excluded"}" data-uid="${p.uid}">
                <div class="row-sm" style="justify-content:space-between;">
                  <label class="row-xs" style="cursor:pointer;">
                    <input type="checkbox" class="toggle-input" data-toggle-page="${p.uid}" ${p.selected ? "checked" : ""} />
                    <span class="technical-label">#${idx + 1}</span>
                  </label>
                  <button type="button" class="btn btn-sm btn-ghost" data-remove-page="${p.uid}" title="Remove page">×</button>
                </div>

                <div class="page-thumb-wrap">
                  <div class="page-thumb" style="transform: rotate(${p.rotate}deg);">
                    <span class="page-thumb-num">p.${p.page}</span>
                    ${p.rotate ? `<span class="page-thumb-rot">${p.rotate}°</span>` : ""}
                  </div>
                </div>

                <div class="stack-xs">
                  <span class="file-row-name" style="font-size:var(--text-supporting);" title="${escapeHtml(p.file)}">${escapeHtml(p.file)}</span>
                  <span class="file-row-meta">${p.width}×${p.height}</span>
                </div>

                <div class="row-xs" style="justify-content:space-between;">
                  <div class="row-xs">
                    <button type="button" class="btn btn-sm btn-secondary" data-move-left="${idx}" ${idx === 0 ? "disabled" : ""} title="Move left">←</button>
                    <button type="button" class="btn btn-sm btn-secondary" data-move-right="${idx}" ${idx === localState.pages.length - 1 ? "disabled" : ""} title="Move right">→</button>
                  </div>
                  <button type="button" class="btn btn-sm btn-secondary" data-rotate-page="${p.uid}" title="Rotate 90°">↻ 90°</button>
                </div>
              </div>
            `
          )
          .join("")
      : `<div class="empty-state">No pages in organizer. Upload a PDF or click "Add pages" on an existing file.</div>`;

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
      : `<div class="empty-state">No output PDFs generated yet.</div>`;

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
          <span class="metric-label">Loaded PDFs</span>
          <span class="metric-value">${loadedFiles.size}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Organizer pages</span>
          <span class="metric-value">${localState.pages.length}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Selected for export</span>
          <span class="metric-value is-success">${selectedPages.length}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Source PDFs</h2>
            <label class="btn btn-sm btn-primary" style="cursor:pointer;">
              Upload PDF
              <input type="file" accept=".pdf,application/pdf" id="pdf-upload-input" multiple hidden />
            </label>
          </div>
          <div class="file-list">${inputRows}</div>
        </section>

        <section class="card">
          <h2 class="card-title">Split PDF</h2>
          <div class="field">
            <label class="field-label" for="pdf-split-file">Target PDF</label>
            <select id="pdf-split-file" class="select">
              ${
                localState.inputs.length
                  ? localState.inputs
                      .map(
                        (f) =>
                          `<option value="${escapeHtml(f.name)}" ${localState.splitFile === f.name ? "selected" : ""}>${escapeHtml(f.name)}</option>`
                      )
                      .join("")
                  : `<option value="">No PDFs uploaded</option>`
              }
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="pdf-split-ranges">Page ranges (optional)</label>
            <input
              id="pdf-split-ranges"
              type="text"
              class="input technical-label"
              value="${escapeHtml(localState.splitRanges)}"
              placeholder="e.g. 1-3, 4-6 (blank splits every page)"
            />
          </div>
          <div class="card-footer">
            <span class="supporting-text muted-text">Outputs to <code>output/pdf-studio/</code></span>
            <button type="button" class="btn btn-sm btn-secondary" id="pdf-split-btn" ${!localState.inputs.length || localState.isBusy ? "disabled" : ""}>
              Split PDF
            </button>
          </div>
        </section>
      </div>

      <section class="card">
        <div class="toolbar">
          <div class="stack-xs">
            <h2 class="card-title">Visual page organizer</h2>
            <p class="supporting-text">Reorder, rotate, or uncheck pages to merge/extract into a new PDF.</p>
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm btn-ghost" id="pdf-select-all" ${!localState.pages.length ? "disabled" : ""}>Select all</button>
            <button type="button" class="btn btn-sm btn-ghost" id="pdf-select-none" ${!localState.pages.length ? "disabled" : ""}>Select none</button>
            <button type="button" class="btn btn-sm btn-ghost" id="pdf-rotate-all" ${!localState.pages.length ? "disabled" : ""}>Rotate all 90°</button>
            <button type="button" class="btn btn-sm btn-ghost" id="pdf-clear-pages" ${!localState.pages.length ? "disabled" : ""}>Clear</button>
            <button type="button" class="btn btn-sm btn-primary" id="pdf-export-btn" ${!selectedPages.length || localState.isBusy ? "disabled" : ""}>
              ${localState.isBusy ? "Processing…" : `Export PDF (${selectedPages.length} pages)`}
            </button>
          </div>
        </div>

        ${
          localState.feedback
            ? `<div class="feedback-box ${localState.feedback.ok ? "is-success" : "is-error"}">${escapeHtml(localState.feedback.message)}</div>`
            : ""
        }

        <div class="page-grid">${pageCards}</div>
      </section>

      <section class="card">
        <div class="toolbar">
          <h2 class="card-title">Generated PDFs</h2>
        </div>
        <div class="file-list">${outputRows}</div>
      </section>
    `;

    bindEvents();
  }

  function bindEvents() {
    document.getElementById("pdf-upload-input")?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      localState.isBusy = true;
      localState.feedback = null;
      render();
      try {
        for (const file of files) {
          const body = new FormData();
          body.append("file", file);
          const uploaded = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/upload`, {
            method: "POST",
            body,
          });
          await inspectAndAppendFile(uploaded.name);
        }
        await loadLists();
      } catch (err) {
        localState.feedback = { ok: false, message: err.message };
      } finally {
        localState.isBusy = false;
        render();
      }
    });

    container.querySelectorAll("[data-add-pdf]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        localState.isBusy = true;
        render();
        try {
          await inspectAndAppendFile(btn.dataset.addPdf);
        } finally {
          localState.isBusy = false;
          render();
        }
      });
    });

    container.querySelectorAll("[data-toggle-page]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const uid = Number(cb.dataset.togglePage);
        const page = localState.pages.find((p) => p.uid === uid);
        if (page) page.selected = cb.checked;
        render();
      });
    });

    container.querySelectorAll("[data-rotate-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = Number(btn.dataset.rotatePage);
        const page = localState.pages.find((p) => p.uid === uid);
        if (page) page.rotate = (page.rotate + 90) % 360;
        render();
      });
    });

    container.querySelectorAll("[data-move-left]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.moveLeft);
        if (idx > 0) {
          [localState.pages[idx - 1], localState.pages[idx]] = [localState.pages[idx], localState.pages[idx - 1]];
          render();
        }
      });
    });

    container.querySelectorAll("[data-move-right]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.moveRight);
        if (idx < localState.pages.length - 1) {
          [localState.pages[idx + 1], localState.pages[idx]] = [localState.pages[idx], localState.pages[idx + 1]];
          render();
        }
      });
    });

    container.querySelectorAll("[data-remove-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = Number(btn.dataset.removePage);
        localState.pages = localState.pages.filter((p) => p.uid !== uid);
        render();
      });
    });

    document.getElementById("pdf-select-all")?.addEventListener("click", () => {
      localState.pages.forEach((p) => (p.selected = true));
      render();
    });

    document.getElementById("pdf-select-none")?.addEventListener("click", () => {
      localState.pages.forEach((p) => (p.selected = false));
      render();
    });

    document.getElementById("pdf-rotate-all")?.addEventListener("click", () => {
      localState.pages.forEach((p) => (p.rotate = (p.rotate + 90) % 360));
      render();
    });

    document.getElementById("pdf-clear-pages")?.addEventListener("click", () => {
      localState.pages = [];
      localState.feedback = null;
      render();
    });

    document.getElementById("pdf-split-file")?.addEventListener("change", (e) => {
      localState.splitFile = e.target.value;
    });

    document.getElementById("pdf-split-ranges")?.addEventListener("input", (e) => {
      localState.splitRanges = e.target.value;
    });

    document.getElementById("pdf-split-btn")?.addEventListener("click", async () => {
      if (!localState.splitFile) return;
      localState.isBusy = true;
      localState.feedback = null;
      render();
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              action: "split",
              file: localState.splitFile,
              ranges: localState.splitRanges,
            },
          }),
        });
        localState.feedback = { ok: res.success, message: res.message };
        await loadLists();
      } catch (err) {
        localState.feedback = { ok: false, message: err.message };
      } finally {
        localState.isBusy = false;
        render();
      }
    });

    document.getElementById("pdf-export-btn")?.addEventListener("click", async () => {
      const selected = localState.pages
        .filter((p) => p.selected)
        .map((p) => ({ file: p.file, page: p.page, rotate: p.rotate }));
      if (!selected.length) return;

      localState.isBusy = true;
      localState.feedback = null;
      render();
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              action: "organize",
              pages: JSON.stringify(selected),
            },
          }),
        });
        localState.feedback = { ok: res.success, message: res.message };
        await loadLists();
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
