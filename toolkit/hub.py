"""Toolkit — singular entry point exposing all utility tools and UI discovery."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from .base import BaseTool, ToolResult
from .tools.image_optimizer import ImageOptimizerTool
from .tools.md2pdf import Md2PdfTool
from .tools.pdf_studio import PdfStudioTool
from .tools.qr_studio import QrStudioTool


class Toolkit:
    """
    Main utility facade that registers and exposes all tools.

    Direct Python usage:
        kit = Toolkit()
        kit.md2pdf.convert("notes.md")

    Dynamic / UI-driven usage:
        tools = kit.list_tools()
        result = kit.run("md2pdf", input_path="notes.md", page_size="A4")
    """

    def __init__(
        self,
        input_dir: str | Path = "input",
        output_dir: str | Path = "output",
    ) -> None:
        self.input_dir = Path(input_dir)
        self.output_dir = Path(output_dir)
        self._tools: dict[str, BaseTool] = {}
        self.md2pdf = Md2PdfTool()
        self.register(self.md2pdf)
        self.pdf_studio = PdfStudioTool()
        self.register(self.pdf_studio)
        self.image_optimizer = ImageOptimizerTool()
        self.register(self.image_optimizer)
        self.qr_studio = QrStudioTool()
        self.register(self.qr_studio)

    def register(self, tool: BaseTool) -> None:
        """Register a tool instance by its unique `name`."""
        if not tool.name:
            raise ValueError(f"Tool {tool.__class__.__name__} must define a non-empty `name`.")
        tool.input_root = self.input_dir
        tool.output_root = self.output_dir
        self._tools[tool.name] = tool

    def save_upload(self, tool_name: str, filename: str, content: bytes) -> Path:
        """Save a UI-uploaded file into `input/<tool_name>/<filename>`."""
        return self.get_tool(tool_name).save_input_file(filename, content)

    def list_inputs(self, tool_name: str) -> list[str]:
        """List stored input filenames in `input/<tool_name>/`."""
        input_dir = self.get_tool(tool_name).get_input_dir()
        return sorted(p.name for p in input_dir.iterdir() if p.is_file())

    def list_tools(self) -> list[dict[str, Any]]:
        """Return UI-ready schemas for all registered tools."""
        return [tool.schema() for tool in self._tools.values()]

    def get_tool(self, name: str) -> BaseTool:
        """Retrieve a registered tool by name."""
        if name not in self._tools:
            available = ", ".join(sorted(self._tools))
            raise KeyError(f"Unknown tool '{name}'. Available tools: {available}")
        return self._tools[name]

    def run(self, name: str, **kwargs: Any) -> ToolResult:
        """Execute a registered tool by name with the given parameters."""
        tool = self.get_tool(name)
        return tool.run(**kwargs)

    def __getattr__(self, name: str) -> BaseTool:
        if name in self._tools:
            return self._tools[name]
        raise AttributeError(f"'{type(self).__name__}' object has no attribute '{name}'")
