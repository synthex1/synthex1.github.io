# TH19 defence mechanics spec (simulator input)

date: 8 Dec 2026 ("Clash of Titans" update, TH19)
sources:
- GD = `coc/data/game.js` + untrimmed ClashKingAssets `static_data/*.json` (game tables; ranges 1/100 tile, ms)
- FW = Fandom wiki wikitext read through the MediaWiki API on 8 Dec 2026 (the page of each entity, plus Ranked Battles, Supercharge, Poison Spell, Totem Spell, Freeze Spell, hero pages)
- META = `th19-meta.md` (earlier notes; corrected here where wrong)
confidence: `[H]` game data or wikitext read directly; `[M]` inferred from two statements; `[L]` weak / single vague statement
units: tiles, seconds. `null` = not found in any source read. Per-level hp/dps tables are NOT repeated (see GD).
damage rule used throughout `[H]`: damagePerHit = dps x attack_speed (FW tables confirm: Tesla 210x0.6=126, X-Bow 270x0.128=34.56, Mortar 72x5=360). Burst defences are the exceptions and are spelled out.
legendModifier: Legend I = +25 % to defensive building damage per hit `[H]` (FW Ranked Battles + GD battle_modifiers). A plain `yes` below means "damaging defence not on FW's exclusion list" `[M]`; exclusions and explicit statements are `[H]`.

## Air Defense
targets: air only; 1 target; no favourite `[H]`
damageModel: per hit, 1.0 s; L17 790/hit `[H]`
splash: none
projectile: travel, speed null
retarget: null (see General rules)
legendModifier: yes
note: FW shows no live Supercharge at L17 (removed 16 Nov 2026); GD agrees (not superchargeable)

## Air Sweeper
targets: air only; no damage `[H]`
range: 1-15 (1-tile blind spot; a unit directly above is not pushed) `[H]`
attackSpeed: 5 s `[H]`
special.push: 4.0 tiles at L7 (1.6 at L1, +0.4 per level) `[H]` FW
special.pushDirection: away, perpendicular to the blast front (units fan out and may retarget separately) `[H]`
special.pushDuration: blast animation 3.5 s; a pushed unit cannot attack for at most 1.2 s `[L]` (FW trivia)
cone.facing: 8 fixed directions, 45 deg steps (GD aim_rotate_step 45) `[H]`
cone.coverage: 105 deg (GD cone_angle) `[H]`; FW gives 90 ("rotates up to 45 deg either side") and 120 elsewhere -> conflict
cone.blastWidth: conflict in FW: "about 10 deg", "30 deg", and "60 deg sector, max width 5 tiles, length 14" `[L]`
special.other: knocking a unit out of an Inferno Tower's range resets that beam; push resets Inferno Dragon charge `[H]`
legendModifier: no (knockback excluded) `[H]`; Rage Spell Tower: no effect `[H]`

## Mortar (normal)
targets: ground only; no favourite `[H]`
range: 4-11 (GD min_range 400) `[H]`
damageModel: per hit every 5 s; L18 360/hit `[H]`
splash: radius 1.5, ground only; falloff none stated `[H]`
projectile: lobbed shell, lands on the position aimed at (moving fast troops dodge); flight "over a second at maximum range" `[H]`; exact speed null
special: knocks back small troops (distance null); knocked units may retarget `[H]`
retarget: does not restart its attack cycle if the would-be target dies; switches target `[H]`
supercharge (L18): charge 1 +3 dps (75 dps, 375/hit); charge 2 +75 HP (2,625) `[H]` GD+FW
legendModifier: yes for damage; knockback no `[H]`

## Mortar (geared up, Burst)
range: 4-11 (gear-up does not change range) `[H]`
damageModel: burst of 3 shells, 0.5 s between shells, 4.0 s between bursts (FW) -> 5.0 s cycle `[M]`; L18 148.09 per shell `[H]` FW
dps: GD 89, FW 88 (3 x 148.09 / 5 = 88.85; rounding only)
gdNote: GD alt attack_speed 3500 ms does not equal FW "time between bursts 4.0 s"; both give a 5.0 s cycle only if 3500 is cooldown after a 1.5 s burst `[M]`
splash: radius 1.5, ground only `[H]`
supercharge: charge 1 = 91 dps, 153.08 per shell `[H]` FW

## Wizard Tower
targets: ground and air, but each shot damages only the layer of its target (a shot at a Giant does not hurt Balloons above) `[H]`
range: 7; attackSpeed 1.3 s; L17 143/hit `[H]`
splash: radius 1 `[H]`
projectile: travel, speed null (FW: slow enough to dodge only at L1-4) `[L]`
retarget: switches target without restarting the cycle if the would-be target dies `[H]`
legendModifier: yes

