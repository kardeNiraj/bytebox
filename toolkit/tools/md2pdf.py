"""Markdown-to-PDF utility tool supporting Pandoc tables, GFM tables, and checkboxes."""

from __future__ import annotations

import html
import re
from pathlib import Path
from typing import Any

import markdown
from weasyprint import CSS, HTML
from weasyprint.text.fonts import FontConfiguration

from ..base import BaseTool, ToolParam, ToolResult

# ---------------------------------------------------------------------------
# SVG icons for task-list checkboxes (crisp at any zoom level in PDF)
# ---------------------------------------------------------------------------
_SVG_UNCHECKED = (
    '<svg class="cb-icon" viewBox="0 0 16 16" width="13" height="13" '
    'aria-hidden="true">'
    '<rect x="1.25" y="1.25" width="13.5" height="13.5" rx="2.5" '
    'fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>'
    "</svg>"
)

_SVG_CHECKED = (
    '<svg class="cb-icon" viewBox="0 0 16 16" width="13" height="13" '
    'aria-hidden="true">'
    '<rect x="1" y="1" width="14" height="14" rx="2.5" '
    'fill="#0f766e" stroke="#0f766e" stroke-width="1.5"/>'
    '<path d="M4.2 8.3 L6.8 10.9 L11.8 5.2" fill="none" stroke="#ffffff" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    "</svg>"
)

_RULE_FULL_RE = re.compile(r"^\s*-{10,}\s*$")
_RULE_COLS_RE = re.compile(r"^\s*(-+(?:\s+-+)+)\s*$")
_TASK_LI_RE = re.compile(
    r"<li>\s*(?:<p>)?\s*\[([ xX])\]\s*(.*?)\s*(?:</p>)?\s*</li>",
    re.DOTALL,
)
_INLINE_CODE_URL_RE = re.compile(r"(`[^`]+`|https?://\S+)")
_EM_DASH_RE = re.compile(r"(?<!-)---(?!-)")
_EN_DASH_RE = re.compile(r"(?<!-)--(?!-)")
_COL_SPAN_RE = re.compile(r"-+")
_ORDERED_START_RE = re.compile(r"^\d+\.\s")
_SOFT_WRAP_RE = re.compile(r"\s*\n\s*")
_INLINE_BULLET_HEAD_RE = re.compile(r":\s+-\s+")
_INLINE_BULLET_SEP_RE = re.compile(r"\s+-\s+")
_INLINE_NUM_HEAD_RE = re.compile(r":\s+1\.\s+")
_INLINE_NUM_SEP_RE = re.compile(r"\s+\d+\.\s+")
_HARD_BREAK_RE = re.compile(r"\\\r?\n")
_HR_LINE_RE = re.compile(r"^-{3,}$")
_BARE_URL_RE = re.compile(r"(?<![(\"<'])(https?://[^\s<>)\]]+)")
_TASK_UL_RE = re.compile(r"<ul>\s*(?=<li class=\"task-item)")
_H1_RE = re.compile(r"^#\s+(.+)$", flags=re.MULTILINE)
_MD_STRIP_RE = re.compile(r"[*_`]")

_FONT_CONFIG = FontConfiguration()
_CSS_CACHE: dict[str, CSS] = {}


def _replace_dashes_in_text(text: str) -> str:
    """Convert --- to em-dash and -- to en-dash outside inline code/URLs."""
    parts = _INLINE_CODE_URL_RE.split(text)
    for idx, part in enumerate(parts):
        if idx % 2 == 0:
            part = _EM_DASH_RE.sub("—", part)
            part = _EN_DASH_RE.sub("–", part)
            parts[idx] = part
    return "".join(parts)


def _col_spans(sep_line: str) -> list[tuple[int, int]]:
    return [(m.start(), m.end()) for m in _COL_SPAN_RE.finditer(sep_line)]


