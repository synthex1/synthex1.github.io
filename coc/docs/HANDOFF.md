# Base Lab — handoff notes

Read this first in a new session. It says what exists, what was decided, and what is next.

## Goal (owner's words, condensed)
Generate optimal TH19 Ranked / Legend defence bases for the owner. The tool must understand the game
mechanics as accurately as possible so that many simulations of specific meta armies can be run against
candidate bases, and the best bases found by search. Tidy grid layouts are **not** an assumption: the
search must be free to find untidy, unexpected designs. Attack insight is wanted later, lower priority.
The owner uses the tool on an iPhone (dense UI is fine) inside Claude as a published artifact; it does
not need to be live on the GitHub Pages site. Do not open a pull request unless asked.

## Agreed plan ("Option B, calibrated with Legend data, checked with C")
1. Unit-level tick simulator + the two most-used Legend armies + replay view.  <- done 8 Dec 2026
2. Four more armies (six in all, about 72 % of Legend attacks covered).  <- done 8 Dec 2026
3. Attack-plan search, and calibration against per-army Legend results (`data/legend-th19.js`).  <- done 8 Dec 2026
4. Free-form (non-grid) base search with the simulator as the only judge.  <- next
   Guardian choice, crafted defence, Spell Tower modes, X-Bow / Multi-Gear / Inferno modes, Hall type and defensive Clan Castle
   are search variables, not inputs.
5. Validation loop with the owner's real results: 4 layout preset slots for friendly challenges (24 h
   cooldown after edits), clanmates attack them with Legend armies, owner records army / stars / %.
   Owner can also attack 3–4 TH19 clanmates' bases (their layouts must be entered first).