## Hidden Tesla
targets: ground and air; 1 target `[H]`
range: 7; attackSpeed 0.6 s; L18 126/hit `[H]`
special.hidden: invisible until an enemy (ground or air) comes within 6 tiles, or destruction reaches 51 % `[H]`
special.hiddenRules: cannot be hit/affected by Lightning, Freeze, Overgrowth, Earthquake while hidden; if it pops up inside an active Freeze it stays disabled for the rest of that spell `[H]`
special.reveal: revealing forces ALL attacking units to retarget `[H]`; defence-targeting troops ignore it until revealed `[H]`
special.deploy: does not block deployment; a troop dropped on it reveals it `[H]`
special.edge: if every revealed building dies before 51 %, hidden Teslas never reveal `[H]`
special.triggeredBy: also by Boogers and by Dragon Duke during Rocket Backpack (which do not trigger traps/CC) `[H]`
legendModifier: yes

## X-Bow
modes: Ground = range 14, ground only; Air & Ground = range 11.5, both `[H]`
damageModel: 0.128 s per bolt (about 8/s); L14 34.56/hit, 270 dps, no ramp `[H]`
targets: 1 target; no favourite `[H]`
ammo: 1,500 rounds = 192 s of continuous fire (longer than a 180 s battle) `[H]`
legendModifier: yes

## Inferno Tower (single)
targets: ground and air; 1 target; no favourite `[H]`
range: 9; tick 0.128 s `[H]`
damageModel: continuous beam with 3 stages on the SAME target `[H]`:
- 0-1.5 s: 155 dps (19.84 per tick)
- 1.5-5.25 s: 330 dps (42.24 per tick)
- after 5.25 s: 3,300 dps (422.4 per tick)
supercharge (L12): charge 1 = 165 / 350 / 3,500 dps; charge 2 +200 HP (5,300) `[H]` GD+FW
reset: ramp restarts on any new target, when the target leaves range (incl. Air Sweeper push), on Freeze, on Lightning stun, on invisibility of the target; Eternal Tome does NOT reset it `[H]`
retarget: "sluggish" (time null) `[H]` qualitative
ammo: 1,000 rounds = 128 s of continuous fire, constant rate in both modes -> can run dry inside a 180 s battle `[H]`
legendModifier: yes

## Inferno Tower (multi)
range: 10; tick 0.128 s `[H]`
targets: up to 6 at L12 (5 below L8), ground and air `[H]`
damageModel: 155 dps per target (19.84 per tick), no ramp `[H]`
stacking: one beam per target (beams do not stack on one unit) `[M]`
legendModifier: yes

## Bomb Tower
targets: ground only `[H]`
range: 6; attackSpeed 1.1 s; L13 134.2/hit `[H]`
splash: radius 1.5 `[H]`
special.death: 700 damage (L13), 1 s after destruction, radius 2.75, ground only `[H]`
supercharge (L13): charge 1 +5 dps (127, 139.7/hit); charge 2 +100 HP `[H]`
legendModifier: attack yes; death damage no `[H]`; Rage Spell Tower does not buff death damage `[H]`

## Spell Tower (2x2, HP 3,200 at L4, 2 per base)
common: spell strength does not scale with level; Legend modifier never changes potency/radius/duration `[H]`
common: Rage/Poison/Earthquake need a unit inside the activation radius for 1.2 s (deploy time) `[H]`
common: reloads and fires again after the recharge while alive `[H]`
common: when the tower is destroyed the loaded spell goes off anyway; Poison/Earthquake centre on the tower if no unit is near `[H]`
rage: activation 9; radius 5 centred on tower; 18 s; +60 % damage to defences; recharge 70 s; trigger ground or air `[H]`
rage.heroes: defending heroes get half: +30 % damage, +15 speed (wiki speed units; 8 = 1 tile/s) `[H]`
rage.guardians: full effect `[H]`; rage.builder: more repair per hit and faster movement `[H]`
rage.noEffect: Air Sweeper, Bomb Tower death damage, Monolith % part, Spiky Tower, trap damage (Skeleton Trap skeletons can be raged), poison dps `[H]`
rage.stacking: multiplies with the Legend modifier `[H]`
poison: activation 9; radius 5 centred on the triggering unit; 12 s; max 60 dps (ramps up); move speed -35 %; attack rate -25 %; recharge 70 s; ground and air `[H]`
invisibility: no activation ring; fires when a building inside radius 4.5 is damaged by a unit; radius 4.5 centred on tower; 4.5 s; recharge 50 s `[H]`
invisibility.effect: hides buildings, defending units AND attackers in the radius (untargetable) `[H]`
invisibility.notTriggered: by spell damage (unless it kills the tower); by damage to defending troops/heroes only; if all attackers of those buildings die within 1.2 s; by Meteor Staff meteors `[H]`
invisibility.durationConflict: FW text says "equal to max offensive Invisibility", which is 4.25 s since Feb 2025; tower table says 4.5 s
earthquake: activation 9 (ground units only); radius 4.7 centred on the triggering unit; 30 % "troop damage" to ground units; recharge 50 s `[H]`
earthquake.repeat: n-th quake on the same unit does 1/(2n-1) of the damage `[H]`; base of the 30 % (max vs current HP) null
gdCheck: GD rows agree (ranges 900/900/450/900, effect 500/500/450/470, 70/70/50/50 s) `[H]`