def _slice_cell(line: str, start: int, end: int, is_last: bool) -> str:
    if start >= len(line):
        return ""
    if is_last:
        return line[start:].strip()
    return line[start:end].strip()


def _detect_alignments(
    header_lines: list[str],
    spans: list[tuple[int, int]],
) -> list[str]:
    """Infer column alignment (left, right, center) from header positioning."""
    alignments: list[str] = []
    sample = next((ln for ln in header_lines if ln.strip()), "")
    for idx, (s, e) in enumerate(spans):
        raw = sample[s:] if idx == len(spans) - 1 else sample[s:e]
        stripped = raw.strip()
        if not stripped:
            alignments.append("left")
            continue
        leading = len(raw) - len(raw.lstrip(" "))
        trailing = len(raw) - len(raw.rstrip(" "))
        if idx == len(spans) - 1:
            col_width = e - s
            if len(raw.rstrip()) == col_width and leading >= 2:
                alignments.append("right")
            else:
                alignments.append("left")
        else:
            if leading >= 2 and trailing == 0:
                alignments.append("right")
            elif leading >= 2 and trailing >= 2 and abs(leading - trailing) <= 2:
                alignments.append("center")
            else:
                alignments.append("left")
    return alignments


def _render_inline_md(text: str) -> str:
    text = _replace_dashes_in_text(text)
    rendered = markdown.markdown(text, extensions=[])
    if rendered.startswith("<p>") and rendered.endswith("</p>"):
        rendered = rendered[3:-4]
    return rendered


def _build_html_table(
    headers: list[str],
    rows: list[list[str]],
    alignments: list[str],
) -> str:
    parts = ['<div class="table-wrap"><table>', "<thead><tr>"]
    for h, align in zip(headers, alignments):
        parts.append(f'<th style="text-align:{align}">{_render_inline_md(h)}</th>')
    parts.append("</tr></thead>")

    if rows:
        parts.append("<tbody>")
        for row in rows:
            first_plain = _MD_STRIP_RE.sub("", row[0]).strip().lower()
            is_total = first_plain.startswith("total")
            tr_cls = ' class="total-row"' if is_total else ""
            parts.append(f"<tr{tr_cls}>")
            for cell, align in zip(row, alignments):
                parts.append(
                    f'<td style="text-align:{align}">{_render_inline_md(cell)}</td>'
                )
            parts.append("</tr>")
        parts.append("</tbody>")

    parts.append("</table></div>")
    return "\n".join(parts)


def _parse_multiline_table(lines: list[str], start: int) -> tuple[str, int] | None:
    n = len(lines)
    if start + 3 >= n or not _RULE_FULL_RE.match(lines[start]):
        return None

    sep_idx = None
    for k in range(start + 1, min(start + 8, n)):
        if _RULE_COLS_RE.match(lines[k]):
            sep_idx = k
            break
    if sep_idx is None:
        return None

    end_idx = None
    for k in range(sep_idx + 1, n):
        if _RULE_FULL_RE.match(lines[k]):
            end_idx = k
            break
    if end_idx is None:
        return None

    sep_line = lines[sep_idx]
    spans = _col_spans(sep_line)
    ncols = len(spans)
    header_lines = lines[start + 1 : sep_idx]
    alignments = _detect_alignments(header_lines, spans)

    headers = [""] * ncols
    for hl in header_lines:
        for c, (s, e) in enumerate(spans):
            piece = _slice_cell(hl, s, e, c == ncols - 1)
            if piece:
                headers[c] = f"{headers[c]} {piece}".strip()

    body_lines = lines[sep_idx + 1 : end_idx]
    has_blank_sep = any(not ln.strip() for ln in body_lines)

    rows: list[list[str]] = []
    if has_blank_sep:
        current_block: list[str] = []
        for ln in body_lines:
            if not ln.strip():
                if current_block:
                    row = [""] * ncols
                    for bl in current_block:
                        for c, (s, e) in enumerate(spans):
                            piece = _slice_cell(bl, s, e, c == ncols - 1)
                            if piece:
                                row[c] = f"{row[c]} {piece}".strip()
                    rows.append(row)
                    current_block = []
            else:
                current_block.append(ln)
        if current_block:
            row = [""] * ncols
            for bl in current_block:
                for c, (s, e) in enumerate(spans):
                    piece = _slice_cell(bl, s, e, c == ncols - 1)
                    if piece:
                        row[c] = f"{row[c]} {piece}".strip()
            rows.append(row)
    else:
        for ln in body_lines:
            if ln.strip():
                rows.append(
                    [_slice_cell(ln, s, e, c == ncols - 1) for c, (s, e) in enumerate(spans)]
                )

    return _build_html_table(headers, rows, alignments), end_idx + 1


