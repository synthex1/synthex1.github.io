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
| `units.js` | How units choose targets, move and attack (`std`, `guard`, `healer`, `breaker`, `warden`, `pet`, `witch`, `idle`) |
| `weapons.js` | How defences fire (`shoot`, `beam`, `multi`, `spit`, `sweep`, `release`, `spell`, `hut`) |
| `traps.js` | Bombs, Air Bombs, Seeking Air Mines, Spring, Skeleton, Tornado, Giga Bomb |
| `spells.js` | Lasting area effects ("zones") and Earthquake |
| `stats.js` | Defending side: turns tables + levels + defensive settings into weapon and trap specs |
| `roster.js` | Attacking side: troops, siege machines, heroes with equipment and pets, spells |
| `armies.js` | The armies that can be played, with their real Legend results, fitted `jitter` and `scout`, and the plan variations a scouting attacker tries (`grid`) |
| `plans.js` | Scripted attack plans: `AirRaid` (LaLo, Dragons), `Smash` (Bowlers + Sky Wagon, Throwers), `QueenCharge` (Super Bowler smash), `Spam` (Barch); each with a `SHAPE` of tunable numbers |
| `world.js` | Layout → simulator base (buildings, traps, walls, deploy zone, defenders) |
| `index.js` | `simulate(layout, o)`, `stress(layout, o)`, `attack(base, o)`, `scout(base, army)`, `choosePlan`, `trophies(stars, pct)` |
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
- **League.** One setting, `cfg.league` (`legend1` by default; `legend2`, `legend3`, `none`),
  scales both sides with the game's battle modifiers: defending building damage, defending hero
  and Guardian damage and hitpoints up, attacking hero damage and hitpoints down. The army mix
  and the real results used for comparison come from Town Hall 19 players' battle logs that are
  mostly Legend I (about 11,000 Legend I players plus a 2,000-player panel of any league; the
  source does not split results by league). The other settings are physically right but have no
  real data behind the attacker model.
- **Result.** Percentage = buildings destroyed ÷ buildings, rounded up (per the wiki); stars at
  50 %, Town Hall, 100 %; trophies by the Ranked formula.
- **Randomness.** One seeded generator per battle; the same seed replays exactly.

## Armies and plans

| Army | Real (vs TH19) | Plan |
|---|---|---|
| Balloon Squad LaLo | 2.23★, 89.8 %, 36.9 % three-star, 25 % of attacks | Opener search: 3 Earthquakes + Giant Arrow + Rocket Backpack placed to kill the most valuable defences together. Then Ice Hound, 16 squads in two waves entering where the opener cleared, Warden, Sky Wagon, Prince; the Eternal Tome when the pack reaches the core; Minions and Archers for cleanup right after it; Haste, Totem (one kept for the Guardian), Freeze, Overgrowth and Poison by rule |
| Super Bowler smash | 2.18★, 87.3 %, 25.9 % three-star, 18 % of attacks | **Queen Charge, Recall, smash** (`QueenCharge`). The Queen (Monolith Arrow) goes in first beside the lane to the Town Hall, where the most value is and the fewest air defences reach her five Healers, behind a Baby Dragon, a Balloon and an Ice Golem; the three Invisibility spells cover her and the Healers together; Action Figure, Poison and the Headhunter by rule. The King funnels the other flank shortly before she finishes. Recall lifts her and the Healers; then Super Wall Breakers, Ice Golem, 5 Super Bowlers, Valkyries, Warden, Duke and the Troop Launcher go down the lane with the Queen and Healers put back behind them. Rage and the Eternal Tome together at the core, Freeze on the Monolith / single Inferno / Revenge Tower, Totem past the hotspot |
| Dragons and Dragon Riders | 2.13★, 85.1 %, 25.2 % three-star, 11 % of attacks | The LaLo opener, then Ice Hound, 3 Rocket Balloons, a line of 8 Dragons, 5 Dragon Riders through the middle, Warden (Eternal + Healing Tome), Sky Wagon, Prince (Meteor Staff); Rage, 4 Totems, Freeze, Overgrowth by rule |
| Super Bowlers with Sky Wagon | 2.17★, 86.1 %, 23.7 % three-star, 8 % of attacks | King and a few flank troops on one side, then Super Wall Breakers, 7 Bowlers and the Sky Wagon through the middle with the Queen, five Healers, Warden and a Fire Heart Duke just behind them; one Ruin Witch; 3 Rage, 3 Totems, and Revive on the first hero to fall |
| Barch Squad spam | 1.67★, 75.4 %, 12.9 % three-star, 5 % of attacks | The opener scored for ground defences (3 Earthquakes, Giant Arrow, Rocket Backpack + Flame Blower), 8 more Earthquakes in two sets of four where they open the most walls, then 23 squads round about 260° of the base in two waves; King (Earthquake Boots, Spiky Ball) and Warden (Fireball, Rage Gem) in the middle |
| Throwers with Troop Launcher | 2.20★, 87.3 %, 33.3 % three-star, 5 % of attacks | The opener scored for ground defences (3 Earthquakes + Giant Arrow + Rocket Backpack, the list real three-Earthquake Thrower attacks carry), then King and flank troops, Super Wall Breakers, 8 Throwers with five Healers and the Warden (Life Gem, Rage Gem) behind them, Troop Launcher; 3 Ruin Witches follow once there is rubble; 4 Totems, Freeze and Invisibility on incoming fire |