Start each step in a fresh session; long sessions are expensive. Update this file and `README.md`
before a session ends or is compacted (owner's standing request).

## Where things are
- `index.html`, `css/`, `js/` — v1 app: generator (grid styles), editor, abstract scorer. See `README.md`.
- `data/game.js` — trimmed game stat tables (ClashKingAssets). Ranges/speeds in 1/100 tile, times in ms.
- `data/legend-th19.js` — Legend League I army usage and results for TH19, 1–8 Dec 2026 (companion-meta).
- `data/village.js` — the owner's exported levels (8 Dec 2026). Nearly max; see below.
- `tools/trim-data.py` — regenerates the two data files from fresh upstream clones.
- `docs/research/` — research notes with sources and confidence tags. `th19-meta.md` is the main one.
- `js/sim/` — the battle simulator (steps 1 to 3). Architecture, assumptions, calibration and known gaps: `docs/SIMULATOR.md`.
- `tools/calib/` — the calibration tools (Node, worker threads). See "State after step 3".
- `docs/research/mechanics-{defence,attack-troops,heroes}.md` — the spec sheets the simulator was
  written from. Re-read the relevant one before adding an army.
- The app's **Attack** tab runs one attack with a replay, or a stress test in which every army
  scouts the base and then attacks it 8 times (24 on "Long"), with the defensive settings as dropdowns.
- Neither upstream data repo declares a licence. The trimmed copies hold numbers only. Mention this
  before anything is merged to the public site.

## State after step 2
- Six armies run end to end (`js/sim/armies.js`, `plans.js`): Balloon Squad LaLo, Super Bowler smash,
  Dragons + Dragon Riders, Super Bowlers + Sky Wagon, Barch Squad spam, Throwers + Troop Launcher.
- Before calibration (step 3 has since fitted them): the two air armies are close to real (LaLo 2.08★ / 85 % against 2.23 / 90; Dragons
  2.23 / 91 against 2.13 / 85). The four ground armies get their two stars but stop at 70–79 %
  against a real 75–87 % and almost never three-star (real 13–33 %).
- Plans share three scripts: `AirRaid` (LaLo, Dragons), `Smash` (both Bowler armies, Throwers) and
  `Spam` (Barch). The opener search (3 Earthquakes + Giant Arrow + Rocket Backpack) is shared and can
  be scored for air or for ground defences.
- Engine additions in step 2: squad Splash Resistance (`Battle.spared`), rubble list and the `witch`
  unit AI, `Battle.revive` and the `downed` list, a damage aura that does not stack with Rage
  (`auraUntil` / `auraMul`), the damage source passed to `onHurt`, hero `onDeath` gear hooks.
- New troop facts are recorded in `docs/research/mechanics-attack-troops.md` (Dragon Rider, Rocket
  Balloon, Thrower, Ruin Witch / Knight, Super Barbarian, Barch Squad); equipment was already in
  `mechanics-heroes.md`.
- The next kinds by share, if more coverage is wanted, are each under 5 % of attacks; look them up
  with `LEGEND.kinds` in `data/legend-th19.js`.

## State after step 3
- **Scouting.** `scout()` in `js/sim/index.js` rehearses each army from eight sides, `choosePlan()`
  picks by scouting skill, `stress()` reports per army and overall. `overall.weakSide` is gone
  (sides are now chosen by the attacker, not swept).
- **Plan shapes.** Every plan reads its numbers from `this.v` (`SHAPE` per class in `plans.js`,
  overridable per army with `shape`, alternatives in `shapes`, per attack with `o.v`). No army
  defines `shape` or `shapes` yet; the hooks are there.
- **Ground plans reworked** (`Smash`): Queen, Healers, Warden and Duke go in just behind the main
  pack; only the King and flank troops take the flank. Healers leave a full-health target
  (`HEALER_SWITCH` in `units.js`). Spells and abilities fire on incoming fire (`Script.pressure`).
- **Calibration.** Each army has fitted `jitter`, `scout`, `edge` in `armies.js`. `edge` (attackers
  take `1/edge` of all damage) is an honest fudge for player skill the scripts lack; four armies
  need 1.1–1.25, Dragons and Bowlers + Sky Wagon need none. Results, the held-out check and the
  caveats are in `docs/SIMULATOR.md` under "Calibration". In short: all six armies land within
  about 0.1★ and 3 points of destruction of the real Legend figures on bases the fit never saw;
  Barch never three-stars (real 13 %).
- **Tools** (`cd coc`, all use every core; bases are built at max level, Legend I unless told):
  - `node tools/calib/make-bases.mjs` — regenerates `bases.json` (fitted on) and `holdout.json`.
  - `node tools/calib/check.mjs [attacksPerArmyPerBase=16] [league]` — the armies as shipped
    against real figures; `BASES=holdout` for the held-out set. About 1.5 min per set.
  - `[EDGE=1,1.2] [JITTER=0.2,0.45] [VERBOSE=1] node tools/calib/fit.mjs [armies|all] [runsPerPlan=3] [league]`
    — grid fit of jitter × scout × edge; prints `FIT {...}`. About 15 s per (army, edge, jitter).
  - `node tools/calib/grid.mjs <armies> '<json list of shapes>' [jitter]` — compares plan shapes
    over 8 sides × 6 bases. `node tools/calib/tune.mjs <army> [passes] [seedsPerSide]` — coordinate
    search over shape numbers (found nothing worth keeping for the Bowler smash).
- **Refit when** a plan, an army, unit mechanics or `ASSUMPTIONS` change: run `check.mjs` first;
  if an army has drifted, run `fit.mjs` for it and update `armies.js` and the table in
  `docs/SIMULATOR.md`.
- A stress test in the app is now 96 battles, about 17–22 s on a desktop core; slower on a phone.
- The v1 scorer (`js/analyze.js`) still drives the generator and the Analyze tab; step 4 replaces it.

## Open issue: the `edge` fudge (owner objected, 8 Dec 2026)
- The owner's words: "This clearly seems like a bad idea if we're trying to build something that
  can simulate attacks to find an optimal base layout?" and asked whether the data really is
  Legend League, since 25 % is the Legend I defence buff.
- Checked: the data is mostly Legend I but mixes in `homeVillage` and `ranked` battle types (no
  split published); no single league setting fits all six armies without `edge`; and base
  rankings with and without `edge` agree only loosely. Details and the table are in
  `docs/SIMULATOR.md` under "Calibration".
- Do not start step 4 on the fudge as it stands. Ways forward, to agree with the owner: (a) make
  the LaLo, Bowler smash and Thrower scripts play better until `edge` can be 1; (b) in step 4
  score every candidate with and without `edge` and keep only bases that do well both ways;
  (c) fit to the owner's own Legend III defences on the owner's real layout, which removes the
  league, data-mix and generated-base problems at once.

## In progress: rewriting the three weak scripts from real playbooks (owner asked, 8 Dec 2026)
- Owner: "Actual player attack behaviour is needed for this simulator. Troop placement, order and
  timing is make or break." The goal is `edge` 1 for every army.
- `docs/research/attack-playbooks.md` holds the sourced playbooks. The three findings that matter:
  the Super Bowler smash is a **Queen Charge, then Recall, then smash** (the 3 Invisibilities are
  for the Queen; the Clan Castle carries Recall + Totem + Poison); the Thrower list with 3
  Earthquakes uses the **Giant Arrow + Rocket Backpack snipe**, not Magic Mirror; every army is
  staged **value first, funnel second, main army third**.
- `node tools/calib/diagnose.mjs <army> [edge] [jitter] ['<shape json>'] [league] [verbose]` prints
  why each attack fell short. Before the rewrite, at `edge` 1 every ground army lost its main
  troops at 60–90 s with about 70 % done and the outside ring standing; spell timing, deployment
  width and funnel delay alone did not change that.
- Order of work: Bowlers (Queen Charge), Throwers (snipe list), LaLo (enter through the opener's
  hole, waves, Tome at the core, early cleanup). After each: `diagnose.mjs`, then `fit.mjs` with
  `EDGE=1`, update `armies.js` and the tables in `docs/SIMULATOR.md`.

## Which league (settled 8 Dec 2026)
- The owner is in **Legend III** and cares most about that league: "if data is lacking for it then
  perhaps we should lead with legend 1". The only real per-army results are (mostly) Legend I,
  and the source publishes no split by league.
- Agreed: calibrate with `league: 'legend1'` (done), search bases in step 4 with `league: 'legend3'`.
- **Problem found in step 3, to raise before step 4 starts:** with attackers calibrated to Legend I
  skill, the softer Legend III modifiers push one generated base from 30.8 to 35.5 trophies per
  defence, and the Thrower army three-stars it every time. Near that ceiling the search has little
  to tell bases apart. Real Legend III attackers are weaker than Legend I attackers, by an unknown
  amount. Options, best first: (a) the owner's Legend III defence log (army, stars, percentage for
  a week or two of defences) to refit `jitter` / `scout` / `edge` for Legend III; (b) search under
  Legend I modifiers, where the attackers are calibrated, and report the winners under Legend III
  as well; (c) assume Legend III results equal Legend I results and refit to that.
