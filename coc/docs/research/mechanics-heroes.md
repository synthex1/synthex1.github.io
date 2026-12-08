# Hero, hero-equipment and pet mechanics (TH19, "Clash of Titans", Dec 2026)

Compiled 2026-12-08 for the unit-level battle simulator.

Sources
- **GD** = game tables: `coc/data/game.js` (`GAME.heroes / equipment / abilities / pets / battle_modifiers`) and the untrimmed ClashKingAssets `static_data/*.json`. Ranges and speeds are 1/100 tile, attack speed in ms; converted to tiles and seconds here.
- **FW** = Fandom wiki wikitext read through the MediaWiki API on 2026-12-08 (page revisions Feb–Dec 2026). Page name is given where it matters.
- Earlier notes: `th19-meta.md` (not re-verified here unless stated).

Confidence legend
- `[H]` number or statement read directly in GD or in FW wikitext.
- `[M]` inferred from two statements, or arithmetic on `[H]` numbers.
- `[L]` weak: single vague statement, or my reading of an undefined field.
- `null` = not found. GD and FW disagreements are listed in "Not found / conflicts".

Units: tiles, seconds, hitpoints. Movement speed in tiles/s (FW "speed" = 8 x tiles/s). `dph` = dps x attack interval.

---

## 1. Heroes

Common to all six [H] (FW hero pages, Blacksmith):
- single_target: true (none has splash on normal attacks)
- equipment_slots: 2 when attacking; none when defending
- ability: one activation per battle; always includes "health recovery" (base value below + equipment `heal_on_activation`)
- warden_weight: 21 (Warden himself 0), housing_for_counters: 25 (GD; FW Monolith Arrow, Dark Crown)

### Grand Warden
- levels: max 90; owner 88
- hp: 2754 (L90), 2720 (L88) [H GD = FW]
- dps: 369 (L90), 363 (L88) [H]
- dph: 664.2 (L90), 653.4 (L88) [H FW]
- attack_interval: 1.8 [H]
- attack_range: 7.0 [H GD = FW]
- search_radius: 10 [H FW table; meaning undefined]
- move_speed: 2.0 [H GD 200; FW 16]
- base_health_recovery: 295 (L90), 285 (L88) [H FW]
- targets: ground + air [H]
- mode: Air or Ground, chosen by the attacker before battle; flies in Air mode, walks in Ground mode [H]
- walls: bypasses walls in both modes; will still shoot a wall if most nearby housing space is attacking it [H]
- defence_mode: always ground [H]
- innate_aura: none. Auras come only from equipment (Life Gem / Rage Gem passive, Tomes / Torch on activation) [H]
- aura_radius (all Warden equipment): 9.0 [H GD]
- targeting_ai [H FW Grand Warden + Template:Warden Weight]:
  - scans a vision radius of 13 tiles and sums the "Warden Weight" of friendly units inside
  - total weight < 20: regular mode, attacks the nearest building, ignores troops
  - total weight >= 20: group mode, locks onto the building targeted by the heaviest concentration of nearby troops, keeps it until destroyed
  - movement: goes where the heaviest group goes (follows highest housing / largest mass)
- warden_weight examples [H]: Balloon 6, Dragon 20, Dragon Rider 25, Electro Dragon 30, Super Bowler 25, Super Yeti 30, Thrower 14, Healer 2, Ice Golem 6, Ice Hound 9.5, Inferno Dragon 15, Apprentice Warden 0, any hero 21, any pet 3, Giant Giant 38.25, siege machines 0 or 1
- healer_weight: 15 [H GD; no explanation found]
- on_defence_fact: before TH17 he was a building on defence; now a normal ground hero [H]

### Archer Queen
- levels: max 115; owner 113
- hp: 3696 (L115), 3648 (L113) [H]
- dps: 825 (L115), 819 (L113) [H]
- dph: 618.75 (L115), 614.25 (L113) [H FW]
- attack_interval: 0.75 [H]
- attack_range: 5.0 [H]
- search_radius: 10 [H FW]
- move_speed: 3.0 [H GD 300; FW 24]
- base_health_recovery: 460 (L115), 445 (L113) [H FW]
- flying: false; targets: ground + air [H]
- preferred_target: none (nearest building) [H]
- walls: cannot cross walls [H]
- passive: none without equipment [H]