def _parse_simple_table(lines: list[str], start: int) -> tuple[str, int] | None:
    n = len(lines)
    if start + 2 >= n:
        return None
    if not lines[start].strip() or not _RULE_COLS_RE.match(lines[start + 1]):
        return None

    sep_line = lines[start + 1]
    spans = _col_spans(sep_line)
    ncols = len(spans)
    header_line = lines[start]
    alignments = _detect_alignments([header_line], spans)

    headers = [
        _slice_cell(header_line, s, e, c == ncols - 1)
        for c, (s, e) in enumerate(spans)
    ]

    rows: list[list[str]] = []
    idx = start + 2
    while idx < n and lines[idx].strip():
        if _RULE_FULL_RE.match(lines[idx]):
            idx += 1
            break
        ln = lines[idx]
        rows.append(
            [_slice_cell(ln, s, e, c == ncols - 1) for c, (s, e) in enumerate(spans)]
        )
        idx += 1

    return _build_html_table(headers, rows, alignments), idx


def _convert_pandoc_tables(text: str) -> str:
    lines = text.splitlines()
    out: list[str] = []
    i = 0
    in_fence = False

    while i < len(lines):
        stripped = lines[i].strip()
        if stripped.startswith("```") or stripped.startswith("~~~"):
            in_fence = not in_fence
            out.append(lines[i])
            i += 1
            continue

        if not in_fence:
            if _RULE_FULL_RE.match(lines[i]):
                parsed = _parse_multiline_table(lines, i)
                if parsed is not None:
                    table_html, next_i = parsed
                    out.extend(["", table_html, ""])
                    i = next_i
                    continue

            if i + 1 < len(lines) and _RULE_COLS_RE.match(lines[i + 1]):
                parsed = _parse_simple_table(lines, i)
                if parsed is not None:
                    table_html, next_i = parsed
                    out.extend(["", table_html, ""])
                    i = next_i
                    continue

        out.append(lines[i])
        i += 1

    return "\n".join(out)


def _normalize_inline_lists(md_text: str) -> str:
    paragraphs = re.split(r"\n{2,}", md_text)
    normalized: list[str] = []

    for para in paragraphs:
        stripped = para.lstrip()
        if (
            not stripped
            or stripped.startswith(("#", ">", "-", "*", "+", "<", "```", "~~~"))
            or _ORDERED_START_RE.match(stripped)
        ):
            normalized.append(para)
            continue

        flat = _SOFT_WRAP_RE.sub(" ", para)

        if _INLINE_BULLET_HEAD_RE.search(flat):
            head, rest = _INLINE_BULLET_HEAD_RE.split(flat, maxsplit=1)
            items = _INLINE_BULLET_SEP_RE.split(rest)
            if len(items) >= 2:
                bullets = "\n".join(f"- {item.strip()}" for item in items if item.strip())
                normalized.append(f"{head}:\n\n{bullets}")
                continue

        if _INLINE_NUM_HEAD_RE.search(flat):
            head, rest = _INLINE_NUM_HEAD_RE.split(flat, maxsplit=1)
            items = _INLINE_NUM_SEP_RE.split(rest)
            if len(items) >= 2:
                numbered = "\n".join(
                    f"{i}. {item.strip()}" for i, item in enumerate(items, start=1) if item.strip()
                )
                normalized.append(f"{head}:\n\n{numbered}")
                continue

        normalized.append(para)

    return "\n\n".join(normalized)


