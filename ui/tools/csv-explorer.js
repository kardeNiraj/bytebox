// CSV Explorer — Import CSV, inspect rows, filter columns, sort data, and export modified CSV

const SAMPLE_CSV = `Destination,Nights,Budget_INR,Category,Season
Hanoi,4,36000,Culture,Dry
Ninh Binh,2,16000,Countryside,Dry
Phu Quoc,3,39000,Beach Resort,Dry
Hanoi Buffer,1,8000,Transit,Dry`;

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = 0;
  for (const ch of candidates) {
    const count = firstLine.split(ch).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = ch;
    }
  }
  return best;
}

function parseCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop trailing completely empty row
  while (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === "") {
    rows.pop();
  }

  if (!rows.length) return { headers: [], data: [] };
  const headers = rows[0].map((h, i) => h || `Column ${i + 1}`);
  const data = rows.slice(1).map((r) => headers.map((_, idx) => r[idx] ?? ""));
  return { headers, data };
}

function serializeCsv(headers, rows, delimiter) {
  const esc = (val) => {
    const s = String(val ?? "");
    if (s.includes('"') || s.includes("\n") || s.includes("\r") || s.includes(delimiter)) {
      return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
  };
  const lines = [headers.map(esc).join(delimiter)];
  for (const r of rows) {
    lines.push(r.map(esc).join(delimiter));
  }
  return lines.join("\n");
}

export function renderCsvExplorer({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    sourceName: "sample.csv",
    raw: SAMPLE_CSV,
    delimiter: ",",
    visibleCols: new Set(),
    filterQuery: "",
    sortCol: null,
    sortDir: "asc", // "asc" | "desc"
    page: 0,
    pageSize: 150,
    showRaw: false,
    copied: false,
    saveStatus: null,
  };

  function initColumns(headers) {
    localState.visibleCols = new Set(headers.map((_, i) => i));
  }

  const initialParsed = parseCsv(localState.raw, localState.delimiter);
  initColumns(initialParsed.headers);

  function getProcessed() {
    const { headers, data } = parseCsv(localState.raw, localState.delimiter);
    const activeCols = headers
      .map((h, idx) => ({ name: h, idx }))
      .filter((c) => localState.visibleCols.has(c.idx));

    const q = localState.filterQuery.trim().toLowerCase();
    let filtered = q
      ? data.filter((row) =>
          activeCols.some((c) => String(row[c.idx] ?? "").toLowerCase().includes(q))
        )
      : data.slice();

    if (localState.sortCol !== null && localState.sortCol < headers.length) {
      const col = localState.sortCol;
      const mult = localState.sortDir === "asc" ? 1 : -1;
      filtered.sort((a, b) => {
        const av = a[col] ?? "";
        const bv = b[col] ?? "";
        const an = Number(av);
        const bn = Number(bv);
        if (av !== "" && bv !== "" && Number.isFinite(an) && Number.isFinite(bn)) {
          return (an - bn) * mult;
        }
        return av.localeCompare(bv) * mult;
      });
    }

    return { headers, totalRows: data.length, activeCols, filtered };
  }

  function render() {
    const { headers, totalRows, activeCols, filtered } = getProcessed();
    const totalPages = Math.max(1, Math.ceil(filtered.length / localState.pageSize));
    if (localState.page >= totalPages) localState.page = totalPages - 1;
    const startIdx = localState.page * localState.pageSize;
    const pageRows = filtered.slice(startIdx, startIdx + localState.pageSize);

    const delimLabel =
      localState.delimiter === "\t"
        ? "TAB"
        : localState.delimiter === ","
          ? "Comma (,)"
          : localState.delimiter === ";"
            ? "Semicolon (;)"
            : "Pipe (|)";

    const colChips = headers
      .map(
        (h, idx) => `
          <button
            type="button"
            class="flag-chip ${localState.visibleCols.has(idx) ? "is-active" : ""}"
            data-col-toggle="${idx}"
          >${escapeHtml(h)}</button>
        `
      )
      .join("");

    const tableHtml = !headers.length
      ? `<div class="empty-state">Import a CSV file or paste CSV data to inspect it.</div>`
      : !activeCols.length
        ? `<div class="empty-state">Select at least one column above.</div>`
        : `
          <div class="csv-table-wrap">
            <table class="csv-table">
              <thead>
                <tr>
                  <th style="width:48px; color:var(--text-muted); cursor:default;">#</th>
                  ${activeCols
                    .map((c) => {
                      const sortArrow =
                        localState.sortCol === c.idx
                          ? `<span class="csv-sort-ind">${localState.sortDir === "asc" ? "▲" : "▼"}</span>`
                          : "";
                      return `<th data-sort-col="${c.idx}">${escapeHtml(c.name)}${sortArrow}</th>`;
                    })
                    .join("")}
                </tr>
              </thead>
              <tbody>
                ${
                  pageRows.length
                    ? pageRows
                        .map(
                          (row, rIdx) => `
                            <tr>
                              <td class="muted-text" style="font-family:var(--font-mono);">${startIdx + rIdx + 1}</td>
                              ${activeCols
                                .map((c) => `<td title="${escapeHtml(row[c.idx] ?? "")}">${escapeHtml(row[c.idx] ?? "")}</td>`)
                                .join("")}
                            </tr>
                          `
                        )
                        .join("")
                    : `<tr><td colspan="${activeCols.length + 1}" class="muted-text" style="text-align:center; padding:var(--space-xl);">No matching rows.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        `;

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
          <span class="status status-operational">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${escapeHtml(localState.sourceName)}</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Rows (filtered / total)</span>
          <span class="metric-value">${filtered.length} / ${totalRows}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Columns (visible / total)</span>
          <span class="metric-value">${activeCols.length} / ${headers.length}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Delimiter</span>
          <span class="metric-value">${delimLabel}</span>
        </div>
      </div>

      <section class="card">
        <div class="toolbar">
          <div class="toolbar-group" style="flex:1; min-width:220px;">
            <input
              id="csv-filter"
              type="text"
              class="input"
              style="max-width:300px;"
              value="${escapeHtml(localState.filterQuery)}"
              placeholder="Filter rows…"
              aria-label="Filter CSV rows"
            />
            <select id="csv-delim" class="select" style="width:140px;" aria-label="Delimiter">
              <option value="," ${localState.delimiter === "," ? "selected" : ""}>Comma (,)</option>
              <option value=";" ${localState.delimiter === ";" ? "selected" : ""}>Semicolon (;)</option>
              <option value="\t" ${localState.delimiter === "\t" ? "selected" : ""}>Tab (\\t)</option>
              <option value="|" ${localState.delimiter === "|" ? "selected" : ""}>Pipe (|)</option>
            </select>
          </div>
          <div class="toolbar-group">
            <label class="btn btn-sm btn-primary" style="cursor:pointer;">
              Import CSV
              <input type="file" accept=".csv,.tsv,text/csv,text/plain" id="csv-upload" hidden />
            </label>
            <button type="button" class="btn btn-sm btn-secondary" id="csv-raw-toggle">
              ${localState.showRaw ? "Hide raw" : "Edit raw"}
            </button>
            <button type="button" class="btn btn-sm btn-ghost" id="csv-sample-btn">Sample</button>
            <button type="button" class="btn btn-sm btn-ghost" id="csv-clear-btn">Clear</button>
          </div>
        </div>

        ${
          localState.showRaw
            ? `<textarea id="csv-raw-input" class="code-editor" style="min-height:140px;" spellcheck="false">${escapeHtml(localState.raw)}</textarea>`
            : ""
        }

        ${
          headers.length
            ? `<div class="field">
                <span class="field-label">Visible columns</span>
                <div class="toolbar-group">${colChips}</div>
               </div>`
            : ""
        }

        <div id="csv-table-region">${tableHtml}</div>

        ${
          totalPages > 1
            ? `<div class="toolbar">
                <span class="supporting-text">Page ${localState.page + 1} of ${totalPages}</span>
                <div class="toolbar-group">
                  <button type="button" class="btn btn-sm btn-secondary" id="csv-prev" ${localState.page === 0 ? "disabled" : ""}>Prev</button>
                  <button type="button" class="btn btn-sm btn-secondary" id="csv-next" ${localState.page >= totalPages - 1 ? "disabled" : ""}>Next</button>
                </div>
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
            <button type="button" class="btn btn-sm btn-secondary" id="csv-copy-btn" ${!activeCols.length ? "disabled" : ""}>
              ${localState.copied ? "Copied" : "Copy modified CSV"}
            </button>
            <button type="button" class="btn btn-sm btn-secondary" id="csv-download-btn" ${!activeCols.length ? "disabled" : ""}>
              Download .csv
            </button>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="csv-save-btn" ${!activeCols.length ? "disabled" : ""}>
            Save to output
          </button>
        </div>
      </section>
    `;

    bindEvents(activeCols, filtered);
  }

  function buildExportCsv(activeCols, filtered) {
    const outHeaders = activeCols.map((c) => c.name);
    const outRows = filtered.map((r) => activeCols.map((c) => r[c.idx] ?? ""));
    return serializeCsv(outHeaders, outRows, localState.delimiter);
  }

  function bindEvents(activeCols, filtered) {
    const filterEl = document.getElementById("csv-filter");
    filterEl?.addEventListener("input", () => {
      localState.filterQuery = filterEl.value;
      localState.page = 0;
      render();
      const restored = document.getElementById("csv-filter");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById("csv-delim")?.addEventListener("change", (e) => {
      localState.delimiter = e.target.value;
      const parsed = parseCsv(localState.raw, localState.delimiter);
      initColumns(parsed.headers);
      localState.sortCol = null;
      localState.page = 0;
      render();
    });

    document.getElementById("csv-upload")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      localState.sourceName = f.name;
      localState.raw = await f.text();
      localState.delimiter = detectDelimiter(localState.raw);
      const parsed = parseCsv(localState.raw, localState.delimiter);
      initColumns(parsed.headers);
      localState.sortCol = null;
      localState.filterQuery = "";
      localState.page = 0;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("csv-raw-toggle")?.addEventListener("click", () => {
      localState.showRaw = !localState.showRaw;
      render();
    });

    document.getElementById("csv-raw-input")?.addEventListener("input", (e) => {
      localState.raw = e.target.value;
      localState.sourceName = "custom.csv";
      const parsed = parseCsv(localState.raw, localState.delimiter);
      initColumns(parsed.headers);
      render();
      const restored = document.getElementById("csv-raw-input");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById("csv-sample-btn")?.addEventListener("click", () => {
      localState.sourceName = "sample.csv";
      localState.raw = SAMPLE_CSV;
      localState.delimiter = ",";
      initColumns(parseCsv(localState.raw, ",").headers);
      localState.sortCol = null;
      localState.filterQuery = "";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("csv-clear-btn")?.addEventListener("click", () => {
      localState.sourceName = "empty.csv";
      localState.raw = "";
      localState.visibleCols = new Set();
      localState.sortCol = null;
      localState.filterQuery = "";
      localState.saveStatus = null;
      render();
    });

    container.querySelectorAll("[data-col-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.colToggle);
        if (localState.visibleCols.has(idx)) {
          localState.visibleCols.delete(idx);
        } else {
          localState.visibleCols.add(idx);
        }
        render();
      });
    });

    container.querySelectorAll("[data-sort-col]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = Number(th.dataset.sortCol);
        if (localState.sortCol === col) {
          if (localState.sortDir === "asc") localState.sortDir = "desc";
          else localState.sortCol = null;
        } else {
          localState.sortCol = col;
          localState.sortDir = "asc";
        }
        render();
      });
    });

    document.getElementById("csv-prev")?.addEventListener("click", () => {
      if (localState.page > 0) {
        localState.page--;
        render();
      }
    });

    document.getElementById("csv-next")?.addEventListener("click", () => {
      localState.page++;
      render();
    });

    document.getElementById("csv-copy-btn")?.addEventListener("click", async () => {
      if (!activeCols.length) return;
      await navigator.clipboard.writeText(buildExportCsv(activeCols, filtered));
      localState.copied = true;
      render();
    });

    document.getElementById("csv-download-btn")?.addEventListener("click", () => {
      if (!activeCols.length) return;
      const csvText = buildExportCsv(activeCols, filtered);
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = localState.sourceName.replace(/\.csv$/i, "") + "_modified.csv";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("csv-save-btn")?.addEventListener("click", async () => {
      if (!activeCols.length) return;
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              source: localState.sourceName,
              csv: buildExportCsv(activeCols, filtered),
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
