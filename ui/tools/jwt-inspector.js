// JWT Inspector — Decode JWT headers & payloads, inspect expiry, validate structure
// Note: Decoding does NOT verify cryptographic signatures.

function encodeBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeBase64Url(segment) {
  const padded = segment.replaceAll("-", "+").replaceAll("_", "/");
  const mod = padded.length % 4;
  if (mod === 1) throw new Error("Invalid Base64URL segment length");
  const b64 = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function makeSampleJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = encodeBase64Url(
    JSON.stringify({
      sub: "usr_demo_01",
      name: "Bytebox",
      role: "developer",
      iat: now - 300,
      exp: now + 3300,
    })
  );
  return `${header}.${payload}.sample-unverified-signature`;
}

function formatDuration(seconds) {
  const abs = Math.abs(Math.round(seconds));
  if (abs < 60) return `${abs}s`;
  if (abs < 3600) return `${Math.floor(abs / 60)}m ${abs % 60}s`;
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  if (hrs < 48) return `${hrs}h ${mins}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

function parseJwt(raw) {
  const trimmed = raw.trim().replace(/^Bearer\s+/i, "");
  if (!trimmed) return { empty: true, valid: false, error: null };

  const parts = trimmed.split(".");
  if (parts.length !== 3) {
    return {
      empty: false,
      valid: false,
      error: `Invalid JWT structure: expected 3 dot-separated segments, found ${parts.length}.`,
    };
  }

  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64Url(parts[0]));
  } catch (err) {
    return { empty: false, valid: false, error: `Header decode error: ${err.message}` };
  }

  try {
    payload = JSON.parse(decodeBase64Url(parts[1]));
  } catch (err) {
    return { empty: false, valid: false, error: `Payload decode error: ${err.message}` };
  }

  if (typeof header !== "object" || header === null || Array.isArray(header)) {
    return { empty: false, valid: false, error: "JWT header must be a JSON object." };
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return { empty: false, valid: false, error: "JWT payload must be a JSON object." };
  }

  const now = Math.floor(Date.now() / 1000);
  let expiryState = { label: "No exp", className: "", detail: "No expiration claim (exp)" };
  if (typeof payload.exp === "number") {
    const diff = payload.exp - now;
    const iso = new Date(payload.exp * 1000).toISOString();
    if (diff <= 0) {
      expiryState = {
        label: "Expired",
        className: "is-error",
        detail: `Expired ${formatDuration(diff)} ago (${iso})`,
      };
    } else {
      expiryState = {
        label: "Active",
        className: "is-success",
        detail: `Expires in ${formatDuration(diff)} (${iso})`,
      };
    }
  }

  return {
    empty: false,
    valid: true,
    token: trimmed,
    header,
    payload,
    hasSignature: parts[2].length > 0,
    alg: typeof header.alg === "string" ? header.alg : "—",
    expiryState,
  };
}

function formatClaimTime(unixSec) {
  if (typeof unixSec !== "number") return null;
  return new Date(unixSec * 1000).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
}

export function renderJwtInspector({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    raw: makeSampleJwt(),
    copiedTarget: null,
    saveStatus: null,
  };

  function render() {
    const parsed = parseJwt(localState.raw);

    const statusBadge = parsed.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : parsed.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid structure</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Invalid structure</span></span>`;

    const claimsRows = parsed.valid
      ? [
          ["Issuer (iss)", parsed.payload.iss],
          ["Subject (sub)", parsed.payload.sub],
          ["Audience (aud)", parsed.payload.aud],
          ["Issued at (iat)", formatClaimTime(parsed.payload.iat)],
          ["Not before (nbf)", formatClaimTime(parsed.payload.nbf)],
          ["Expires (exp)", parsed.expiryState.detail],
        ]
          .filter(([, v]) => v !== undefined && v !== null)
          .map(
            ([k, v]) => `
              <div class="file-row">
                <span class="supporting-text">${escapeHtml(k)}</span>
                <span class="technical-label" style="color:var(--text-primary);">${escapeHtml(
                  typeof v === "object" ? JSON.stringify(v) : String(v)
                )}</span>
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
          <span class="metric-label">Algorithm</span>
          <span class="metric-value">${parsed.valid ? escapeHtml(parsed.alg) : "—"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Expiry</span>
          <span class="metric-value ${parsed.valid ? parsed.expiryState.className : ""}">
            ${parsed.valid ? escapeHtml(parsed.expiryState.label) : "—"}
          </span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Signature</span>
          <span class="metric-value is-warning">Not verified</span>
        </div>
      </div>

      <div class="feedback-box" style="border-color: color-mix(in srgb, var(--warning) 40%, var(--border)); color: var(--warning);">
        Decoding inspects Base64URL segments locally in your browser. It does not verify cryptographic signatures — never paste signing secrets here.
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Encoded token</h2>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-ghost" id="jwt-sample-btn">Sample</button>
              <button type="button" class="btn btn-sm btn-ghost" id="jwt-clear-btn">Clear</button>
            </div>
          </div>

          <textarea
            id="jwt-input"
            class="code-editor ${!parsed.empty && !parsed.valid ? "is-error" : ""}"
            spellcheck="false"
            aria-label="Encoded JWT Token"
            placeholder="Paste a JWT (header.payload.signature)…"
          >${escapeHtml(localState.raw)}</textarea>

          ${
            !parsed.empty && !parsed.valid
              ? `<div class="feedback-box is-error">${escapeHtml(parsed.error)}</div>`
              : ""
          }
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Decoded claims</h2>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="jwt-copy-header" ${!parsed.valid ? "disabled" : ""}>
                ${localState.copiedTarget === "header" ? "Copied" : "Copy header"}
              </button>
              <button type="button" class="btn btn-sm btn-secondary" id="jwt-copy-payload" ${!parsed.valid ? "disabled" : ""}>
                ${localState.copiedTarget === "payload" ? "Copied" : "Copy payload"}
              </button>
            </div>
          </div>

          ${
            !parsed.valid
              ? `<div class="empty-state">${
                  parsed.empty
                    ? "Paste a JWT on the left to inspect its header, payload, and expiry."
                    : escapeHtml(parsed.error)
                }</div>`
              : `
                <div class="stack-md">
                  <div class="field">
                    <span class="field-label">Header</span>
                    <pre class="code-output" style="min-height: 92px; max-height: 160px;">${escapeHtml(JSON.stringify(parsed.header, null, 2))}</pre>
                  </div>
                  <div class="field">
                    <span class="field-label">Payload</span>
                    <pre class="code-output" style="min-height: 140px; max-height: 240px;">${escapeHtml(JSON.stringify(parsed.payload, null, 2))}</pre>
                  </div>
                  ${
                    claimsRows
                      ? `<div class="field"><span class="field-label">Standard claims</span><div class="file-list">${claimsRows}</div></div>`
                      : ""
                  }
                </div>
              `
          }

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <button type="button" class="btn btn-sm btn-secondary" id="jwt-download-btn" ${!parsed.valid ? "disabled" : ""}>
              Download JSON
            </button>
            <button type="button" class="btn btn-sm btn-primary" id="jwt-save-btn" ${!parsed.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(parsed);
  }

  function bindEvents(parsed) {
    const input = document.getElementById("jwt-input");
    input?.addEventListener("input", () => {
      localState.raw = input.value;
      localState.copiedTarget = null;
      localState.saveStatus = null;
      render();
      // Restore focus & caret to end of textarea after re-render
      const nextInput = document.getElementById("jwt-input");
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    });

    document.getElementById("jwt-sample-btn")?.addEventListener("click", () => {
      localState.raw = makeSampleJwt();
      localState.copiedTarget = null;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("jwt-clear-btn")?.addEventListener("click", () => {
      localState.raw = "";
      localState.copiedTarget = null;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("jwt-copy-header")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      await navigator.clipboard.writeText(JSON.stringify(parsed.header, null, 2));
      localState.copiedTarget = "header";
      render();
    });

    document.getElementById("jwt-copy-payload")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      await navigator.clipboard.writeText(JSON.stringify(parsed.payload, null, 2));
      localState.copiedTarget = "payload";
      render();
    });

    document.getElementById("jwt-download-btn")?.addEventListener("click", () => {
      if (!parsed.valid) return;
      const report = {
        signature_verified: false,
        header: parsed.header,
        payload: parsed.payload,
      };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "decoded-jwt.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("jwt-save-btn")?.addEventListener("click", async () => {
      if (!parsed.valid) return;
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ args: { token: parsed.token } }),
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
