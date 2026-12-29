// Regex Playground — Live pattern testing, match highlighting, capture groups, and replacement preview

const SAMPLE_PATTERN = String.raw`(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})`;
const SAMPLE_FLAGS = "gm";
const SAMPLE_TEXT = `Departure: 2027-11-12
Return: 2027-11-22
Buffer night: 2027-11-21`;
const SAMPLE_REPLACEMENT = "$<day>/$<month>/$<year>";

function evaluateRegex(pattern, flags, text, replacement) {
  if (!pattern) {
    return { empty: true, valid: false, error: null, matches: [], highlighted: "", replaced: text };
  }

  let regex;
  try {
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return { empty: false, valid: false, error: err.message, matches: [], highlighted: "", replaced: text };
  }

  const matches = [];
  if (flags.includes("g")) {
    let m;
    while ((m = regex.exec(text)) !== null) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        match: m[0],
        groups: m.slice(1),
        namedGroups: m.groups || null,
      });
      if (m[0].length === 0) {
        regex.lastIndex++;
      }
      if (matches.length >= 500) break;
    }
  } else {
    const m = regex.exec(text);
    if (m) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        match: m[0],
        groups: m.slice(1),
        namedGroups: m.groups || null,
      });
    }
  }

  let replaced = text;
  try {
    replaced = text.replace(new RegExp(pattern, flags), replacement);
  } catch {
    replaced = text;
  }

  return { empty: false, valid: true, error: null, matches, replaced };
}

function buildHighlightedHtml(text, matches, escapeHtml) {
  if (!text) return `<span class="muted-text">Enter test text above…</span>`;
  if (!matches.length) return escapeHtml(text);

  let out = "";
  let cursor = 0;
  matches.forEach((m, idx) => {
    if (m.index > cursor) {
      out += escapeHtml(text.slice(cursor, m.index));
    }
    const alt = idx % 2 === 1 ? "is-alt" : "";
    const slice = text.slice(m.index, m.end);
    out += `<mark class="regex-mark ${alt}">${escapeHtml(slice || "∅")}</mark>`;
    cursor = Math.max(cursor, m.end);
  });
  if (cursor < text.length) {
    out += escapeHtml(text.slice(cursor));
  }
  return out;
}

