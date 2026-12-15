"""Local-only, explicit collection. Run python -m scripts.curve_engine --help."""
from __future__ import annotations

import argparse
import base64
import csv
from datetime import date, datetime, timedelta, timezone
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import tempfile
from typing import Protocol

from scripts.curve_archive import validate_snapshot, write_archive
from scripts.treasury import Treasury, download


class Adapter(Protocol):
    source_id: str
    market: str
    currency: str
    curve_type: str
    units: str
    compounding: str
    rights: dict
    group: str

    def url(self, month: date) -> str: ...
    def parse(self, raw: bytes, month: date, retrieved: datetime) -> dict[date, dict]: ...


SOURCES = {"ust": Treasury(), **dict.fromkeys(("jgb", "cgb", "uk", "ecb", "au", "hk", "sg"))}
REPO = Path(__file__).resolve().parents[1]


def cleared(key: str) -> Adapter:
    adapter = SOURCES.get(key)
    if adapter is None or adapter.rights["status"] != "APPROVED_PUBLIC_DISPLAY":
        raise ValueError(f"{key}: HOLD (not implemented or not cleared)")
    return adapter


def local(path):
    path = Path(path).resolve()
    if path.is_relative_to(REPO):
        raise ValueError("store local data outside the public repository")
    return path


def utcnow():
    return datetime.now(timezone.utc)


def stamp(t):
    if t.tzinfo is None or t.utcoffset() is None:
        raise ValueError("timezone required")
    return t.astimezone(timezone.utc).isoformat()


def fingerprint(raw):
    return sha256(raw).hexdigest()


def monthly(root, adapter, month, fetch, request, clock):
    url = adapter.url(month)
    target = local(root / "cache" / adapter.source_id / f"{month:%Y%m}.json")
    if fetch:
        try:
            raw = request(url)
            retrieved = clock()
            stamp(retrieved)
            retrieved = retrieved.astimezone(timezone.utc)
            rows = adapter.parse(raw, month, retrieved)
            meta = dict(source_url=url, retrieved_at=stamp(retrieved), response_sha256=fingerprint(raw))
            if rows:
                target.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
                    stage = Path(tmp) / "raw.json"
                    data = dict(meta, xml=base64.b64encode(raw).decode("ascii"))
                    stage.write_text(json.dumps(data), encoding="utf-8")
                    stage.replace(target)
                return rows, meta, "FETCHED"
            if not target.exists():
                return {}, meta, "EMPTY"
        except (OSError, ValueError):
            # Never replace a known-good cache with malformed or failed responses.
            pass
    if not target.exists():
        return {}, {}, "FAILED" if fetch else "NO_CACHE"
    data = json.loads(target.read_text(encoding="utf-8"))
    raw = base64.b64decode(data.pop("xml"), validate=True)
    if data.get("source_url") != url or data.get("response_sha256") != fingerprint(raw):
        raise ValueError("cache integrity mismatch")
    retrieved = datetime.fromisoformat(data["retrieved_at"])
    if stamp(retrieved) != data["retrieved_at"] or retrieved > clock():
        raise ValueError("invalid cache timestamp")
    return adapter.parse(raw, month, retrieved), data, "FALLBACK" if fetch else "CACHED"


def collect(root, as_of, *, market="ust", fetch=False, clock=utcnow, request=download):
    adapter = cleared(market)
    root = local(root)
    now = clock()
    stamp(now)
    if as_of > now.astimezone(timezone.utc).date():
        raise ValueError("future as-of date")
    month = as_of.replace(day=1)
    attempts = []
    for period in (month, month - timedelta(days=1)):
        rows, meta, action = monthly(root, adapter, period, fetch, request, clock)
        attempts.append({"month": period.strftime("%Y-%m"), "action": action})
        day = max((d for d in rows if d <= as_of), default=None)
        if day is not None:
            break
    if day is None:
        return {"status": "MISSING", "as_of": as_of.isoformat(), "attempts": attempts}
    age = (as_of - day).days
    uncertain = any(a["action"] in {"FALLBACK", "FAILED", "NO_CACHE"} for a in attempts)
    state = "STALE" if uncertain or age > 4 else "LAGGED" if age else "OBSERVED"
    observed = rows[day]
    generated = clock().astimezone(timezone.utc)
    sid = generated.strftime("%Y%m%dT%H%M%SZ")
    record = dict(id=adapter.market, title=adapter.curve_type, currency=adapter.currency,
                  market_date=day.isoformat(), asof=f"Daily observation {day}; requested {as_of}: {state}",
                  retrieved_at=meta["retrieved_at"], source_url=meta["source_url"],
                  curve_type=adapter.curve_type, units=adapter.units, status="AVAILABLE",
                  rights=adapter.rights, nodes=observed["nodes"], notes=[adapter.compounding])
    snapshot = dict(schema_version="1.0.0", snapshot_id=sid, title=adapter.curve_type,
                    generated_at=stamp(generated), markets=[record])
    validate_snapshot(snapshot, public=True)
    parent = local(root / "curve" / adapter.group)
    parent.mkdir(parents=True, exist_ok=True)
    destination = parent / sid
    with tempfile.TemporaryDirectory(dir=parent) as tmp:
        stage = write_archive(snapshot, Path(tmp), public=True)
        info = dict(meta, source_id=adapter.source_id, as_of=as_of.isoformat(),
                    snapshot_id=sid, market_date=day.isoformat(), status=state, attempts=attempts,
                    age_days=age, published_at=observed["published_at"], compounding=adapter.compounding,
                    missing=[n["tenor"] for n in record["nodes"] if n["yield_pct"] is None],
                    snapshot_sha256=fingerprint((stage / "snapshot.json").read_bytes()))
        (stage / "provenance.json").write_text(json.dumps(info, indent=2) + "\n", encoding="utf-8")
        if destination.exists() or destination.is_symlink():
            raise FileExistsError(f"immutable snapshot {sid}")
        stage.rename(destination)
    return info


