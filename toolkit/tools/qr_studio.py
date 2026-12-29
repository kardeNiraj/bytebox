"""QR Studio — Generate scannable QR codes (SVG/PNG) for URLs, Wi-Fi, vCards, email, and text."""

from __future__ import annotations

import io
from typing import Any

import segno

from ..base import BaseTool, ToolParam, ToolResult


class QrStudioTool(BaseTool):
    """Generate QR codes for URLs, Wi-Fi, contact cards, email, and text."""

    name = "qr-studio"
    title = "QR Studio"
    description = (
        "Generate scannable SVG and PNG QR codes for URLs, Wi-Fi networks, vCard contacts, email, and plain text."
    )
    category = "Productivity"
    params = (
        ToolParam(
            name="payload",
            label="QR Payload",
            param_type="string",
            description="Encoded QR text (URL, WIFI:..., BEGIN:VCARD..., mailto:..., or plain text)",
            required=True,
            default=None,
        ),
        ToolParam(
            name="format",
            label="Output Format",
            param_type="select",
            description="SVG vector or PNG raster",
            required=False,
            default="svg",
            choices=("svg", "png"),
        ),
        ToolParam(
            name="error_level",
            label="Error Correction",
            param_type="select",
            description="QR error correction level",
            required=False,
            default="M",
            choices=("L", "M", "Q", "H"),
        ),
        ToolParam(
            name="scale",
            label="Scale",
            param_type="string",
            description="Pixel scale per module (2-20)",
            required=False,
            default="8",
        ),
    )

    def run(self, **kwargs: Any) -> ToolResult:
        payload = str(kwargs.get("payload") or "").strip()
        if not payload:
            return ToolResult(
                tool=self.name,
                success=False,
                message="Missing required parameter: payload",
            )

        fmt = str(kwargs.get("format", "svg")).strip().lower()
        if fmt not in ("svg", "png"):
            return ToolResult(
                tool=self.name,
                success=False,
                message=f"Unsupported format: {fmt}",
            )

        err_lvl = str(kwargs.get("error_level", "M")).strip().upper()
        if err_lvl not in ("L", "M", "Q", "H"):
            err_lvl = "M"

        try:
            scale = max(2, min(20, int(kwargs.get("scale", 8))))
        except (TypeError, ValueError):
            scale = 8

        label = str(kwargs.get("label") or "qr").strip().replace(" ", "_") or "qr"

        try:
            qr = segno.make(payload, error=err_lvl)
            dst = self.resolve_output_path(f"{label}.{fmt}", fmt)

            svg_markup = None
            if fmt == "svg":
                buf = io.BytesIO()
                qr.save(
                    buf,
                    kind="svg",
                    scale=scale,
                    border=4,
                    dark="#000000",
                    light="#ffffff",
                    omitsize=True,
                    xmldecl=False,
                )
                svg_bytes = buf.getvalue()
                dst.write_bytes(svg_bytes)
                svg_markup = svg_bytes.decode("utf-8")
            else:
                qr.save(
                    str(dst),
                    kind="png",
                    scale=scale,
                    border=4,
                    dark="#000000",
                    light="#ffffff",
                )
                svg_buf = io.BytesIO()
                qr.save(
                    svg_buf,
                    kind="svg",
                    scale=6,
                    border=4,
                    dark="#000000",
                    light="#ffffff",
                    omitsize=True,
                    xmldecl=False,
                )
                svg_markup = svg_buf.getvalue().decode("utf-8")

            return ToolResult(
                tool=self.name,
                success=True,
                message=f"Saved {dst.name}",
                output_path=str(dst),
                metadata={
                    "output_filename": dst.name,
                    "format": fmt,
                    "version": qr.version,
                    "error_level": err_lvl,
                    "size_bytes": dst.stat().st_size,
                    "svg": svg_markup,
                },
            )
        except Exception as exc:
            return ToolResult(tool=self.name, success=False, message=str(exc))
