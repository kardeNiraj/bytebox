"""Base abstractions for discoverable, UI-ready utility tools."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class ToolParam:
    """Schema descriptor for a single tool parameter, suitable for UI form generation."""

    name: str
    label: str
    param_type: str  # e.g. "file_path", "output_path", "select", "boolean", "string"
    description: str = ""
    required: bool = False
    default: Any = None
    choices: tuple[str, ...] = ()

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["choices"] = list(self.choices)
        return data


@dataclass
class ToolResult:
    """Structured execution result returned by any tool."""

    tool: str
    success: bool
    message: str
    output_path: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class BaseTool(ABC):
    """Abstract base class for all tools exposed by Toolkit."""

    name: str = ""
    title: str = ""
    description: str = ""
    category: str = "General"
    params: tuple[ToolParam, ...] = ()
    input_root: Path = Path("input")
    output_root: Path = Path("output")

    def get_input_dir(self) -> Path:
        """Return `input/<tool_name>/`, creating it if it does not exist."""
        target_dir = (self.input_root / self.name).resolve()
        target_dir.mkdir(parents=True, exist_ok=True)
        return target_dir

    def save_input_file(self, filename: str, content: bytes) -> Path:
        """
        Store an uploaded file from a UI into `input/<tool_name>/<filename>`.

        Strips any directory components from `filename` to prevent path traversal.
        """
        safe_name = Path(filename).name
        if not safe_name or safe_name in (".", ".."):
            raise ValueError(f"Invalid upload filename: {filename!r}")
        dest = self.get_input_dir() / safe_name
        dest.write_bytes(content)
        return dest

    def resolve_input_path(self, input_path: str | Path) -> Path:
        """
        Resolve an input file path.

        Checks the given path first; if not found, looks inside
        `input/<tool_name>/<input_path>`.
        """
        direct = Path(input_path)
        if direct.is_file():
            return direct.resolve()

        in_tool_dir = self.input_root / self.name / direct
        if in_tool_dir.is_file():
            return in_tool_dir.resolve()

        raise FileNotFoundError(
            f"Input file not found: {direct} (also checked {in_tool_dir})"
        )

    def resolve_output_path(
        self,
        source_path: str | Path,
        ext: str,
        output_path: str | Path | None = None,
    ) -> Path:
        """
        Return the resolved output file path, creating parent directories.

        When `output_path` is omitted, builds:
            <output_root>/<tool_name>/<file_stem>_<YYYYMMDD_HHMMSS>.<ext>
        """
        if output_path is not None:
            dst = Path(output_path).resolve()
            dst.parent.mkdir(parents=True, exist_ok=True)
            return dst

        stem = Path(source_path).stem
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        clean_ext = ext.lstrip(".")
        target_dir = (self.output_root / self.name).resolve()
        target_dir.mkdir(parents=True, exist_ok=True)
        return target_dir / f"{stem}_{timestamp}.{clean_ext}"

    def schema(self) -> dict[str, Any]:
        """Return a JSON-serializable tool descriptor for UI discovery."""
        return {
            "name": self.name,
            "title": self.title,
            "description": self.description,
            "category": self.category,
            "params": [p.to_dict() for p in self.params],
        }

    @abstractmethod
    def run(self, **kwargs: Any) -> ToolResult:
        """Execute the tool with keyword arguments and return a ToolResult."""
