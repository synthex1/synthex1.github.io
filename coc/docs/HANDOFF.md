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
2. Four more armies (about 80 % of Legend attacks covered).  <- next
3. Attack-plan search, and calibration against per-army Legend results (`data/legend-th19.js`).
4. Free-form (non-grid) base search with the simulator as the only judge. Guardian choice, crafted
   defence, Spell Tower modes, X-Bow / Multi-Gear / Inferno modes, Hall type and defensive Clan Castle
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
- `js/sim/` — the battle simulator (step 1). Architecture, assumptions and known gaps: `docs/SIMULATOR.md`.
- `docs/research/mechanics-{defence,attack-troops,heroes}.md` — the spec sheets the simulator was
  written from. Re-read the relevant one before adding an army.
- The app's **Attack** tab runs one attack with a replay, or a stress test of every army from
  every side, with the defensive settings as dropdowns.
- Neither upstream data repo declares a licence. The trimmed copies hold numbers only. Mention this
  before anything is merged to the public site.

## State after step 1
- Two armies run end to end: Balloon Squad LaLo and Super Bowler smash (`js/sim/armies.js`, `plans.js`).
- Uncalibrated: on generated bases LaLo scores about 2.0 stars / 84 %, Bowlers about 1.9 / 73 %,
  against real 2.23 / 90 % and 2.18 / 87 %. The Bowler plan is the weaker model.
- The v1 scorer (`js/analyze.js`) still drives the generator and the Analyze tab. It is not yet
  replaced by the simulator; that happens in step 4.
- For step 2 the next four army kinds by share in `data/legend-th19.js` are: Dragon + Dragon Rider
  with Sky Wagon (10.7 %), Super Bowlers with Sky Wagon (7.5 %), id 4000195 with no siege (5.3 %),
  id 4000132 with Troop Launcher (5.2 %). Look the ids up in `data/game.js`; each needs its troops in
  `roster.js`, hero equipment in `GEAR`, and a plan.
- Ideas held for step 3: fit `jitter`, `balloonFirst`, `wallCost` per army against the real
  figures; replace fixed script choices (side, flank width, spell timing) with a small search.

## Side track: pathing lab (`lab/`)
Owner's idea: pin down movement and targeting exactly, one simple scenario at a time, from screen
recordings of real attacks (single-player map "Paper Map"). No automation of the game: the owner
plays and records, Claude reads the videos. `lab/README.md` has the method, results and the test
sheet; `lab/vision.py` (grid from wall tops, alignment across clips) and `lab/bars.py`
(health-bar tracking) are the tools; `lab/paper_map.json` is the map so far.
State 9 Dec 2026: pilot and repeat of one P.E.K.K.A drop analysed; same targets, wall and timing in
both. The pilot's broken wall is corrected to (5, 5). Evidence that a Hidden Tesla's reveal makes a
walking troop retarget; the simulator does not do this. Test A first run: points away from centre
distance, consistent within error with the simulator's hitbox rule (latest code measures to
`hitbox_width`). Its row hit the map edge, so Tests A and B were moved to spots inside the map
(lab/README.md, "Revised tests"); waiting on the owner's recordings. None of the lab's findings
are in the latest simulator (`claude/happy-faraday-vlbm91`). Changes to make there once the tests
are in:
- retarget when a Hidden Tesla is revealed, if Test B confirms;
- the per-unit random offset that changes which wall is broken;
- the distance rule, only if Test A contradicts the hitbox.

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
