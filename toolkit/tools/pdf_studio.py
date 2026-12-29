"""PDF Studio — Merge, split, rotate, reorder, and extract PDF pages."""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

from pypdf import PdfReader, PdfWriter

from ..base import BaseTool, ToolParam, ToolResult


def _parse_page_ranges(spec: str, total_pages: int) -> list[list[int]]:
    """Parse '1-3, 5, 6-8' into groups of 1-indexed page numbers."""
    groups: list[list[int]] = []
    for part in spec.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            a_str, b_str = token.split("-", 1)
            start = max(1, int(a_str.strip()))
            end = min(total_pages, int(b_str.strip()))
            if start <= end:
                groups.append(list(range(start, end + 1)))
        else:
            p = int(token)
            if 1 <= p <= total_pages:
                groups.append([p])
    return groups


class PdfStudioTool(BaseTool):
    """Merge, split, rotate, reorder, and extract PDF pages."""

    name = "pdf-studio"
    title = "PDF Studio"
    description = (
        "Merge, split, rotate, reorder, and extract PDF pages with a visual page organizer."
    )
    category = "Documents"
    params = (
        ToolParam(
            name="action",
            label="Action",
            param_type="select",
            description="Operation to perform (inspect, organize, split)",
            required=True,
            default="organize",
            choices=("inspect", "organize", "split"),
        ),
        ToolParam(
            name="file",
            label="PDF File",
            param_type="file_path",
            description="Source PDF file in input/pdf-studio/",
            required=False,
            default=None,
        ),
        ToolParam(
            name="pages",
            label="Page Plan",
            param_type="string",
            description="JSON list of {file, page, rotate} entries for organize",
            required=False,
            default=None,
        ),
        ToolParam(
            name="ranges",
            label="Split Ranges",
            param_type="string",
            description="Comma-separated page ranges for split (e.g. 1-3, 4-5; blank = every page)",
            required=False,
            default=None,
        ),
    )

    def _inspect_file(self, filename: str) -> ToolResult:
        src = self.resolve_input_path(filename)
        reader = PdfReader(str(src))
        pages_meta = []
        for idx, page in enumerate(reader.pages, start=1):
            box = page.mediabox
            pages_meta.append(
                {
                    "file": src.name,
                    "page": idx,
                    "width": round(float(box.width), 1),
                    "height": round(float(box.height), 1),
                    "rotation": int(page.get("/Rotate") or 0),
                }
            )
        return ToolResult(
            tool=self.name,
            success=True,
            message=f"Inspected {src.name} ({len(pages_meta)} pages)",
            metadata={"file": src.name, "page_count": len(pages_meta), "pages": pages_meta},
        )

    def _organize_pages(self, pages_raw: Any, output_name: str | None = None) -> ToolResult:
        if isinstance(pages_raw, str):
            pages = json.loads(pages_raw)
        elif isinstance(pages_raw, list):
            pages = pages_raw
        else:
            raise ValueError("Missing or invalid `pages` plan.")

        if not pages:
            raise ValueError("Select at least one page to build the output PDF.")

        readers: dict[str, PdfReader] = {}
        writer = PdfWriter()

        for item in pages:
            fname = item["file"]
            page_num = int(item["page"])
            rotate_deg = int(item.get("rotate", 0)) % 360

            if fname not in readers:
                src = self.resolve_input_path(fname)
                readers[fname] = PdfReader(str(src))

            reader = readers[fname]
            if page_num < 1 or page_num > len(reader.pages):
                raise ValueError(f"Page {page_num} out of range for {fname} (1..{len(reader.pages)})")

            page = reader.pages[page_num - 1]
            added = writer.add_page(page)
            if rotate_deg:
                added.rotate(rotate_deg)

        base_name = output_name or Path(pages[0]["file"]).stem
        dst = self.resolve_output_path(f"{base_name}_organized.pdf", "pdf")
        with dst.open("wb") as f:
            writer.write(f)

        return ToolResult(
            tool=self.name,
            success=True,
            message=f"Generated {dst.name} ({len(writer.pages)} pages)",
            output_path=str(dst),
            metadata={"page_count": len(writer.pages), "size_bytes": dst.stat().st_size},
        )

    def _split_pdf(self, filename: str, ranges_spec: str | None) -> ToolResult:
        src = self.resolve_input_path(filename)
        reader = PdfReader(str(src))
        total = len(reader.pages)

        if ranges_spec and ranges_spec.strip():
            groups = _parse_page_ranges(ranges_spec, total)
            if not groups:
                raise ValueError("No valid page ranges found.")
        else:
            groups = [[p] for p in range(1, total + 1)]

        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        out_dir = (self.output_root / self.name).resolve()
        out_dir.mkdir(parents=True, exist_ok=True)

        created: list[str] = []
        for idx, group in enumerate(groups, start=1):
            writer = PdfWriter()
            for p in group:
                writer.add_page(reader.pages[p - 1])
            label = f"p{group[0]}" if len(group) == 1 else f"p{group[0]}-{group[-1]}"
            dst = out_dir / f"{src.stem}_{label}_{ts}_{idx}.pdf"
            with dst.open("wb") as f:
                writer.write(f)
            created.append(dst.name)

        return ToolResult(
            tool=self.name,
            success=True,
            message=f"Split {src.name} into {len(created)} PDF file(s)",
            output_path=str(out_dir / created[0]),
            metadata={"files": created, "count": len(created)},
        )

    def run(self, **kwargs: Any) -> ToolResult:
        action = str(kwargs.get("action", "organize")).strip().lower()
        try:
            if action == "inspect":
                file_arg = kwargs.get("file")
                if not file_arg:
                    raise ValueError("Missing required parameter: file")
                return self._inspect_file(str(file_arg))

            if action == "split":
                file_arg = kwargs.get("file")
                if not file_arg:
                    raise ValueError("Missing required parameter: file")
                return self._split_pdf(str(file_arg), kwargs.get("ranges"))

            if action == "organize":
                return self._organize_pages(kwargs.get("pages"), kwargs.get("output_name"))

            raise ValueError(f"Unsupported action: {action}")
        except Exception as exc:
            return ToolResult(tool=self.name, success=False, message=str(exc))
