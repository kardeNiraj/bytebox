// Diff & Text Compare — Line-level diff with Side-by-side and Unified views

const SAMPLE_LEFT = `server {
  listen 3000;
  server_name localhost;
  location /api/ {
    proxy_pass http://127.0.0.1:8080/api/;
  }
}`;

const SAMPLE_RIGHT = `server {
  listen 3000;
  server_name bytebox.local;
  gzip on;
  location /api/ {
    proxy_pass http://127.0.0.1:8080/api/;
    client_max_body_size 50m;
  }
}`;

function computeDiff(leftText, rightText) {
  const a = leftText === "" ? [] : leftText.split(/\r?\n/);
  const b = rightText === "" ? [] : rightText.split(/\r?\n/);
  const n = a.length;
  const m = b.length;

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  let leftLn = 1;
  let rightLn = 1;
  let additions = 0;
  let removals = 0;
  let unchanged = 0;

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: "equal", leftLn: leftLn++, rightLn: rightLn++, text: a[i] });
      unchanged++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: "remove", leftLn: leftLn++, rightLn: null, text: a[i] });
      removals++;
      i++;
    } else {
      ops.push({ type: "add", leftLn: null, rightLn: rightLn++, text: b[j] });
      additions++;
      j++;
    }
  }
  while (i < n) {
    ops.push({ type: "remove", leftLn: leftLn++, rightLn: null, text: a[i++] });
    removals++;
  }
  while (j < m) {
    ops.push({ type: "add", leftLn: null, rightLn: rightLn++, text: b[j++] });
    additions++;
  }

  return { ops, additions, removals, unchanged };
}

function toUnifiedText(ops) {
  const lines = ["--- original", "+++ modified"];
  for (const op of ops) {
    const prefix = op.type === "add" ? "+" : op.type === "remove" ? "-" : " ";
    lines.push(`${prefix}${op.text}`);
  }
  return lines.join("\n");
}