export function renderRegexPlayground({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    pattern: SAMPLE_PATTERN,
    flags: SAMPLE_FLAGS,
    text: SAMPLE_TEXT,
    replacement: SAMPLE_REPLACEMENT,
    view: "matches", // "matches" | "replace"
    copied: false,
    saveStatus: null,
  };

  const ALL_FLAGS = [
    ["g", "Global"],
    ["i", "Case-insensitive"],
    ["m", "Multiline"],
    ["s", "DotAll"],
  ];

  function renderRightBody(evalRes) {
    if (!evalRes.valid) {
      return `<div class="empty-state">${
        evalRes.empty ? "Enter a regex pattern above." : escapeHtml(evalRes.error)
      }</div>`;
    }

    if (localState.view === "replace") {
      return `<pre class="code-output" id="regex-replaced">${escapeHtml(evalRes.replaced)}</pre>`;
    }

    if (!evalRes.matches.length) {
      return `<div class="empty-state">No matches found for this pattern.</div>`;
    }

    const rows = evalRes.matches
      .map((m, idx) => {
        const groupBadges = m.groups
          .map(
            (g, gIdx) =>
              `<span class="runtime-tag">$${gIdx + 1}: ${escapeHtml(g ?? "undefined")}</span>`
          )
          .join(" ");
        const namedBadges = m.namedGroups
          ? Object.entries(m.namedGroups)
              .map(([k, v]) => `<span class="runtime-tag">${escapeHtml(k)}: ${escapeHtml(v ?? "")}</span>`)
              .join(" ")
          : "";
        return `
          <div class="file-row" style="flex-direction:column; align-items:stretch; gap:var(--space-xs);">
            <div class="row-sm" style="justify-content:space-between;">
              <span class="technical-label" style="color:var(--accent);">Match #${idx + 1}</span>
              <span class="file-row-meta">[${m.index}..${m.end}]</span>
            </div>
            <div class="technical-label" style="color:var(--text-primary); word-break:break-all;">${escapeHtml(m.match)}</div>
            ${groupBadges || namedBadges ? `<div class="toolbar-group">${namedBadges || groupBadges}</div>` : ""}
          </div>
        `;
      })
      .join("");

    return `<div class="file-list" style="max-height: 360px; overflow: auto;">${rows}</div>`;
  }

  function render() {
    const evalRes = evaluateRegex(localState.pattern, localState.flags, localState.text, localState.replacement);
    const groupCount = evalRes.matches[0]?.groups?.length ?? 0;

    const statusBadge = evalRes.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : evalRes.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid pattern</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid regex</span></span>`;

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
          <span id="regex-status">${statusBadge}</span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Matches</span>
          <span class="metric-value" id="regex-match-count">${evalRes.matches.length}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Capture groups</span>
          <span class="metric-value" id="regex-group-count">${groupCount}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Pattern status</span>
          <span class="metric-value ${evalRes.valid ? "is-success" : evalRes.empty ? "" : "is-error"}" id="regex-valid-metric">
            ${evalRes.empty ? "Empty" : evalRes.valid ? "Valid" : "Error"}
          </span>
        </div>
      </div>

      <section class="card">
        <div class="toolbar">
          <h2 class="card-title">Pattern & replacement</h2>
          <div class="toolbar-group">
            ${ALL_FLAGS.map(
              ([f, title]) => `
                <button
                  type="button"
                  class="flag-chip ${localState.flags.includes(f) ? "is-active" : ""}"
                  data-flag="${f}"
                  title="${title}"
                >${f}</button>
              `
            ).join("")}
            <button type="button" class="btn btn-sm btn-ghost" id="regex-sample-btn">Sample</button>
            <button type="button" class="btn btn-sm btn-ghost" id="regex-clear-btn">Clear</button>
          </div>
        </div>

        <div class="diff-inputs-grid">
          <div class="field">
            <label class="field-label" for="regex-pattern">Regular expression</label>
            <input
              id="regex-pattern"
              type="text"
              class="input technical-label ${!evalRes.empty && !evalRes.valid ? "is-error" : ""}"
              value="${escapeHtml(localState.pattern)}"
              placeholder="e.g. (\\d{4})-(\\d{2})-(\\d{2})"
              spellcheck="false"
            />
          </div>
          <div class="field">
            <label class="field-label" for="regex-replacement">Replacement template</label>
            <input
              id="regex-replacement"
              type="text"
              class="input technical-label"
              value="${escapeHtml(localState.replacement)}"
              placeholder="e.g. $1/$2/$3 or $<name>"
              spellcheck="false"
            />
          </div>
        </div>

        <div id="regex-error-box" class="feedback-box is-error" style="display:${!evalRes.empty && !evalRes.valid ? "flex" : "none"};">
          ${!evalRes.empty && !evalRes.valid ? escapeHtml(evalRes.error) : ""}
        </div>
      </section>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Test string</h2>
          </div>
          <textarea
            id="regex-text"
            class="code-editor"
            style="min-height: 150px;"
            spellcheck="false"
            aria-label="Test string"
            placeholder="Enter text to test against…"
          >${escapeHtml(localState.text)}</textarea>

          <div class="field">
            <span class="field-label">Highlighted matches</span>
            <div id="regex-highlight" class="regex-highlight-box">${buildHighlightedHtml(localState.text, evalRes.matches, escapeHtml)}</div>
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <div class="toolbar-group">
              <h2 class="card-title">Results</h2>
              <div class="segmented" role="tablist" aria-label="Result view">
                <button type="button" role="tab" class="segmented-btn ${localState.view === "matches" ? "is-active" : ""}" data-regex-view="matches">Matches & Groups</button>
                <button type="button" role="tab" class="segmented-btn ${localState.view === "replace" ? "is-active" : ""}" data-regex-view="replace">Replacement Preview</button>
              </div>
            </div>
          </div>

          <div id="regex-right-body">${renderRightBody(evalRes)}</div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <button type="button" class="btn btn-sm btn-secondary" id="regex-copy-btn" ${!evalRes.valid ? "disabled" : ""}>
              ${localState.copied ? "Copied" : "Copy replaced"}
            </button>
            <button type="button" class="btn btn-sm btn-primary" id="regex-save-btn" ${!evalRes.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function refreshLive() {
    const evalRes = evaluateRegex(localState.pattern, localState.flags, localState.text, localState.replacement);
    const groupCount = evalRes.matches[0]?.groups?.length ?? 0;

    document.getElementById("regex-match-count").textContent = String(evalRes.matches.length);
    document.getElementById("regex-group-count").textContent = String(groupCount);

    const validMetric = document.getElementById("regex-valid-metric");
    validMetric.textContent = evalRes.empty ? "Empty" : evalRes.valid ? "Valid" : "Error";
    validMetric.className = `metric-value ${evalRes.valid ? "is-success" : evalRes.empty ? "" : "is-error"}`;

    const statusWrap = document.getElementById("regex-status");
    statusWrap.innerHTML = evalRes.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : evalRes.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid pattern</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid regex</span></span>`;

    const patternEl = document.getElementById("regex-pattern");
    patternEl.classList.toggle("is-error", !evalRes.empty && !evalRes.valid);

    const errBox = document.getElementById("regex-error-box");
    errBox.style.display = !evalRes.empty && !evalRes.valid ? "flex" : "none";
    errBox.textContent = !evalRes.empty && !evalRes.valid ? evalRes.error : "";

    document.getElementById("regex-highlight").innerHTML = buildHighlightedHtml(localState.text, evalRes.matches, escapeHtml);
    document.getElementById("regex-right-body").innerHTML = renderRightBody(evalRes);
    document.getElementById("regex-copy-btn").disabled = !evalRes.valid;
    document.getElementById("regex-save-btn").disabled = !evalRes.valid;
  }

  function bindEvents() {
    const patternEl = document.getElementById("regex-pattern");
    const replEl = document.getElementById("regex-replacement");
    const textEl = document.getElementById("regex-text");

    patternEl?.addEventListener("input", () => {
      localState.pattern = patternEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      refreshLive();
    });

    replEl?.addEventListener("input", () => {
      localState.replacement = replEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      refreshLive();
    });

    textEl?.addEventListener("input", () => {
      localState.text = textEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      refreshLive();
    });

    container.querySelectorAll("[data-flag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const f = btn.dataset.flag;
        localState.flags = localState.flags.includes(f)
          ? localState.flags.replaceAll(f, "")
          : localState.flags + f;
        render();
      });
    });

    container.querySelectorAll("[data-regex-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.view = btn.dataset.regexView;
        render();
      });
    });

    document.getElementById("regex-sample-btn")?.addEventListener("click", () => {
      localState.pattern = SAMPLE_PATTERN;
      localState.flags = SAMPLE_FLAGS;
      localState.text = SAMPLE_TEXT;
      localState.replacement = SAMPLE_REPLACEMENT;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("regex-clear-btn")?.addEventListener("click", () => {
      localState.pattern = "";
      localState.text = "";
      localState.replacement = "";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("regex-copy-btn")?.addEventListener("click", async () => {
      const evalRes = evaluateRegex(localState.pattern, localState.flags, localState.text, localState.replacement);
      if (!evalRes.valid) return;
      await navigator.clipboard.writeText(evalRes.replaced);
      localState.copied = true;
      render();
    });

    document.getElementById("regex-save-btn")?.addEventListener("click", async () => {
      const evalRes = evaluateRegex(localState.pattern, localState.flags, localState.text, localState.replacement);
      if (!evalRes.valid) return;
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              pattern: localState.pattern,
              flags: localState.flags,
              text: localState.text,
              replacement: localState.replacement,
              matches: evalRes.matches,
              replaced: evalRes.replaced,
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
