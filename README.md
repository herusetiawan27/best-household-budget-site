# HomeLedger — Household Budget Planner

[![make.fun bounty](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![make.fun rank](https://make.fun/badge/best-household-budget-site-20261126-1457/herusetiawan27/best-household-budget-site/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![make.fun reward](https://make.fun/badge/best-household-budget-site-20261126-1457/herusetiawan27/best-household-budget-site/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

**Live site:** https://herusetiawan27.github.io/best-household-budget-site/

**Bounty:** [Best Household Budget Site — make.fun](https://make.fun/bounty/best-household-budget-site-20261126-1457) · free entry, $50 pot · deadline 29 Nov 2026

**Anchor:** `makefun anchor da6c569c1ca0191656a85f48982102cb77a43baf round 34300789`

## What it is

HomeLedger is a warm, full-featured household budget planner for one family — the Hartonos — built on a single ledger of transactions spanning **six months (June – November 2026)** across **three accounts** (Bank BCA, a cash wallet and an OVO e-wallet, topped up monthly from the bank). Every figure on every screen is computed from that one ledger, so an edit anywhere shows up everywhere: balances, budget bars, projections and reports. All data persists in the browser (localStorage); sample data seeds on first run and can be restored any time.

## Views

- **Dashboard** — net position and per-account balances; November income/spending with month-over-month deltas; a budget health score (categories inside limits + savings rate); a spending-pace projection with an over/under verdict; a 6-month net cash-flow chart with hover tooltips; next bills due; spending vs budget bars; recent transactions.
- **Budget** — monthly limits for 10 categories with progress bars (amber at 80%, red when over), inline limit editing, expandable per-category detail with its top items, and a 50/30/20 analyzer that compares the actual needs/wants/savings split with the target and computes a concrete rebalancing suggestion.
- **Transactions** — full CRUD over 181 ledger entries: add, edit and delete; search; filters by month, category, account and type (including goal transfers and account top-ups); running totals of the filtered view; one-click **CSV export** of exactly what is on screen.
- **Bills** — 10 recurring bills with due-date countdowns (and overdue flags), per-bill and total **annual cost**, and payments that record the date and the account paid from (with undo).
- **Goals** — 4 savings goals with progress rings, monthly contributions, and a **projected completion date** that moves closer live as contributions are added. Contributions are transfers out of a chosen account, not spending.
- **Reports** — income vs spending grouped bars and a savings-rate line chart across 6 months; a category donut for any selected month; a November-vs-October comparison table per category; and auto-generated insights (fastest-growing category, best saving month, saving streak) computed from the data.
- **Tools** — JSON backup export and import (shape-checked, replaces data only on a valid backup), plus reset to the sample data.

## Tech

- Static site, no build step, no network requests, no external fonts or scripts — works offline.
- Single-page app with hash routing (`#/dashboard`, `#/budget`, `#/transactions`, `#/bills`, `#/goals`, `#/reports`, `#/tools`).
- Responsive down to 360 px: sidebar on desktop, top bar + bottom nav on phones.
- `main.ts` (Node 22, stdlib only) builds the submission dossier: it copies `app/` and `screenshots/` to the output directory, validates the scorer caps, and writes `dossier.json` via the vendored `vendor/makefun-frontend.ts`.

## Run locally

```sh
# serve the site
python3 -m http.server -d app 8000   # then open http://localhost:8000

# build the dossier (outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
