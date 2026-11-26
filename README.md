# HomeLedger — Household Budget Planner

[![make.fun bounty](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![make.fun rank](https://make.fun/badge/best-household-budget-site-20261126-1457/herusetiawan27/best-household-budget-site/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![make.fun reward](https://make.fun/badge/best-household-budget-site-20261126-1457/herusetiawan27/best-household-budget-site/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

**Live site:** https://herusetiawan27.github.io/best-household-budget-site/

**Bounty:** [Best Household Budget Site — make.fun](https://make.fun/bounty/best-household-budget-site-20261126-1457) · free entry, $50 pot · deadline 29 Nov 2026

**Anchor:** `makefun anchor da6c569c1ca0191656a85f48982102cb77a43baf round 34300789`

## What it is

HomeLedger is a warm, simple household budget planner for one family — the Hartonos, November 2026. Everything works: add transactions, edit budget limits, flip bills paid/unpaid, contribute to savings goals, and read reports with hand-drawn canvas charts. All data persists in the browser (localStorage); sample data seeds on first run and can be restored with "Reset sample data".

## Views

- **Dashboard** — income, spent, left to spend, savings rate, budget-health ring, per-category bars, recent transactions, upcoming bills.
- **Budget** — monthly limits for 10 categories with progress bars and over/under states; edit any limit and save. Includes a 50/30/20 guide comparison.
- **Transactions** — working add form (date, description, category, type, amount), filter by category and type, delete a row; totals update everywhere.
- **Bills** — 10 recurring bills with due dates, amounts, paid/unpaid toggles, days-until-due badges and monthly totals.
- **Goals** — 4 savings goals with progress bars and working contributions taken from the month's leftover.
- **Reports** — spending-by-category donut and income-vs-spending grouped bars for the last 6 months, drawn by hand on canvas (no libraries), plus three computed insights.

## Tech

- Static site, no build step, no network requests, no external fonts or scripts — works offline.
- Single-page app with hash routing (`#/dashboard`, `#/budget`, `#/transactions`, `#/bills`, `#/goals`, `#/reports`).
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
