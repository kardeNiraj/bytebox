// QR Studio — Generate QR codes for URLs, Wi-Fi, vCard contacts, email, and text

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function renderQrStudio({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    kind: "url", // "url" | "wifi" | "vcard" | "email" | "text"
    url: "https://localhost:3000",
    wifi: { ssid: "MyNetwork", password: "", auth: "WPA", hidden: false },
    vcard: { name: "Niraj Karde", phone: "+91 90000 00000", email: "hello@example.com", org: "Bytebox" },
    email: { to: "hello@example.com", subject: "Hello", body: "" },
    text: "Bytebox — Quietly powerful.",
    format: "svg",
    errorLevel: "M",
    outputs: [],
    lastResult: null,
    isBusy: false,
    copied: false,
    feedback: null,
  };

  function buildPayload() {
    switch (localState.kind) {
      case "url":
        return localState.url.trim();
      case "wifi": {
        const esc = (s) => s.replace(/([\\;,:"])/g, "\\$1");
        return `WIFI:T:${localState.wifi.auth};S:${esc(localState.wifi.ssid)};P:${esc(localState.wifi.password)};H:${localState.wifi.hidden ? "true" : "false"};;`;
      }
      case "vcard":
        return [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN:${localState.vcard.name}`,
          localState.vcard.org ? `ORG:${localState.vcard.org}` : "",
          localState.vcard.phone ? `TEL:${localState.vcard.phone}` : "",
          localState.vcard.email ? `EMAIL:${localState.vcard.email}` : "",
          "END:VCARD",
        ]
          .filter(Boolean)
          .join("\n");
      case "email": {
        const params = new URLSearchParams();
        if (localState.email.subject) params.set("subject", localState.email.subject);
        if (localState.email.body) params.set("body", localState.email.body);
        const qs = params.toString();
        return `mailto:${localState.email.to.trim()}${qs ? `?${qs}` : ""}`;
      }
      default:
        return localState.text;
    }
  }

  async function loadOutputs() {
    localState.outputs = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/outputs`);
  }

  function renderKindFields() {
    if (localState.kind === "url") {
      return `
        <div class="field">
          <label class="field-label" for="qr-url">URL</label>
          <input id="qr-url" type="url" class="input technical-label" value="${escapeHtml(localState.url)}" placeholder="https://example.com" />
        </div>
      `;
    }
    if (localState.kind === "wifi") {
      return `
        <div class="diff-inputs-grid">
          <div class="field">
            <label class="field-label" for="qr-wifi-ssid">Network name (SSID)</label>
            <input id="qr-wifi-ssid" type="text" class="input" value="${escapeHtml(localState.wifi.ssid)}" />
          </div>
          <div class="field">
            <label class="field-label" for="qr-wifi-auth">Encryption</label>
            <select id="qr-wifi-auth" class="select">
              <option value="WPA" ${localState.wifi.auth === "WPA" ? "selected" : ""}>WPA / WPA2</option>
              <option value="WEP" ${localState.wifi.auth === "WEP" ? "selected" : ""}>WEP</option>
              <option value="nopass" ${localState.wifi.auth === "nopass" ? "selected" : ""}>None (Open)</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="qr-wifi-pass">Password</label>
          <input id="qr-wifi-pass" type="text" class="input technical-label" value="${escapeHtml(localState.wifi.password)}" />
        </div>
        <label class="toggle-row">
          <span class="field-label" style="color:var(--text-primary);">Hidden network</span>
          <input id="qr-wifi-hidden" type="checkbox" class="toggle-input" ${localState.wifi.hidden ? "checked" : ""} />
        </label>
      `;
    }
    if (localState.kind === "vcard") {
      return `
        <div class="diff-inputs-grid">
          <div class="field">
            <label class="field-label" for="qr-vc-name">Full name</label>
            <input id="qr-vc-name" type="text" class="input" value="${escapeHtml(localState.vcard.name)}" />
          </div>
          <div class="field">
            <label class="field-label" for="qr-vc-org">Organization</label>
            <input id="qr-vc-org" type="text" class="input" value="${escapeHtml(localState.vcard.org)}" />
          </div>
        </div>
        <div class="diff-inputs-grid">
          <div class="field">
            <label class="field-label" for="qr-vc-phone">Phone</label>
            <input id="qr-vc-phone" type="text" class="input technical-label" value="${escapeHtml(localState.vcard.phone)}" />
          </div>
          <div class="field">
            <label class="field-label" for="qr-vc-email">Email</label>
            <input id="qr-vc-email" type="email" class="input technical-label" value="${escapeHtml(localState.vcard.email)}" />
          </div>
        </div>
      `;
    }
    if (localState.kind === "email") {
      return `
        <div class="diff-inputs-grid">
          <div class="field">
            <label class="field-label" for="qr-em-to">Recipient email</label>
            <input id="qr-em-to" type="email" class="input technical-label" value="${escapeHtml(localState.email.to)}" />
          </div>
          <div class="field">
            <label class="field-label" for="qr-em-subj">Subject</label>
            <input id="qr-em-subj" type="text" class="input" value="${escapeHtml(localState.email.subject)}" />
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="qr-em-body">Body</label>
          <textarea id="qr-em-body" class="textarea" placeholder="Optional message…">${escapeHtml(localState.email.body)}</textarea>
        </div>
      `;
    }
    return `
      <div class="field">
        <label class="field-label" for="qr-text">Plain text</label>
        <textarea id="qr-text" class="textarea" placeholder="Enter text to encode…">${escapeHtml(localState.text)}</textarea>
      </div>
    `;
  }

  function render() {
    const payload = buildPayload();
    const kinds = [
      ["url", "URL"],
      ["wifi", "Wi-Fi"],
      ["vcard", "Contact"],
      ["email", "Email"],
      ["text", "Text"],
    ];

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
      : `<div class="empty-state">No QR codes generated yet.</div>`;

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
          <span class="metric-label">Payload type</span>
          <span class="metric-value">${escapeHtml(localState.kind.toUpperCase())}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Payload length</span>
          <span class="metric-value">${payload.length} chars</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">QR version / ECC</span>
          <span class="metric-value">${localState.lastResult ? `v${localState.lastResult.version} · ${localState.lastResult.error_level}` : `— · ${localState.errorLevel}`}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Content</h2>
            <div class="segmented" role="tablist">
              ${kinds
                .map(
                  ([k, lbl]) =>
                    `<button type="button" role="tab" class="segmented-btn ${localState.kind === k ? "is-active" : ""}" data-qr-kind="${k}">${lbl}</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="stack-md">${renderKindFields()}</div>

          <div class="diff-inputs-grid">
            <div class="field">
              <label class="field-label" for="qr-format">Format</label>
              <select id="qr-format" class="select">
                <option value="svg" ${localState.format === "svg" ? "selected" : ""}>SVG (vector)</option>
                <option value="png" ${localState.format === "png" ? "selected" : ""}>PNG (raster)</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="qr-ecc">Error correction</label>
              <select id="qr-ecc" class="select">
                <option value="L" ${localState.errorLevel === "L" ? "selected" : ""}>L (7%)</option>
                <option value="M" ${localState.errorLevel === "M" ? "selected" : ""}>M (15%)</option>
                <option value="Q" ${localState.errorLevel === "Q" ? "selected" : ""}>Q (25%)</option>
                <option value="H" ${localState.errorLevel === "H" ? "selected" : ""}>H (30%)</option>
              </select>
            </div>
          </div>

          <div class="field">
            <span class="field-label">Encoded payload preview</span>
            <pre class="code-output" style="min-height: 64px; max-height: 110px; white-space: pre-wrap;">${escapeHtml(payload)}</pre>
          </div>

          ${
            localState.feedback
              ? `<div class="feedback-box ${localState.feedback.ok ? "is-success" : "is-error"}">${escapeHtml(localState.feedback.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <button type="button" class="btn btn-sm btn-secondary" id="qr-copy-payload" ${!payload ? "disabled" : ""}>
              ${localState.copied ? "Copied" : "Copy payload"}
            </button>
            <button type="button" class="btn btn-primary" id="qr-generate-btn" ${!payload || localState.isBusy ? "disabled" : ""}>
              ${localState.isBusy ? "Generating…" : "Generate QR"}
            </button>
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Preview & outputs</h2>
          </div>

          <div class="qr-preview-box">
            ${
              localState.lastResult?.svg
                ? `<div class="qr-frame">${localState.lastResult.svg}</div>`
                : `<span class="supporting-text muted-text">Click "Generate QR" to render and save the QR code.</span>`
            }
          </div>

          <div class="field">
            <span class="field-label">Generated files (<code>output/qr-studio/</code>)</span>
            <div class="file-list">${outputRows}</div>
          </div>
        </section>
      </div>
    `;

    bindEvents(payload);
  }

  function bindEvents(payload) {
    container.querySelectorAll("[data-qr-kind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.kind = btn.dataset.qrKind;
        localState.feedback = null;
        render();
      });
    });

    document.getElementById("qr-url")?.addEventListener("input", (e) => {
      localState.url = e.target.value;
    });
    document.getElementById("qr-wifi-ssid")?.addEventListener("input", (e) => {
      localState.wifi.ssid = e.target.value;
    });
    document.getElementById("qr-wifi-auth")?.addEventListener("change", (e) => {
      localState.wifi.auth = e.target.value;
    });
    document.getElementById("qr-wifi-pass")?.addEventListener("input", (e) => {
      localState.wifi.password = e.target.value;
    });
    document.getElementById("qr-wifi-hidden")?.addEventListener("change", (e) => {
      localState.wifi.hidden = e.target.checked;
    });
    document.getElementById("qr-vc-name")?.addEventListener("input", (e) => {
      localState.vcard.name = e.target.value;
    });
    document.getElementById("qr-vc-org")?.addEventListener("input", (e) => {
      localState.vcard.org = e.target.value;
    });
    document.getElementById("qr-vc-phone")?.addEventListener("input", (e) => {
      localState.vcard.phone = e.target.value;
    });
    document.getElementById("qr-vc-email")?.addEventListener("input", (e) => {
      localState.vcard.email = e.target.value;
    });
    document.getElementById("qr-em-to")?.addEventListener("input", (e) => {
      localState.email.to = e.target.value;
    });
    document.getElementById("qr-em-subj")?.addEventListener("input", (e) => {
      localState.email.subject = e.target.value;
    });
    document.getElementById("qr-em-body")?.addEventListener("input", (e) => {
      localState.email.body = e.target.value;
    });
    document.getElementById("qr-text")?.addEventListener("input", (e) => {
      localState.text = e.target.value;
    });

    document.getElementById("qr-format")?.addEventListener("change", (e) => {
      localState.format = e.target.value;
    });
    document.getElementById("qr-ecc")?.addEventListener("change", (e) => {
      localState.errorLevel = e.target.value;
    });

    document.getElementById("qr-copy-payload")?.addEventListener("click", async () => {
      await navigator.clipboard.writeText(buildPayload());
      localState.copied = true;
      render();
    });

    document.getElementById("qr-generate-btn")?.addEventListener("click", async () => {
      const currentPayload = buildPayload();
      if (!currentPayload) return;
      localState.isBusy = true;
      localState.feedback = null;
      render();
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              payload: currentPayload,
              format: localState.format,
              error_level: localState.errorLevel,
              label: `qr_${localState.kind}`,
            },
          }),
        });
        localState.feedback = { ok: res.success, message: res.message };
        if (res.success) {
          localState.lastResult = res.metadata;
          await loadOutputs();
        }
      } catch (err) {
        localState.feedback = { ok: false, message: err.message };
      } finally {
        localState.isBusy = false;
        render();
      }
    });
  }

  loadOutputs().then(render);
}
