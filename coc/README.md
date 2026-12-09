# Base Lab — TH19

A static web app for designing Clash of Clans Town Hall 19 home-village bases, aimed at Ranked / Legend League defence.

Open `coc/index.html` through any static file server (it uses ES modules and a module worker, so `file://` will not work). On GitHub Pages it lives at `/coc/`.

## What it does

- **Generate** — builds complete bases from the full TH19 inventory (97 buildings, 4 Hero Banners, 49 traps, 350 walls) in three styles, then tunes each one against the scoring engine.
- **Edit** — tap to select, drag to move, draw and erase walls, place unplaced buildings, turn directional defences, rotate or mirror the whole base. Undo and redo throughout.
- **Analyze** — an overall score, its parts, a pressure test per army type with the attacker's best side, and findings you can tap to highlight on the map.
- **Attack** — a unit-level battle simulator. Runs one attack by a real Legend League army with a replay you can scrub, or a stress test in which every army scouts the base and attacks it several times, against your own building levels and your choice of Guardian, defending heroes, Clan Castle troops and defence modes.
- **Build** — a step-by-step checklist for copying the base into the game by hand, one building type at a time. There is no way to import a layout into the game from outside it.
- **Saved** — layouts are stored in the browser; a copyable base code, JSON and a picture move them elsewhere.

## How scoring works

The Analyze score and the generator still use the quick abstract scorer below, not the battle simulator. The score is a weighted mix of:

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

## The battle simulator

The Attack tab simulates every troop, hero, pet, spell, defence, trap and wall in 0.1 s steps, using the game's stat tables (`data/game.js`), the owner's exported levels (`data/village.js`) and the mechanics notes in `docs/research/`. Six armies are modelled: Balloon Squad LaLo, Super Bowler smash, Dragons with Dragon Riders, Super Bowlers with a Sky Wagon, Barch Squad spam and Throwers with a Troop Launcher. Together they make up about 72 % of Legend attacks on Town Hall 19. Each army follows the order real Legend attackers use (value first, funnel second, main army third; the Super Bowler smash is a Queen Charge, Recall, then the smash) and plans for the base in front of it: it rehearses every side, then dozens of variations of its plan on the two best sides, and attacks with what rehearsed best. Two numbers per army (execution error and how reliably it takes its best plan) are fitted to real Legend I results on generated max-level bases; troops and defences are never adjusted. Every army lands within about 0.1 stars of its real average; the Super Bowler smash is still slightly weaker than real players (5 points of destruction, fewer three-stars) and Dragons slightly stronger. One stress test of one base can swing by about 3 trophies with the luck of the plan search, and the fit holds for Legend I only, so read results as a comparison between bases and settings, ideally over more than one run, rather than a forecast. `docs/SIMULATOR.md` describes the model and lists what is approximate.

## Data

`js/data.js` holds every building's count, size, range and hitpoints, sourced from Supercell's Clash of Titans release notes and the Clash of Clans wiki as of 8 December 2026, assuming everything is built and every merge is done. Several defences have no simple DPS figure and use stand-in numbers; `DATA_NOTES` in that file lists them. The army mix comes from Legend I battle logs for 1–8 December 2026. Both will drift as the game is patched, so update that file after balance changes.

## Code

| File | Role |
|---|---|
| `js/data.js` | TH19 inventory and rules |
| `js/core.js` | Grid, legality, inventory checks, share codes |
| `js/analyze.js` | Metrics, pressure test, findings |
| `js/generate.js` | Wall planning, placement, trap seeding, hill-climb refinement |
| `js/worker.js` | Runs generation and simulation off the main thread |
| `js/sim/` | Battle simulator (see `docs/SIMULATOR.md`) |
| `js/simview.js` | Replay drawing |
| `js/render.js` | Canvas drawing for grid and game views |
| `js/app.js` | Interface |

Run the engine tests with `npm test` from this folder (Node 20+, no dependencies).
