// Cron Builder — Visual 5-field cron schedule editor, human description, and next run calculator

const PRESETS = [
  { label: "Every minute", expr: "* * * * *" },
  { label: "Every 5 min", expr: "*/5 * * * *" },
  { label: "Hourly", expr: "0 * * * *" },
  { label: "Daily 09:00", expr: "0 9 * * *" },
  { label: "Weekdays 09:00", expr: "0 9 * * 1-5" },
  { label: "Weekly Mon", expr: "0 9 * * 1" },
  { label: "Monthly 1st", expr: "0 0 1 * *" },
];

const DOW_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseCronField(token, min, max, isDow = false) {
  const values = new Set();
  for (const part of token.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) throw new Error("Empty cron segment");

    const [rangePart, stepPart] = trimmed.split("/");
    const step = stepPart !== undefined ? Number(stepPart) : 1;
    if (!Number.isInteger(step) || step < 1) {
      throw new Error(`Invalid step '${stepPart}'`);
    }

    let start = min;
    let end = max;
    if (rangePart !== "*") {
      if (rangePart.includes("-")) {
        const [a, b] = rangePart.split("-");
        start = Number(a);
        end = Number(b);
      } else {
        start = Number(rangePart);
        end = stepPart !== undefined ? max : start;
      }
    }

    if (!Number.isInteger(start) || !Number.isInteger(end) || start < min || end > max || start > end) {
      throw new Error(`Value out of range [${min}..${max}] in '${trimmed}'`);
    }

    for (let v = start; v <= end; v += step) {
      values.add(isDow && v === 7 ? 0 : v);
    }
  }
  return values;
}

function describeCron(fields, parsed) {
  const [minF, hourF, domF, monthF, dowF] = fields;
  const parts = [];

  if (minF === "*" && hourF === "*") {
    parts.push("Every minute");
  } else if (minF.startsWith("*/") && hourF === "*") {
    parts.push(`Every ${minF.slice(2)} minutes`);
  } else if (hourF === "*") {
    parts.push(`At minute ${minF} past every hour`);
  } else if (/^\d+$/.test(minF) && /^\d+$/.test(hourF)) {
    parts.push(`At ${hourF.padStart(2, "0")}:${minF.padStart(2, "0")}`);
  } else {
    parts.push(`At minute ${minF}, hour ${hourF}`);
  }

  if (domF !== "*") {
    parts.push(`on day ${domF} of the month`);
  }
  if (monthF !== "*") {
    const months = Array.from(parsed.months)
      .sort((a, b) => a - b)
      .map((m) => MONTH_NAMES[m] || m)
      .join(", ");
    parts.push(`in ${months}`);
  }
  if (dowF !== "*") {
    if (dowF === "1-5") parts.push("Monday through Friday");
    else if (dowF === "0,6" || dowF === "6,0") parts.push("on weekends");
    else {
      const dows = Array.from(parsed.dows)
        .sort((a, b) => a - b)
        .map((d) => DOW_NAMES[d] ?? d)
        .join(", ");
      parts.push(`on ${dows}`);
    }
  }

  return parts.join(" ");
}