### Barbarian King
- levels: max 115; owner 112
- hp: 13975 (L115), 13600 (L112) [H]
- dps: 748 (L115), 727 (L112) [H]
- dph: 897.6 (L115), 872.4 (L112) [H FW]
- attack_interval: 1.2 [H]
- attack_range: 1.0 (melee) [H]
- search_radius: 9 [H FW]
- move_speed: 2.0 [H GD 200; FW 16]
- base_health_recovery: 3400 (L115), 3250 (L112) [H FW]
- flying: false; targets: ground only [H]
- preferred_target: none [H]
- walls: cannot cross; stays outside if there is no gap [H]

### Minion Prince
- levels: max 100; owner 95
- hp: 4660 (L100), 4510 (L95) [H]
- dps: 780 (L100), 765 (L95) [H]
- dph: 663 (L100), 650.25 (L95) [H FW]
- attack_interval: 0.85 [H]
- attack_range: 4.5 [H GD] vs 3.5 [H FW table] -> conflict
- search_radius: 10 [H FW]
- move_speed: 3.0 [H GD 300; FW 24]
- base_health_recovery: 1100 (L100), 1050 (L95) [H FW]
- flying: true (attack and defence); targets: ground + air [H]
- preferred_target: any [H]
- splash: none stated; treated as single target [M]

### Dragon Duke (new hero, 1 Mar 2026)
- levels: max 30; owner 30
- hp: 11275 [H]
- dps: 420 [H]; dph: 504 [H FW]
- attack_interval: 1.2 [H]
- attack_range: 1.25 [H GD] vs "0.3 tiles" [H FW table]; FW text says "melee range" -> conflict
- search_radius: 10 [H FW]
- move_speed: 2.5 [H GD 250; FW 20]
- base_health_recovery: 5000 (L30) [H FW]
- flying: true (attack and defence); targets: ground + air; single target (FW trivia: "lacks splash") [H]
- preferred_target: none [H]
- passive "Royal Rampage" [H FW + GD info text]:
  - condition: no other friendly air unit within 6 tiles
  - effect: damage x2, attack rate x1.5 (dps x3), trap damage taken -20 %
  - his own pet does not break it, even if flying; other heroes' flying pets do; Sneezy's Boogers do
  - a hatched Phoenix does not break it while her revive is active
  - not active on defence
- unlock: Hero Hall 9 (TH15) [H]

### Royal Champion (rare in Legend)
- levels: max 60; owner 60
- hp: 4428; dps: 590; dph: 708 [H]
- attack_interval: 1.2; attack_range: 3.0; search_radius: 9 [H]
- move_speed: 3.0 [H GD 300; FW 24]
- base_health_recovery: 1600 [H FW]
- flying: false; targets: ground + air [H]
- preferred_target: defenses (bypasses other buildings while any defense stands); Clan Castle is not a defense; an active Town Hall weapon is [H]
- retarget: leaves her target to fight defending heroes / CC troops / skeletons once she or a nearby friendly unit is attacked by them [H]
- walls: jumps over walls [H]

