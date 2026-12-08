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
3. Attack-plan search, and calibration against per-army Legend results (`data/legend-th19.js`).  <- next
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
- `js/sim/` — the battle simulator (steps 1 and 2). Architecture, assumptions and known gaps: `docs/SIMULATOR.md`.
- `docs/research/mechanics-{defence,attack-troops,heroes}.md` — the spec sheets the simulator was
  written from. Re-read the relevant one before adding an army.
- The app's **Attack** tab runs one attack with a replay, or a stress test of every army from
  every side, with the defensive settings as dropdowns.
- Neither upstream data repo declares a licence. The trimmed copies hold numbers only. Mention this
  before anything is merged to the public site.

## State after step 2
- Six armies run end to end (`js/sim/armies.js`, `plans.js`): Balloon Squad LaLo, Super Bowler smash,
  Dragons + Dragon Riders, Super Bowlers + Sky Wagon, Barch Squad spam, Throwers + Troop Launcher.
- Uncalibrated results against the real figures are in the table in `docs/SIMULATOR.md`.
  In short: the two air armies are close to real (LaLo 2.08★ / 85 % against 2.23 / 90; Dragons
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
- The v1 scorer (`js/analyze.js`) still drives the generator and the Analyze tab. It is not yet
  replaced by the simulator; that happens in step 4.
- The Attack tab's stress test is 8 attacks per army (one per side), 24 on "Long".

## Which league (raised 8 Dec 2026)
- The owner is in **Legend III** and cares most about that league. The only real per-army results
  are (mostly) Legend I, and the source publishes no split by league.
- Proposed to the owner, not yet confirmed: calibrate the attacker model in step 3 with
  `league: 'legend1'` against the Legend I figures, then run the base search in step 4 with
  `league: 'legend3'`. The modifiers themselves are exact for every league (`LEAGUES` in `stats.js`).
- What Legend III lacks is the army mix and attacker skill. The owner's own defence log (24
  defences a week in Legend III: army, stars, percentage) is the best source; it was offered as an
  early start on step 5. Never send the player tag to an outside service without asking.

## Ideas held for step 3
- Fit `jitter`, `balloonFirst`, `wallCost` and the other `ASSUMPTIONS` per army against the real
  figures; the Legend data also has three-star rates, which the sim currently under-shoots for the
  ground armies.
- Replace fixed script choices (side, flank width, hero placement, spell timing, Earthquake spots)
  with a small search per base. The flank heroes in `Smash` often die early, which a search over
  flank position would fix.
- Barch: real players get more from the 11 Earthquakes and the hero abilities than the script does.
- Speed matters from here on: profile nav floods and nearest-target scans before running searches.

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