Together these are about 72 % of Legend attacks on Town Hall 19.

All plans follow the order real attackers use (`docs/research/attack-playbooks.md`): value first
(the opener or the Queen Charge), funnel second, main army third.

A plan takes the side attacked (`angle`), `jitter` (0–1: delays, placement error, a
less-than-best opener) and a **shape** `v`: the plan's own numbers (which opener, how far along the
side the army enters, flank and line width, how long the Queen walks and how far from the lane,
when the King funnels, how close to the core the Rage and Tome go, the incoming-fire levels at
which Totem, Freeze and Invisibility are used, and so on). Each plan class has a `SHAPE` default;
an army lists the alternatives worth trying in `grid`, and one attack can override with `o.v`.

### Scouting (`index.js`): planning for the base

A real attacker reads the base before attacking and decides where and when everything goes. What
the experiment behind this section showed (8 Dec 2026): on one base and side, no single shape is
better on average, but the spread between plans is huge. For the Super Bowlers, 40 random plan
variations scored a median of about 22 trophies, the best five about 28 and the best about 30;
real players average about 28. So the gap between a fixed script and a Legend player is mostly
**choosing the plan that suits this base**, and the simulator models that directly:

1. `scout(base, army)` rehearses the army's standard plan once from each of eight sides.
2. For an army with a `grid`, it rehearses `variants` random combinations of the grid's values
   on each of the best `sides` (two).
3. Finals (`rounds`): the leaders are rehearsed again and ranked by their average, round by
   round; a plan that reached a later round ranks above one that did not, so a single lucky
   rehearsal cannot win.

The ranking is cached on the base. `choosePlan(list, skill, u)` then picks: skill 1 always takes
the top plan, skill 0 takes any; in between each step down the ranking is `(1 − skill)` times as
likely. The attack itself runs on other seeds than the rehearsals.

| Army | Rehearsals | |
|---|---|---|
| LaLo, Super Bowler smash, Throwers | 8 + 2 × 40 + 10 + 8 = 106 | `variants: 40, rounds: [[10, 1], [4, 2]]` |
| Barch | 8 + 2 × 12 + 4 = 36 | `variants: 12`, default `rounds` `[[4, 1]]` |
| Dragons, Bowlers + Sky Wagon | 8 | no `grid`: they match real results with the standard plan |

How much planning is a real cost: with 12 variations per side instead of 40 these three armies
took 1.5–2.5 fewer trophies per attack on the fit bases. Fewer rehearsals mean a weaker attacker,
not just a noisier one.

`stress(layout, o)` does this for every army (or those in `o.armies`): scout, then `perArmy`
attacks (default 8) spread along that distribution. It reports per army the average stars,
percentage, three-star rate and trophies, the worst hit taken (with angle, shape and seed, so the
app can replay it) and the best rehearsal; overall, trophies weighted by each army's share of real
attacks. `simulate(layout, o)` with no `angle` scouts and takes the best plan. The app sends one
stress job per army to its worker pool, so the armies plan side by side.

### Calibration (step 3, redone without the fudge, 8 Dec 2026)

Each army carries two fitted numbers in `armies.js`:

| | meaning |
|---|---|
| `jitter` | execution error, 0–1 |
| `scout` | how reliably the attacker takes the best plan it found, 0–1 (above) |