### Heroes on defence (Hero Banners)
- banners: 4 at TH13+ (1 at TH7, 2 at TH9, 3 at TH11); one hero per banner, so 4 of the 6 heroes defend [H FW Hero Banner]
- banner: 2x2, untargetable, no hitpoints, not counted for destruction %, blocks troop deployment one tile around it [H]
- stats_used: hero's own level hp and dps from the tables above; no equipment bonuses [H]
- equipment_on_defence: none ("does not use any Hero Equipment when defending") [H]
- abilities_on_defence: none; Dragon Duke's Royal Rampage is also off [H Dragon Duke]; no health-recovery activation described for defenders [M]
- pets_on_defence: none ("Pets do not help in defending") [H FW Pets]
- flying_on_defence: Minion Prince and Dragon Duke fly (only air-targeting units can hit them); the other four defend on the ground, Warden included [H]
- behaviour: patrols around the banner; locks onto a troop and follows it until it or he dies; if the target leaves the patrol area he retreats and picks another enemy inside it; resumes patrol when none remain [H Barbarian King]
- lure: defending heroes pull attacking troops onto themselves, off their building targets [H]
- three_star: defending heroes need not be killed [H]
- patrol_radius: null (not stated on any page read)
- aggro_radius: null; candidate is the "Search Radius" in each hero's table (King 9, Champion 9, Queen 10, Warden 10, Prince 10, Duke 10) [L]
- league_modifier: Legend I gives defending heroes +25 % hp and +25 % dps (see General rules) [H]
- hero_bell: crafted defence (TH18+, 3x3, range 50 tiles) that boosts defending heroes while it stands; max module +17 % dps and +35 % hp; multiplies with the league modifier; does not stack with Rage Spell Tower [H FW Hero Bell]
- owner's defending heroes under Legend I (x1.25, no Hero Bell) [M]:
  - Barbarian King 112: hp 17000, dps 908.8
  - Archer Queen 113: hp 4560, dps 1023.8
  - Grand Warden 88: hp 3400, dps 453.8
  - Royal Champion 60: hp 5535, dps 737.5
  - Minion Prince 95: hp 5637.5, dps 956.3
  - Dragon Duke 30: hp 14093.8, dps 525

---

## 2. Grand Warden equipment (max level)

### Eternal Tome (Common, L18) - active
- hero_bonus: hp 0, dps 0, heal 0 [H GD]
- effect: Warden and all friendly units in aura take no direct damage [H]
- aura_radius: 9.0, centred on and moving with the Warden [H]
- duration: 7.2 [H GD] / 8.2 [H FW table] -> see conflicts; FW: units keep the buff 1 s after leaving
- membership: applied at activation to units inside; units entering later gain it; units leaving lose it after 1 s [H]
- not_blocked: slows (Poison tower, Headhunter), knockback, Air Sweeper push, Spring Traps (still remove units <= 18 housing) [H]

### Life Gem (Common, L18) - passive
- hero_bonus: hp +500, dps +75 [H GD]
- effect: units in aura gain +120 % of their hp, capped at +1200 per unit [H GD = FW]
- base_for_percent: the unit's current hp when it enters the aura, not its max [H FW]
- aura_radius: 9.0 [H]
- housing_limit: 260 housing space of units; highest-housing units first [H]
- affects_owner: false; siege machines: not affected [H]
- stacking: does not stack with Apprentice Warden aura; stronger one applies [H]
- damage_order: bonus hp is consumed first [H]
- league_order: attacking-hero hp penalty is applied before Life Aura [H FW Ranked Battles]

### Heroic Torch (Epic, L27) - active
- hero_bonus: hp +137, dps +78, heal +390 [H GD]
- effect: units in aura take 15 % less damage, move faster, and walk through walls [H]
- speed_increase: +9 FW speed units = +1.125 tiles/s [H number, M unit]; other heroes get half the speed bonus, full other effects [H]
- aura_radius: 9.0 [H]
- duration: 26.5 [H GD] / 27.5 [H FW table] -> see conflicts
- affects_owner: true; siege machines: not affected [H]
- membership: same as Eternal Tome (lose after 1 s outside, regain on return) [H]

### Fireball (Epic, L27) - active
- hero_bonus: dps +101 [H GD]
- damage: 4100 splash, damage_radius: 6.0 (4.0 at L1) [H GD = FW]
- hits: ground and air together [H]
- target: the defense closest to the Warden, at any distance [H]
- fallback: no defense left -> closest target of any kind; no targetable thing (all invisible / overgrown) -> explodes at the Warden's position [H]
- valid_targets: inactive defenses and an unassigned Crafting Station count as defenses [H]
- invisible/overgrown buildings: skipped when choosing the target [H]
- projectile: "construct" (cannot be hit); can trigger Invisibility Spell Tower / Town Hall weapon [H FW Giant Arrow trivia]
- league_modifier: fixed ability damage, not reduced [M: rule in FW Ranked Battles names Giant Arrow and Seeking Shield as examples]