def _preprocess_markdown(raw_md: str) -> str:
    text = _convert_pandoc_tables(raw_md)
    text = _HARD_BREAK_RE.sub("<br />\n", text)
    text = _normalize_inline_lists(text)

    out_lines: list[str] = []
    in_fence = False
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("```") or s.startswith("~~~"):
            in_fence = not in_fence
            out_lines.append(line)
        elif in_fence or s.startswith("<") or _HR_LINE_RE.match(s):
            out_lines.append(line)
        else:
            out_lines.append(_replace_dashes_in_text(line))
    text = "\n".join(out_lines)

    text = _BARE_URL_RE.sub(r"[\1](\1)", text)
    return text


def _enhance_task_lists(html_body: str) -> str:
    def _replace_li(match: re.Match[str]) -> str:
        state = match.group(1)
        content = match.group(2)
        is_checked = state.lower() == "x"
        icon = _SVG_CHECKED if is_checked else _SVG_UNCHECKED
        cls = "task-item checked" if is_checked else "task-item"
        return (
            f'<li class="{cls}">'
            f'<span class="task-box">{icon}</span>'
            f'<span class="task-label">{content}</span>'
            f"</li>"
        )

    html_body = _TASK_LI_RE.sub(_replace_li, html_body)
    html_body = _TASK_UL_RE.sub('<ul class="task-list">', html_body)
    return html_body


def _extract_title(raw_md: str, fallback: str) -> str:
    m = _H1_RE.search(raw_md)
    if m:
        return _replace_dashes_in_text(m.group(1).strip())
    return fallback