Nothing else is adjusted: troops, heroes and defences use the game's numbers and the league
modifier. The first version of step 3 also gave four armies an `edge` (attackers take `1/edge` of
all damage, 1.1–1.25) to stand in for player skill. The owner objected that a blanket cut in
damage is not how skill works and would bend the base search; it did (base rankings with and
without it correlated at 0.66, rank correlation 0.38). It was replaced by what the skill actually
consists of: the real attack order per army and planning for the base (both above). `edge` is
now 1 for every army, enforced by a test; the `Battle` option remains for experiments.

The fit uses six generated bases (two each of Fortress, Ring, Offset; `tools/calib/bases.json`)
with every defence at max level and the Legend I modifiers, since the real figures are mostly
Legend I; six more (`holdout.json`) were never fitted on. `tools/calib/check.mjs` plays the
armies exactly as the app does, 96 attacks per army per run. Because the plan search draws at
random, each set was run with two seeds:

| Army | jitter | scout | Fit bases (seed 11, 61) | Held-out bases (seed 11, 61) | All 384 attacks | Real |
|---|---|---|---|---|---|---|
| Balloon Squad LaLo | 0.2 | 1 | 2.03★ 86 % 18 %; 2.01★ 86 % 25 % | 2.41★ 93 % 47 %; 2.46★ 94 % 52 % | 2.23★, 90 %, 36 % three-star | 2.23★, 90 %, 37 % |
| Super Bowler smash | 0.2 | 1 | 2.09★ 81 % 13 %; 2.08★ 84 % 10 % | 1.98★ 81 % 7 %; 2.11★ 83 % 15 % | 2.07★, 82 %, 11 % | 2.18★, 87 %, 26 % |
| Dragons and Dragon Riders | 0.8 | 0 | 2.16★ 89 % 31 %; 2.23★ 90 % 38 % | 2.23★ 90 % 40 %; 2.14★ 89 % 29 % | 2.19★, 89 %, 34 % | 2.13★, 85 %, 25 % |
| Super Bowlers with Sky Wagon | 0.35 | 0 | 2.17★ 86 % 18 %; 2.16★ 84 % 22 % | 2.20★ 86 % 21 %; 2.21★ 86 % 21 % | 2.19★, 86 %, 21 % | 2.17★, 86 %, 24 % |
| Barch Squad spam | 0.8 | 0 | 1.80★ 75 % 0 %; 1.79★ 76 % 0 % | 1.70★ 74 % 0 %; 1.70★ 74 % 0 % | 1.75★, 75 %, 0 % | 1.67★, 75 %, 13 % |
| Throwers with Troop Launcher | 0.2 | 0.4 | 2.40★ 90 % 40 %; 2.27★ 89 % 28 % | 2.19★ 87 % 22 %; 2.20★ 85 % 23 % | 2.27★, 88 %, 28 % | 2.20★, 87 %, 33 % |

Weighted by usage the six armies take 28.4 trophies per defence over all runs (27.6 and 27.5 on
the fit bases, 29.0 and 29.6 on the held-out ones).

How to read it:

- **Stars are within about 0.1 of real for every army, with no allowance.** LaLo, Bowlers +
  Sky Wagon, Barch and Throwers match. The Super Bowler smash is still weak (0.11★, 5 points of
  destruction, under half the real three-star rate). Dragons are slightly strong (0.06★, 4
  points) even at the weakest play the two knobs allow (`jitter` 0.8, `scout` 0), so something
  in that script or in the air defence against it is a little generous.
- **LaLo splits the two base sets**: about 2.0★ on the fit bases and 2.4★ on the held-out ones,
  with both seeds. Some layouts are simply much softer to LaLo than others, which is the kind
  of difference the base search is for.
- **More planning closes more of it.** With 12 variations per side instead of 40 the same three
  armies took 1.5–2.5 fewer trophies per attack. A smarter search than random draws (mutating
  the leaders) would probably recover the rest for the same cost; not done yet.
- **One run is noisy.** The same base swings by about ±3 trophies between seeds, because the
  attacker either finds the plan that breaks it or does not. For the base search this means:
  never rank bases on one stress test; use several seeds, or more attacks and a wider plan
  search for the finalists.
- `fit.mjs` at `scout` 1 rests on 18 attacks per setting and picks the best of many settings, so
  its own printed result flatters (it promised 2.17★ for the Bowlers with 12 variations; the
  check gave 1.99★). Trust `check.mjs`.