### Rage Gem (Common, L18) - passive
- hero_bonus: dps +88, attack speed +22 % [H GD]
- effect: units in aura deal +50 % damage (Healers heal more) [H]
- on_heroes: halved (+25 %) [H FW]
- aura_radius: 9.0; housing_limit: 260, highest housing first [H]
- affects_owner: false; siege machines: not affected [H]
- no attack-speed or movement-speed bonus for troops [H]
- stacking: does not stack with Rage Spell or other rage; the stronger effect applies [H]
- ends: aura disappears when the Warden is defeated [H]

### Healing Tome (Common, L18) - active
- hero_bonus: hp +685, heal +863 [H GD]
- effect: 150 hp/s to all units in aura for 20 s (3000 total) [H GD = FW]
- aura_radius: 9.0, follows the Warden [H]
- on_heroes: full amount (Warden included); siege machines: none [H]
- ends early if the Warden is defeated [H]

---

## 3. Archer Queen equipment (max level)

### Giant Arrow (Common, L18) - active
- hero_bonus: hp +581, dps +132 [H GD]
- damage: 1500 to everything it passes through; x2 (3000) on Air Defenses [H]
- projectile_radius: 1.0 (2 tiles wide) [H GD = FW]
- travel: about 75 tiles, i.e. always to the map edge [H FW history]; GD `projectile_range` 40000 (unit unclear)
- direction: straight line from the Queen through her current target at the moment of activation [H]
- no_target (all invisible): fires in the direction she is facing [H]
- hits: buildings, defending troops and heroes, ground and air [H]
- not boosted by Rage; not reduced by the league modifier [H]
- can trigger Invisibility Spell Tower and Town Hall weapon [H]

### Action Figure (Epic, L27) - active
- hero_bonus: hp +713, dps +135, self-heal 40 hp/s (passive) [H GD]
- on_activation: Queen invisible for 1 s; summons 1 Giant Giant (level 10) [H]
- giant_giant: hp 18500, dps 700 [H GD]; attack interval 2.0, range 1.0, move 1.65 tiles/s [H GD troop row / FW]
- giant_giant targets: defenses first (retargets onto defenders like Royal Champion); ground only; splash (radius null); x2 damage to walls (FW) [H]
- giant_giant rage: at 50 % hp (9250 damage taken) gains +50 % damage and +1.5 tiles/s for 20 s [H GD + FW]
- giant_giant lifetime: no limit stated [M]; cannot jump walls [H]
- giant_giant warden_weight: 38.25; housing 50 [H]

### Monolith Arrow (Epic, L27) - passive
- hero_bonus: hp +1160 [H GD]
- effect: each Queen attack adds damage = % of the target's max hp [H]
- percent: 14 % while <= 180 housing deployed; 10 % at 181-250; 5 % at 251+ [H GD = FW]
- damage_reduction: Queen takes 10 % less damage [H]
- housing counter: all deployed housing; each hero counts 25; siege machine 1; pets, spells, CC troops, sub-troops do not count; keeps counting while the Queen is down [H]
- bonus damage is not changed by Rage or the league modifier [H]
- per hit or per second: null (wording "attacks will deal extra damage"; treat as per hit [L])

### Magic Mirror (Epic, L27) - active
- hero_bonus: hp +861, heal +891 [H GD]
- on_activation: Queen invisible for 1 s; summons 2 clones [H]
- clone: hp 3216, dps 765, attack interval 0.75, lifetime 30 s [H GD = FW]
- clones do not copy the other equipment's effect; count as heroes (reduced spell/Healer effect, 25 housing); survive the Queen [H]

### Frozen Arrow (Epic, L27) - passive
- hero_bonus: dps +175 [H GD]
- effect: every hit slows the target by 70 % for 3.0 s [H GD = FW]
- wears off quickly when she stops targeting it [H]
- what is slowed (attack rate / movement): null

---

## 4. Dragon Duke equipment (max level)