## Monolith
targets: ground and air; 1 target `[H]`
range: 11; attackSpeed 1.5 s `[H]`
damageModel: per hit = base 337.5 (L5, 225 dps) + 15 % of the target's MAXIMUM hitpoints `[H]`
supercharge (L5): charge 1 base 235 dps (352.5/hit); charge 2 +202 HP (6,161) `[H]`
retarget: keeps firing at the target until it is defeated or leaves range; Lightning forces a retarget; Freeze/Overgrowth stop it `[H]`
legendModifier: base part yes; percentage part no `[H]`; Rage Spell Tower: base only `[H]`

## Multi-Gear Tower (Long Range)
targets: ground and air; 1 target `[H]`
range: 12; attackSpeed 1.0 s; L4 430/hit; no ramp `[H]`
legendModifier: yes

## Multi-Gear Tower (Fast Attack)
range: 8 `[H]`
damageModel: bursts of 4 cannonballs, 0.192 s apart (0.575 s per burst), 0.383 s cooldown -> 0.958 s cycle; L4 184 per ball (truncated), 770 dps `[H]` FW
gdNote: GD alt attack_speed 350 ms vs FW cooldown 0.383 s
retarget: fast (faster than an Archer Tower); dps falls if a burst is wasted `[H]` qualitative
ramp: none `[H]`

## Multi-Archer Tower
targets: ground and air; 3 arrows per volley, one per archer `[H]`
range: 10; attackSpeed 0.6 s; L5 82 per arrow (GD `damage`), 136 dps per archer `[H]`
targetRule: >=3 units in range -> 3 different targets; 2 units -> nearer gets 2 arrows (equal distance and far apart: the first-deployed gets 2; close together: third archer alternates); 1 unit -> all 3 arrows `[H]`
legendModifier: yes

## Ricochet Cannon
targets: ground only `[H]`
range: 9; attackSpeed 0.8 s; L5 352 primary / 246.4 bounce; L4 329.6 / 230.72 `[H]`
chain: 1 bounce to a different ground unit within 3.5 tiles of the first target (may be outside tower range, reach up to 12.5); bounce = 70 % damage; never bounces back to the first target `[H]`
legendModifier: yes

## Firespitter
targets: ground and air in the same burst `[H]`
range: 16 `[H]`
cone: 150 deg (GD), fixed facing in 90 deg steps parallel to tile sides `[H]`; no fire outside the cone
damageModel: burst of 20 projectiles, 0.064 s apart (1.216 s), then 1.0167 s cooldown -> 2.232 s cycle (frame count); L3 51.07 per projectile, 455 dps displayed (GD 456) `[H]`
pierce: each projectile hits at most 2 units along its line (ground and/or air), then disappears `[H]`
accuracy: projectiles scatter over a narrow angle; less accurate at long range (angle null) `[H]`
retarget: if the target dies mid-burst the burst stops and a new burst starts after the cooldown `[H]`
supercharge (L3): charge 1 = 473 dps, 53.08 per projectile (GD +18 dps); charge 2 +250 HP (5,550) `[H]`
legendModifier: yes