function computeNextRuns(parsed, count = 5) {
  const runs = [];
  const cursor = new Date();
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  // Scan up to ~1 year of minutes (525,960 iterations max, fast in JS)
  const limit = 525960;
  for (let i = 0; i < limit && runs.length < count; i++) {
    const m = cursor.getMinutes();
    const h = cursor.getHours();
    const dom = cursor.getDate();
    const mon = cursor.getMonth() + 1;
    const dow = cursor.getDay();

    if (
      parsed.mins.has(m) &&
      parsed.hours.has(h) &&
      parsed.doms.has(dom) &&
      parsed.months.has(mon) &&
      parsed.dows.has(dow)
    ) {
      runs.push(new Date(cursor.getTime()));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return runs;
}

function evaluateCron(expr) {
  const fields = expr.trim().split(/\s+/).filter(Boolean);
  if (fields.length !== 5) {
    return { valid: false, error: `Expected 5 fields, got ${fields.length}.`, fields };
  }
  try {
    const parsed = {
      mins: parseCronField(fields[0], 0, 59),
      hours: parseCronField(fields[1], 0, 23),
      doms: parseCronField(fields[2], 1, 31),
      months: parseCronField(fields[3], 1, 12),
      dows: parseCronField(fields[4], 0, 7, true),
    };
    const description = describeCron(fields, parsed);
    const nextRuns = computeNextRuns(parsed, 5);
    return { valid: true, fields, parsed, description, nextRuns, error: null };
  } catch (err) {
    return { valid: false, error: err.message, fields };
  }
}

export function renderCronBuilder({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    expression: "0 9 * * 1-5",
    copied: false,
    saveStatus: null,
  };

  function render() {
    const res = evaluateCron(localState.expression);
    const fields = res.fields.length === 5 ? res.fields : ["*", "*", "*", "*", "*"];
    const nextIso = res.valid && res.nextRuns.length ? res.nextRuns[0].toLocaleString() : "—";

    const fieldDefs = [
      { label: "Minute (0–59)", val: fields[0] },
      { label: "Hour (0–23)", val: fields[1] },
      { label: "Day of month (1–31)", val: fields[2] },
      { label: "Month (1–12)", val: fields[3] },
      { label: "Day of week (0–6)", val: fields[4] },
    ];

    const runsHtml = res.valid
      ? res.nextRuns.length
        ? res.nextRuns
            .map(
              (d, idx) => `
                <div class="file-row">
                  <span class="technical-label" style="color:var(--accent);">#${idx + 1}</span>
                  <span class="technical-label" style="color:var(--text-primary);">${escapeHtml(d.toLocaleString())}</span>
                  <span class="file-row-meta">${escapeHtml(d.toISOString())}</span>
                </div>
              `
            )
            .join("")
        : `<div class="empty-state">No matching runs found within the next year.</div>`
      : `<div class="empty-state">${escapeHtml(res.error)}</div>`;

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
          <span class="status ${res.valid ? "status-operational" : "status-error"}">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${res.valid ? "Valid cron" : "Invalid"}</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Expression</span>
          <span class="metric-value">${escapeHtml(localState.expression.trim() || "—")}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Status</span>
          <span class="metric-value ${res.valid ? "is-success" : "is-error"}">${res.valid ? "Valid" : "Error"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Next run</span>
          <span class="metric-value" style="font-size:var(--text-body);">${escapeHtml(nextIso)}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Schedule builder</h2>
          </div>

          <div class="field">
            <label class="field-label" for="cron-expr">Cron expression (5 fields)</label>
            <input
              id="cron-expr"
              type="text"
              class="input technical-label ${res.valid ? "" : "is-error"}"
              value="${escapeHtml(localState.expression)}"
              spellcheck="false"
            />
            ${res.valid ? "" : `<span class="field-error">${escapeHtml(res.error)}</span>`}
          </div>

          <div class="field">
            <span class="field-label">Presets</span>
            <div class="toolbar-group">
              ${PRESETS.map(
                (p) => `
                  <button
                    type="button"
                    class="flag-chip ${localState.expression.trim() === p.expr ? "is-active" : ""}"
                    data-cron-preset="${escapeHtml(p.expr)}"
                  >${escapeHtml(p.label)}</button>
                `
              ).join("")}
            </div>
          </div>

          <div class="diff-inputs-grid">
            ${fieldDefs
              .map(
                (f, idx) => `
                  <div class="field">
                    <label class="field-label" for="cron-f-${idx}">${escapeHtml(f.label)}</label>
                    <input
                      id="cron-f-${idx}"
                      type="text"
                      class="input technical-label"
                      value="${escapeHtml(f.val)}"
                      data-cron-field="${idx}"
                      spellcheck="false"
                    />
                  </div>
                `
              )
              .join("")}
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Translation & upcoming runs</h2>
          </div>

          <div class="feedback-box ${res.valid ? "is-success" : "is-error"}">
            ${res.valid ? escapeHtml(res.description) : escapeHtml(res.error)}
          </div>

          <div class="field">
            <span class="field-label">Next 5 scheduled executions</span>
            <div class="file-list">${runsHtml}</div>
          </div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <button type="button" class="btn btn-sm btn-secondary" id="cron-copy-btn" ${!res.valid ? "disabled" : ""}>
              ${localState.copied ? "Copied" : "Copy expression"}
            </button>
            <button type="button" class="btn btn-sm btn-primary" id="cron-save-btn" ${!res.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(res, fields);
  }

  function bindEvents(res, fields) {
    const exprEl = document.getElementById("cron-expr");
    exprEl?.addEventListener("input", () => {
      localState.expression = exprEl.value;
      localState.copied = false;
      localState.saveStatus = null;
      render();
      const restored = document.getElementById("cron-expr");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    container.querySelectorAll("[data-cron-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.expression = btn.dataset.cronPreset;
        localState.saveStatus = null;
        render();
      });
    });

    container.querySelectorAll("[data-cron-field]").forEach((input) => {
      input.addEventListener("change", () => {
        const idx = Number(input.dataset.cronField);
        const next = fields.slice();
        next[idx] = input.value.trim() || "*";
        localState.expression = next.join(" ");
        render();
      });
    });

    document.getElementById("cron-copy-btn")?.addEventListener("click", async () => {
      if (!res.valid) return;
      await navigator.clipboard.writeText(localState.expression.trim());
      localState.copied = true;
      render();
    });

    document.getElementById("cron-save-btn")?.addEventListener("click", async () => {
      if (!res.valid) return;
      try {
        const apiRes = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              expression: localState.expression.trim(),
              description: res.description,
              next_runs: res.nextRuns.map((d) => d.toISOString()),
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
