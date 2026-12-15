"""All network responses are synthetic. Never contact Treasury in tests."""
from datetime import date, datetime, timedelta, timezone
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

from scripts import curve_engine as engine
from scripts.treasury import Treasury, download, LIMIT
from examples.global_sovereign_overlay.data_collector import DataCollector
from examples.global_sovereign_overlay.drawer import Drawer

RAW = Path(__file__).with_name("fixtures").joinpath("treasury-synthetic.xml").read_bytes()
NOW = datetime(2025, 2, 5, 11, tzinfo=timezone.utc)
DAY = date(2025, 1, 20)


class TreasuryTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def run_at(self, day=DAY, seconds=0, request=lambda url: RAW, fetch=True):
        return engine.collect(self.root, day, fetch=fetch, request=request,
                              clock=lambda: NOW + timedelta(seconds=seconds))

    def test_lag_and_native_units(self):
        info = self.run_at()
        self.assertEqual((info["market_date"], info["age_days"], info["status"]),
                         ("2025-01-17", 3, "LAGGED"))
        self.assertIsNone(info["published_at"])
        self.assertIn("2M", info["missing"])
        row, = engine.index(self.root)
        self.assertEqual(row["units"], "percent_per_annum")
        self.assertEqual([n["yield_pct"] for n in row["nodes"][:3]], [-0.01, 0, None])
        self.assertEqual(row["nodes"][1]["years"], 0.125)
        self.assertIsNone(row["nodes"][-1]["yield_pct"])
        self.assertEqual(row["nodes"][11]["yield_pct"], 2.50)
        stream = StringIO()
        engine.export([row], stream)
        self.assertEqual(len(stream.getvalue().splitlines()), 15)
        self.assertIn(",MISSING,", stream.getvalue())
        self.assertEqual(list(engine.index(self.root, on=DAY)), [])

    def test_existing_renderer_contract(self):
        self.run_at()
        path, = self.root.rglob("snapshot.json")
        snapshot = DataCollector(path).collect(public=True)
        self.assertIn("2025-01-17", Drawer().render(snapshot, public=True))

    def test_opt_in_and_cache(self):
        request = Mock(return_value=RAW)
        self.assertEqual(self.run_at(fetch=False, request=request)["status"], "MISSING")
        request.assert_not_called()
        a = self.run_at(request=request)
        b = self.run_at(date(2025, 1, 18), 1, request, False)
        self.assertEqual(request.call_count, 1)
        self.assertEqual(a["retrieved_at"], b["retrieved_at"])
        self.assertEqual(a["response_sha256"], b["response_sha256"])
        self.assertEqual(b["market_date"], "2025-01-17")
        self.assertEqual(len(list(engine.index(self.root))), 2)

    def test_no_lookahead_and_staleness(self):
        self.assertEqual(self.run_at(date(2025, 1, 5))["status"], "MISSING")
        self.assertEqual(self.run_at(date(2025, 1, 21))["status"], "OBSERVED")
        self.assertEqual(self.run_at(date(2025, 1, 28), 1)["status"], "STALE")

    def test_year_boundary(self):
        prior = RAW.replace(b"2025-01-17", b"2024-12-31").replace(b"2025-01-21", b"2024-12-30")
        result = self.run_at(date(2025, 1, 1), request=Mock(side_effect=[RAW, prior]))
        self.assertEqual(result["market_date"], "2024-12-31")
        self.assertTrue(result["source_url"].endswith("202412"))

    def test_fail_closed_and_retain_cache(self):
        self.run_at()
        target, = self.root.rglob("202501.json")
        saved = target.read_bytes()
        for i, bad in enumerate([Mock(side_effect=TimeoutError), lambda url: b"invalid"]):
            info = self.run_at(seconds=i+1, request=bad)
            self.assertEqual(info["status"], "STALE")
            self.assertEqual(info["attempts"][0]["action"], "FALLBACK")
            self.assertEqual(target.read_bytes(), saved)
        target.write_text(saved.decode().replace("202501", "202502"), encoding="utf-8")
        with self.assertRaises(ValueError):
            self.run_at(seconds=4, fetch=False)

    def test_no_overwrite(self):
        self.run_at()
        before = {f: f.read_bytes() for f in self.root.joinpath("curve").rglob("*") if f.is_file()}
        with self.assertRaises(FileExistsError):
            self.run_at(date(2025, 1, 21))
        self.assertEqual(len(before), 4)
        for file, raw in before.items():
            self.assertEqual(file.read_bytes(), raw)

    def test_hold_before_fetch_and_before_export(self):
        request = Mock()
        for key in set(engine.SOURCES) - {"ust"}:
            with self.assertRaises(ValueError):
                engine.collect(self.root, DAY, market=key, fetch=True, request=request)
        with patch.dict(Treasury.rights, status="HOLD"):
            with self.assertRaises(ValueError):
                self.run_at(request=request)
        request.assert_not_called()
        self.run_at()
        path, = self.root.rglob("snapshot.json")
        data = json.loads(path.read_bytes())
        data["markets"][0]["rights"]["status"] = "HOLD"
        path.write_text(json.dumps(data), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "HOLD"):
            list(engine.index(self.root))

    def test_retries_and_timeout(self):
        opener, wait = Mock(), Mock()
        opener.open.side_effect = TimeoutError
        url = Treasury.url(DAY)
        with self.assertRaises(OSError):
            download(url, opener=opener, wait=wait)
        self.assertEqual(opener.open.call_count, 3)
        opener.open.assert_called_with(url, timeout=10)
        self.assertEqual(wait.call_count, 2)

    def test_bad_responses(self):
        for raw in (b"", b"<html/>", b"<!DOCTYPE feed>"+RAW, b"1"*(LIMIT+1),
                    RAW.replace(b"2025-01-21", b"2025-01-17"),
                    RAW.replace(b"2025-01-17", b"2025-01-18"),
                    RAW.replace(b"2025-01", b"2024-12"),
                    RAW.replace(b"2.50", b"101"), RAW.replace(b"2.50", b"NaN"),
                    RAW.replace(b"BC_10YEAR", b"BC_45YEAR"),
                    RAW.replace(b"BC_10YEAR", b"BC_2MONTH")):
            with self.subTest(size=len(raw)), self.assertRaises(ValueError):
                Treasury.parse(raw, DAY, NOW)

    def test_boundary(self):
        with self.assertRaises(ValueError):
            engine.local(engine.REPO / "curve")
        with self.assertRaises(ValueError):
            engine.collect(self.root, DAY, clock=lambda: NOW.replace(tzinfo=None))
        with self.assertRaises(ValueError):
            self.run_at(date(2025, 2, 6))
