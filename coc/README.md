# Base Lab — TH19

A static web app for designing Clash of Clans Town Hall 19 home-village bases, aimed at Ranked / Legend League defence.

Open `coc/index.html` through any static file server (it uses ES modules and a module worker, so `file://` will not work). On GitHub Pages it lives at `/coc/`.

## What it does

- **Generate** — builds complete bases from the full TH19 inventory (97 buildings, 4 Hero Banners, 49 traps, 350 walls) in three styles, then tunes each one against the scoring engine.
- **Edit** — tap to select, drag to move, draw and erase walls, place unplaced buildings, turn directional defences, rotate or mirror the whole base. Undo and redo throughout.
- **Analyze** — an overall score, its parts, a pressure test per army type with the attacker's best side, and findings you can tap to highlight on the map.
- **Build** — a step-by-step checklist for copying the base into the game by hand, one building type at a time. There is no way to import a layout into the game from outside it.
- **Saved** — layouts are stored in the browser; a copyable base code, JSON and a picture move them elsewhere.

## How scoring works

Nothing here is a real Clash simulator. The score is a weighted mix of:

| Part | What it measures |
|---|---|
| Pressure test | One abstract army enters from many directions for each of four army types and fights towards the nearest targets. The result is converted to Ranked trophies (40 for three stars, 16 plus 1 per 3% for two, at most 15 while the Town Hall stands). |
| Depth | Key defences far from drop points and out of Thrower reach from outside the walls. |
| Spacing | Little defensive value under one Freeze, copies of the same defence kept apart, Air Defenses and Sweepers not on one Giant Arrow line. |
| Town Hall | Distance from a drop point, wall layers, and cover. |
| Compartments | Defences walled in, small rooms, walls that separate something. |
| Ground / air cover | Damage over the least-protected quarter of buildings. |
| Traps | How often traps sit on simulated attack paths. |
| No drop gaps | No open 3×3 pockets inside the base. |

Use it to compare bases with each other. Real attack results will differ.

## Data

`js/data.js` holds every building's count, size, range and hitpoints, sourced from Supercell's Clash of Titans release notes and the Clash of Clans wiki as of 8 December 2026, assuming everything is built and every merge is done. Several defences have no simple DPS figure and use stand-in numbers; `DATA_NOTES` in that file lists them. The army mix comes from Legend I battle logs for 1–8 December 2026. Both will drift as the game is patched, so update that file after balance changes.

## Code

| File | Role |
|---|---|
| `js/data.js` | TH19 inventory and rules |
| `js/core.js` | Grid, legality, inventory checks, share codes |
| `js/analyze.js` | Metrics, pressure test, findings |
| `js/generate.js` | Wall planning, placement, trap seeding, hill-climb refinement |
| `js/worker.js` | Runs generation off the main thread |
| `js/render.js` | Canvas drawing for grid and game views |
| `js/app.js` | Interface |

Run the engine tests with `npm test` from this folder (Node 20+, no dependencies).
