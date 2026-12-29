// Timestamp Converter — Unix s/ms <-> readable dates, timezone conversion, and reverse conversion

const TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
];

function formatInTz(date, timeZone) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "short",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatRelative(ms) {
  const diffSec = Math.round((ms - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 5) return "Just now";
  const unit =
    abs < 60
      ? `${abs}s`
      : abs < 3600
        ? `${Math.floor(abs / 60)}m ${abs % 60}s`
        : abs < 86400
          ? `${Math.floor(abs / 3600)}h ${Math.floor((abs % 3600) / 60)}m`
          : `${Math.floor(abs / 86400)}d ${Math.floor((abs % 86400) / 3600)}h`;
  return diffSec >= 0 ? `in ${unit}` : `${unit} ago`;
}

function parseUnixInput(raw, unit) {
  const trimmed = raw.trim();
  if (!trimmed) return { empty: true, valid: false, ms: null, error: null };
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { empty: false, valid: false, ms: null, error: "Enter a valid numeric Unix timestamp." };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { empty: false, valid: false, ms: null, error: "Timestamp out of range." };
  }
  let ms;
  if (unit === "s") ms = Math.round(num * 1000);
  else if (unit === "ms") ms = Math.round(num);
  else ms = Math.abs(num) >= 1e11 ? Math.round(num) : Math.round(num * 1000);

  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return { empty: false, valid: false, ms: null, error: "Date out of valid JavaScript Date range." };
  }
  return { empty: false, valid: true, ms, date, error: null };
}

