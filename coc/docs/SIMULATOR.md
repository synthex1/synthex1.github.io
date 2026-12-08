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
| `armies.js` | The armies that can be played, with their real Legend results |
| `plans.js` | Scripted attack plans: `AirRaid` (LaLo, Dragons), `Smash` (both Bowler armies, Throwers), `Spam` (Barch) |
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
| Super Bowler smash | 2.18★, 87.3 %, 25.9 % three-star, 18 % of attacks | Queen with Healers on one flank, King on the other, then Super Wall Breakers, Bowlers, Troop Launcher, Warden, Duke through the middle; Rage, Freeze, Invisibility and abilities by rule |
| Dragons and Dragon Riders | 2.13★, 85.1 %, 25.2 % three-star, 11 % of attacks | The LaLo opener, then Ice Hound, 3 Rocket Balloons, a line of 8 Dragons, 5 Dragon Riders through the middle, Warden (Eternal + Healing Tome), Sky Wagon, Prince (Meteor Staff); Rage, 4 Totems, Freeze, Overgrowth by rule |
| Super Bowlers with Sky Wagon | 2.17★, 86.1 %, 23.7 % three-star, 8 % of attacks | The smash with 7 Bowlers, one Ruin Witch, a Sky Wagon and a Fire Heart Duke; 3 Rage, 3 Totems, and Revive on the first hero to fall |
| Barch Squad spam | 1.67★, 75.4 %, 12.9 % three-star, 5 % of attacks | The opener scored for ground defences (3 Earthquakes, Giant Arrow, Rocket Backpack + Flame Blower), 8 more Earthquakes in two sets of four where they open the most walls, then 23 squads round about 260° of the base in two waves; King (Earthquake Boots, Spiky Ball) and Warden (Fireball, Rage Gem) in the middle |
| Throwers with Troop Launcher | 2.20★, 87.3 %, 33.3 % three-star, 5 % of attacks | The smash with 8 Throwers and 3 Ruin Witches; 3 Earthquakes on the defences just inside the entry; Queen with Magic Mirror and Unicorn; Warden with Life Gem and Rage Gem |

Together these are about 72 % of Legend attacks on Town Hall 19.

A plan takes the side attacked (`angle`) and `jitter` (0–1: delays, placement error, a
less-than-best opener). They are scripts, not searches. Step 3 replaces fixed choices with a search
and fits `jitter` and the open assumptions so that results on known bases match the real figures.

**Uncalibrated results today** (three generated bases, 16 attacks per army on each):

| Army | Simulator | Real |
|---|---|---|
| Balloon Squad LaLo | 2.08★, 85 %, 21 % three-star | 2.23★, 90 %, 37 % |
| Super Bowler smash | 1.94★, 74 %, 0 % | 2.18★, 87 %, 26 % |
| Dragons and Dragon Riders | 2.23★, 91 %, 33 % | 2.13★, 85 %, 25 % |
| Super Bowlers with Sky Wagon | 2.02★, 79 %, 4 % | 2.17★, 86 %, 24 % |
| Barch Squad spam | 1.65★, 70 %, 0 % | 1.67★, 75 %, 13 % |
| Throwers with Troop Launcher | 2.02★, 75 %, 4 % | 2.20★, 87 %, 33 % |

The air armies are close (Dragons a little strong, LaLo a little weak). The four ground armies
reach two stars about as often as real players but fall 5–13 points short on destruction and
almost never three-star: the ground plans stall in the core. That is the main thing for step 3.

Treat comparisons between bases as indicative and absolute numbers as provisional until step 3.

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

About 0.1–0.3 s per battle in Node on one core; a 48-attack stress test (six armies, eight sides)
takes about 8–10 s. The Barch army puts some 700 units on the field and is the slowest per second
of battle, but its battles are short. Not yet profiled; the nav floods and the per-defence
nearest-target scans are the obvious places to look when step 4 needs thousands of battles per
candidate.

## Tests

`test/sim.test.js` covers the trophy formula, base construction from the owner's levels,
determinism, armies end to end, target layers, defence preference, walls and Wall Breakers,
Earthquake stacking, Freeze and Overgrowth, single Inferno ramp, Spiky Tower, Monolith, Giant
Arrow, automatic hero abilities, traps, Barch Squad splash resistance, Ruin Witch and rubble,
Revive and Fire Heart, Revenge Deck, Earthquake Boots, Fireball, the Rage Gem aura against Rage,
and the stress-test report.
