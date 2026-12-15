"""Offline projection contract; no network or third-party packages."""
import json
import math
import unittest
from unittest.mock import patch

from scripts import build_ide as ide


class WorkspaceTests(unittest.TestCase):
    def test_rebuild_and_dates(self):
        text = ide.BUNDLE.read_text(encoding="utf-8")
        self.assertTrue(text.startswith("window.CURVE_DATA=") and text.endswith(";\n"))
        saved = json.loads(text.split("=", 1)[1][:-2])
        rebuilt = json.loads(json.dumps(ide.build(), allow_nan=False))
        self.assertEqual(saved["records"], rebuilt["records"])
        self.assertEqual(len(saved["records"]), 20)
        ids = [m["id"] for m in saved["records"]]
        self.assertEqual(len(set(ids)), 14)
        self.assertEqual(ids.count("ust"), 3)
        self.assertEqual(ids.count("jgb"), 3)
        self.assertEqual(len(saved["scenarios"]), 10)
        for row in saved["records"]:
            self.assertEqual(row["rights"]["status"], "APPROVED_PUBLIC_DISPLAY")
            self.assertNotIn("provenance", row)
        for old, new in zip(saved["scenarios"], rebuilt["scenarios"], strict=True):
            for k in ("name", "model", "beta", "tau", "flows", "shift"):
                self.assertEqual(old[k], new[k])
            for k in ("pv", "dv01"):
                self.assertAlmostEqual(old[k], new[k], places=10)
            for x, y in zip(old["nodes"], new["nodes"], strict=True):
                for k in ("years", "yield_pct", "df", "forward_pct", "key"):
                    self.assertAlmostEqual(x[k], y[k], places=10)

    def test_independent_synthetic_oracles(self):
        base = ide.scenario("NS", 0)
        plus = ide.scenario("NS", 100)
        first = base["nodes"][0]
        factor = (1 - math.exp(-0.125)) / 0.125
        expected = 0.032 - 0.017 * factor + 0.021 * (factor - math.exp(-0.125))
        self.assertAlmostEqual(first["df"], math.exp(-0.25 * expected))
        self.assertAlmostEqual(first["forward_pct"], 100 * expected)
        self.assertAlmostEqual(plus["nodes"][0]["yield_pct"], 100 * expected + 1)
        self.assertLess(plus["pv"], base["pv"])
        z = {n["years"]: n["yield_pct"] / 100 for n in base["nodes"]}
        z[4] = (z[3] + z[5]) / 2
        pv = sum(c * math.exp(-z[t]*t) for t, c in base["flows"])
        self.assertAlmostEqual(base["pv"], pv)
        self.assertAlmostEqual(base["dv01"], sum(n["key"] for n in base["nodes"]), places=8)

    def test_fingerprint_and_rights(self):
        path, digest = next(iter(json.loads(ide.SOURCES.read_bytes()).items()))
        with self.assertRaisesRegex(ValueError, "fingerprint"):
            list(ide.project(path, "0"*64))
        with patch.object(ide.DataCollector, "collect", return_value={"markets": [{"rights": {"status": "HOLD"}}]}):
            with self.assertRaisesRegex(ValueError, "unapproved"):
                list(ide.project(path, digest))
        with self.assertRaisesRegex(ValueError, "outside"):
            ide.local_workspace(ide.ROOT, ide.ROOT / "curve")