def _build_css(doc_title: str, page_size: str) -> str:
    # Escape quotes/backslashes for CSS string content
    safe_title = doc_title.replace("\\", "\\\\").replace('"', '\\"')
    return f"""
@page {{
    size: {page_size};
    margin: 18mm 16mm 18mm 16mm;
    @top-left {{
        content: "{safe_title}";
        font-family: -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
        font-size: 8pt;
        color: #64748b;
        border-bottom: 0.5pt solid #e2e8f0;
        padding-bottom: 4pt;
        margin-bottom: 6pt;
    }}
    @bottom-right {{
        content: "Page " counter(page) " of " counter(pages);
        font-family: -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
        font-size: 8pt;
        color: #64748b;
    }}
}}

@page :first {{
    margin-top: 16mm;
    @top-left {{
        content: none;
        border: none;
    }}
}}

* {{ box-sizing: border-box; }}

body {{
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue",
                 "Arial Unicode MS", "Noto Sans", sans-serif;
    font-size: 9.8pt;
    line-height: 1.52;
    color: #1e293b;
    margin: 0;
    padding: 0;
}}

h1 {{
    font-size: 21pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0 0 4pt 0;
    padding-bottom: 6pt;
    border-bottom: 2pt solid #0f766e;
    letter-spacing: -0.02em;
    line-height: 1.2;
}}

h1 + h2 {{
    font-size: 11.5pt;
    font-weight: 500;
    color: #475569;
    border-bottom: none;
    margin: 2pt 0 12pt 0;
    padding: 0;
}}

h2 {{
    font-size: 13.5pt;
    font-weight: 700;
    color: #0f766e;
    margin: 18pt 0 8pt 0;
    padding-bottom: 3pt;
    border-bottom: 1pt solid #cbd5e1;
    break-after: avoid;
    page-break-after: avoid;
}}

h3 {{
    font-size: 11pt;
    font-weight: 700;
    color: #0f172a;
    margin: 12pt 0 5pt 0;
    break-after: avoid;
    page-break-after: avoid;
}}

h4 {{
    font-size: 10pt;
    font-weight: 700;
    color: #334155;
    margin: 10pt 0 4pt 0;
    break-after: avoid;
}}

p {{ margin: 0 0 7pt 0; orphans: 3; widows: 3; }}
strong {{ color: #0f172a; font-weight: 600; }}
a {{ color: #0f766e; text-decoration: underline; text-underline-offset: 2pt; }}
hr {{ border: none; border-top: 1pt solid #e2e8f0; margin: 14pt 0; }}

blockquote {{
    margin: 10pt 0 12pt 0;
    padding: 8pt 12pt;
    background-color: #f0fdfa;
    border-left: 3pt solid #0f766e;
    border-radius: 0 4pt 4pt 0;
    color: #134e4a;
    font-size: 9.4pt;
    break-inside: avoid;
    page-break-inside: avoid;
}}
blockquote p:last-child {{ margin-bottom: 0; }}

ul, ol {{ margin: 4pt 0 8pt 0; padding-left: 16pt; }}
li {{ margin-bottom: 3pt; break-inside: avoid; }}

ul.task-list {{ list-style: none; padding-left: 2pt; margin: 5pt 0 10pt 0; }}
li.task-item {{
    display: flex;
    align-items: flex-start;
    gap: 7pt;
    margin-bottom: 4.5pt;
    break-inside: avoid;
}}
.task-box {{ flex: 0 0 auto; display: inline-flex; align-items: center; padding-top: 1.5pt; }}
.cb-icon {{ display: block; }}
.task-label {{ flex: 1 1 auto; }}
li.task-item.checked .task-label {{ color: #64748b; text-decoration: line-through; }}

.table-wrap {{ margin: 8pt 0 12pt 0; }}
table {{ width: 100%; border-collapse: collapse; font-size: 9pt; line-height: 1.4; }}
thead {{ display: table-header-group; }}
tr {{ break-inside: avoid; page-break-inside: avoid; }}
th {{
    background-color: #0f766e;
    color: #ffffff;
    font-weight: 600;
    padding: 6pt 8pt;
    border: 0.5pt solid #0f766e;
    vertical-align: bottom;
}}
td {{
    padding: 5.5pt 8pt;
    border-bottom: 0.5pt solid #cbd5e1;
    border-left: 0.5pt solid #e2e8f0;
    border-right: 0.5pt solid #e2e8f0;
    vertical-align: top;
}}
tbody tr:nth-child(even) td {{ background-color: #f8fafc; }}
tbody tr.total-row td {{
    background-color: #f0fdfa;
    border-top: 1.2pt solid #0f766e;
    border-bottom: 1.2pt solid #0f766e;
    font-weight: 700;
    color: #0f172a;
}}

code {{
    font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
    font-size: 8.6pt;
    background-color: #f1f5f9;
    padding: 1pt 3.5pt;
    border-radius: 2.5pt;
    color: #0f172a;
}}
pre {{
    background-color: #f8fafc;
    border: 0.5pt solid #cbd5e1;
    border-radius: 4pt;
    padding: 8pt 10pt;
    overflow-x: auto;
    break-inside: avoid;
}}
pre code {{ background: none; padding: 0; }}
"""


def _get_cached_base_css(page_size: str) -> CSS:
    if page_size not in _CSS_CACHE:
        _CSS_CACHE[page_size] = CSS(string=_build_css("", page_size), font_config=_FONT_CONFIG)
    return _CSS_CACHE[page_size]


def _build_html_doc(body_html: str, doc_title: str, inline_css: str | None = None) -> str:
    escaped_title = html.escape(doc_title)
    style_tag = f"<style>{inline_css}</style>\n" if inline_css else ""
    return (
        f'<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n'
        f"<title>{escaped_title}</title>\n{style_tag}</head>\n"
        f"<body>\n{body_html}\n</body>\n</html>\n"
    )