## Revenge Tower
targets: ground and air `[H]`; range 11 (all stages)
stage0: start of battle, inactive, does not attack but is a targetable defence `[H]`
stage1: after 5 buildings destroyed; 1.2 s; L2 500/hit; single target `[H]`
stage2: after 25 buildings; 0.6 s; 250 primary + 1 bounce at 60 % (150) to a unit within ~2 tiles of the primary -> 666.7 dps max; reach up to ~13 `[H]`
stage3: after 50 buildings; 0.35 s; 250 + 150 + third hit at 36 % (90) to a unit within ~2 tiles of the second (not the primary) -> 1,400 dps max; reach up to ~15 `[H]`
L1 values: 450 / 225+135 / 225+135+81 `[H]`
supercharge (L2): FW charge 1 = 510 / 260+156 / 260+156+93.6; charge 2 +100 HP `[H]` FW; GD says dps_buff 0 -> conflict
countRule: whether walls count as "buildings" for the thresholds null (walls are not buildings elsewhere in FW) `[L]`
projectile: one projectile at a time `[H]`
legendModifier: yes `[M]` (ordinary building damage)
gdConflict: GD lists `damage` 50 / 60 for L1 / L2; unusable, use FW

## Super Wizard Tower
targets: ground and air `[H]`
range: 8; attackSpeed 1.3 s; L2 416 primary `[H]`
chain: lightning jumps to up to 15 OTHER units within 4 tiles of the primary target (may be outside range, reach up to 12); each chained hit = 40 % (166.4) `[H]`
chain.layers: whether one chain mixes ground and air null
supercharge (L2): charge 1 = 327 dps (425.1 / 170.04); charge 2 +150 HP `[H]`
legendModifier: yes

## Spiky Tower
targets: never attacks first; GD attack_range 0 `[H]`
retaliation: every hit that damages it (and does not destroy it) sends one spike at the attacker for 9 % (L2) / 6 % (L1) of the attacker's MAXIMUM hitpoints; no rate limit; no stated range limit `[H]`
retaliation.yes: direct attacks; indirect splash (Super Bowler, Super Dragon); hero basic-attack equipment (Frozen Arrow, Monolith Arrow, Rocket Spear, Noble Iron); each hit of a multi-hit attack (Flame Flinger x3) `[H]`
retaliation.no: chain damage (Electro Dragon, Super Wizard); aura damage (Electro Titan, Electro Boots); burn/damage over time; other damaging equipment; spells; the killing blow; units that die on impact (Yetimites) `[H]`
special: retaliates while frozen and against invisible attackers; active even while under construction `[H]`
special.range11: the 11-tile "activation range" is cosmetic `[H]`
legendModifier: yes ("difficulty modifiers make it do more damage") `[H]`; resulting value (9 % x 1.25 = 11.25 %) `[M]`
rageTower: no effect `[H]`
supercharge: none (FW table is commented out; GD not superchargeable) `[H]`

## Firecracker Tower
targets: ground and air; one shot can hit both layers `[H]`
range: 10, no blind spot; attackSpeed 1.792 s `[H]`
damageModel (L2): 501.76 to the primary target (280 dps x 1.792) `[H]`
splash: 90 deg cone BEHIND the primary target (away from the tower); units beside or in front take nothing `[H]`
splash.zone1: 0-1 tile behind: falls from 501.76 to 385 `[H]`
splash.zone2: 1-5 tiles behind: falls from 385 to 200 `[H]`; curve shape null (assume linear `[L]`)
L1: 483.84 primary, 365 at 1 tile, 190 at 5 tiles `[H]`
supercharge: none live `[H]`
legendModifier: yes

## Builder's Hut (armed, 5 per base)
weapon: range 7; 0.4 s; single target; ground and air; L9 78/hit (195 dps); L8 72/hit (180 dps) `[H]`
repair: builder walks (speed 20 = 2.5 tiles/s) to damaged buildings within 7 tiles of his hut; 0.75 s per hit; L9 75 per hit (100/s); L8 71.25 (95/s) `[H]`
repair.rules: only while the hut stands; untargetable; keeps the same building until it is full or destroyed; cannot repair walls or destroyed buildings `[H]`
repair.stacking: n builders on one building = 100 / 100 / 96.7 / 95 / 90 % of the sum for n = 1..5 `[H]`
repair.effects: Freeze stops it; Poison slows it; Rage Spell Tower raises repair per hit and speed; invisible buildings cannot be repaired `[H]`
legendModifier: weapon yes; repair no `[H]`

