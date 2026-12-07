"""Offline Playground data/entry contracts; browser behavior is smoke-tested separately."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "curve/playground/index.html"


class CurvePlaygroundTests(unittest.TestCase):
    def test_reference_matches_immutable_archive(self):
        snapshot = json.loads((ROOT / "curve/developed/united-states/20261114T155232Z/snapshot.json").read_text(encoding="utf-8"))
        ust = snapshot["markets"][0]
        self.assertEqual(ust["market_date"], "2026-11-13")
        self.assertEqual(ust["rights"]["status"], "APPROVED_PUBLIC_DISPLAY")
        self.assertEqual(ust["units"], "percent_per_annum")
        html = PAGE.read_text(encoding="utf-8")
        values = json.loads(re.search(r"const ust=(\[[^\]]+\]);", html).group(1))
        labels = json.loads(re.search(r"const labels=(\[[^\]]+\]);", html).group(1).replace("'", '"'))
        self.assertEqual(len(values), 14)
        self.assertEqual(values, [n["yield_pct"] for n in ust["nodes"]])
        self.assertEqual(labels, [n["tenor"] for n in ust["nodes"]])
        self.assertAlmostEqual((values[labels.index("10Y")] - values[labels.index("2Y")]) * 100, 27)

    def test_entry_points_and_share_boundary(self):
        html = PAGE.read_text(encoding="utf-8")
        for token in ('Save Card (PNG)', 'Share on X', 'toBlob(', 'https://x.com/intent/tweet',
                      'curve/playground/#curve=', 'readShared()', 'Nothing is posted automatically',
                      '2026-11-13', 'US Treasury par', 'Hypothetical sketch', 'CC0 1.0'):
            self.assertIn(token, html)
        self.assertNotRegex(html, r"<script\s+src=")
        self.assertIn("curve/playground/", (ROOT / "README.md").read_text(encoding="utf-8"))
        self.assertIn('href="playground/index.html"', (ROOT / "curve/index.html").read_text(encoding="utf-8"))
        manifest = json.loads((ROOT / "publication_manifest.json").read_text(encoding="utf-8"))
        self.assertIn("curve/playground/index.html", manifest["files"])
        self.assertIn("interactive_curve_playground", manifest["approved_topics"])


if __name__ == "__main__":
    unittest.main()