export function renderDiffCompare({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    left: SAMPLE_LEFT,
    right: SAMPLE_RIGHT,
    view: "side-by-side", // "side-by-side" | "unified"
    copied: false,
    saveStatus: null,
  };

  function renderDiffBody(diff) {
    if (localState.left === "" && localState.right === "") {
      return `<div class="empty-state">Enter or upload text in both panes to compare.</div>`;
    }

    if (localState.view === "unified") {
      const rows = diff.ops
        .map((op) => {
          const cls = op.type === "add" ? "is-add" : op.type === "remove" ? "is-remove" : "";
          const sign = op.type === "add" ? "+" : op.type === "remove" ? "-" : " ";
          const ln = op.leftLn ?? op.rightLn ?? "";
          return `
            <div class="diff-row ${cls}">
              <span class="diff-ln">${ln}</span>
              <span class="diff-sign">${sign}</span>
              <span class="diff-text">${escapeHtml(op.text)}</span>
            </div>
          `;
        })
        .join("");
      return `<div class="diff-view">${rows}</div>`;
    }

    // Side-by-side: align equal lines and pair consecutive remove/add blocks
    const leftRows = [];
    const rightRows = [];
    let idx = 0;
    while (idx < diff.ops.length) {
      const op = diff.ops[idx];
      if (op.type === "equal") {
        leftRows.push({ cls: "", ln: op.leftLn, sign: " ", text: op.text });
        rightRows.push({ cls: "", ln: op.rightLn, sign: " ", text: op.text });
        idx++;
        continue;
      }

      const removes = [];
      const adds = [];
      while (idx < diff.ops.length && diff.ops[idx].type !== "equal") {
        if (diff.ops[idx].type === "remove") removes.push(diff.ops[idx]);
        else adds.push(diff.ops[idx]);
        idx++;
      }

      const maxLen = Math.max(removes.length, adds.length);
      for (let k = 0; k < maxLen; k++) {
        if (k < removes.length) {
          leftRows.push({ cls: "is-remove", ln: removes[k].leftLn, sign: "-", text: removes[k].text });
        } else {
          leftRows.push({ cls: "is-empty", ln: "", sign: " ", text: "" });
        }

        if (k < adds.length) {
          rightRows.push({ cls: "is-add", ln: adds[k].rightLn, sign: "+", text: adds[k].text });
        } else {
          rightRows.push({ cls: "is-empty", ln: "", sign: " ", text: "" });
        }
      }
    }

    const renderPane = (rows) =>
      rows
        .map(
          (r) => `
            <div class="diff-row ${r.cls}">
              <span class="diff-ln">${r.ln}</span>
              <span class="diff-sign">${r.sign}</span>
              <span class="diff-text">${escapeHtml(r.text)}</span>
            </div>
          `
        )
        .join("");

    return `
      <div class="diff-view">
        <div class="diff-side-grid">
          <div class="diff-pane">${renderPane(leftRows)}</div>
          <div class="diff-pane">${renderPane(rightRows)}</div>
        </div>
      </div>
    `;
  }

  function render() {
    const diff = computeDiff(localState.left, localState.right);
    const isIdentical = diff.additions === 0 && diff.removals === 0;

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
          <span class="status ${isIdentical ? "status-operational" : "status-info"}" id="diff-status">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${isIdentical ? "Identical" : "Changes detected"}</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Additions</span>
          <span class="metric-value is-success" id="diff-add-count">+${diff.additions}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Removals</span>
          <span class="metric-value is-error" id="diff-rem-count">-${diff.removals}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Unchanged</span>
          <span class="metric-value" id="diff-eq-count">${diff.unchanged} lines</span>
        </div>
      </div>

      <div class="diff-inputs-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Original</h2>
            <div class="toolbar-group">
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload
                <input type="file" id="diff-upload-left" hidden />
              </label>
              <button type="button" class="btn btn-sm btn-ghost" id="diff-sample-btn">Sample</button>
            </div>
          </div>
          <textarea
            id="diff-left"
            class="code-editor"
            style="min-height: 200px;"
            spellcheck="false"
            aria-label="Original text"
            placeholder="Paste original text…"
          >${escapeHtml(localState.left)}</textarea>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Modified</h2>
            <div class="toolbar-group">
              <label class="btn btn-sm btn-secondary" style="cursor:pointer;">
                Upload
                <input type="file" id="diff-upload-right" hidden />
              </label>
              <button type="button" class="btn btn-sm btn-ghost" id="diff-swap-btn">Swap</button>
              <button type="button" class="btn btn-sm btn-ghost" id="diff-clear-btn">Clear</button>
            </div>
          </div>
          <textarea
            id="diff-right"
            class="code-editor"
            style="min-height: 200px;"
            spellcheck="false"
            aria-label="Modified text"
            placeholder="Paste modified text…"
          >${escapeHtml(localState.right)}</textarea>
        </section>
      </div>

      <section class="card">
        <div class="toolbar">
          <div class="toolbar-group">
            <h2 class="card-title">Comparison</h2>
            <div class="segmented" role="tablist" aria-label="Diff view">
              <button type="button" role="tab" class="segmented-btn ${localState.view === "side-by-side" ? "is-active" : ""}" data-diff-view="side-by-side">Side-by-side</button>
              <button type="button" role="tab" class="segmented-btn ${localState.view === "unified" ? "is-active" : ""}" data-diff-view="unified">Unified</button>
            </div>
          </div>
        </div>

        <div id="diff-output-body">${renderDiffBody(diff)}</div>

        ${
          localState.saveStatus
            ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
            : ""
        }

        <div class="card-footer">
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm btn-secondary" id="diff-copy-btn">
              ${localState.copied ? "Copied" : "Copy diff"}
            </button>
            <button type="button" class="btn btn-sm btn-secondary" id="diff-download-btn">
              Download .diff
            </button>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="diff-save-btn">
            Save to output
          </button>
        </div>
      </section>
    `;

    bindEvents();
  }

  function updateLiveDiff() {
    const diff = computeDiff(localState.left, localState.right);
    const isIdentical = diff.additions === 0 && diff.removals === 0;

    document.getElementById("diff-add-count").textContent = `+${diff.additions}`;
    document.getElementById("diff-rem-count").textContent = `-${diff.removals}`;
    document.getElementById("diff-eq-count").textContent = `${diff.unchanged} lines`;

    const statusEl = document.getElementById("diff-status");
    statusEl.className = `status ${isIdentical ? "status-operational" : "status-info"}`;
    statusEl.innerHTML = `<span class="status-dot"></span><span>${isIdentical ? "Identical" : "Changes detected"}</span>`;

    document.getElementById("diff-output-body").innerHTML = renderDiffBody(diff);
  }

  function bindEvents() {
    const leftEl = document.getElementById("diff-left");
    const rightEl = document.getElementById("diff-right");

    leftEl?.addEventListener("input", () => {
      localState.left = leftEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      updateLiveDiff();
    });

    rightEl?.addEventListener("input", () => {
      localState.right = rightEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      updateLiveDiff();
    });

    document.getElementById("diff-upload-left")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      localState.left = await f.text();
      render();
    });

    document.getElementById("diff-upload-right")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      localState.right = await f.text();
      render();
    });

    document.getElementById("diff-swap-btn")?.addEventListener("click", () => {
      [localState.left, localState.right] = [localState.right, localState.left];
      render();
    });

    document.getElementById("diff-sample-btn")?.addEventListener("click", () => {
      localState.left = SAMPLE_LEFT;
      localState.right = SAMPLE_RIGHT;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("diff-clear-btn")?.addEventListener("click", () => {
      localState.left = "";
      localState.right = "";
      localState.saveStatus = null;
      render();
    });

    container.querySelectorAll("[data-diff-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.view = btn.dataset.diffView;
        render();
      });
    });

    document.getElementById("diff-copy-btn")?.addEventListener("click", async () => {
      const diff = computeDiff(localState.left, localState.right);
      await navigator.clipboard.writeText(toUnifiedText(diff.ops));
      localState.copied = true;
      render();
    });

    document.getElementById("diff-download-btn")?.addEventListener("click", () => {
      const diff = computeDiff(localState.left, localState.right);
      const blob = new Blob([toUnifiedText(diff.ops)], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "changes.diff";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("diff-save-btn")?.addEventListener("click", async () => {
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ args: { left: localState.left, right: localState.right } }),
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