- `jitter` 0.2 with `scout` 1 for LaLo and the Bowlers is the strongest sensible setting (0.05
  changed nothing). Dragons, Barch and Bowlers + Sky Wagon need the opposite (`scout` 0: the
  side and plan are taken at random): their scripts are already as good as real players
  without planning.
- Barch never three-stars in the simulator (real 13 %): its real results are more spread out than
  the script's. Its averages match.
- **Equipment and levels were audited (9 Dec 2026, the owner asked).** Every attacking hero,
  piece of equipment, pet and troop is at its maximum level, and every ability number matches
  `docs/research/mechanics-heroes.md`. Two pets had been simplified against the attacker
  (Frosty without Frostmites, Poison Lizard without its poison and slow); both are now
  modelled. That did not move LaLo, the Super Bowler smash or Throwers (pooled results
  unchanged), but it lifted Bowlers + Sky Wagon from 2.18★ to 2.30★, so that army's `scout` was
  refitted from 0.4 to 0 (it now picks its side at random, like a player who does not scout).
  The table above is from after this change and the next.
- **The Rocket Backpack's burn was too narrow, and the owner's replay settled it (9 Dec 2026).**
  The game table says radius 1.5 tiles, the wiki "4 tiles". Three screenshots of a
  corner-to-corner flight show 2×2 and 3×3 buildings centred 3.3–3.6 tiles from the flight line
  burnt, a 3×3 at 5.1 untouched, and walls hit out to 2.1 tiles but not 2.8. One rule fits all
  of it: the burn hits whatever has its **footprint** within about 2.15 tiles of the line
  (`ASSUMPTIONS.backpackR`, `alongLine(..., foot)`); the simulator had used 1.5 tiles to the
  smaller hitbox. "Centre within 4 tiles" (the wiki's number) fits the buildings equally well
  but not the walls. The change is worth about 1.5–2 trophies per attack to the standard LaLo and
  Thrower plans; it brought both up to their real figures and pushed Dragons and Barch over,
  which were refitted (both to `jitter` 0.8, `scout` 0). Walls are not damaged by the Backpack
  in the simulator (in the game they lose about a ninth of their hitpoints).

**What the real figures cover.** The source (`kebas3/companion-meta`, `dist/job.mjs`) counts
battle-log entries of type `legend`, `homeVillage` and `ranked` together and publishes no split.
The Town Hall 19 file is almost entirely the Legend I players' logs (its LaLo count is 117,641
against 116,286 in the Legend I file). Legend I has about 12,500 players with 8 attacks a day,
at most 700,000 battles a week; the Legend I file holds 550,560 plus 61,500 it could not read an
army from. So the bulk must be Legend I tournament battles, but an unknown, probably small share
are `homeVillage` battles, whose rules (no league modifier, no Guardian) favour the attacker.
That would make the real figures slightly flattering to attackers; it cannot be measured from
what is published.

What the calibration does not give:

- It is fitted on generated bases, which are not what Legend players actually face. If generated
  bases are weaker than real Legend bases, the fitted attackers are too weak, and the reverse.
  Only the owner's real results (step 5) can settle that.
- **Other leagues are not calibrated.** The softer Legend III modifiers make every army stronger
  against the same base, and real Legend III attackers are presumably weaker than Legend I
  attackers; there is no data for how much.
- Dragons and Bowlers + Sky Wagon do not plan per base, so a weakness that only they could
  exploit from one particular side is under-weighted.
- The scripts cannot be checked against replays from here. A few of the owner's defence replays
  (screenshots of where each army went in and what was left) would show whether placement and
  order look like the real thing.

## Known approximations

Ordered roughly by how much they could matter.

1. **Plans are scripts.** They follow the real order of each attack and are chosen per base from
   many rehearsed variations, but nothing is re-planned mid-attack: a failed funnel or a dead
   Queen does not change what follows. Three armies still score slightly under real players
   (see Calibration).
2. **Balloon first-drop delay** (`balloonFirst`, 0.7 s) is a guess and moves LaLo results a lot
   (0 s gave about 2.5★ / 96 %).
3. **Wall walk-or-break threshold** (`wallCost`) is a guess.
4. **Units do not collide**; packs stack tighter than in the game, which favours splash defences.
5. **Projectile speeds, Air Sweeper blast width, Clan Castle release rate, hero territory size,
   Totem stun, Ice Hound freeze radius, Poison ramp, Spiky Ball reach** are guesses (see `ASSUMPTIONS`).
