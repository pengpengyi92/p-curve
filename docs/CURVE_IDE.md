# P-Curve Research IDE and Data Engine

Author: pengyi · 2026-12-15T23:03:25+08:00 · v0.3.0

## Two independent paths

1. **Public archive**: seven existing [pinned inputs](../data/ide_sources.json)
   → SHA-256 on LF-normalized bytes → DataCollector and explicit rights check
   → [builder](../scripts/build_ide.py) → static JSON in a local JS assignment.
   It runs from a checkout without fetch, a Python server, CDN, keys or accounts.
   Missing network access does not affect the downloaded site. This is not a
   service worker or a guarantee that a previously visited site is cached.
2. **Local research**: Treasury monthly XML → [adapter](../scripts/treasury.py)
   → validated raw cache → normalized native nodes → schema and rights gate
   → [engine](../scripts/curve_engine.py) → timestamped private archive →
   optional separate copy of the IDE. No background sync or public refresh.
   Run the commands below from a checkout, not just an installed math wheel.

```sh
# Read-only, no network. Empty on a new root.
python -m scripts.curve_engine --root ../curve-local --index json

# Only this command requests a download.
python -m scripts.curve_engine --root ../curve-local --as-of 2025-01-20 --fetch

# Prefer an unused timestamp: replay creates another immutable edition.
python -m scripts.curve_engine --root ../curve-local --as-of 2025-01-18
python -m scripts.curve_engine --root ../curve-local --market ust --index csv --on 2025-01-17
python scripts/build_ide.py --local-root ../curve-local --output ../curve-view
```

Open `../curve-view/curve/ide/index.html`. Use a **new**, non-public output
directory each time. Do not serve the cache. The local view copies allowlisted
site files and local normalized records, never the raw cache. The public
build (`python scripts/build_ide.py`) takes no local input. Adding a public
edition requires separate source, dates, licensing and file review.

## US Treasury nominal daily par adapter

[Official feed instructions](https://home.treasury.gov/treasury-daily-interest-rate-xml-feed)
and [exact January example](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202501).
The [dataset catalog](https://catalog.data.gov/dataset/interest-rate-statistics-daily-treasury-yield-curve-rates)
identifies [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
This determination is specific to these data, not third-party data, logos,
endorsement or other feeds. Preserve Treasury attribution.
[Quote convention](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/interest-rates-frequently-asked-questions):
CMT par rates are percent per annum on a semiannual bond-equivalent basis,
not effective yields, zero rates, actual issue prices or intraday quotes.

- Fixed HTTPS host, no redirects, 10-second socket timeout, at most three
  attempts per month, 0.5/1 s backoff for transient errors, 1 MB body limit.
  Check the cutoff month, then at most one preceding month if needed.
  No traffic from the browser for collection. A cache miss without opt-in
  does not quietly become a fetch.
- Accept nominal Atom entries only, validate dates, identity, duplicate fields,
  bounds and native grid. Convert tenor labels to years, not yields to decimals.
  Ignore the duplicate 30Y display field. Missing or explicit null fields stay
  null, not zero. Reject unknown BC fields for review. No interpolation.
- The cutoff is a calendar **observation** date (default UTC date), not a
  release-time or point-in-time filter. Select the greatest NEW_DATE at or
  before it. Never relabel a Friday as Monday. Atom updated is not an
  authoritative publication timestamp; published_at remains null.
  Subsequent revisions are possible. Do not use this to claim PIT accuracy.
- OBSERVED = same day. LAGGED = one to four calendar days behind, including
  possible weekends, holidays and release lag. STALE = older than four days
  or uncertain fallback after failures or missing newer cache. MISSING =
  no eligible observation in the two-month window, exit 2, no invented snapshot.
  This is a conservative heuristic, not a holiday calendar. Age is relative
  to the requested day; reading a historical archive is not a freshness check.
- Example selection: `2025-01-20 → 2025-01-17, LAGGED, age_days=3`.
  Each monthly cache entry stores response bytes as base64 with retrieval
  time, URL and SHA-256, atomically replaced after validation. A bad response
  cannot replace the healthy cache. The checksum detects corruption, not forgery.
- `curve/developed/united-states/<UTC second>/` contains the existing v1
  snapshot, static HTML/SVG and a provenance sidecar. Old editions are never
  edited; a same-second collision fails. Replays retain original retrieval
  time, not the replay time. JSON preserves provenance; CSV emits one row
  per tenor. The index retains all editions; the workspace uses the latest
  retrieval per market/day. Historical response bytes may age out of the cache;
  normalized editions are independently readable.
- Extend the Adapter protocol only after reviewing representation, original
  units, compounding, publication time, license and source-specific fixtures.
  JGB, CGB, UK, ECB, Australia, Hong Kong and Singapore collection remain
  HOLD. A display right for a frozen edition does not enable its feed.

## Interpretation

Dates vary across markets. The 14 series cover 20 market/date records, not
20 synchronized panels. No Canadian benchmark history is spliced into zero
rates. For point-specific auctions consult the date and source per table cell.
Standalone observations are diamonds. Lines guide the eye, not pricing.
Dense grids retain the full table and hover nodes even when not every point
has a marker. Changes use 100 × (target percent − base percent), without
filling missing nodes. Slope = long minus short where comparable.
Heatmaps require at least three dates and scale within a series.

Analytics are precomputed from the [math core](../src/p_curve/), never from
these market curves. Given NS or NSS parameters shift by 0, ±25 or ±100 bp.
Continuous zero rates are linear between nodes. Cash flows are 4 at years
1–4 and 104 at year 5. Forwards are continuous period averages, and parallel
and key DV01 use symmetric ±1 bp changes in currency units.
No calibration, bootstrap, execution or performance claims.

Research drafts and theme are local browser storage, not encrypted or synced.
Keep sensitive material out. Storage can be unavailable or cleared; export
Markdown. Review source-specific [rights](../curve/DATA_LICENSES.md) before
redistributing charts. The original [Playground](../curve/playground/index.html)
retains its own dated benchmark and user-initiated sharing.

## Reproduce

```sh
python -m pip install --no-deps .
python scripts/build_ide.py
python -m unittest discover -s tests -v
python examples/synthetic_curve.py
python scripts/publication_check.py
node tests/ide_browser.cjs
```

The last check is optional development tooling: Node with Playwright and its
Chromium available in the module search path. It starts an ephemeral loopback
Pages-prefix fixture and writes screenshots in the ignored audit directory.
Static file smoke, real clicks, layout and downloads complement Python tests;
they cost a browser install, not a frontend dependency. No third-party
chart runtime. [Notices](../curve/ide/ICON-LICENSE.txt) cover the Lucide icons.
The [publication gate](PUBLICATION_POLICY.md) still requires human review.
