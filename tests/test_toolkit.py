"""Regression tests for the Python `toolkit` package and all Python tools."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from pypdf import PdfReader

from toolkit import Toolkit


class ToolkitRegressionTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.kit = Toolkit(input_dir=self.root / "input", output_dir=self.root / "output")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_discovery_lists_all_python_tools(self) -> None:
        names = {t["name"] for t in self.kit.list_tools()}
        self.assertEqual(names, {"md2pdf", "pdf-studio", "image-optimizer", "qr-studio"})

    def test_upload_sanitizes_path_traversal(self) -> None:
        saved = self.kit.save_upload("md2pdf", "../../etc/evil.md", b"# Safe\n")
        self.assertEqual(saved, (self.root / "input" / "md2pdf" / "evil.md").resolve())
        self.assertEqual(self.kit.list_inputs("md2pdf"), ["evil.md"])

    def test_md2pdf_tables_and_checkboxes(self) -> None:
        md = (
            "# Sample\n\n"
            "| Item | Cost |\n| :--- | ---: |\n| Flight | ₹30,000 |\n\n"
            "- [x] Passport\n- [ ] eVisa\n"
        )
        self.kit.save_upload("md2pdf", "sample.md", md.encode("utf-8"))
        res = self.kit.run("md2pdf", input_path="sample.md", save_html="false")
        self.assertTrue(res.success, res.message)
        out = Path(res.output_path)
        self.assertTrue(out.is_file())
        self.assertFalse(out.with_suffix(".html").exists())
        self.assertEqual(len(PdfReader(str(out)).pages), 1)

    def test_pdf_studio_inspect_organize_and_split(self) -> None:
        # Generate a 2-page PDF via md2pdf
        md = "# Page 1\n\n" + ("Line\n\n" * 45) + "# Page 2\n\nEnd\n"
        self.kit.save_upload("md2pdf", "two.md", md.encode("utf-8"))
        pdf_res = self.kit.run("md2pdf", input_path="two.md")
        self.assertTrue(pdf_res.success)

        pdf_bytes = Path(pdf_res.output_path).read_bytes()
        self.kit.save_upload("pdf-studio", "two.pdf", pdf_bytes)

        insp = self.kit.run("pdf-studio", action="inspect", file="two.pdf")
        self.assertTrue(insp.success, insp.message)
        self.assertGreaterEqual(insp.metadata["page_count"], 2)

        org = self.kit.run(
            "pdf-studio",
            action="organize",
            pages=json.dumps([{"file": "two.pdf", "page": 1, "rotate": 90}]),
        )
        self.assertTrue(org.success, org.message)
        self.assertEqual(len(PdfReader(org.output_path).pages), 1)

        spl = self.kit.run("pdf-studio", action="split", file="two.pdf", ranges="1")
        self.assertTrue(spl.success, spl.message)
        self.assertEqual(spl.metadata["count"], 1)

    def test_image_optimizer_converts_and_resizes(self) -> None:
        img_path = self.root / "raw.png"
        Image.new("RGBA", (400, 200), (23, 29, 35, 255)).save(img_path)
        self.kit.save_upload("image-optimizer", "raw.png", img_path.read_bytes())

        res = self.kit.run(
            "image-optimizer",
            action="optimize",
            file="raw.png",
            format="jpeg",
            quality="80",
            max_width="200",
        )
        self.assertTrue(res.success, res.message)
        self.assertEqual(res.metadata["width"], 200)
        self.assertEqual(res.metadata["height"], 100)
        self.assertTrue(Path(res.output_path).is_file())

    def test_qr_studio_generates_svg_and_png(self) -> None:
        svg_res = self.kit.run("qr-studio", payload="https://localhost:3000", format="svg")
        self.assertTrue(svg_res.success, svg_res.message)
        svg = svg_res.metadata["svg"]
        self.assertIn("<svg", svg)
        self.assertIn("viewBox=", svg)
        self.assertIn('fill="#fff"', svg)
        self.assertTrue(Path(svg_res.output_path).is_file())

        png_res = self.kit.run("qr-studio", payload="WIFI:T:WPA;S:Hub;P:pass;;", format="png")
        self.assertTrue(png_res.success, png_res.message)
        self.assertTrue(Path(png_res.output_path).is_file())


if __name__ == "__main__":
    unittest.main()
