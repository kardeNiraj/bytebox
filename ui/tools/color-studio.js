// Color Studio — HEX/RGB/HSL conversion, WCAG contrast checker, and palette generator

function normalizeHex(raw) {
  let s = raw.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) {
    s = s
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return `#${s.toUpperCase()}`;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function generatePalette(baseHex) {
  const { r, g, b } = hexToRgb(baseHex);
  const { h, s, l } = rgbToHsl(r, g, b);
  return [
    { label: "Tint +30", hex: hslToHex(h, s, Math.min(92, l + 30)) },
    { label: "Tint +15", hex: hslToHex(h, s, Math.min(86, l + 15)) },
    { label: "Base", hex: baseHex },
    { label: "Shade -15", hex: hslToHex(h, s, Math.max(12, l - 15)) },
    { label: "Shade -30", hex: hslToHex(h, s, Math.max(8, l - 30)) },
    { label: "Analogous -30°", hex: hslToHex(h - 30, s, l) },
    { label: "Analogous +30°", hex: hslToHex(h + 30, s, l) },
    { label: "Complement", hex: hslToHex(h + 180, s, l) },
  ];
}

export function renderColorStudio({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    fgHex: "#8BAFCB",
    fgInput: "#8BAFCB",
    bgHex: "#101418",
    bgInput: "#101418",
    copiedTarget: null,
    saveStatus: null,
  };

  function render() {
    const ratio = contrastRatio(localState.fgHex, localState.bgHex);
    const aaPass = ratio >= 4.5;
    const aaaPass = ratio >= 7.0;

    const fgRgb = hexToRgb(localState.fgHex);
    const fgHsl = rgbToHsl(fgRgb.r, fgRgb.g, fgRgb.b);
    const rgbStr = `rgb(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b})`;
    const hslStr = `hsl(${fgHsl.h}, ${fgHsl.s}%, ${fgHsl.l}%)`;
    const palette = generatePalette(localState.fgHex);

    const swatchHtml = palette
      .map(
        (sw) => `
          <button type="button" class="swatch-btn" data-swatch-hex="${sw.hex}" title="Set foreground to ${sw.hex}">
            <div class="swatch-chip" style="background-color:${sw.hex};"></div>
            <span class="supporting-text">${escapeHtml(sw.label)}</span>
            <span class="technical-label" style="color:var(--text-primary);">${sw.hex}</span>
          </button>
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
          <span class="status ${aaPass ? "status-operational" : "status-warning"}">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${aaPass ? "WCAG AA Pass" : "Low contrast"}</span>
          </span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Contrast ratio</span>
          <span class="metric-value">${ratio.toFixed(2)}:1</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">WCAG AA (4.5:1)</span>
          <span class="metric-value ${aaPass ? "is-success" : "is-error"}">${aaPass ? "Pass" : "Fail"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">WCAG AAA (7.0:1)</span>
          <span class="metric-value ${aaaPass ? "is-success" : "is-warning"}">${aaaPass ? "Pass" : "Fail"}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Colors & formats</h2>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="col-swap-btn">Swap</button>
              <button type="button" class="btn btn-sm btn-ghost" id="col-reset-btn">Design preset</button>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="col-fg-hex">Foreground</label>
            <div class="color-input-row">
              <input id="col-fg-picker" type="color" class="color-picker-native" value="${localState.fgHex}" aria-label="Foreground color picker" />
              <input id="col-fg-hex" type="text" class="input technical-label" value="${escapeHtml(localState.fgInput)}" spellcheck="false" />
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="col-bg-hex">Background</label>
            <div class="color-input-row">
              <input id="col-bg-picker" type="color" class="color-picker-native" value="${localState.bgHex}" aria-label="Background color picker" />
              <input id="col-bg-hex" type="text" class="input technical-label" value="${escapeHtml(localState.bgInput)}" spellcheck="false" />
            </div>
          </div>

          <div class="stack-sm">
            <div class="file-row">
              <span class="supporting-text">HEX</span>
              <span class="technical-label" style="color:var(--text-primary); margin-left:auto;">${localState.fgHex}</span>
              <button type="button" class="btn btn-sm btn-secondary" data-copy-col="hex" data-copy-val="${localState.fgHex}">
                ${localState.copiedTarget === "hex" ? "Copied" : "Copy"}
              </button>
            </div>
            <div class="file-row">
              <span class="supporting-text">RGB</span>
              <span class="technical-label" style="color:var(--text-primary); margin-left:auto;">${rgbStr}</span>
              <button type="button" class="btn btn-sm btn-secondary" data-copy-col="rgb" data-copy-val="${rgbStr}">
                ${localState.copiedTarget === "rgb" ? "Copied" : "Copy"}
              </button>
            </div>
            <div class="file-row">
              <span class="supporting-text">HSL</span>
              <span class="technical-label" style="color:var(--text-primary); margin-left:auto;">${hslStr}</span>
              <button type="button" class="btn btn-sm btn-secondary" data-copy-col="hsl" data-copy-val="${hslStr}">
                ${localState.copiedTarget === "hsl" ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Preview & palette</h2>
          </div>

          <div class="contrast-preview" style="background-color:${localState.bgHex}; color:${localState.fgHex};">
            <div style="font-size: 18px; font-weight: 600;">Quietly powerful typography</div>
            <div style="font-size: 14px;">Normal body text sample at ${ratio.toFixed(2)}:1 contrast on ${localState.bgHex}.</div>
            <div style="font-family: var(--font-mono); font-size: 12px; opacity: 0.9;">fg: ${localState.fgHex} · bg: ${localState.bgHex}</div>
          </div>

          <div class="field">
            <span class="field-label">Generated tonal & harmony palette (click to apply foreground)</span>
            <div class="swatch-grid">${swatchHtml}</div>
          </div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <button type="button" class="btn btn-sm btn-secondary" id="col-copy-css">
              ${localState.copiedTarget === "css" ? "Copied CSS" : "Copy CSS vars"}
            </button>
            <button type="button" class="btn btn-sm btn-primary" id="col-save-btn">
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(palette);
  }

  function bindEvents(palette) {
    document.getElementById("col-fg-picker")?.addEventListener("input", (e) => {
      localState.fgHex = e.target.value.toUpperCase();
      localState.fgInput = localState.fgHex;
      render();
    });

    document.getElementById("col-bg-picker")?.addEventListener("input", (e) => {
      localState.bgHex = e.target.value.toUpperCase();
      localState.bgInput = localState.bgHex;
      render();
    });

    document.getElementById("col-fg-hex")?.addEventListener("input", (e) => {
      localState.fgInput = e.target.value;
      const norm = normalizeHex(e.target.value);
      if (norm) {
        localState.fgHex = norm;
        render();
        const el = document.getElementById("col-fg-hex");
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }
    });

    document.getElementById("col-bg-hex")?.addEventListener("input", (e) => {
      localState.bgInput = e.target.value;
      const norm = normalizeHex(e.target.value);
      if (norm) {
        localState.bgHex = norm;
        render();
        const el = document.getElementById("col-bg-hex");
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }
    });

    document.getElementById("col-swap-btn")?.addEventListener("click", () => {
      [localState.fgHex, localState.bgHex] = [localState.bgHex, localState.fgHex];
      localState.fgInput = localState.fgHex;
      localState.bgInput = localState.bgHex;
      render();
    });

    document.getElementById("col-reset-btn")?.addEventListener("click", () => {
      localState.fgHex = "#8BAFCB";
      localState.fgInput = "#8BAFCB";
      localState.bgHex = "#101418";
      localState.bgInput = "#101418";
      localState.saveStatus = null;
      render();
    });

    container.querySelectorAll("[data-swatch-hex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        localState.fgHex = btn.dataset.swatchHex;
        localState.fgInput = localState.fgHex;
        render();
      });
    });

    container.querySelectorAll("[data-copy-col]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(btn.dataset.copyVal);
        localState.copiedTarget = btn.dataset.copyCol;
        render();
      });
    });

    document.getElementById("col-copy-css")?.addEventListener("click", async () => {
      const css = [
        `:root {`,
        `  --foreground: ${localState.fgHex};`,
        `  --background: ${localState.bgHex};`,
        ...palette.map((p, i) => `  --palette-${i + 1}: ${p.hex}; /* ${p.label} */`),
        `}`,
      ].join("\n");
      await navigator.clipboard.writeText(css);
      localState.copiedTarget = "css";
      render();
    });

    document.getElementById("col-save-btn")?.addEventListener("click", async () => {
      const ratio = Number(contrastRatio(localState.fgHex, localState.bgHex).toFixed(2));
      try {
        const res = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              foreground: localState.fgHex,
              background: localState.bgHex,
              contrast_ratio: ratio,
              palette,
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