def index(root, market="ust", on=None):
    """Read and re-check every local edition before presentation or export."""
    adapter = cleared(market)
    folder = local(local(root) / "curve" / adapter.group)
    for file in sorted(folder.glob("????????T??????Z/snapshot.json")):
        raw = file.read_bytes()
        info = json.loads(file.with_name("provenance.json").read_text(encoding="utf-8"))
        data = validate_snapshot(json.loads(raw), public=True)
        m, = data["markets"]
        day = date.fromisoformat(m["market_date"])
        if (info["snapshot_sha256"] != fingerprint(raw)
                or info["source_id"] != adapter.source_id
                or not re.fullmatch("[0-9a-f]{64}", info["response_sha256"])
                or info["status"] not in {"OBSERVED", "LAGGED", "STALE"}
                or info["age_days"] != (date.fromisoformat(info["as_of"]) - day).days
                or info["age_days"] < 0 or info["compounding"] != adapter.compounding
                or info["missing"] != [n["tenor"] for n in m["nodes"] if n["yield_pct"] is None]
                or not file.parent.name == data["snapshot_id"] == info["snapshot_id"]
                or m["rights"] != adapter.rights or m["currency"] != adapter.currency
                or m["id"] != adapter.market or m["curve_type"] != adapter.curve_type
                or m["status"] != "AVAILABLE" or m["market_date"] != info["market_date"]
                or not m["source_url"] == info["source_url"] == adapter.url(day)
                or m["retrieved_at"] != info["retrieved_at"]):
            raise ValueError("unreviewed source, convention or inconsistent provenance")
        if not on or day == on:
            yield dict(m, path=file.relative_to(local(root)).as_posix(), provenance=info,
                       snapshot_id=data["snapshot_id"], generated_at=data["generated_at"],
                       hash=info["snapshot_sha256"])


def export(records, stream):
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow(["snapshot_id", "market", "currency", "market_date", "retrieved_at", "tenor",
                     "years", "yield_pct", "units", "status", "source_url", "response_sha256"])
    for m in records:
        for n in m["nodes"]:
            writer.writerow([m["snapshot_id"], m["id"], m["currency"], m["market_date"],
                             m["retrieved_at"], n["tenor"], n["years"], n["yield_pct"], m["units"],
                             "MISSING" if n["yield_pct"] is None else m["provenance"]["status"],
                             m["source_url"], m["provenance"]["response_sha256"]])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True, help="local directory outside the repository")
    parser.add_argument("--market", choices=SOURCES, default="ust")
    parser.add_argument("--as-of", type=date.fromisoformat, help="observation cutoff, YYYY-MM-DD")
    parser.add_argument("--fetch", action="store_true", help="opt in to official HTTPS retrieval")
    parser.add_argument("--index", choices=("json", "csv"), help="offline export, optionally filtered by --on")
    parser.add_argument("--on", type=date.fromisoformat, help="exact observation date for --index")
    args = parser.parse_args()
    try:
        if args.index:
            if args.fetch or args.as_of:
                parser.error("--index is read-only; use --on")
            rows = list(index(args.root, args.market, args.on))
            if args.index == "csv":
                export(rows, sys.stdout)
            else:
                print(json.dumps(rows, indent=2))
        else:
            if args.on:
                parser.error("--on requires --index")
            result = collect(args.root, args.as_of or utcnow().date(), market=args.market, fetch=args.fetch)
            print(json.dumps(result, indent=2))
            if result["status"] == "MISSING":
                raise SystemExit(2)
    except (KeyError, ValueError, OSError, TypeError) as exc:
        parser.exit(1, f"Collection refused: {exc}\n")


if __name__ == "__main__":
    main()
