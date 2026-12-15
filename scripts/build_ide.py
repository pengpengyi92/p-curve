"""Offline projection of pinned public editions and reproducible synthetic scenarios."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "src")]

from examples.global_sovereign_overlay.data_collector import DataCollector
from scripts.curve_engine import index, local
import p_curve as core

BUNDLE = ROOT / "curve/ide/snapshots.js"
SOURCES = ROOT / "data/ide_sources.json"


def scenario(model, shift):
    beta = [0.032, -0.017, 0.021]
    tau = [2.0]
    fn = core.nelson_siegel
    if model == "NSS":
        fn = core.nelson_siegel_svensson
        beta.append(-0.014)
        tau.append(6.0)
    times = [0.25, 0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30]
    curve = [(t, fn(t, *beta, *tau) + shift * core.BP) for t in times]
    flows = [(1, 4), (2, 4), (3, 4), (4, 4), (5, 104)]
    risk = core.key_rate_dv01(flows, curve)
    nodes = []
    start, last = 0, 1.0
    for t, rate in curve:
        df = core.discount_factor(t, rate)
        forward = core.period_forward_from_discounts(last, df, t - start)
        nodes.append(dict(years=t, yield_pct=100 * rate, df=df,
                          forward_pct=100 * forward, key=risk[t]))
        start, last = t, df
    return dict(name=f"{model} {shift:+d} bp", model=model, shift=shift,
                beta=beta, tau=tau, nodes=nodes, flows=flows,
                pv=core.price_cashflows(flows, curve), dv01=core.parallel_dv01(flows, curve))


def project(path, digest):
    file = ROOT / path
    if not file.resolve().is_relative_to(ROOT / "curve") or file.is_symlink():
        raise ValueError("unapproved archive path")
    if sha256(file.read_bytes().replace(b"\r\n", b"\n")).hexdigest() != digest:
        raise ValueError("archive fingerprint mismatch: " + path)
    data = DataCollector(file).collect(public=True)
    for m in data["markets"]:
        if m["rights"]["status"] != "APPROVED_PUBLIC_DISPLAY" or m["status"] != "AVAILABLE":
            raise ValueError("unapproved observation")
        # Two editions carry the same auction day. Keep the richer per-point edition.
        if m["id"] == "cgb" and "portfolio/" not in path:
            continue
        item = dict(m, path=path, hash=digest, snapshot_id=data["snapshot_id"],
                    generated_at=data["generated_at"])
        points = data.get("point_observations", {}).get(m["id"])
        if points:
            item["points"] = points
        if m["id"] == "australia":
            item["id"] = "au"
        yield item


def build(extra=()):
    records = {}
    for path, digest in json.loads(SOURCES.read_text(encoding="utf-8")).items():
        for row in project(path, digest):
            key = row["id"], row["market_date"]
            if key in records:
                if row["nodes"] != records[key]["nodes"]:
                    raise ValueError(f"ambiguous edition: {key}")
                if row["retrieved_at"] <= records[key]["retrieved_at"]:
                    continue
            records[key] = row
    for row in extra:
        key = row["id"], row["market_date"]
        if key not in records or row["retrieved_at"] > records[key]["retrieved_at"]:
            records[key] = row
    return {"records": list(records.values()),
            "scenarios": [scenario(model, bp) for model in ("NS", "NSS")
                          for bp in (0, -100, -25, 25, 100)]}


def bundle(extra=()):
    # Classic local script also works when opened from disk with networking disabled.
    return "window.CURVE_DATA=" + json.dumps(build(extra), allow_nan=False, separators=(",", ":")) + ";\n"


def local_workspace(root, output):
    """Build a separate offline copy. Never append local collections to Pages."""
    root, output = local(root), local(output)
    extra = list(index(root))
    files = json.loads((ROOT / "publication_manifest.json").read_text(encoding="utf-8"))["files"]
    output.mkdir(parents=True, exist_ok=False)
    for name in files:
        if name.startswith("curve/") and name != "curve/ide/snapshots.js":
            target = output / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, target)
    for row in extra:
        target = output / row["path"]
        target.parent.mkdir(parents=True, exist_ok=False)
        for name in ("snapshot.json", "provenance.json"):
            shutil.copyfile((root / row["path"]).with_name(name), target.with_name(name))
    target = output / "curve/ide/snapshots.js"
    target.write_text(bundle(extra), encoding="utf-8", newline="\n")
    return target.with_name("index.html")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--local-root", type=Path)
    cli.add_argument("--output", type=Path, help="new private directory outside the repository")
    args = cli.parse_args()
    if bool(args.local_root) != bool(args.output):
        cli.error("specify both --local-root and --output or neither")
    if args.local_root:
        print("Local workspace:", local_workspace(args.local_root, args.output))
    else:
        BUNDLE.write_text(bundle(), encoding="utf-8", newline="\n")
        print("Built", BUNDLE.name, BUNDLE.stat().st_size, "bytes")
