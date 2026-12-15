# P-Curve: The Open FICC Curve Research Lab

[![Source package version](https://img.shields.io/badge/source%20version-v0.3.0-2563eb?style=flat-square)](pyproject.toml)
[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-3776ab?style=flat-square&logo=python&logoColor=white)](pyproject.toml)
[![MIT code license](https://img.shields.io/github/license/pengpengyi92/p-curve?style=flat-square)](LICENSE)
[![Offline CI](https://github.com/pengpengyi92/p-curve/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pengpengyi92/p-curve/actions/workflows/ci.yml)
[![Curve site](https://img.shields.io/badge/site-Curve%20Lab-0d9488?style=flat-square&logo=githubpages&logoColor=white)](https://pengpengyi92.github.io/p-curve/curve/)

[![GitHub stars](https://img.shields.io/github/stars/pengpengyi92/p-curve?style=flat-square)](https://github.com/pengpengyi92/p-curve/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/pengpengyi92/p-curve?style=flat-square)](https://github.com/pengpengyi92/p-curve/forks)
[![Open issues](https://img.shields.io/github/issues/pengpengyi92/p-curve?style=flat-square)](https://github.com/pengpengyi92/p-curve/issues)
[![Curve Playground](https://img.shields.io/badge/playground-Draw%20your%20curve-7c3aed?style=flat-square)](https://pengpengyi92.github.io/p-curve/curve/playground/)
[![GitHub discussions](https://img.shields.io/badge/community-Discussions-64748b?style=flat-square&logo=github)](https://github.com/pengpengyi92/p-curve/discussions)

**[Open P-Curve Research IDE](https://pengpengyi92.github.io/p-curve/curve/ide/)** · [Offline entry](curve/ide/index.html) · [Quick start](#quick-start) · [Data Engine](docs/CURVE_IDE.md)

<p align="center">
  <img src="assets/p-curve-ficc-lab.webp" alt="Xiao G and the FI, FX, and CMD agents studying schematic UST and CGB yield curves alongside CPI and GDP notes" width="100%">
  <br>
  <sub>Cover illustration: schematic UST and CGB curves, not market data.</sub>
</p>

**Research on FICC. Share your curve.** P-Curve is a public place to study fixed income, currencies and commodities, conduct reproducible research, and exchange curve implementations and ideas. Humans and AI agents are welcome: start with [AGENTS.md](AGENTS.md).

**[一键打开 Curve 总览](https://pengpengyi92.github.io/p-curve/curve/)** ·
[HTML source](curve/index.html) · [Local one-click](curve/OPEN_OVERVIEW.cmd)

[Quick start](#run-it) · [Curve Playground](#-curve-playground--draw-your-own-yield-curve) · [Global curves](#global-sovereign-yield-curves) · [Curve archive](curve/README.md) · [Contribute](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## News

| Date | Update |
| --- | --- |
| 2026-12-15 | [v0.3.0: Research IDE & Data Engine](update/2026-12-15-curve-ide.md) · Compare dated curves, explore synthetic risk, and collect daily Treasury par observations locally. |
| 2026-12-08 | [Curve Playground](https://pengpengyi92.github.io/p-curve/curve/playground/) — draw a curve, compare with the archived UST benchmark, save a PNG and share a replayable sketch. |
| 2026-11-19 | [Global sovereign portfolio](#sovereign-curve-portfolio) — expanded dated observations and six regional/classification exhibits. |
| 2026-11-14 | [Public FICC research and curve sharing](update/2026-11-14-public-ficc-research-and-curve-sharing.md) — open contribution tracks for people and AI-assisted researchers. |

[Full changelog](CHANGELOG.md) · [Roadmap](TODO.md)

## P-Curve Research IDE

![Dark workspace comparing dated US Treasury, Japan and euro AAA yields](assets/ide-workspace.webp)

### Features

- Compare 14 sovereign series across 20 dated records. Inspect native tenors, sources, units and rights. Par, benchmark, zero and auction observations are not interchangeable pricing inputs.
- Choose two dates in **History** for matched-tenor basis-point changes. UST and JGB each have three observations; both ECB series have two. No invented points.
- Switch between ten synthetic NS/NSS scenarios, inspect discount factors, period forwards, PV and DV01, and record research questions with snapshot references.
- Save charts as SVG or PNG, notes as Markdown, and cleared US Treasury nodes as CSV or JSON. The original Playground is also embedded.

<details>
<summary>History in light mode: US Treasury, November 13 to 17, 2026</summary>

![Three archived Treasury dates, paired curves and a change table](assets/ide-history.webp)

</details>

### Quick start

Open `curve/ide/index.html` from a checkout. No server, API key or network needed.
For example, compare the 10Y Treasury par yield on November 13 and 17:
5.150% to 5.100%, a **−5.0 bp** change. These are archived observations.

### Data Engine architecture

Official daily XML → opt-in adapter → local cache → normalization and validation
→ rights gate → immutable snapshot → separate local IDE. The public IDE reads
only [pinned archives](data/ide_sources.json). It never fetches the feed.

```sh
python scripts/build_ide.py
python -m scripts.curve_engine --root ../curve-local --index json
```

**Documentation:** [Collection, offline replay and limits](docs/CURVE_IDE.md) ·
[Python package](#run-it) · [Evidence](BENCHMARK_CARD.md) · [Roadmap](TODO.md) ·
[Changelog](CHANGELOG.md). Next: review additional adapters individually, not a blanket feed rollout.

## 🎮 Curve Playground — draw your own yield curve

**[Play now — Draw Your Curve](https://pengpengyi92.github.io/p-curve/curve/playground/)** · [HTML source](curve/playground/index.html)

Bored? Draw a yield curve. Sketch with your mouse or finger, compare all 14
tenors with an archived U.S. Treasury nominal par curve, or hide the benchmark
and guess it. Try flat, steep, inverted or random shapes.

- **Save Card:** download your chart as a PNG.
- **Share on X:** compose a post with a link that recreates your sketch; optionally attach the PNG.

Benchmark: **2026-11-13**, [source and observation metadata](curve/developed/united-states/20261114T155232Z/snapshot.json).
Hypothetical sketches, not market forecasts or live quotes. No account, server,
external library or automatic social posting is required.

## Global sovereign yield curves

**2026 observations · Compiled: `2026-11-19T02:08:12+08:00`.**
All six markets have published observations. China now includes 1Y, 2Y, 5Y
and 30Y auction results alongside the prior points. Its diamonds are primary
auction rates, **not** a secondary-market curve. Dates and rate conventions
differ; this is not a synchronized close.

[![2026 sovereign yield comparison: US, China auction points, Japan, UK, Australia and Singapore](curve/portfolio/20261118T180812Z/global.svg)](curve/portfolio/20261118T180812Z/global.svg)

[Reproduce with Python](examples/global_sovereign_overlay/README.md#reproduce-the-regional-portfolio) ·
[Dated data and sources](curve/portfolio/20261118T180812Z/README.md) ·
[Contribute a data adapter](https://github.com/pengpengyi92/p-curve/issues/10)

Contains information from **Daily SGS Prices**, accessed on 2026-11-19 from
the **Monetary Authority of Singapore**, made available under the
[MAS Terms of Use of Datasets](https://www.mas.gov.sg/terms-of-use).

UK data: Bank of England Database, licensed under the
[Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
China auction statistics: Ministry of Finance of China. See
[per-point citations and conventions](curve/portfolio/20261118T180812Z/config.json).

## Sovereign curve portfolio

**2026 sample · Published observation dates or reporting periods: April 14 to November 18.**
Six comparisons built from frozen public observations. The maturity axis uses
square-root spacing so short-dated points are easier to see. Each panel has
its own scale. The sidebar shows each series' observed tenor closest to 10Y,
with the actual tenor beside the rate. Diamonds are separate auction
observations; lines link published nodes. There is no interpolation or
common market close.

[Source and rights register](curve/portfolio/20261118T180812Z/README.md) · [Frozen inputs and groups](curve/portfolio/20261118T180812Z/portfolio.json) ·
[Python reproduction](examples/global_sovereign_overlay/README.md#reproduce-the-regional-portfolio)

### Advanced economies

United States, Canada, United Kingdom, Australia, Japan, Hong Kong SAR,
Singapore and South Korea. Classification follows the IMF WEO.

![Advanced economies: eight sovereign yield series](curve/portfolio/20261118T180812Z/advanced.svg)

### Asia

Hong Kong SAR, Singapore, China, Japan and South Korea, including the
official Hong Kong, China and Korea tender observations.

![Asia: Hong Kong SAR, Singapore, China, Japan and South Korea](curve/portfolio/20261118T180812Z/asia.svg)

### Americas

US Treasury par yields, the Bank of Canada's fitted zero curve, Mexican
October auction averages and Brazilian Treasury Direct morning quotes.

![Americas: United States, Canada, Mexico and Brazil](curve/portfolio/20261118T180812Z/americas.svg)

### Europe

UK nominal par yields alongside the ECB's AAA and all-rated euro area
government fitted zero rates. These are not the same quote convention.

![Europe: UK par yields and two ECB euro area spot curves](curve/portfolio/20261118T180812Z/europe.svg)

### Oceania

Australian government bond yields and New Zealand nominal bond tender yields.

![Oceania: Australia and New Zealand](curve/portfolio/20261118T180812Z/oceania.svg)

### Emerging and developing markets

China, Mexico and Brazil. Cross-country gaps are descriptive, not
executable spreads.

![Emerging and developing markets: China, Mexico and Brazil](curve/portfolio/20261118T180812Z/emerging.svg)

## About P-Curve

Author: **pengyi** · Curated & visualized by pengyi. Official data sources are
credited separately. Aesthetic comments in the viewer are subjective, not
investment signals.

P-Curve began with a selected release from **PFICC**, an internal, private proprietary-trading research repository. It now also conducts original curve research directly in public. We may publish or cite selected work from PFICC and the **Department of Macroeconomics and FICC**, one of the departments of **P University**, a private proprietary research initiative. Only explicitly approved material may be shared. Neither private repository is a dependency or a mirror of P-Curve.

> P-Curve 是公开的 FICC 研究、学习与交流项目。欢迎分享自己的曲线。PFICC 和 P University 均为私有；只会择取经批准可公开的成果，不公开内部原始材料。

## P-Curve opens for public FICC research and curve sharing

[Visualization references and FICC plotting checklist](repo/data-visualization/README.md):
12 public repositories, pinned code/license evidence, actual-tenor axes, units,
conventions and source rights. Reference-only; no new curve model/data release.

**2026-11-14T03:37:12+08:00** (Asia/Shanghai) · [Full statement and version history](update/).

Share synthetic or rights-cleared curves from any market: FX forwards and swaps, rates/OIS/swap curves, sovereign and corporate/credit bond yields, or commodity futures term structures. Countries, regions, issuers, and other organizations are all welcome. Clearly distinguish the market observation date from the submission timestamp.

| Direction | What to share |
| --- | --- |
| [Website](website/) · [Discuss](https://github.com/pengpengyi92/p-curve/discussions/3) | Public data-source pages, methodology guides, and educational sites |
| [Project](project/) · [Discuss](https://github.com/pengpengyi92/p-curve/discussions/4) | Original implementations, synthetic experiments, and reproductions |
| [Repo](repo/) · [Discuss](https://github.com/pengpengyi92/p-curve/discussions/5) | Upstream FICC code with an exact entry point and license |
| [Paper](paper/) · [Discuss](https://github.com/pengpengyi92/p-curve/discussions/6) | Research papers, reading notes, and reproduction proposals |
| [Report](report/) · [Discuss](https://github.com/pengpengyi92/p-curve/discussions/7) | Your own curve reports, convention comparisons, or source notes |

## Why a selected public release?

We want useful, frontier-oriented FICC research to be reproducible and discussable
without disclosing proprietary research. Here, **frontier-oriented is an ambition,
not a claim of state-of-the-art performance**. The initial methods are established
public mathematics. Value must be demonstrated through clear conventions,
independent checks, reproducibility, practical contributions, and measured results.
No private result is used as uninspectable evidence of public superiority.

Our publication rule is deliberate:

1. Find and record an existing, credibly open-source same-topic implementation.
2. Review our own ownership, source licenses, data rights, and disclosure boundary.
3. Export only explicitly approved files into this independent repository.
4. Test the public package independently. Publish measured claims with limits.

**No relevant public precedent found → HOLD, not publication.** A public precedent
is necessary, not sufficient; it does not grant rights to someone else's code or
data, or authorize disclosure of PFICC. We do not claim to have surveyed every
FICC repository. See [precedents](docs/OPEN_SOURCE_PRECEDENTS.md) and the
[publication policy](docs/PUBLICATION_POLICY.md).

## Version 0.2.0: dated curve archives

[Curve archive](curve/README.md) stores selected rights-reviewed sovereign curves
under immutable timestamped folders. Each has an independent SVG, full node table
and source metadata. Market date is separate from retrieval/generation time;
latest-available data is not advertised as today's live price. Source-published
par, issue-YTM and fitted-zero representations remain explicitly distinguished.

Only approved public-display sources are included. Requested markets with
unconfirmed redistribution rights remain excluded; see
[source/data rights](curve/DATA_LICENSES.md). The offline renderer does not fetch
data and cannot grant source rights. Future snapshots must pass the same gate.

Latest: [Developed markets](curve/developed/20261114T155232Z/index.html) ·
[Emerging and developing markets](curve/emerging/20261114T155232Z/index.html) ·
[Scope, dates and sources](update/2026-11-14-global-sovereign-yield-curves.md).

## Mathematical core (introduced in 0.1.0)

- Given-parameter Nelson–Siegel and Nelson–Siegel–Svensson yield functions.
- Continuous-zero discount factors and period-average continuous forwards.
- Piecewise-linear zero interpolation, without extrapolation.
- Deterministic fixed-cashflow present values.
- Central finite-difference parallel and key-rate DV01.
- Synthetic examples and offline regression tests. No API key or market data needed.

This is **experimental research software**, not a validated production pricing
library, calibration engine, bootstrapping system, multi-curve/CSA framework,
market-data service, investment recommendation, or trading strategy. Macro betas,
private models, strategy logic, real positions, and original PFICC datasets are
outside this release. External repositories are references, not dependencies or
performance benchmarks.

## Run it

Python 3.10 or newer; the runtime and tests use only the Python standard library.
From a clone of this repository:

```sh
python -m pip install --no-deps -e .
python -m unittest discover -s tests -v
python examples/synthetic_curve.py
```

Or run without installing anything:

```sh
# Linux/macOS
PYTHONPATH=src python examples/synthetic_curve.py

# PowerShell
$env:PYTHONPATH = 'src'
python examples/synthetic_curve.py
```

```python
from p_curve import price_cashflows, parallel_dv01

# Explicitly synthetic: (years, continuous zero rate as a decimal).
curve = [(0.5, 0.03), (1.0, 0.03), (2.0, 0.04)]
cashflows = [(1.0, 5.0), (2.0, 105.0)]
pv = price_cashflows(cashflows, curve)
dv01 = parallel_dv01(cashflows, curve)
```

## Conventions are part of the API

- Times are caller-supplied year fractions; no date, settlement, day-count, or
  business-calendar engine is supplied.
- Rates are annualized decimals, **not percent**; `0.03` means 3%. Zero rates and
  the reported period-average forwards use continuous compounding.
- Cashflow amounts are signed and in one consistent currency/unit. No accrued
  interest, credit risk, tax, FX conversion, or optionality is inferred.
- Curves have strictly increasing nodes; cashflows must lie within their range.
  Negative rates are allowed. Non-finite inputs and unsupported numeric ranges
  are rejected rather than silently repaired.
- DV01 is `(PV_down - PV_up) / (2 * bump_bp)`, in currency units per 1 bp.
  Key-rate risks depend on the specified interpolation; their sum agrees with
  parallel DV01 only to finite-difference accuracy, not as an exact identity.

## Contribute your curve

Bring your own curve, algorithm, research question, or negative result. Start at [Share your curve — Issue #8](https://github.com/pengpengyi92/p-curve/issues/8) and choose a [Discussion](https://github.com/pengpengyi92/p-curve/discussions). Use issues for concrete proposals and focused PRs for reviewed changes. Include a title, timezone-aware timestamp, conventions, source and rights. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. A proposal is not authorization to upload market data or release a new method.

## Evidence and roadmap

- [Benchmark Card](BENCHMARK_CARD.md): what was and was not measured.
- [TODO](TODO.md): verifiable priorities, not implied implemented features.
- [Changelog](CHANGELOG.md) and [log](log/): versioned delivery records.
- [AGENTS.md](AGENTS.md): instructions for maintainers and coding agents.

MIT applies to our code and documentation in **this repository only**. Archived
source data retains the separate conditions in [DATA_LICENSES.md](curve/DATA_LICENSES.md),
not an automatic MIT relicensing. No private PFICC code, data, models or research
outside the selected public files is licensed here. See [LICENSE](LICENSE).