## Hero Hunter (crafted; owner modules HP 8 / Damage 7 / Poison 6)
targets: ground and air; 1 target; prefers heroes but does not drop a current target when a hero enters range `[H]`
range: 9.5; attackSpeed 0.6 s `[H]`
hp module: L6 3,150; L7 3,900; L8 4,400 `[H]` GD+FW
damage module: L6 126/hit (210 dps); L7 156/hit (260 dps, 520 on heroes); L8 195/hit (325 dps) `[H]`
special.heroes: x2 damage to heroes `[H]`
poison module: L6 -> Poison Spell level 8; L7 -> 9; L8 -> 10 `[H]`
special.poison: each hit applies that Poison Spell level for 3 s `[H]`; level 8 = max 300 dps (ramping, "negligible"), move speed -46 %, attack rate -68 % `[M]` (values from the Poison Spell table; FW only says "as if afflicted by a Poison Spell")
legendModifier: card damage yes `[M]`; poison null

## Hot Candle (crafted, brief)
range: 10.5; 0.5 s; ground and air `[H]`
targets: 6 flames, then 4, then 3 as it melts; the timer starts when the first building is destroyed; flames stack on fewer targets (nearest first) `[H]`
module L10: HP 6,000; 125/flame hit; phases 0-77 s / 78-131 s / 132 s+ `[H]`
owner (2/1/2): HP 1,800; 40/flame hit; phases 0-61 / 62-98 / 99 s+ `[H]`

## Cake-A-Pult (crafted, brief)
range: 3-12; 3 s; splash 2.5 (one layer per cake) `[H]`
special: leaves a bomb that explodes 3 s later, radius 2.5, hits ground and air `[H]`
module L10: HP 5,800; 375/hit; bomb 950 `[H]`; owner (1/2/2): HP 1,600; 210/hit; bomb 450 `[H]`

## Town Hall 19 Halls
townHall: 4x4, HP 11,200, no weapon, not a defensive building `[H]`
trigger: enemy within 13 tiles that is able to trigger a Clan Castle (not Skeletons etc.) `[H]` GD+FW
levelRule: troops use the owner's researched (lab) level `[H]`
barbarianHall: 15 Barbarians, waves of 3 every 0.5 s; triggered by GROUND units only `[H]` GD
archerHall: 15 Archers, waves of 4 (last 3) every 0.5 s; ground or air trigger; needs Archer L15 `[H]`
wizardHall: 4 Wizards, 1 per wave, 0.128 s apart; ground or air trigger; needs Wizard L15 `[H]`
spawnDistance: 1 tile from the Town Hall (GD spawn_distance 100) `[H]`
special: Freeze/Overgrowth on the Town Hall do not stop the release `[H]`; "Original" skin = no troops `[H]`
legendModifier: no (non-hero defending troops excluded) `[H]`

## Clan Castle (defence)
triggerRadius: 13 (GD 1300 and FW stat table; FW prose still says 12) `[H]`
capacity: level 15 = 60 housing `[H]` FW table
triggerRule: only troops able to attack the triggering unit come out (a Balloon stays in for a Dragon and leaves later for a ground unit) `[H]`
notTriggeredBy: Skeletons, Boogers, invisible Sneaky Goblins (until visible), Dragon Duke during Rocket Backpack `[H]`
deployOrder: lowest housing space first; ties by internal troop id (older troop first); then lowest level first `[H]`
deployRate: null (FW only says many small troops lengthen the release, i.e. sequential) `[M]`
special: if the castle is destroyed first, troops still inside never deploy `[H]`; Freeze/Overgrowth do not stop the release `[H]`
behaviour: once out there is no leash; they chase attackers across the whole map; ground CC troops jump walls `[H]`
attackerSide: attackers with no favourite target switch to CC troops before buildings once aware `[H]`
legendModifier: no `[H]`
typicalLegendFill: null (FW only suggests Ice Golems, Headhunter, Super Miner, Balloons, Archers) `[L]`

## Guardian Shrine
size: 3x3, hitbox 3 `[H]` GD
hp: conflict: GD 6,200 vs FW 2,000
role: marks the patrol centre of the one selected Guardian; trigger/patrol radii measured from the Shrine `[M]`
guardian rules: not heroes (no Headhunter priority, full Rage Tower effect); Poison applies at 30 % strength; no housing space `[H]`
legendModifier: Guardian base damage and HP +25 %; death damage unchanged `[H]`

## Longshot (Guardian, max L5)
targets: ground and air; splash radius 1; splash only hits the layer of the unit it was aimed at (since 23 Feb 2026) `[H]`
range: 11; attackSpeed 1.8 s; moveSpeed 1.5 tiles/s (GD 150) `[H]`
triggerRadius: 19; patrolRadius: 17 `[H]`
L5: 810/hit (450 dps), HP 11,000 `[H]`
special.death: 1,000 damage, radius 3.5, ground and air, no knockback `[H]`
special: jumps down at once if the Town Hall is destroyed before she is triggered `[H]`

