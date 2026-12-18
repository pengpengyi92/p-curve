# Research proposal: Bank of England decision surprises and GBP term structure

**Proposed:** 2026-12-18T09:00:00+08:00 · **Market event:** 2026-12-17  
**Status:** PROPOSED / implementation and market-data publication HOLD.

## Research question

How can an event study distinguish unexpected changes in the current policy rate from news about the future policy path? The Bank of England's December 2026 decision is a timely starting point. This is a source recommendation and research question, not a market-data snapshot, trading strategy, implementation release or reported performance.

## Public reading references

- [Bank of England December 2026 decision and minutes](https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2026/december-2026) — official decision and policy communication.
- [Measuring monetary policy in the UK: the UK Monetary Policy Event-Study Database](https://www.bankofengland.co.uk/working-paper/2023/measuring-monetary-policy-in-the-uk-ukmpd) — research on high-frequency announcement surprises and separation of policy factors; check vintage and data rights before using.
- [ING's pre-meeting analysis](https://think.ing.com/downloads/pdf/article/three-calls-for-the-bank-of-englands-december-meeting) and [Reuters' event-day report](https://www.reuters.com/world/uk/view-bank-england-surprises-with-decision-leave-rates-hold-2026-12-17/) — links only, no redistributed prices or text.
- Candidate open-source reference: [mpshock](https://github.com/charlescoverdale/mpshock), commit `05175316c7721d2159e0bd05dc1a7cf4548b5680`; [UKMPD transformation](https://github.com/charlescoverdale/mpshock/blob/05175316c7721d2159e0bd05dc1a7cf4548b5680/data-raw/07_ukmpd.R), [license declaration](https://github.com/charlescoverdale/mpshock/blob/05175316c7721d2159e0bd05dc1a7cf4548b5680/DESCRIPTION) (MIT + LICENSE file). This script aggregates published event factors to monthly frequency; it does not reconstruct raw intraday quotes, meeting-specific OIS or executable P&L. Relevant partial precedent, not approval of a different composite method; no external code imported.

## Review before any implementation

- Distinguish GBP meeting-specific OIS, SONIA futures, and cash-gilt benchmark yields; verify timestamps, tenors, basis-point units and quote conventions.
- Define observation windows and missingness before inspecting outcomes; no exact clocks or data coverage asserted here.
- Establish a suitable exact-topic precedent and separable publication/data rights; no raw quote fixtures, trade details, or empirical results in this proposal.
- Confirm an independent synthetic test package and standalone reproduction before maintainer review. Implementation, package tests, data license assessment and human approval remain pending.
- Compare any future event sample with a no-change/no-trade baseline; financial performance and out-of-sample validity remain UNMEASURED.

**Allowlist for this proposal only:** this Markdown source-note and navigation link. No code, data, generated outputs or deployment. AI-assisted draft for maintainer review; no version change.
