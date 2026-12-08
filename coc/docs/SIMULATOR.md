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
| `armies.js` | The armies that can be played, with their real Legend results and fitted `jitter`, `scout`, `edge` |
| `plans.js` | Scripted attack plans: `AirRaid` (LaLo, Dragons), `Smash` (both Bowler armies, Throwers), `Spam` (Barch); each with a `SHAPE` of tunable numbers |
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
| Balloon Squad LaLo | 2.23★, 89.8 %, 36.9 % three-star, 25 % of attacks | Opener search: 3 Earthquakes + Giant Arrow + Rocket Backpack placed to kill the most valuable defences together. Then Ice Hound, a line of 16 squads, Warden, Sky Wagon, Prince; Haste, Totem, Freeze, Overgrowth, Poison and the Eternal Tome cast by simple rules |
| Super Bowler smash | 2.18★, 87.3 %, 25.9 % three-star, 18 % of attacks | King and a few flank troops on one side, then Super Wall Breakers, Bowlers and Troop Launcher through the middle with the Queen, five Healers, Warden and Duke just behind them; Rage, Totem, Freeze, Invisibility and abilities when incoming fire passes set levels |
| Dragons and Dragon Riders | 2.13★, 85.1 %, 25.2 % three-star, 11 % of attacks | The LaLo opener, then Ice Hound, 3 Rocket Balloons, a line of 8 Dragons, 5 Dragon Riders through the middle, Warden (Eternal + Healing Tome), Sky Wagon, Prince (Meteor Staff); Rage, 4 Totems, Freeze, Overgrowth by rule |
| Super Bowlers with Sky Wagon | 2.17★, 86.1 %, 23.7 % three-star, 8 % of attacks | The smash with 7 Bowlers, one Ruin Witch, a Sky Wagon and a Fire Heart Duke; 3 Rage, 3 Totems, and Revive on the first hero to fall |
| Barch Squad spam | 1.67★, 75.4 %, 12.9 % three-star, 5 % of attacks | The opener scored for ground defences (3 Earthquakes, Giant Arrow, Rocket Backpack + Flame Blower), 8 more Earthquakes in two sets of four where they open the most walls, then 23 squads round about 260° of the base in two waves; King (Earthquake Boots, Spiky Ball) and Warden (Fireball, Rage Gem) in the middle |
| Throwers with Troop Launcher | 2.20★, 87.3 %, 33.3 % three-star, 5 % of attacks | The smash with 8 Throwers and 3 Ruin Witches; 3 Earthquakes on the defences just inside the entry; Queen with Magic Mirror and Unicorn; Warden with Life Gem and Rage Gem |

Together these are about 72 % of Legend attacks on Town Hall 19.

A plan takes the side attacked (`angle`), `jitter` (0–1: delays, placement error, a
less-than-best opener) and a **shape** `v`: the plan's own numbers (flank width, when the Queen and
King go in, the incoming-fire levels at which Rage, Totem, Freeze and the Tomes are used, line
width, and so on). Each plan class has a `SHAPE` default; an army can override parts with
`shape`, list alternatives to try in `shapes`, and one attack can override with `o.v`.

### Scouting (`index.js`)

A real attacker looks at the base before choosing how to attack. `scout(base, army)` rehearses
the army once from each of eight sides (and each of the army's alternative `shapes` on the two
best sides), ranks the results and caches them on the base. `choosePlan(list, skill, u)` then
picks: skill 1 always takes the best-rehearsed plan, skill 0 takes any; in between each step down
the ranking is `(1 − skill)` times as likely. The attack itself runs on a different seed from the
rehearsal, so a plan that rehearsed well by luck does not repeat exactly.

`stress(layout, o)` does this for every army: scout (8 battles), then `perArmy` attacks (default
8) spread along that distribution. It reports per army the average stars, percentage, three-star
rate and trophies, the worst hit taken (with angle, shape and seed, so the app can replay it) and
the best rehearsal; overall, trophies weighted by each army's share of real attacks.
`simulate(layout, o)` with no `angle` scouts and takes the best plan.

### Calibration (step 3, 8 Dec 2026)

Each army carries three fitted numbers in `armies.js`:

| | meaning |
|---|---|
| `jitter` | execution error, 0–1 |
| `scout` | scouting skill, 0–1 (above) |
| `edge` | attackers take `1/edge` of all damage (`Battle` option, applied as `u.dr` at spawn) |

`edge` is a stand-in, not a mechanic. The scripts do not funnel, re-target, save spells for the
right moment or adapt mid-attack as a Legend player does; with `edge` 1 four of the six armies
stall short of the real results whatever `jitter` and `scout` are. Before settling for it, the
ground plans were reworked (Queen and Healers behind the main pack instead of a lone flank walk
that died in 10–25 s, Healers moving off a full-health target, abilities and spells triggered by
incoming fire rather than by the clock) and a coordinate search over the shape numbers was run
(`tools/calib/tune.mjs`); neither closed the gap, so the remainder is fitted and labelled.

The fit (`tools/calib/fit.mjs`) uses six generated bases (two each of Fortress, Ring, Offset;
`tools/calib/bases.json`) with every defence at max level and the Legend I modifiers, since the
real figures are mostly Legend I. Loss per army:
`((stars − S)/0.12)² + ((pct − P)/3)² + ((three − T)/0.07)²`.