class Md2PdfTool(BaseTool):
    """Convert Markdown files (including Pandoc tables and checkboxes) to PDF."""

    name = "md2pdf"
    title = "Markdown to PDF"
    description = (
        "Convert a Markdown file (supporting Pandoc multiline/simple tables, "
        "GFM pipe tables, and task-list checkboxes) into a styled PDF."
    )
    category = "Documents"
    params = (
        ToolParam(
            name="input_path",
            label="Markdown File",
            param_type="file_path",
            description="Path to the source .md file",
            required=True,
        ),
        ToolParam(
            name="output_path",
            label="Output PDF Path",
            param_type="output_path",
            description="Optional destination .pdf path (defaults to output/md2pdf/<name>_<timestamp>.pdf)",
            required=False,
            default=None,
        ),
        ToolParam(
            name="page_size",
            label="Page Size",
            param_type="select",
            description="Target PDF page format",
            required=False,
            default="A4",
            choices=("A4", "Letter"),
        ),
        ToolParam(
            name="save_html",
            label="Save Intermediate HTML",
            param_type="boolean",
            description="Also write the rendered HTML alongside the PDF",
            required=False,
            default=False,
        ),
    )

    def convert(
        self,
        input_path: str | Path,
        output_path: str | Path | None = None,
        page_size: str = "A4",
        save_html: bool = False,
    ) -> Path:
        """Convert a Markdown file to PDF and return the output Path."""
        src = self.resolve_input_path(input_path)

        dst = self.resolve_output_path(src, "pdf", output_path)
        if page_size not in ("A4", "Letter"):
            raise ValueError(f"Unsupported page_size '{page_size}'. Choose 'A4' or 'Letter'.")

        raw_md = src.read_text(encoding="utf-8")
        doc_title = _extract_title(raw_md, src.stem.replace("_", " "))
        preprocessed = _preprocess_markdown(raw_md)

        html_body = markdown.markdown(
            preprocessed,
            extensions=["tables", "fenced_code", "sane_lists"],
        )
        html_body = _enhance_task_lists(html_body)

        if save_html:
            full_css = _build_css(doc_title, page_size)
            dst.with_suffix(".html").write_text(
                _build_html_doc(html_body, doc_title, inline_css=full_css),
                encoding="utf-8",
            )

        # Reuse cached base CSS + FontConfiguration; only pass tiny @page header override
        safe_title = doc_title.replace("\\", "\\\\").replace('"', '\\"')
        header_css = CSS(
            string=f'@page {{ @top-left {{ content: "{safe_title}"; }} }}',
            font_config=_FONT_CONFIG,
        )
        HTML(string=_build_html_doc(html_body, doc_title), base_url=str(src.parent)).write_pdf(
            str(dst),
            stylesheets=[_get_cached_base_css(page_size), header_css],
            font_config=_FONT_CONFIG,
        )
        return dst

    def run(self, **kwargs: Any) -> ToolResult:
        """UI/registry-compatible execution entry point."""
        input_path = kwargs.get("input_path")
        if not input_path:
            return ToolResult(
                tool=self.name,
                success=False,
                message="Missing required parameter: input_path",
            )
        try:
            raw_save_html = kwargs.get("save_html", False)
            save_html = (
                raw_save_html.strip().lower() in ("1", "true", "yes", "on")
                if isinstance(raw_save_html, str)
                else bool(raw_save_html)
            )
            out = self.convert(
                input_path=input_path,
                output_path=kwargs.get("output_path"),
                page_size=kwargs.get("page_size", "A4"),
                save_html=save_html,
            )
            return ToolResult(
                tool=self.name,
                success=True,
                message=f"Generated PDF: {out.name}",
                output_path=str(out),
                metadata={"size_bytes": out.stat().st_size},
            )
        except Exception as exc:
            return ToolResult(
                tool=self.name,
                success=False,
                message=str(exc),
            )