### Rocket Backpack (Epic, L27) - active
- hero_bonus: hp +3200, dps +86, heal +2000 [H GD]
- effect: flies in a straight line toward the centre of the base and on to the far edge, burning everything on the path [H]
- damage: 2150 [H]; damage_radius: 1.5 [H GD] vs "Damage Area 4 tiles" [H FW] -> conflict
- flight_speed: 15 tiles/s [H FW trivia]
- during flight: untargetable; does not trigger traps or the Clan Castle; does reveal Hidden Teslas; Poison Spell Tower still affects him [H]
- pet: removed during the flight and re-placed next to him afterwards [H]
- cancel: Recall Spell, or death during a Phoenix revive [H]

### Electro Fangs (Common, L18) - passive
- hero_bonus: hp +2400 [H GD]
- effect: his attacks add chain lightning to targets near the one he hits [H]
- damage: 400 to the first chained target, then -20 % per further jump [H]
- targets: 4 chained targets [H FW] vs `chain_targets` 5 [H GD] -> probably GD counts the struck target [M]
- chain_distance: 3 tiles [H FW]
- the original target takes no extra damage; no chain if nothing is near [H]
- not boosted by Rage, Royal Rampage, or the league modifier [H]

### Stun Blaster (Common, L18) - active
- hero_bonus: hp +2400, dps +90, heal +1300 [H GD]
- effect: shockwave around the Duke; damage_radius: 8.0 [H]
- damage: 400 total, dealt in several ticks [H]
- stun_duration: 7.5 [H]
- affects: buildings and defending troops; not resource buildings, not walls [H FW Dragon Duke]

### Fire Heart (Common, L18) - passive
- hero_bonus: hp +5150; self-heal 140 hp/s [H GD]
- on_death: 3000 damage in radius 4.0 [H]
- only on his first defeat in the battle; with a Phoenix, only after the final knockout [H]

### Revenge Deck (Epic, L27) - passive ("Draconic Counter")
- hero_bonus: hp +3200 [H GD]
- effect: every unit or defense that damages him is hit back for 225 and he heals 60 [H]
- cooldown: 0.8 s per attacker, tracked separately [H]
- max_counter_range: 25 tiles (FW marks it uncertain) [L]
- no counter against: traps, defensive spells, non-damaging effects, dead attackers, chain/death/aura damage [H]
- not changed by the league modifier [H]

---

## 5. Minion Prince equipment (max level)

### Dark Crown (Epic, L27) - passive
- hero_bonus: hp +1200, attack speed +11 % [H GD]
- effect: +10 % damage and hp for each 60 housing of friendly units lost, at 60 / 120 / 180 -> max +30 % [H]
- counts: troops anywhere on the map; other heroes 25 each (again if revived and lost again); pets 20; sub-troops; spell-summoned units [H]
- does not count: siege machines, clones, the Prince himself, losses while he is recalled [H]
- keeps counting while he is down [H]
- a buff, not a base stat: does not stack with Rage Spell (higher wins) or Apprentice aura [H]

### Dark Orb (Common, L18) - active
- hero_bonus: hp +1140, dps +73 [H GD]
- effect: crystal travels forward in the direction he is facing [H]
- damage: 200; slow: 50 % for 18 s; projectile_radius: 5.0 [H GD = FW]
- affects: defenses and defending troops [H]
- travel distance: null (GD `projectile_range` 12000 vs Giant Arrow 40000 ~ 75 tiles; pro rata ~ 22 tiles [L])
- can trigger Invisibility Spell Tower / Town Hall weapon [H]

### Meteor Staff (Epic, L27) - passive
- hero_bonus: hp +1381, dps +125 [H GD]
- effect: every 5 s a meteor lands on the nearest defense, at any distance [H]
- damage: 850, damage_radius: 2.0, hits ground and air [H]
- needs: Prince alive on the map; target must be targetable (not invisible / overgrown) [H]
- fallback: no defenses -> nearest building; none targetable -> no meteor [H]

---

## 6. Barbarian King equipment (max level)

