"""Keep values reported in §6 separate from the original figures and their calibrated axes."""
import hashlib
import json
import struct
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "_data"
STUDY = ROOT / "artwork/concepts/looks/2026-12-25-study-plots"


class DesignWeaverFindings(unittest.TestCase):
    def setUp(self):
        findings = yaml.safe_load((DATA / "designweaver_findings.yml").read_text(encoding="utf-8"))
        self.rows = {row["id"]: row for row in findings}
        self.assertEqual(len(findings), len(self.rows))

    def test_reported_statistics(self):
        # In source paragraph order, with Figure 13's survey items grouped.
        # Columns are text box M and SD, DesignWeaver M and SD, U and p.
        expected = {
            "words": "23.73 19.12 48.22 15.03 97 <0.001",
            "terms": "10.59 6.72 24.48 7.47 61 <0.001",
            "total": "22.72 7.5 44.44 14.07 56.5 <0.001",
            "beyond": "16.2 5.3 34.6 11.7 635 <0.001",
            "common": "5.4 3.0 9.4 2.5 566 <0.001",
            "ideas": "4.88 1.51 5.63 1.11 236.5 =0.030",
            "explore": "5.48 1.16 6.15 0.77 225 =0.0139",
            "initial": "3.92 1.91 6.19 0.74 115 <0.001",
            "refine": "5.72 1.06 6.19 0.74 251.5 =0.047",
            "improve": "5.48 1.23 6.19 0.79 226.5 =0.017",
            "image": "0.903 0.015 0.863 0.024 521 <0.001",
            "prompt": "0.916 0.035 0.964 0.022 78 <0.001",
            "edit": "68.21 44.94 174.49 74.83 76 <0.001",
            "novelty": "3.54 1.6 4.09 1.63 9899 =0.002",
            "brief": "4.2 1.67 4.5 1.656 10925.5 =0.059",
            "satisfaction": "5.56 1.04 5.59 0.63 None =0.5790",
            "expectation": "5.44 0.87 5.63 0.84 None =0.1314",
        }
        self.assertEqual(self.rows.keys(), expected.keys())
        for key, row in self.rows.items():
            with self.subTest(key=key):
                fields = ["baseline_mean", "baseline_sd", "designweaver_mean", "designweaver_sd", "u"]
                values = [str(row[field]) for field in fields]
                values.append({"lt": "<", "eq": "="}[row["comparison"]] + row["p"])
                self.assertEqual(" ".join(values), expected[key])
                self.assertRegex(row["section"], r"^S6\.SS[123](\.SSS[123])?\.p[1-4]$")

    def test_untouched_figures(self):
        manifest = json.loads((STUDY / "figures.json").read_text(encoding="utf-8"))
        for n in [7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 20, 21]:
            name = f"fig{n}.png"
            contents = (ROOT / "assets/figures/designweaver" / name).read_bytes()
            self.assertEqual(hashlib.sha256(contents).hexdigest(), manifest[name]["sha256"], name)

    def test_archive_map(self):
        # In the public v2 source only. Do not label this as a numbered figure.
        data = (ROOT / "assets/figures/designweaver/edit-distance.png").read_bytes()
        self.assertEqual(hashlib.sha256(data).hexdigest(), "57a80810213bef42adc00d67d2a4ff70b33a7888fab3354fbc2fd3b5fb730857")
        self.assertEqual(struct.unpack(">II", data[16:24]), (1921, 589))

    def test_panel_axes_follow_the_paper(self):
        plots = yaml.safe_load((DATA / "designweaver_plots.yml").read_text(encoding="utf-8"))
        axes = json.loads((STUDY / "quality.json").read_text(encoding="utf-8"))
        self.assertEqual(set(plots), {k for k, v in self.rows.items() if v["group"] != "survey"})
        for key, panel in plots.items():
            with self.subTest(key=key):
                name = f"fig{self.rows[key]['figure']}.png"
                contents = (ROOT / "assets/figures/designweaver" / name).read_bytes()
                self.assertEqual(hashlib.sha256(contents).hexdigest(), axes[key]["sha256"])
                width, height = struct.unpack(">II", contents[16:24])
                self.assertEqual(panel["size"], [width, height])
                x, y, w, h = panel["frame"]
                self.assertTrue(0 <= x < x + w <= width and 0 <= y < y + h <= height)
                scale = axes[key]
                for label, position in panel.get("x", panel["y"]):
                    i = scale["axis_values"].index(float(label))
                    self.assertAlmostEqual(position, scale["axis_px"][i])
                for direction, start, span in [("x", x, w), ("y", y, h)]:
                    for _, position in panel.get(direction, []):
                        self.assertTrue(start <= position <= start + span)

    def test_time_series(self):
        measures = yaml.safe_load((DATA / "designweaver_time.yml").read_text(encoding="utf-8"))
        self.assertEqual(list(measures), ["baseline", "designweaver"])
        for row in measures.values():
            self.assertEqual(len(row), 33)
            self.assertEqual(row[0], 0)
            self.assertTrue(all(0 <= x <= 80 for x in row))
        self.assertEqual([row[20] for row in measures.values()], [16, 66])
