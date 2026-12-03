# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/khoudang/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/khoudang/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Entry for the [make.fun "Build the best token launch radar" bounty](https://make.fun/bounty/token-radar-01).

A pre-token protocol radar for the make.fun `token-radar-01` bounty. Reads the sealed
DefiLlama snapshot (`/input/snapshot.json`), scores every protocol that still records no token,
and renders a sortable, filterable board ranked by an implied launch value.

## The model

Implied value follows only from the snapshot's own figures, never a hardcoded name:

```
base       = tvl_usd × 0.25
growth     = clamp(change_7d, -60, +120)%
growthMult = 1 + (growth / 100) × 0.5
maturity   = 0.6 + min(age_days, 1095)/1095 × 0.4   (age unknown → 365d)
category   = 0.85  bridge / liquid staking / liquid restaking / restaked
             1.15  lending / CDP / collateral / DEX / derivatives / perpetual / yield
             1.0   every other category
implied    = max(1, round(base × growthMult × maturity × category))
```

Every row stores its growth, maturity and category multipliers, and the dashboard recomputes the
implied value in the page from the same arithmetic, so the code and the data visibly agree. The
category multiplier is the one term that reads the category's own words: infrastructure categories,
whose TVL is other people's capital passing through, keep a fifth less; categories that hold capital
as a business keep a sixth more.

## Run

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json
```

Writes `board.json` (200 rows, full watchlist coverage), `data.js`, the dashboard, and
`dossier.json` (built with the vendored make.fun library). Node 22, standard library only, no
network.

## Files

- `main.ts` — entry point, wires snapshot → board → dashboard → dossier
- `lib/model.ts` — the value model, farm-plan generator and board validation
- `dashboard/` — static page (index.html, app.css, app.js), no framework, no network
- `screenshots/` — board, detail view and filtered view
- `vendor/makefun-board.ts` — make.fun's dossier builder

Analytics only, not investment advice.