### Spiky Ball (Epic, L27) - active
- hero_bonus: hp +3290, dps +222 [H GD]
- effect: ball ricochets between buildings; 3250 damage to each of 8 targets [H]
- each building is hit at most once; defending troops are hit only after every targetable building was hit, and then ground troops only [H]
- targets any building type, not only defenses [H]
- first target and bounce order: null ("chains between nearby buildings" [L]); bounce range: null
- invisible / overgrown buildings are skipped (used to steer it) [H]

### Snake Bracelet (Epic, L27) - passive
- hero_bonus: hp +4050, dps +75, attack speed +10 % [H GD]
- effect: 1 Snake per 300 damage taken; several at once if one hit exceeds 300 [H]
- max_snakes: 54 per battle [H FW]
- snake (L10): hp 500, dps 50, attack interval 1.0, move 3.0 tiles/s, ground only, no preferred target [H]; range null

### Earthquake Boots (Common, L18) - active
- hero_bonus: hp +2500, dps +102 [H GD]
- effect: earthquake centred on the King's position at activation; radius 8.0 [H]
- walls: destroys walls of any level inside the radius [H]
- buildings: 40 % of max hp, as 5 hits of 8 % every 0.4 s [H GD; FW total 40 %]
- troops/heroes: 20 % of max hp [H FW] vs 5 x 2 % = 10 % [H GD] -> conflict
- targets: ground only; damages storages (unlike the spell) [H]
- stacking: reduced on anything already hit by Earthquake Spells and vice versa (same diminishing scale) [H]

---

## 7. Pets (max level; attack only)

### Sneezy (L10, new)
- hp: 4650; dps: 450; attack_interval: 0.8; move: 3.0 [H GD]
- flying: true; targets ground + air [H]
- attack_range: 2.5 [H GD] vs "5.5 or 1.5" [H FW] -> conflict
- while hero alive: keeps her distance behind the hero, does not attack, only spawns Boogers [H]
- booger spawn: 1 every 10 s, at most 2 alive [H]
- booger (L10): hp 2000, dps 150, attack interval 1.0, move 2.0, flying, single target, attacks any building usually within 5.5 tiles of the hero [H]
- booger traps: does not trigger traps or the Clan Castle; can be hurt by traps others trigger; reveals Teslas; housing 4 [H]
- hero down: Sneezy turns short-range, targets defenses, uses her own dps; still spawns Boogers (pauses attacking while doing so); rage buff is only +1 % [H]

### Phoenix (L10)
- hp: 4200; dps: 250; attack_interval: 1.0; range: 2.5; move: 2.0 [H GD]
- flying: true; attack type: area splash (radius null) [H FW]
- start: egg; invulnerable, untargetable, does nothing, can trigger air traps [H]
- trigger: hero's first knockout -> hatches, revives the hero at once [H]
- revive: hero and Phoenix invincible for 8.5 s; hero cannot be healed; hero is knocked out when it ends [H]
- ability during revive: usable if unused, but gives no health recovery [H]
- after hatching: attacks what her hero targets; hero gone -> nearest building [H]

### Frosty (L15)
- hp: 3800; dps: 150; attack_interval: 1.2; range: 3.5; move: 3.0 [H GD]
- flying: false; targets ground + air; prefers targets within 4.5 tiles of his hero [H]
- attack: applies frost (slow) to what he hits; slow % and duration: null
- frostmites: 3 per summon every 8 s; "Maximum Frostmites Summoned" 12 (per battle or alive at once not stated) [H FW]
- frostmite: hp 450, damage 15, move 3.0, jumps walls, targets defenses, suicide splash "2 tiles", applies frost; half damage to storages [H]
- frost cannot reset a single-target Inferno [H]

### Greedy Raven (L10, new)
- hp: 3500; dps: 155; attack_interval: 0.42; range: 8.0; move: 3.5 [H GD]
- flying: true; targets ground + air; single target [H]
- behaviour: keeps distance from his hero; targets resource buildings near the hero first (usually within 8 tiles) [H]
- bonus: x5 damage to resource buildings (775 dps) [H]
- hero down / recalled: acts as a troop that prefers resource buildings [H]
- whether Town Hall / Clan Castle count as resource buildings: null

