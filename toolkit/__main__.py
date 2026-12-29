"""CLI entry point for `python -m toolkit` (list tools or run any tool)."""

from __future__ import annotations

import argparse
import json
import sys

from .hub import Toolkit


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="toolkit", description="Utility Toolkit CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list", help="List available tools and their UI schemas as JSON")

    run_p = sub.add_parser("run", help="Run a registered tool by name")
    run_p.add_argument("tool", help="Tool name (e.g. md2pdf)")
    run_p.add_argument(
        "--arg",
        action="append",
        default=[],
        metavar="KEY=VALUE",
        help="Tool parameter as key=value (repeatable)",
    )

    args = parser.parse_args(argv)
    kit = Toolkit()

    if args.command == "list":
        print(json.dumps(kit.list_tools(), indent=2))
        return 0

    if args.command == "run":
        kwargs: dict[str, str] = {}
        for item in args.arg:
            if "=" not in item:
                print(f"Invalid --arg '{item}', expected KEY=VALUE", file=sys.stderr)
                return 1
            k, v = item.split("=", 1)
            kwargs[k] = v

        result = kit.run(args.tool, **kwargs)
        print(json.dumps(result.to_dict(), indent=2))
        return 0 if result.success else 1

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
