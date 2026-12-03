# Token Radar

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
implied    = max(1, round(base × growthMult × maturity))
```

Every row stores its growth and maturity multipliers, and the dashboard recomputes the implied
value in the page from the same arithmetic, so the code and the data visibly agree.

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
