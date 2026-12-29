// Type Generator — Convert JSON samples into TypeScript, Rust, Go, Python, and Java types

const SAMPLE_JSON = JSON.stringify(
  {
    id: 42,
    name: "Bytebox",
    active: true,
    tags: ["developer", "documents"],
    owner: {
      username: "niraj",
      verified: true,
    },
    endpoints: [
      { path: "/api/tools", method: "GET" },
    ],
  },
  null,
  2
);

function toPascal(str) {
  const cleaned = str
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  if (!cleaned) return "Item";
  return /^\d/.test(cleaned) ? `T${cleaned}` : cleaned;
}

function toSnake(str) {
  return str
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase() || "field";
}

function toCamel(str) {
  const p = toPascal(str);
  return p.charAt(0).toLowerCase() + p.slice(1);
}

function singularize(name) {
  if (name.endsWith("ies")) return name.slice(0, -3) + "y";
  if (name.endsWith("s") && name.length > 1) return name.slice(0, -1);
  return `${name}Item`;
}

function collectStructs(value, rootName) {
  const structs = [];
  const seenNames = new Set();

  function uniqueName(base) {
    let candidate = toPascal(base);
    let idx = 2;
    while (seenNames.has(candidate)) {
      candidate = `${toPascal(base)}${idx++}`;
    }
    seenNames.add(candidate);
    return candidate;
  }

  function inferType(val, hintName) {
    if (val === null) return { kind: "null" };
    if (Array.isArray(val)) {
      if (val.length === 0) return { kind: "array", elem: { kind: "any" } };
      const firstNonNull = val.find((x) => x !== null);
      if (firstNonNull === undefined) return { kind: "array", elem: { kind: "null" } };
      const elem = inferType(firstNonNull, singularize(hintName));
      return { kind: "array", elem };
    }
    if (typeof val === "object") {
      const structName = uniqueName(hintName);
      const fields = Object.entries(val).map(([k, v]) => ({
        rawKey: k,
        type: inferType(v, k),
      }));
      structs.push({ name: structName, fields });
      return { kind: "struct", name: structName };
    }
    if (typeof val === "string") return { kind: "string" };
    if (typeof val === "boolean") return { kind: "bool" };
    if (typeof val === "number") {
      return { kind: Number.isInteger(val) ? "int" : "float" };
    }
    return { kind: "any" };
  }

  const rootType = inferType(value, rootName || "Root");
  return { rootType, structs };
}

function formatType(t, lang) {
  switch (lang) {
    case "typescript":
      if (t.kind === "string") return "string";
      if (t.kind === "int" || t.kind === "float") return "number";
      if (t.kind === "bool") return "boolean";
      if (t.kind === "null") return "null";
      if (t.kind === "any") return "unknown";
      if (t.kind === "struct") return t.name;
      if (t.kind === "array") return `${formatType(t.elem, lang)}[]`;
      return "unknown";
    case "rust":
      if (t.kind === "string") return "String";
      if (t.kind === "int") return "i64";
      if (t.kind === "float") return "f64";
      if (t.kind === "bool") return "bool";
      if (t.kind === "null") return "Option<serde_json::Value>";
      if (t.kind === "any") return "serde_json::Value";
      if (t.kind === "struct") return t.name;
      if (t.kind === "array") return `Vec<${formatType(t.elem, lang)}>`;
      return "serde_json::Value";
    case "go":
      if (t.kind === "string") return "string";
      if (t.kind === "int") return "int64";
      if (t.kind === "float") return "float64";
      if (t.kind === "bool") return "bool";
      if (t.kind === "null" || t.kind === "any") return "any";
      if (t.kind === "struct") return t.name;
      if (t.kind === "array") return `[]${formatType(t.elem, lang)}`;
      return "any";
    case "python":
      if (t.kind === "string") return "str";
      if (t.kind === "int") return "int";
      if (t.kind === "float") return "float";
      if (t.kind === "bool") return "bool";
      if (t.kind === "null") return "None";
      if (t.kind === "any") return "Any";
      if (t.kind === "struct") return t.name;
      if (t.kind === "array") return `list[${formatType(t.elem, lang)}]`;
      return "Any";
    case "java":
      if (t.kind === "string") return "String";
      if (t.kind === "int") return "long";
      if (t.kind === "float") return "double";
      if (t.kind === "bool") return "boolean";
      if (t.kind === "null" || t.kind === "any") return "Object";
      if (t.kind === "struct") return t.name;
      if (t.kind === "array") {
        const inner =
          t.elem.kind === "int"
            ? "Long"
            : t.elem.kind === "float"
              ? "Double"
              : t.elem.kind === "bool"
                ? "Boolean"
                : formatType(t.elem, lang);
        return `List<${inner}>`;
      }
      return "Object";
    default:
      return "unknown";
  }
}