| Army | jitter | scout | edge | Fit bases (96 attacks) | Held-out bases (96 attacks) | Real |
|---|---|---|---|---|---|---|
| Balloon Squad LaLo | 0.45 | 0.8 | 1.25 | 2.32★, 91 %, 38 % three-star | 2.33★, 92 %, 43 % | 2.23★, 90 %, 37 % |
| Super Bowler smash | 0.45 | 0.8 | 1.2 | 2.26★, 87 %, 29 % | 2.29★, 89 %, 30 % | 2.18★, 87 %, 26 % |
| Dragons and Dragon Riders | 0.6 | 0.2 | 1 | 2.08★, 88 %, 22 % | 2.04★, 87 %, 26 % | 2.13★, 85 %, 25 % |
| Super Bowlers with Sky Wagon | 0.35 | 0.4 | 1 | 2.21★, 86 %, 22 % | 2.11★, 86 %, 15 % | 2.17★, 86 %, 24 % |
| Barch Squad spam | 0.7 | 1 | 1.1 | 1.79★, 75 %, 0 % | 1.77★, 73 %, 0 % | 1.67★, 75 %, 13 % |
| Throwers with Troop Launcher | 0.45 | 0.4 | 1.2 | 2.44★, 92 %, 44 % | 2.30★, 87 %, 32 % | 2.20★, 87 %, 33 % |

The held-out bases (`holdout.json`, six other generated layouts) were never fitted on;
`tools/calib/check.mjs` produces both columns by playing the armies exactly as the app does.
Weighted by usage the six armies take 29.8 trophies per defence on the fit bases and 29.5 on the
held-out ones.

**The owner objected to `edge` (8 Dec 2026), and the objection stands.** A blanket cut in damage
taken is not how player skill works, and it changes which base looks best: over the twelve
calibration and held-out bases, trophies per base with the fitted `edge` and with `edge` 1
correlate at only 0.66 (rank correlation 0.38; the spread between bases is about 4 trophies and
the noise per base about 1). Treat `edge` as provisional, to be removed by better plans or
replaced by a fit to the owner's own defences. Checks made when it was raised
(`EDGE=1 node tools/calib/check.mjs 16 <league>`, fit bases, fitted `jitter` and `scout`):

| Army | No modifiers, edge 1 | Legend III, edge 1 | Legend I, edge 1 | Real |
|---|---|---|---|---|
| Balloon Squad LaLo | 2.41★, 93 %, 49 % | 2.22★, 90 %, 31 % | 1.73★, 81 %, 6 % | 2.23★, 90 %, 37 % |
| Super Bowler smash | 2.44★, 93 %, 48 % | 2.09★, 87 %, 19 % | 2.00★, 79 %, 4 % | 2.18★, 87 %, 26 % |
| Dragons and Dragon Riders | 2.90★, 99 %, 91 % | 2.45★, 94 %, 51 % | 2.08★, 88 %, 22 % | 2.13★, 85 %, 25 % |
| Super Bowlers with Sky Wagon | 2.76★, 98 %, 78 % | 2.46★, 92 %, 47 % | 2.21★, 86 %, 22 % | 2.17★, 86 %, 24 % |
| Barch Squad spam | 1.97★, 82 %, 7 % | 1.89★, 76 %, 0 % | 1.72★, 72 %, 0 % | 1.67★, 75 %, 13 % |
| Throwers with Troop Launcher | 2.82★, 97 %, 82 % | 2.27★, 85 %, 27 % | 2.00★, 77 %, 6 % | 2.20★, 87 %, 33 % |

No single league setting fits all six: Dragons and Bowlers + Sky Wagon fit Legend I, the other
ground armies and LaLo fit about Legend III, and with no modifiers everything is far too strong.
So the gap is per army (how well each script plays), not a mislabelled league.

**What the real figures cover.** The source (`kebas3/companion-meta`, `dist/job.mjs`) counts
battle-log entries of type `legend`, `homeVillage` and `ranked` together and publishes no split.
The Town Hall 19 file is almost entirely the Legend I players' logs (its LaLo count is 117,641
against 116,286 in the Legend I file). Legend I has about 12,500 players with 8 attacks a day,
at most 700,000 battles a week; the Legend I file holds 550,560 plus 61,500 it could not read an
army from. So the bulk must be Legend I tournament battles, but an unknown, probably small share
are `homeVillage` battles, whose rules (no league modifier, no Guardian) favour the attacker.
That would make the real figures slightly flattering to attackers; it cannot be measured from
what is published.

What the calibration does and does not give:

- Average strength per army is right for a typical generated base at max level in Legend I.
- It is fitted on generated bases, which are not what Legend players actually face. If generated
  bases are weaker than real Legend bases, the fitted attackers are too weak, and the reverse.
  Only the owner's real results (step 5) can settle that.
- Barch never three-stars in the simulator (real 13 %): its real results are more spread out than
  the script's. Its averages match.
- Results are steep in `edge` for the Thrower army (1.2 gives 31 % three-stars on the fit bases,
  1.35 gives about 80 %): outcomes are close to all-or-nothing once the pack survives the core.
  Expect the same steepness in anything that shifts the balance, including the league setting.
- **Other leagues are not calibrated.** With the same attackers, the softer Legend III modifiers
  move one generated base from 30.8 to 35.5 trophies per defence. Real Legend III attackers are
  presumably weaker than Legend I attackers, but there is no data for how much.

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
10. **Not modelled**: Recall, Ice Block, Druid, Royal Champion's attack kit, equipment not used by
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
17. **Earthquake use** by the Barch and Thrower plans is a simple score of walls and defences per
    circle, not what a player would pick.

## Speed

About 0.1–0.3 s per battle in Node on one core. A stress test is now 96 battles (six armies, eight
rehearsals and eight attacks each) and takes about 17–22 s; "Long" is 240. The Barch army puts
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
the league setting on both sides, and the stress-test report (scouting included).