### Angry Jelly (L15)
- hp: 2500; dps: 238; attack_interval: 0.75; move: 2.0 [H GD]
- attack_range: 5.0 [H GD] vs 1.5 [H FW] -> conflict
- flying: true; targets ground + air [H]
- brainwash: 40 s from deployment (or until hero dies) [H]
- during brainwash: hero prefers defenses and counter-attacks defenders (Royal Champion rule); Jelly rides above the hero, untargetable by defenses and traps, matches hero speed [H]
- after: detaches, normal ranged air unit; targets what its hero targets, or the defense hurting its hero [H]
- Magic Mirror clones are not brainwashed [H]

### Poison Lizard (L15)
- hp: 2300; dps: 335; attack_interval: 0.35; range: 4.5; move: 4.5 [H GD]
- flying: false; targets ground + air [H]
- prefers: enemy heroes and CC troops within about 6.5 tiles of its hero; else its hero's target [H]
- poison (on troops and heroes only): up to 140 dps over time, -42 % move speed, -55 % attack rate [H FW]
- buildings: plain damage, no slow, no poison [H]

### Spirit Fox (L10)
- hp: 2800; dps: 180; attack_interval: 1.6; range: 2.5; move: 3.0 [H GD]
- flying: false; targets ground only [H GD]; prefers targets within 4.5 tiles of its hero [H]
- ability: makes itself and its hero invisible for 4 s, then 6 s cooldown, repeating [H]
- needs the Fox on the field; hero gone -> Fox alone [H]

### Unicorn (L15)
- hp: 2325; heal: 75 hp/s (1 pulse per second); range: 2.5; move: 2.0 [H GD (dps -75) = FW]
- flying: false; heals ground + air [H]
- target: its hero; hero gone -> heals other troops; idle if nothing to heal [H]
- same heal rate for heroes and troops [H]

---

## 8. General hero rules

Abilities and equipment
- One ability button per hero. It fires the health recovery plus the active effect of every active piece equipped; two active pieces trigger together on the one activation [M] (FW Blacksmith: "the Hero will always have an active ability... Equipment may add additional effects to the ability"; FW Archer Queen: "when both abilities are activated")
- Two passive pieces: the button only heals [H]
- total_heal_on_activation = base_health_recovery + sum of equipment `heal_on_activation` [M]
- auto_activate: if unused when the hero would be knocked out, the ability fires automatically (default setting); a one-shot leaves the hero at 1 hp [H]
- passive stat bonuses add to the hero's base: hp_total = base + sum(eq hp); dps_total = base + sum(eq dps) [H]
- attack-speed bonuses (Rage Gem +22 %, Dark Crown +11 %, Snake Bracelet +10 %): formula null
- equipment levels in Legend: not lowered (GD "Minus One" modifier has no `minus_levels`; only Hard Mode has) [H]

Effects on heroes
- Rage (spell or gem): damage bonus halved on heroes [H]
- Heroic Torch speed bonus: halved on other heroes [H]
- Healers / healing spells: reduced on heroes (number null); Healing Tome and Unicorn heal heroes at full rate [H]
- Recall Spell treats a hero as 25 housing [M] (stated for Magic Mirror clones, which "count as heroes")
- Revive Spell: trigger radius 8, revives the closest downed hero (from `th19-meta.md`, not re-read)
- pets: one per hero, deployed with it, never on defence [H]; weight 3 for the Warden, 20 housing for Dark Crown [H]