function generateTypes(value, rootName, lang) {
  const { rootType, structs } = collectStructs(value, rootName);

  if (structs.length === 0) {
    const t = formatType(rootType, lang);
    if (lang === "typescript") return { code: `export type ${toPascal(rootName)} = ${t};`, count: 1 };
    if (lang === "rust") return { code: `pub type ${toPascal(rootName)} = ${t};`, count: 1 };
    if (lang === "go") return { code: `type ${toPascal(rootName)} = ${t}`, count: 1 };
    if (lang === "python") return { code: `${toPascal(rootName)} = ${t}`, count: 1 };
    return { code: `// Root value type: ${t}`, count: 1 };
  }

  // Emit nested structs first, root last (friendly for Python/Rust)
  const ordered = structs.slice();

  if (lang === "typescript") {
    const blocks = ordered.map((s) => {
      const lines = s.fields.map((f) => {
        const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(f.rawKey) ? f.rawKey : JSON.stringify(f.rawKey);
        return `  ${key}: ${formatType(f.type, lang)};`;
      });
      return `export interface ${s.name} {\n${lines.join("\n")}\n}`;
    });
    return { code: blocks.join("\n\n"), count: ordered.length };
  }

  if (lang === "rust") {
    const header = "use serde::{Deserialize, Serialize};\n\n";
    const blocks = ordered.map((s) => {
      const lines = s.fields.map((f) => {
        const rustName = toSnake(f.rawKey);
        const rename = rustName !== f.rawKey ? `    #[serde(rename = "${f.rawKey}")]\n` : "";
        return `${rename}    pub ${rustName}: ${formatType(f.type, lang)},`;
      });
      return `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${s.name} {\n${lines.join("\n")}\n}`;
    });
    return { code: header + blocks.join("\n\n"), count: ordered.length };
  }

  if (lang === "go") {
    const blocks = ordered.map((s) => {
      const lines = s.fields.map(
        (f) => `\t${toPascal(f.rawKey)} ${formatType(f.type, lang)} \`json:"${f.rawKey}"\``
      );
      return `type ${s.name} struct {\n${lines.join("\n")}\n}`;
    });
    return { code: blocks.join("\n\n"), count: ordered.length };
  }

  if (lang === "python") {
    const header = "from dataclasses import dataclass\nfrom typing import Any\n\n";
    const blocks = ordered.map((s) => {
      const lines = s.fields.length
        ? s.fields.map((f) => `    ${toSnake(f.rawKey)}: ${formatType(f.type, lang)}`)
        : ["    pass"];
      return `@dataclass\nclass ${s.name}:\n${lines.join("\n")}`;
    });
    return { code: header + blocks.join("\n\n"), count: ordered.length };
  }

  // Java
  const header = "import java.util.List;\n\n";
  const blocks = ordered.map((s) => {
    const lines = s.fields.map(
      (f) => `    public ${formatType(f.type, lang)} ${toCamel(f.rawKey)};`
    );
    return `public class ${s.name} {\n${lines.join("\n")}\n}`;
  });
  return { code: header + blocks.join("\n\n"), count: ordered.length };
}

