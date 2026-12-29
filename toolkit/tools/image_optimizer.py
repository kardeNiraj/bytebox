"""Image Optimizer — Compress, resize, and convert PNG, JPEG, and WebP images."""

from __future__ import annotations

from typing import Any

from PIL import Image, ImageOps

from ..base import BaseTool, ToolParam, ToolResult

_FORMAT_MAP = {
    "jpeg": ("JPEG", "jpg"),
    "jpg": ("JPEG", "jpg"),
    "png": ("PNG", "png"),
    "webp": ("WEBP", "webp"),
}


class ImageOptimizerTool(BaseTool):
    """Compress, resize, and convert PNG, JPEG, and WebP images."""

    name = "image-optimizer"
    title = "Image Optimizer"
    description = (
        "Compress images, resize while preserving aspect ratio, convert between PNG, JPEG, and WebP, "
        "and compare before/after file sizes."
    )
    category = "Documents"
    params = (
        ToolParam(
            name="action",
            label="Action",
            param_type="select",
            description="Operation to perform",
            required=False,
            default="optimize",
            choices=("inspect", "optimize"),
        ),
        ToolParam(
            name="file",
            label="Image File",
            param_type="file_path",
            description="Source image in input/image-optimizer/",
            required=True,
            default=None,
        ),
        ToolParam(
            name="format",
            label="Output Format",
            param_type="select",
            description="Target image format",
            required=False,
            default="webp",
            choices=("webp", "jpeg", "png", "original"),
        ),
        ToolParam(
            name="quality",
            label="Quality",
            param_type="string",
            description="Compression quality (1-100, for JPEG/WebP)",
            required=False,
            default="82",
        ),
        ToolParam(
            name="max_width",
            label="Max Width (px)",
            param_type="string",
            description="Optional maximum width in pixels",
            required=False,
            default=None,
        ),
        ToolParam(
            name="max_height",
            label="Max Height (px)",
            param_type="string",
            description="Optional maximum height in pixels",
            required=False,
            default=None,
        ),
    )

    def _inspect(self, filename: str) -> ToolResult:
        src = self.resolve_input_path(filename)
        before_bytes = src.stat().st_size
        with Image.open(src) as img:
            img = ImageOps.exif_transpose(img)
            w, h = img.size
            fmt = (img.format or src.suffix.lstrip(".")).upper()
        return ToolResult(
            tool=self.name,
            success=True,
            message=f"{src.name}: {w}×{h} {fmt}",
            metadata={
                "file": src.name,
                "width": w,
                "height": h,
                "format": fmt,
                "size_bytes": before_bytes,
            },
        )

    def _optimize(self, kwargs: dict[str, Any]) -> ToolResult:
        file_arg = kwargs.get("file")
        if not file_arg:
            raise ValueError("Missing required parameter: file")

        src = self.resolve_input_path(str(file_arg))
        before_bytes = src.stat().st_size

        fmt_choice = str(kwargs.get("format", "webp")).strip().lower()
        quality_raw = kwargs.get("quality", 82)
        quality = max(1, min(100, int(quality_raw)))

        max_w_raw = kwargs.get("max_width")
        max_h_raw = kwargs.get("max_height")
        max_w = int(max_w_raw) if max_w_raw not in (None, "", 0, "0") else None
        max_h = int(max_h_raw) if max_h_raw not in (None, "", 0, "0") else None

        with Image.open(src) as raw_img:
            img = ImageOps.exif_transpose(raw_img)
            orig_w, orig_h = img.size
            orig_fmt = (raw_img.format or src.suffix.lstrip(".") or "png").lower()

            if fmt_choice == "original":
                pil_fmt, ext = _FORMAT_MAP.get(orig_fmt, ("PNG", "png"))
            elif fmt_choice in _FORMAT_MAP:
                pil_fmt, ext = _FORMAT_MAP[fmt_choice]
            else:
                raise ValueError(f"Unsupported format: {fmt_choice}")

            if max_w or max_h:
                target_w = max_w or orig_w
                target_h = max_h or orig_h
                img.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)

            new_w, new_h = img.size

            if pil_fmt == "JPEG":
                if img.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", img.size, (255, 255, 255))
                    rgba = img.convert("RGBA")
                    bg.paste(rgba, mask=rgba.split()[3])
                    img = bg
                elif img.mode != "RGB":
                    img = img.convert("RGB")
            elif pil_fmt in ("PNG", "WEBP") and img.mode not in ("RGB", "RGBA", "L", "LA", "P"):
                img = img.convert("RGB")
            elif pil_fmt == "WEBP" and img.mode == "P":
                img = img.convert("RGBA")

            dst = self.resolve_output_path(src, ext)
            save_kwargs: dict[str, Any] = {"optimize": True}
            if pil_fmt in ("JPEG", "WEBP"):
                save_kwargs["quality"] = quality

            img.save(dst, format=pil_fmt, **save_kwargs)

        after_bytes = dst.stat().st_size
        saved_pct = round(((before_bytes - after_bytes) / before_bytes) * 100, 1) if before_bytes else 0.0

        return ToolResult(
            tool=self.name,
            success=True,
            message=f"Saved {dst.name} ({saved_pct:+.1f}% change)",
            output_path=str(dst),
            metadata={
                "output_filename": dst.name,
                "before_bytes": before_bytes,
                "after_bytes": after_bytes,
                "saved_percent": saved_pct,
                "orig_width": orig_w,
                "orig_height": orig_h,
                "width": new_w,
                "height": new_h,
                "format": pil_fmt,
            },
        )

    def run(self, **kwargs: Any) -> ToolResult:
        action = str(kwargs.get("action", "optimize")).strip().lower()
        try:
            if action == "inspect":
                file_arg = kwargs.get("file")
                if not file_arg:
                    raise ValueError("Missing required parameter: file")
                return self._inspect(str(file_arg))
            if action == "optimize":
                return self._optimize(kwargs)
            raise ValueError(f"Unsupported action: {action}")
        except Exception as exc:
            return ToolResult(tool=self.name, success=False, message=str(exc))