## Smasher (Guardian, max L10 at TH19)
targets: ground and air; melee splash radius 2.5 `[H]`
range: 1.25; attackSpeed 1.8 s; moveSpeed 2.5 tiles/s (GD 250) `[H]`
triggerRadius: 14; searchRadius: 12 `[H]`
L5: 1,260/hit (700 dps), HP 16,000; L10: 1,710/hit (950 dps), HP 21,000 `[H]`
special.rage: when the Town Hall is destroyed: +60 % damage and +60 % move speed (+12 wiki units) until he dies `[H]`
special.death: drops a defensive Rage Spell where he dies, same as the Rage Spell Tower's (+60 %, radius 5, 18 s) `[M]`; dropped whether or not he was enraged `[H]`

## Logger (Guardian, max L5)
targets: ground and air hit at the same time; throws a log at the closest target `[H]`
range: 7; attackSpeed 2.5 s; moveSpeed 1.0 tile/s (GD 100) `[H]`
triggerRadius: 15; patrolRadius: 14 `[H]`
L5: 875/hit (350 dps), HP 12,000 `[H]`
log: pierces; keeps rolling 6 tiles past the first hit at L4-5 (5 tiles at L1-3) since 14 Jul 2026; hits invisible units behind the target `[H]`
log.width: null (FW "??")
special.push: 1 tile (cut from 1.5 on 8 Dec 2026) `[H]`
special.death: none (an unused 800 dmg / radius 2 effect exists in files) `[H]`

## Defending heroes (Hero Banners)
banners: 4 at TH13+ (2x2, untargetable, no HP, block deployment 1 tile around) `[H]`
who: any 4 of the 6 heroes, one per banner `[H]`; in Ranked/Legend heroes always defend, even while upgrading `[H]` (META)
flying: Minion Prince and Dragon Duke fly on defence; Grand Warden defends in ground mode `[H]`
searchRadius: Barbarian King 9; Royal Champion 9; Archer Queen 10; Grand Warden 10; Minion Prince 10; Dragon Duke 10 `[H]` FW
behaviour: patrols around the banner; locks one unit and follows it until one dies; if the unit leaves the territory the hero returns and picks another; cannot be lured away `[H]`
patrolRadius: null (only "territory" and the search radius are given)
stats: base per-level hp/dps with NO equipment, NO abilities, NO pets; Dragon Duke loses his passive on defence `[H]`
stats.legend: +25 % damage and HP in Legend I `[H]`
attack (GD): King melee 1.0, 1.2 s, ground only; Queen 5, 0.75 s; Warden 7, 1.8 s; Champion 3, 1.2 s; Prince 4.5 (FW 3.5), 0.85 s; Duke 1.25 (FW 0.3), 1.2 s `[H]`
targets: single target on defence (stated for the King) `[M]`
effects: Rage Spell Tower at half strength `[H]`; Poison slows and damages them `[H]`; Freeze `[M]`; ground heroes jump walls `[H]`

## Traps (common)
state: hidden (Giga Bomb visible); always armed in Ranked/Legend/war `[H]`
deploy: traps do not block deployment `[H]`
cannotTrigger: Skeletons, Bats, Snakes (Snake Bracelet), Boogers, Dragon Duke during Rocket Backpack `[H]`; underground Miners / Super Miners / Diggy / Battle Drill avoid ground traps `[H]`
legendModifier: no trap damage change, except Tornado Trap `[H]`
rageTower: no effect on trap damage `[H]`

## Bomb (owner L14 = max)
trigger: ground, radius 1.5 (GD + FW table; FW prose says 1) `[H]`
delay: about 1.5 s `[H]`
damage: 200 (L14), 185 (L13); radius 3; ground only `[H]`
special: knockback on ground units of <= 3 housing, weaker with more housing (distance null) `[H]`

## Spring Trap (owner L12, max L14)
trigger: ground, radius 1; short activation delay (time null; units with speed >= 32 cross it) `[H]`
target: one unit, the highest housing space inside the trigger radius `[H]`
capacity: 10 / 12 / 14 / 16 at L1-4, 18 at L5-L14 `[H]`
effect.small: housing <= capacity -> removed from battle `[H]`
effect.big: thrown up, stunned (duration null), takes 1,300 (L12) / 1,400 (L13) / 1,500 (L14); half to Heroes, Pets, Siege Machines; sieges are not lifted `[H]`
effect.kill: a bigger unit with HP below the damage is flung away too (heroes are not) `[H]`
special: Eternal Tome does not save small troops; big ones are stunned without damage `[H]`