export function renderTypeGenerator({ tool, container, apiJson, escapeHtml }) {
  const localState = {
    rawJson: SAMPLE_JSON,
    rootName: "UtilityConfig",
    language: "typescript",
    copied: false,
    saveStatus: null,
  };

  function evaluate() {
    if (!localState.rawJson.trim()) {
      return { empty: true, valid: false, error: null, code: "", count: 0 };
    }
    try {
      const parsed = JSON.parse(localState.rawJson);
      const { code, count } = generateTypes(parsed, localState.rootName || "Root", localState.language);
      return { empty: false, valid: true, error: null, code, count };
    } catch (err) {
      return { empty: false, valid: false, error: err.message, code: "", count: 0 };
    }
  }

  function render() {
    const res = evaluate();

    const statusBadge = res.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : res.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid JSON</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Syntax error</span></span>`;

    const extMap = { typescript: "ts", rust: "rs", go: "go", python: "py", java: "java" };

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
          <span id="tg-status">${statusBadge}</span>
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Target language</span>
          <span class="metric-value">${escapeHtml(localState.language)}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Generated types</span>
          <span class="metric-value" id="tg-count">${res.count}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Input status</span>
          <span class="metric-value ${res.valid ? "is-success" : res.empty ? "" : "is-error"}" id="tg-valid">
            ${res.empty ? "Empty" : res.valid ? "Valid" : "Invalid"}
          </span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">JSON sample</h2>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="tg-format-btn">Format JSON</button>
              <button type="button" class="btn btn-sm btn-ghost" id="tg-sample-btn">Sample</button>
              <button type="button" class="btn btn-sm btn-ghost" id="tg-clear-btn">Clear</button>
            </div>
          </div>

          <div class="diff-inputs-grid">
            <div class="field">
              <label class="field-label" for="tg-root-name">Root type name</label>
              <input id="tg-root-name" type="text" class="input technical-label" value="${escapeHtml(localState.rootName)}" />
            </div>
            <div class="field">
              <label class="field-label" for="tg-language">Target language</label>
              <select id="tg-language" class="select">
                <option value="typescript" ${localState.language === "typescript" ? "selected" : ""}>TypeScript</option>
                <option value="rust" ${localState.language === "rust" ? "selected" : ""}>Rust (serde)</option>
                <option value="go" ${localState.language === "go" ? "selected" : ""}>Go</option>
                <option value="python" ${localState.language === "python" ? "selected" : ""}>Python (dataclass)</option>
                <option value="java" ${localState.language === "java" ? "selected" : ""}>Java</option>
              </select>
            </div>
          </div>

          <textarea
            id="tg-json-input"
            class="code-editor ${!res.empty && !res.valid ? "is-error" : ""}"
            spellcheck="false"
            aria-label="JSON Sample"
            placeholder='{"id": 1, "name": "Example"}'
          >${escapeHtml(localState.rawJson)}</textarea>

          <div id="tg-error-box" class="feedback-box is-error" style="display:${!res.empty && !res.valid ? "flex" : "none"};">
            ${!res.empty && !res.valid ? escapeHtml(res.error) : ""}
          </div>
        </section>

        <section class="card">
          <div class="toolbar">
            <h2 class="card-title">Generated types (.${extMap[localState.language]})</h2>
          </div>

          <div id="tg-output-wrap">
            ${
              res.valid
                ? `<pre class="code-output">${escapeHtml(res.code)}</pre>`
                : `<div class="empty-state">${res.empty ? "Enter valid JSON on the left." : escapeHtml(res.error)}</div>`
            }
          </div>

          ${
            localState.saveStatus
              ? `<div class="feedback-box ${localState.saveStatus.ok ? "is-success" : "is-error"}">${escapeHtml(localState.saveStatus.message)}</div>`
              : ""
          }

          <div class="card-footer">
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="tg-copy-btn" ${!res.valid ? "disabled" : ""}>
                ${localState.copied ? "Copied" : "Copy code"}
              </button>
              <button type="button" class="btn btn-sm btn-secondary" id="tg-download-btn" ${!res.valid ? "disabled" : ""}>
                Download .${extMap[localState.language]}
              </button>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="tg-save-btn" ${!res.valid ? "disabled" : ""}>
              Save to output
            </button>
          </div>
        </section>
      </div>
    `;

    bindEvents(extMap[localState.language]);
  }

  function refreshLive() {
    const res = evaluate();
    document.getElementById("tg-count").textContent = String(res.count);
    const validEl = document.getElementById("tg-valid");
    validEl.textContent = res.empty ? "Empty" : res.valid ? "Valid" : "Invalid";
    validEl.className = `metric-value ${res.valid ? "is-success" : res.empty ? "" : "is-error"}`;

    document.getElementById("tg-status").innerHTML = res.empty
      ? `<span class="status status-info"><span class="status-dot"></span><span>Ready</span></span>`
      : res.valid
        ? `<span class="status status-operational"><span class="status-dot"></span><span>Valid JSON</span></span>`
        : `<span class="status status-error"><span class="status-dot"></span><span>Syntax error</span></span>`;

    document.getElementById("tg-json-input").classList.toggle("is-error", !res.empty && !res.valid);
    const errBox = document.getElementById("tg-error-box");
    errBox.style.display = !res.empty && !res.valid ? "flex" : "none";
    errBox.textContent = !res.empty && !res.valid ? res.error : "";

    document.getElementById("tg-output-wrap").innerHTML = res.valid
      ? `<pre class="code-output">${escapeHtml(res.code)}</pre>`
      : `<div class="empty-state">${res.empty ? "Enter valid JSON on the left." : escapeHtml(res.error)}</div>`;

    document.getElementById("tg-copy-btn").disabled = !res.valid;
    document.getElementById("tg-download-btn").disabled = !res.valid;
    document.getElementById("tg-save-btn").disabled = !res.valid;
  }

  function bindEvents(ext) {
    document.getElementById("tg-root-name")?.addEventListener("input", (e) => {
      localState.rootName = e.target.value;
      localState.copied = false;
      refreshLive();
    });

    document.getElementById("tg-language")?.addEventListener("change", (e) => {
      localState.language = e.target.value;
      localState.copied = false;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("tg-json-input")?.addEventListener("input", (e) => {
      localState.rawJson = e.target.value;
      localState.copied = false;
      localState.saveStatus = null;
      refreshLive();
    });

    document.getElementById("tg-format-btn")?.addEventListener("click", () => {
      try {
        localState.rawJson = JSON.stringify(JSON.parse(localState.rawJson), null, 2);
        render();
      } catch {
        // Keep current invalid JSON and show error
      }
    });

    document.getElementById("tg-sample-btn")?.addEventListener("click", () => {
      localState.rawJson = SAMPLE_JSON;
      localState.saveStatus = null;
      render();
    });

    document.getElementById("tg-clear-btn")?.addEventListener("click", () => {
      localState.rawJson = "";
      localState.saveStatus = null;
      render();
    });

    document.getElementById("tg-copy-btn")?.addEventListener("click", async () => {
      const res = evaluate();
      if (!res.valid) return;
      await navigator.clipboard.writeText(res.code);
      localState.copied = true;
      render();
    });

    document.getElementById("tg-download-btn")?.addEventListener("click", () => {
      const res = evaluate();
      if (!res.valid) return;
      const blob = new Blob([res.code], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${toSnake(localState.rootName || "types")}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("tg-save-btn")?.addEventListener("click", async () => {
      const res = evaluate();
      if (!res.valid) return;
      try {
        const apiRes = await apiJson(`/api/tools/${encodeURIComponent(tool.name)}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            args: {
              language: localState.language,
              code: res.code,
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
