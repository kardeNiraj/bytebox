"""Persistent JSON-lines worker for executing Toolkit tools without cold-start overhead."""

from __future__ import annotations

import json
import sys

from .hub import Toolkit


def main() -> int:
    kit = Toolkit()

    # Signal readiness if needed, or simply process line-delimited JSON requests
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue

        try:
            req = json.loads(line)
            tool_name = req.get("tool", "")
            args = req.get("args") or {}
            result = kit.run(tool_name, **args)
            payload = result.to_dict()
        except Exception as exc:
            payload = {
                "tool": req.get("tool", "") if isinstance(locals().get("req"), dict) else "",
                "success": False,
                "message": str(exc),
                "output_path": None,
                "metadata": {},
            }

        sys.stdout.write(json.dumps(payload) + "\n")
        sys.stdout.flush()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