export function renderTimestampConverter({ tool, container, apiJson, escapeHtml }) {
  const initialNow = Date.now();
  const localState = {
    unixInput: String(Math.floor(initialNow / 1000)),
    unit: "auto", // "auto" | "s" | "ms"
    dateInput: new Date(initialNow).toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    copiedKey: null,
    saveStatus: null,
  };

  if (!TIMEZONES.includes(localState.timezone)) {
    TIMEZONES.unshift(localState.timezone);
  }

  function buildFormats(parsed) {
    if (!parsed.valid) return [];
    const d = parsed.date;
    return [
      ["iso", "ISO 8601 (UTC)", d.toISOString()],
      ["tz", `Selected (${localState.timezone})`, formatInTz(d, localState.timezone)],
      ["local", "Browser Local", d.toLocaleString()],
      ["rfc", "RFC 2822", d.toUTCString()],
      ["sec", "Unix Seconds", String(Math.floor(parsed.ms / 1000))],
      ["ms", "Unix Milliseconds", String(parsed.ms)],
    ];
  }

  function render() {
    const parsed = parseUnixInput(localState.unixInput, localState.unit);
    const formats = buildFormats(parsed);

    const statusBadge = parsed.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : parsed.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid</span></span>`;

    const formatRows = formats
      .map(
        ([key, label, val]) => `
          <div class="file-row">
            <span class="supporting-text">${escapeHtml(label)}</span>
            <span class="technical-label" style="color:var(--text-primary); margin-left:auto;">${escapeHtml(val)}</span>
            <button type="button" class="btn btn-sm btn-secondary" data-copy-ts="${escapeHtml(key)}" data-copy-val="${escapeHtml(val)}">
              ${localState.copiedKey === key ? "Copied" : "Copy"}
            </button>
          </div>
        `
      )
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
          <span id="ts-status">${statusBadge}</span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Unix (seconds)</span>
          <span class="metric-value" id="ts-sec-metric">${parsed.valid ? Math.floor(parsed.ms / 1000) : "—"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Unix (milliseconds)</span>
          <span class="metric-value" id="ts-ms-metric">${parsed.valid ? parsed.ms : "—"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Relative</span>
          <span class="metric-value" id="ts-rel-metric">${parsed.valid ? escapeHtml(formatRelative(parsed.ms)) : "—"}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Convert</h2>
            <button type="button" class="btn btn-sm btn-secondary" id="ts-now-btn">Use current time</button>
          </div>

          <div class="field">
            <label class="field-label" for="ts-unix-input">Unix timestamp</label>
            <div class="row-sm">
              <input
                id="ts-unix-input"
                type="text"
                class="input technical-label ${!parsed.empty && !parsed.valid ? "is-error" : ""}"
                value="${escapeHtml(localState.unixInput)}"
                placeholder="e.g. 1798453091 or 1798453091000"
                spellcheck="false"
              />
              <select id="ts-unit-select" class="select" style="width: 132px;" aria-label="Timestamp unit">
                <option value="auto" ${localState.unit === "auto" ? "selected" : ""}>Auto</option>
                <option value="s" ${localState.unit === "s" ? "selected" : ""}>Seconds</option>
                <option value="ms" ${localState.unit === "ms" ? "selected" : ""}>Millis</option>
              </select>
            </div>
            <span class="field-hint">Auto treats values ≥ 10¹¹ as milliseconds.</span>
          </div>

          <div class="field">
            <label class="field-label" for="ts-date-input">Reverse conversion (ISO / Date string → Unix)</label>
            <input
              id="ts-date-input"
              type="text"
              class="input technical-label"
              value="${escapeHtml(localState.dateInput)}"
              placeholder="e.g. 2027-11-12T10:30:00Z"
              spellcheck="false"
            />
            <span class="field-hint">Accepts ISO 8601, RFC 2822, or YYYY-MM-DD HH:MM:SS.</span>
          </div>

          <div class="field">
            <label class="field-label" for="ts-tz-select">Target timezone</label>
            <select id="ts-tz-select" class="select">
              ${TIMEZONES.map(
                (tz) => `<option value="${escapeHtml(tz)}" ${localState.timezone === tz ? "selected" : ""}>${escapeHtml(tz)}</option>`
              ).join("")}
            </select>
          </div>

          ${
            !parsed.empty && !parsed.valid
              ? `<div class="feedback-box is-error">${escapeHtml(parsed.error)}</div>`
              : ""
          }
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Formatted dates</h2>
          </div>

          ${
            !parsed.valid
              ? `<div class="empty-state">${parsed.empty ? "Enter a timestamp or date on the left." : escapeHtml(parsed.error)}</div>`
              : `<div class="file-list" id="ts-formats">${formatRows}</div>`
          }

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <button type="button" class="btn btn-sm btn-secondary" id="ts-copy-json" ${!parsed.valid ? "disabled" : ""}>
              ${localState.copiedKey === "json" ? "Copied" : "Copy JSON"}
            </button>
            <button type="button" class="btn btn-sm btn-primary" id="ts-save-btn" ${!parsed.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(parsed, formats);
  }

  function bindEvents(parsed, formats) {
    const unixEl = document.getElementById("ts-unix-input");
    unixEl?.addEventListener("input", () => {
      localState.unixInput = unixEl.value;
      const next = parseUnixInput(localState.unixInput, localState.unit);
      if (next.valid) {
        localState.dateInput = next.date.toISOString();
      }
      localState.copiedKey = null;
      localState.saveStatus = null;
      render();
      const restored = document.getElementById("ts-unix-input");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    const dateEl = document.getElementById("ts-date-input");
    dateEl?.addEventListener("input", () => {
      localState.dateInput = dateEl.value;
      const d = new Date(dateEl.value);
      if (!Number.isNaN(d.getTime())) {
        localState.unixInput =
          localState.unit === "ms" ? String(d.getTime()) : String(Math.floor(d.getTime() / 1000));
      }
      localState.copiedKey = null;
      localState.saveStatus = null;
      render();
      const restored = document.getElementById("ts-date-input");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById("ts-unit-select")?.addEventListener("change", (e) => {
      localState.unit = e.target.value;
      render();
    });

    document.getElementById("ts-tz-select")?.addEventListener("change", (e) => {
      localState.timezone = e.target.value;
      render();
    });

    document.getElementById("ts-now-btn")?.addEventListener("click", () => {
      const now = Date.now();
      localState.unixInput = localState.unit === "ms" ? String(now) : String(Math.floor(now / 1000));
      localState.dateInput = new Date(now).toISOString();
      localState.saveStatus = null;
      render();
    });

    container.querySelectorAll("[data-copy-ts]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(btn.dataset.copyVal);
        localState.copiedKey = btn.dataset.copyTs;
        render();
      });
    });

    document.getElementById("ts-copy-json")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      const obj = Object.fromEntries(formats.map(([k, , v]) => [k, v]));
      await navigator.clipboard.writeText(JSON.stringify(obj, null, 2));
      localState.copiedKey = "json";
      render();
    });

    document.getElementById("ts-save-btn")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      const formatted = Object.fromEntries(formats.map(([k, , v]) => [k, v]));
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              unix_ms: String(parsed.ms),
              timezone: localState.timezone,
              formatted,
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