- Never send the player tag to an outside service without asking.

## Ideas held for step 4
- Speed first: a candidate base costs 96 battles (about 20 s on one core). Profile the nav floods
  and nearest-target scans; consider fewer rehearsals (four sides, then the neighbours of the best)
  and early stopping of hopeless candidates. Node worker threads are already set up in
  `tools/calib/pool.mjs`; in the app, several Web Workers.
- Search at max levels or the owner's levels? The owner's are nearly max; use theirs.
- Free-form layouts: the editor already allows any placement; the search needs moves (shift a
  building, swap two, move a wall run, re-draw a compartment) rather than the v1 grid styles.
- Still untried on the attack side: alternative `shapes` per army (wider or narrower flank, Queen
  walk side), per-base Earthquake choice for Barch, Totem placement to protect a Queen walk.

## Owner's village (from the export)
97 buildings, 49 traps, 350 walls (286 L19, 64 L20): matches the inventory in `js/data.js`.
Below max on 8 Dec 2026: Air Defense 14/16/16/16/17 (three upgrading), X-Bow 13 x4, Hidden Tesla 17 x5,
Ricochet Cannon 4 x3, Builder's Hut 8 x5, Smasher 5 of 10 (upgrading), some traps. Heroes: King 112,
Queen 113, Warden 88, Royal Champion 60, Minion Prince 95, Dragon Duke 30. One Firespitter supercharged.
Crafted defence: only Hero Hunter is levelled (8/7/6); the crafting season ends about 31 Dec 2026, so
do not over-invest in it.

## Testing
`cd coc && npm test` (Node's built-in runner). Browser checks use the pre-installed Playwright with
`context.route()` serving files from disk; do not start a local web server.