## Giant Bomb (owner L11, max L12)
trigger: ground, radius 2 `[H]`
damage: 475 at L11, radius 4.0; 490 at L12, radius 4.2; ground only `[H]`
delay: null ("explodes faster after being triggered" than it used to)
special: knockback on ground units of <= 3 housing `[H]`

## Air Bomb (owner L12, max L14)
trigger: air, radius 4 `[H]`
behaviour: rises, chases the nearest air unit, explodes on contact (or where that unit died) `[H]`; speed null
damage: 400 at L12, 450 at L14; radius 3; air only `[H]`
retarget: if the trigger unit dies during the hatch animation it picks another air unit within 8 tiles `[H]`

## Seeking Air Mine (owner L8 = max)
trigger: air, radius 4; only a single unit of >= 5 housing (Healers, heroes, pets, sieges count) `[H]`
ignored: Minions, Lava/Ice Pups, Bats, Boogers; Angry Jelly while attached to a hero `[H]`
damage: 3,350 single target `[H]`
speed: 3.5 tiles/s `[H]` (FW history)

## Skeleton Trap (owner L5, max L6)
trigger: radius 5; set to ground OR air and only triggered by that layer `[H]`
spawn: L5 = 5 Skeletons of level 2; L6 = 6 of level 2 `[H]`
skeleton L2: HP 45; 21/hit, 0.7 s (30 dps); melee range 0.4; speed 3.0 tiles/s ground, 2.2 air `[H]`
behaviour: ground skeletons jump walls; air skeletons idle when no air unit remains; attackers treat them like CC troops `[H]`
spawnDelay: null
legendModifier: no `[H]`; Rage Spell Tower can buff the skeletons `[H]`

## Tornado Trap (owner L3 = max, 1 per base)
trigger: ground or air, radius 3 `[H]`
duration: 7 s at L3 `[H]`
damage: 8 dps, 55 total, radius 3, ground and air `[H]`; Legend modifier applies `[H]`
pull: toward the centre, counter-clockwise; strength class = ceil(housing / 3), capped 5; heroes and pets = 5; Siege Machines = 1; higher class = weaker pull; air pulled harder than ground at equal class `[H]`; speed/acceleration null
notPulled: Miners, Super Miners, Diggy, Battle Drill (still damaged) `[H]`
special: pulled units can still attack anything in range; ground units pulled into a wall stay stuck until it ends `[H]`
triggerDelay: null

## Giga Bomb (owner L4 = max, 1 per base, 2x2)
trigger: >= 18 housing space in total inside radius 3.5 (ground and air; non-triggering units do not count) `[H]`
delay: about 1 s `[H]`
damage: 1,400 at L4; radius 4.5; ground and air together `[H]`
special.push: knocks back every unit except Siege Machines; farther from the centre = pushed farther; dead centre = thrown straight up; forces retarget `[H]`; distance null
special: visible to the attacker; not triggered by spells; Freeze/Overgrowth do not stop it `[H]`

## Walls
hp: L19 14,000; L20 15,000 `[H]`; 350 walls at TH19 `[H]`
rules: not buildings (no percentage, not counted for Revenge Tower `[L]`); builders cannot repair them; not hidden by Invisibility `[H]`
pathing: see META section 5 (diagonal gaps leak; only orthogonally connected lines block) `[H]`

## Supercharge
rule: only at a building's current max level; defences get 2 charges: charge 1 = damage, charge 2 = hitpoints `[H]`
available at TH19 (GD): Mortar, Inferno Tower, Bomb Tower, Monolith, Firespitter, Revenge Tower, Super Wizard Tower (Scattershot no longer on the base) `[H]`
values: listed in each section above `[H]`
removed: Air Defense, Hidden Tesla, X-Bow, Multi-Gear, Multi-Archer, Ricochet, Builder's Hut charges are gone since their 16 Nov 2026 levels (FW marks them discharged; GD has none) `[H]`
owner: one Firespitter at charge 1 (village export) `[H]`