6. **Life Gem** is granted once per unit on entering the aura; it is not removed on leaving.
7. **Apprentice Warden aura** is likewise a one-time +26 %.
8. **Pets**: Frosty's Frostmites (three every 8 s, twelve a battle) frost what stands within 2
   tiles of the defence they burst on, with the same guessed slow as Frosty's own hit; the Poison
   Lizard's poison is assumed to build to its 140 damage a second over 3 s. Phoenix has only the
   revive. Angry Jelly, Spirit Fox, Sneezy and Greedy Raven follow the wiki description.
9. **Defending troops** have no pathing (they jump walls in the game too, heroes and Clan Castle
   troops) and do not walk out of Poison.
10. **Recall** lifts the hero under it (with its pet), then the largest troops, up to 113 housing
    in 5 tiles, and they come back wherever the plan puts them; the Giant from the Action Figure
    stays. Monolith Arrow's share of hitpoints is applied to defending heroes and troops as well
    as buildings. **Not modelled**: Ice Block, Druid, Royal Champion's attack kit, equipment not used by
    the six armies, Baby Dragon tantrum, Healer altitude, deployment rate limits.
11. **Guardian Shrine hitpoints** use the table (6200); the wiki says 2000.
12. **Percentage rounding** follows the wiki (up). If the game rounds down, one building near 50 %
    changes a star.
13. **Barch Squad**: the spacing along the line (0.5 tile) is a guess. Splash Resistance is applied
    to blasts, bombs, the Firecracker cone and tower Poison; chained and piercing shots are not
    capped. Which five members a blast harms is arbitrary.
14. **Ruin Witch**: "rubble inside a closed compartment" is tested as "the walking route is no
    longer than the straight one plus two tiles". One Witch per rubble.
15. **Revive** puts the hero back where it fell with 80 % hitpoints; its pet rejoins it (in the
    game the pet stays on its own). Fire Heart explodes on the first final knockout only.
16. **Equipment added for these armies, as read from the wiki**: Revenge Deck also answers chained
    and bounced shots; Queen clones from the Magic Mirror take no league penalty; the Flame Blower
    fires from where the Duke stands before the Rocket Backpack carries him off; Earthquake Boots
    count as one Earthquake on the diminishing scale and deal 10 % to defenders (the wiki also
    says 20 %); Fire Heart's 140 hitpoints a second is constant; Meteor Staff has a 0.6 s fall.
17. **Earthquake use** by the Barch plan's wall sets is a simple score of walls and defences per
    circle, not what a player would pick.
18. **The 7-Bowler Sky Wagon list** is played by real attackers with the Duke opening alone; here
    it uses the plain smash, which already matches its real results.
19. **Queen Charge**: the entry is scored by the value within reach of a point seven tiles in and
    by the air defences that would reach her Healers; she does not pick targets, she takes what
    is nearest. Invisibility is centred between her and the Healers.

## Speed

About 0.1–0.3 s per battle in Node on one core. A stress test is now 418 battles (LaLo, Super
Bowlers and Throwers plan with 106 rehearsals each, Barch 36, the other two 8; then eight attacks
each); "Long" is 514. The app runs each army as its own job on the worker pool. The Barch army puts
some 700 units on the field and is the slowest per second of battle, but its battles are short.
Not yet profiled; the nav floods and the per-defence nearest-target scans are the obvious places
to look when step 4 needs thousands of battles per candidate. The scouting result is cached on
the built base (`base._scout`), so repeated stress tests of one base object do not rehearse again.

## Tests

`test/sim.test.js` covers the trophy formula, base construction from the owner's levels,
determinism, armies end to end, target layers, defence preference, walls and Wall Breakers,
Earthquake stacking, Freeze and Overgrowth, single Inferno ramp, Spiky Tower, Monolith, Giant
Arrow, automatic hero abilities, traps, Barch Squad splash resistance, Ruin Witch and rubble,
Revive and Fire Heart, Revenge Deck, Earthquake Boots, Fireball, the Rage Gem aura against Rage,
Frostmites and the Poison Lizard,
the league setting on both sides, the stress-test report, scouting with plan variations and
finals, Recall and redeploy, Monolith Arrow against units, and that no army uses `edge`.