Legend League modifier (Legend I) [H FW Ranked Battles; GD "Minus One"]
- attacking heroes: damage x0.80, hp x0.80
- defending heroes: damage x1.25, hp x1.25; defenses damage x1.25; guardians x1.25
- covers: hero base dps and hp, plus passive dps and hp from equipment [H]
- covers: abilities that add a fixed amount to the hero's own damage (examples given: Invisibility Vial, Rocket Spear) [H]
- does not cover: abilities dealing fixed damage to targets (examples given: Seeking Shield, Giant Arrow); stated separately for Monolith Arrow bonus, Electro Fangs, Revenge Deck [H]; by the same rule Fireball, Spiky Ball, Meteor Staff, Dark Orb, Rocket Backpack, Stun Blaster, Fire Heart [M]
- does not cover: health recovery, self-healing, ability duration, attack speed [H]
- order: hp cut is applied before Life Aura; damage cut is applied before Rage [H]
- stacks multiplicatively with Rage and Hero Bell [H]
- pets: not mentioned; GD modifier type is "heroes" only -> unaffected [M]
- summoned units (Giant Giant, clones, Snakes, Boogers): null
- defender side unaffected: CC troops, traps (except Tornado), death damage, Monolith % damage [H]

Max attacker totals before and after Legend I (x0.8) [M]
- Warden, Eternal Tome + Life Gem: hp 3254 -> 2603; dps 444 -> 355
- Warden, Eternal Tome + Heroic Torch: hp 2891 -> 2313; dps 447 -> 358
- Queen, Giant Arrow + Action Figure: hp 4990 -> 3992; dps 1092 -> 874
- Queen, Magic Mirror + Action Figure: hp 5270 -> 4216; dps 960 -> 768
- King, Spiky Ball + Snake Bracelet: hp 21315 -> 17052; dps 1045 -> 836
- King, Spiky Ball + Earthquake Boots: hp 19765 -> 15812; dps 1072 -> 858
- Prince, Dark Orb + Dark Crown: hp 7000 -> 5600; dps 853 -> 682 (before crown stacks)
- Duke, Rocket Backpack + Fire Heart: hp 19625 -> 15700; dps 506 -> 405 (x3 while rampaging)

---

## 9. Not found / conflicts

Conflicts between GD and FW (both read directly)
1. Eternal Tome duration: GD 7.2 s, FW table 8.2 s. Heroic Torch: GD 26.5 s, FW 27.5 s. FW history (16 Jun 2025) says units keep the buff 1 s after leaving, so FW probably shows raw + 1 s linger [M]. `th19-meta.md` uses 26.5.
2. Minion Prince attack range: GD 4.5, FW 3.5.
3. Dragon Duke attack range: GD 1.25, FW "0.3 tiles".
4. Earthquake Boots troop damage at L18: FW 20 % (history lists 5/10/15/17/18/19/20), GD 5 x 2 % = 10 %. Building damage agrees (40 %).
5. Rocket Backpack damage width: GD radius 1.5, FW "Damage Area 4 tiles".
6. Electro Fangs target count: GD 5, FW 4.
7. Angry Jelly range: GD 5.0, FW 1.5. Sneezy range: GD 2.5, FW "5.5 or 1.5".
8. FW Legend League Tournaments page still says +20 % for defenders; FW Ranked Battles and GD say +25 % (changed 16 Nov 2026).

Not found
1. Hero Banner patrol radius and aggro radius (no number on Hero Banner, Hero Hall, hero or old Altar pages; in-game it is shown when tapping the banner). The 9/10-tile "Search Radius" is undefined.
2. Whether defending heroes get any health recovery; stated only that they use no equipment.
3. Explicit statement that two active equipment fire on one tap (inferred only).
4. Spiky Ball: first target, bounce order, bounce range.
5. Dark Orb travel distance; unit of GD `projectile_range`.
6. Monolith Arrow: bonus per hit or per second; any cap.
7. Frozen Arrow and Frosty/Frostmite: what the slow affects; Frosty slow % and duration.
8. Splash radius of Giant Giant, Phoenix, Frostmite ("2 tiles" is listed as range).
9. Attack-speed-bonus formula; Snake attack range.
10. Whether the league modifier touches pets and summoned units.
11. Healer / heal-spell reduction factor on heroes; `healer_weight` meaning.
12. Life Gem: whether the aura ends when the Warden dies (stated only for Rage Gem); whether other heroes receive it.
13. Greedy Raven: list of buildings that count as "resource buildings".
14. Phoenix: what happens with auto-ability-on-KO (FW has a "?" there).
15. Pet abilities are absent from GD; all pet ability numbers are FW only.