## General rules
damagePerHit: dps x attack_speed for normal defences `[H]`
targetChoice: nearest unit in range is the documented pattern, never stated as one global rule: Totem Spell page ("defences target the nearest unit if it is closer than the Totem"), Multi-Archer, Hot Candle, Logger, Air Bomb `[M]`
targetKeep: a defence keeps its target until that unit dies or leaves range (Monolith, Inferno, Hero Hunter stated) `[M]`
forcedRetarget (defences): Lightning stun, Totem landing stun, target turning invisible, target pushed out of range `[H]`; (attackers): Hidden Tesla reveal, Giga Bomb blast, Mortar/Sweeper knockback `[H]`
firstShotDelay: null for ordinary defences; known delays: Spell Tower 1.2 s, Bomb 1.5 s, Giga Bomb about 1 s, Bomb Tower death 1 s, cake bomb 3 s `[H]`
distanceMeasure: null (no source read says centre-to-centre or to the hitbox edge); only hint: Sweeper "1-tile blind spot" means a unit directly above is not hit `[L]`
splashLayers.oneLayerPerShot: Wizard Tower, Longshot, Cake-A-Pult cake `[H]`
splashLayers.both: Firecracker Tower, Firespitter, Logger, Giga Bomb, Tornado Trap, cake bomb, Longshot death blast `[H]`
splashLayers.groundOnly: Mortar, Bomb Tower (and its death bomb), Bomb, Giant Bomb `[H]`
splashLayers.unknown: Smasher splash, Super Wizard chain `null`
frozen/stunned: Freeze disables defences and defending troops; Spiky Tower still retaliates; CC and Hall releases are not stopped; Giga Bomb still explodes; single Inferno ramp resets `[H]`
invisibleAttackers: cannot be targeted; Spiky Tower still retaliates; Logger logs still hit them `[H]`
ccTroops: no leash after release; jump walls; not boosted by the Legend modifier `[H]`
defendingHeroStats: normal per-level hp/dps without equipment, x1.25 in Legend I `[H]`
legendExclusions (FW Ranked Battles): death damage, knockback, builder repair, Spell Tower spells, Monolith percentage, non-hero defending troops, traps except Tornado `[H]`
ammo: Inferno Tower 128 s of fire, X-Bow 192 s; battle 180 s `[H]` / `[M]`
battleTimer: 180 s `[M]` (META)

## Not found / conflicts
- Distance measurement (centre vs hitbox edge) for ranges, splash and trigger radii: not found.
- A global target-selection and retarget-delay rule for defences: not found; only per-page statements.
- Projectile speeds: only Seeking Air Mine (3.5 tiles/s). Everything else null.
- Clan Castle release rate (seconds per troop): not found. Hall rate comes from GD (0.5 s per wave).
- Hero patrol radius (as distinct from the 9/10-tile search radius): not found.
- Stun duration of the Spring Trap; knockback distances of Mortar, Bomb, Giant Bomb, Giga Bomb; Tornado pull speed; Giant Bomb and Skeleton Trap delays: not found.
- Firecracker fall-off curve shape, Firespitter scatter angle, Logger log width, Smasher splash layers: not found.
- Revenge Tower: GD `damage` 50/60 contradicts FW 450/500 per shot; GD supercharge dps_buff 0 contradicts FW 500 -> 510. Whether walls count toward 5/25/50: not stated.
- Guardian Shrine HP: GD 6,200 vs FW 2,000 (still unresolved).
- Air Sweeper: GD cone 105 deg vs FW 90 / 120 deg; blast width 10 / 30 / 60 deg in three FW passages.
- Invisibility Spell Tower duration: 4.5 s (tower table) vs 4.25 s (max offensive spell it is said to equal).
- Mortar burst: GD alt attack_speed 3.5 s vs FW 4.0 s between bursts; dps 89 (GD) vs 88 (FW).
- Multi-Gear fast mode: GD 350 ms vs FW 0.383 s cooldown. Firespitter L3: GD 456 vs FW 455 dps (charge 1: 474 vs 473).
- Hero ranges: Minion Prince GD 4.5 vs FW 3.5; Dragon Duke GD 1.25 vs FW 0.3.
- Clan Castle trigger: FW prose 12 vs FW table and GD 13. Bomb trigger: FW prose 1 vs table and GD 1.5.
- Hero Hunter poison strength: taken from the Poison Spell level table, not stated on the Hero Hunter page.
- Earthquake Spell Tower: whether 30 % is of max or current HP: not stated.
- Corrections to META: Logger logs now roll 5-6 tiles past the first hit (not 7-8) and push 1 tile again from 8 Dec 2026; Longshot splash no longer hits both layers; the Legend modifier DOES raise Spiky Tower damage; Spring Trap capacity is 18; Giant Bomb radius is 4.0 (L11) / 4.2 (L12); CC capacity 60 is confirmed.
