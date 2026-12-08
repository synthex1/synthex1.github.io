# Battle simulator (`js/sim/`)

One attack on one base, unit by unit, in fixed steps of 0.1 s for up to 180 s. It is the judge
that the base search (step 4 of the plan in `HANDOFF.md`) will use, so accuracy matters more than
looks. Everything it knows comes from three places:

- `data/game.js` — the game's stat tables (hitpoints, damage, ranges, speeds, levels).
- `data/village.js` — the owner's levels. Used for the **defending** side only.
- `docs/research/mechanics-*.md` — behaviour the tables do not hold, each line tagged with its
  source and confidence. Numbers nobody states are in `ASSUMPTIONS` in `js/sim/stats.js`.

Attackers are other Legend players, so the attacking army is always at maximum level.

## Files

| File | Role |
|---|---|
| `common.js` | Tick length, battle length, distance helpers |
| `nav.js` | Half-tile grid, per-target distance fields for ground movement, walls as passable-at-a-cost |
| `battle.js` | The engine: units, buildings, walls, damage, percentage and stars, replay recording |
| `units.js` | How units choose targets, move and attack (`std`, `guard`, `healer`, `breaker`, `warden`, `pet`, `idle`) |
| `weapons.js` | How defences fire (`shoot`, `beam`, `multi`, `spit`, `sweep`, `release`, `spell`, `hut`) |
| `traps.js` | Bombs, Air Bombs, Seeking Air Mines, Spring, Skeleton, Tornado, Giga Bomb |
| `spells.js` | Lasting area effects ("zones") and Earthquake |
| `stats.js` | Defending side: turns tables + levels + defensive settings into weapon and trap specs |
| `roster.js` | Attacking side: troops, siege machines, heroes with equipment and pets, spells |
| `armies.js` | The armies that can be played, with their real Legend results |
| `plans.js` | Scripted attack plans, one per army |
| `world.js` | Layout → simulator base (buildings, traps, walls, deploy zone, defenders) |
| `index.js` | `simulate(layout, o)`, `stress(layout, o)`, `attack(base, o)`, `trophies(stars, pct)` |
| `../simview.js` | Draws a recorded battle on the canvas |

`js/worker.js` runs `simulate` and `stress` off the main thread for the Attack tab.

## Model

- **Space.** Tiles; tile (x, y) spans [x, x+1). Buildings are squares with a hitbox smaller than
  their footprint (`hitbox_width` from the tables); ranges are measured to the hitbox edge for
  attackers and from the building centre for defences.
- **Ground movement.** One Dijkstra flood per target building on a half-tile grid, shared by all
  units walking to it. A wall tile can be crossed in the flood at an extra cost (`wallCost`,
  default 10 tiles); a unit follows the field downhill and attacks a wall when its next cell is
  one. Diagonal wall joints leak, as in the game. Wall-jumping units and the Heroic Torch use a
  field that ignores walls. Air units and all defending units move in straight lines.
- **Defences.** Each has a weapon spec built from its level, its mode and the league modifier.
  They shoot the nearest valid target and keep it until it dies or leaves range.
- **Defensive settings** (`DEFAULT_CFG` / `CFG_CHOICES` in `stats.js`): league modifier, Guardian,
  which four heroes defend, Clan Castle fill, Hall type, Inferno / X-Bow / Multi-Gear modes, the two
  Spell Tower spells, crafted defence, Skeleton Trap mode. These are inputs today and become search
  variables in step 4.
- **Result.** Percentage = buildings destroyed ÷ buildings, rounded up (per the wiki); stars at
  50 %, Town Hall, 100 %; trophies by the Ranked formula.
- **Randomness.** One seeded generator per battle; the same seed replays exactly.

## Armies and plans

| Army | Real (vs TH19) | Plan |
|---|---|---|
| Balloon Squad LaLo | 2.23★, 89.8 %, 36.9 % three-star, 25 % of attacks | Opener search: 3 Earthquakes + Giant Arrow + Rocket Backpack placed to kill the most valuable defences together. Then Ice Hound, a line of 16 squads, Warden, Sky Wagon, Prince; Haste, Totem, Freeze, Overgrowth, Poison and the Eternal Tome cast by simple rules |
| Super Bowler smash | 2.18★, 87.3 %, 25.9 % three-star, 18 % of attacks | Queen with Healers on one flank, King on the other, then Super Wall Breakers, Bowlers, Troop Launcher, Warden, Duke through the middle; Rage, Freeze, Invisibility and abilities by rule |

A plan takes the side attacked (`angle`) and `jitter` (0–1: delays, placement error, a
less-than-best opener). They are scripts, not searches. Step 3 replaces fixed choices with a search
and fits `jitter` and the open assumptions so that results on known bases match the real figures.

**Uncalibrated results today** (generated bases, 24 attacks per army): LaLo about 2.0★ / 84 %,
Super Bowlers about 1.9★ / 73 %. Both are below the real averages, the Bowlers clearly so. Treat
comparisons between bases as indicative and absolute numbers as provisional until step 3.

## Known approximations

Ordered roughly by how much they could matter.

1. **Plans are simple.** No funnelling logic beyond the script, no re-planning, no Recall. The
   Bowler plan in particular under-performs real players.
2. **Balloon first-drop delay** (`balloonFirst`, 0.7 s) is a guess and moves LaLo results a lot
   (0 s gave about 2.5★ / 96 %).
3. **Wall walk-or-break threshold** (`wallCost`) is a guess.
4. **Units do not collide**; packs stack tighter than in the game, which favours splash defences.
5. **Projectile speeds, Air Sweeper blast width, Clan Castle release rate, hero territory size,
   Totem stun, Ice Hound freeze radius, Poison ramp, Spiky Ball reach** are guesses (see `ASSUMPTIONS`).
6. **Life Gem** is granted once per unit on entering the aura; it is not removed on leaving.
7. **Apprentice Warden aura** is likewise a one-time +26 %.
8. **Pets are simplified**: Frosty has no Frostmites, Poison Lizard no poison, Phoenix only the
   revive. Angry Jelly, Spirit Fox, Sneezy and Greedy Raven follow the wiki description.
9. **Defending troops** have no pathing (they jump walls in the game too, heroes and Clan Castle
   troops) and do not walk out of Poison.
10. **Not modelled**: Recall, Revive, clone effects, Royal Champion's attack kit, equipment not
    used by the two armies, Baby Dragon tantrum, Healer altitude, deployment rate limits.
11. **Guardian Shrine hitpoints** use the table (6200); the wiki says 2000.
12. **Percentage rounding** follows the wiki (up). If the game rounds down, one building near 50 %
    changes a star.

## Speed

About 0.1–0.3 s per battle in Node on one core (LaLo faster, Bowlers slower because of ground
pathing). Not yet profiled; the nav floods and the per-defence nearest-target scans are the
obvious places to look when step 4 needs thousands of battles per candidate.

## Tests

`test/sim.test.js` covers the trophy formula, base construction from the owner's levels,
determinism, both armies end to end, target layers, defence preference, walls and Wall Breakers,
Earthquake stacking, Freeze and Overgrowth, single Inferno ramp, Spiky Tower, Monolith, Giant
Arrow, automatic hero abilities, traps, and the stress-test report.
