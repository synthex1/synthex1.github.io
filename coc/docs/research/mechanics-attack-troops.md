# Attack-side unit mechanics for the simulator (troops, sieges, spells)

- date: 2026-12-08 (game state: "Clash of Titans" update, 16 Nov 2026, Town Hall 19)
- GD = game tables `coc/data/game.js` and ClashKingAssets `static_data/*.json` (ranges and speeds in 1/100 tile, attack_speed in ms)
- FW = Fandom wiki wikitext fetched through the MediaWiki API on 2026-12-08 (page revisions Nov–Dec 2026 unless noted); VH = FW "Version History/2026" (official patch notes)
- Per-level hp / dps / death_damage / speed / range / housing are NOT repeated here; take them from GD. Only extra mechanics and contradictions are listed.
- Confidence: `[H]` read directly in GD or wikitext; `[M]` inferred from two statements; `[L]` weak (old user guide, single trivia line, my arithmetic on an unverified rule)
- `null` = looked for, not found
- Units: tiles, seconds. Speed: FW "in-game speed" = GD speed / 12.5; 8 in-game units = 1 tile/s; GD 100 = 1 tile/s `[H]` (FW Troop Movement Speed)

## 0. Cross-cutting conventions

- wiki_range_vs_GD: for every flying non-siege troop FW lists GD range + 0.5 tile (Balloon 0.5 vs 0; Minion 2.75 vs 2.25; Dragon 3 vs 2.5; Baby Dragon 2.75 vs 2.25; Healer 5 vs 4.5; Inferno Dragon 4 vs 3.5; Ice Hound 0.75 vs 0.25). Ground troops and Sky Wagon match GD exactly. Reason not stated anywhere `[H]` for the numbers, `null` for the cause. Use GD and treat +0.5 as a tunable air-unit offset.
- super_troop_levels: FW numbers some super troops by base-troop level (Super Wall Breaker 5–15, Super Bowler 4–11); GD numbers them 1–N. Max rows are identical `[H]`.
- spring_trap_capacity: 18 housing at L14 (TH19); ≤ capacity = ejected (dead); above = launched up, stunned, 1,500 damage (half vs heroes/pets/sieges); picks the highest-housing unit in its 1-tile trigger radius; short activation delay, units with in-game speed ≥ 32 cross it unless they stop on it `[H]` (FW Spring Trap, GD)
- seeking_air_mine: targets a single air unit with housing ≥ 5 (Healers, Siege Machines, Heroes, Pets included); trigger radius 4; 3,350 damage at L8 `[H]` (FW, GD)
- air_bomb: triggered by any flying troop in 4 tiles, follows the nearest flying troop, splash radius 3, 450 damage at L14; Bats cannot trigger it; Minions and pups can `[H]` (FW, GD)
- rage_haste_speed_rule: boost is added to in-game speed (so +N adds N/8 tile/s); heroes get 50 % of damage and speed boosts; troops that prefer a building type get full damage boost but half speed boost; sieges unaffected; the larger speed boost wins, no stacking `[H]` (FW Rage, Haste)

## 1. Troops

### Balloon
- prefers: defences (no multiplier) `[H]`
- attack: splash radius 1.2, ground only, drops bombs from 0 range (GD) / 0.5 (FW); 3 s per attack, 1,050 per hit at L14 `[H]`
- first_attack: "attacks slightly sooner after reaching its target" (no number); first bomb on a building does damage the instant it is dropped; the last bomb dropped does no damage `[H]` (FW trivia)
- special: death damage 450 at L14, radius 1.2, hits ground troops and buildings only; delay null `[H]`
- movement: hovers slightly while attacking; ignores walls `[H]`
- speed_boosted: base 1.3 tile/s; Haste L7 gives half boost (+28 in-game) → ≈ 4.8 tile/s; Rage L7 (+16) → ≈ 3.3 tile/s `[M]`
- trapRules: housing 5 → Seeking Air Mine targets it; Air Bomb yes; no Spring Trap `[M]`

### Balloon Squad / Squads in general
- composition: 4 Balloons for 16 housing (instead of 20); members use the player's own Balloon level `[H]` (GD, FW)
- deploy: one tap; "the Balloons are deployed in one spot" `[H]` (FW Balloon Squad); general rule: fixed formation per squad "with built-in delays" (example given: Golem Witch Squad — Golems in a line first, Witches in a line behind "less than a second later") `[H]` (VH)
- spacing_and_timing_numbers: null
- counts_as: one deployment action; squad housing (16) is used for Eagle Artillery / Monolith Arrow thresholds, individual troop housing (5) for other housing checks (Giga Bomb, Dark Crown named) `[H]` (FW Squad Barracks)
- ability_L1: none; squad upgrades need Laboratory 17 (TH19 only) `[H]`
- trap_sense: all members take −15 % (squad L2) / −20 % (squad L3) damage from traps; stacks multiplicatively with other damage reduction `[H]` (GD `trap_damage_reduction_percent`, FW)
- other_squad_abilities (GD): Barch splash cap 6/5 targets per hit; Giant Wizard 5/4; Minion 3/2; Golem Witch 3/2; Wall Breaker invisible 3/4 s after deploy; Hog Rider and Miner trap −30/−40 %; Healer and Dragons squads invulnerable 2/3 s after deploy; P.E.K.K.A Titan shared target; Baby Dragon keeps Tantrum next to squad mates `[H]`
- splash_cap_detail: per hit; excess members are immune to that hit's damage; push-back and freeze still apply in full `[H]`
- donation: squads cannot be donated `[H]`

### Inferno Dragon
- prefers: any `[H]`
- attack: single target, air and ground, beam; tick 0.128 s; range 3.5 (GD) / 4 (FW) `[H]`
- special_ramp: stage 1 = GD dps (93 at L13); after 1.7 s on the same target ×2 (186); after 3.2 s ×20 (1,860) `[H]` (FW table; multipliers `[M]`, they hold at every level)
- ramp_reset: resets on every retarget (moving targets reset it); Freeze resets it `[M]` (FW: "resetting the damage build-up")
- wiki_conflict: FW "Initial" column reads 92 at L13 (and 86/88/90 at L10–12) while its own stage columns equal 2× and 20× of the GD values 87/89/91/93 → use GD `[M]`
- trapRules: housing 15 → Seeking Air Mine (3,350 > 2,900 hp, one-shot); Air Bomb yes `[H]`
- counter: Spiky Tower retaliates on every tick (see th19-meta.md) `[M]`

### Lava Hound (brief)
- prefers: Air Defenses, then other defences, then any `[H]`
- attack: melee, ground only, single target, 2 s `[H]`
- special: death damage 500 at L9, radius 3.5 `[M]` (FW history line "reduced from 5 to 3.5"; not in the stat table); spawns 24 Lava Pups on offence at L9 (16 on defence) "in a circular spread" `[H]`
- lava_pup: hp 50, dps 35, attack 1 s, range 2, speed 4 tile/s, housing 1, any target, air and ground; not level-scaled in the FW table `[H]`
- trapRules: housing 30 → Seeking Air Mine yes; pups: no Seeking Air Mine, Air Bomb yes `[H]`

### Ice Hound
- prefers: Air Defenses, then other defences, then any `[H]`
- attack: melee, ground only, 2 s; hits slow the target `[H]`
- slow_amount: null for the Hound; FW says "just like the Ice Wizard and Ice Golem" (Ice Golem: −50 % fire rate for 2 s) `[M]`
- special_death_freeze: 5.75 s at L9 (L5 3.75, L6 4.25, L7 4.75, L8 5.25); not reduced on defence `[H]`
- death_freeze_radius: null (FW: "freezes the surrounding area like an Ice Golem")
- death_damage: none listed `[H]`
- ice_pups: 18 on offence at L9 (14 on defence); L8 16/13 `[H]`
- ice_pup: hp 50, dps 35, attack 1 s, range 2.75 (FW; may include the +0.5 air offset), speed 4 tile/s, housing 1, any target, air and ground, hits slow movement and attack speed; slow % null `[H]`
- trapRules: housing 40 → Seeking Air Mine yes; pups: no Seeking Air Mine, Air Bomb yes `[H]`

### Minion
- prefers: any `[H]`
- attack: single target, ranged, air and ground, 1 s; range 2.25 (GD) / 2.75 (FW) `[H]`
- trapRules: housing 2 → never targeted by Seeking Air Mines; Air Bomb yes ("a moving Minion can outrun an Air Bomb") `[H]`

### Archer
- prefers: any `[H]`
- attack: single target, ranged 3.5, air and ground, 1 s; shoots over walls; reaches a building only if it is ≤ 1 tile behind the wall `[H]` (FW Layouts)
- trapRules: housing 1 → Spring Trap ejects; in-game speed 24 can dodge by crossing a corner of the trap tile `[H]`

### Dragon
- prefers: any; attacks the closest target even if it is a defending ground unit `[H]`
- attack: ranged splash radius 0.3, air and ground, 1.25 s (562.5 per hit at L14); range 2.5 (GD) / 3 (FW) `[H]`
- trapRules: housing 20 → Seeking Air Mine yes; Air Bomb yes `[H]`

### Baby Dragon
- prefers: any `[H]`
- attack: ranged splash radius 0.3, air and ground, 1 s; range 2.25 (GD) / 2.75 (FW) `[H]`
- special_tantrum: active when no allied air unit within 4.5 tiles; damage +100 %, attack speed +50 % (dps ×3: 585 at L13); movement speed unchanged; a Totem does not count as an air unit `[H]`
- trapRules: housing 10 → Seeking Air Mine yes `[H]`

### Healer
- prefers: heals; never attacks; stays stationary if nothing to heal `[H]`
- targets: ground units only (not air units, not Siege Machines, not Totems); will not heal if the ground troops present total ≤ 2 housing `[H]`
- target_choice: closest ground unit or hero; once locked on, stays on it until it dies; "always try to stick with the same group"; AI later adjusted to prefer damaged units when damaged and undamaged are close together `[H]`
- heal: pulse every 0.7 s; range 4.5 (GD) / 5 (FW); splash radius 1.5 around the target (ground only) `[H]`
- heal_rate_L12: 84 hps (58.8 per pulse) on troops; 99 hps (69.3 per pulse) on heroes `[H]` (hero rate is its own column, no longer a flat 50 %)
- stacking: nth Healer on the same target adds 100/100/90/90/70/40/10 % (1st–7th), 0 % from the 8th; max total = 5.0 × one Healer (420 hps on troops, 495 on heroes at L12) `[H]` (FW table; totals `[M]`)
- rage: Rage Spell raises healing like damage `[H]`
- invisibility: Healers keep healing invisible friendly troops `[H]`
- healer_weight (GD field, FW table commented out): Wall Breaker 0, Golem 5, Ice Golem 1, Headhunter 2, Apprentice Warden 10; heroes 21–25 (Queen 25, Warden 15); semantics null `[L]`
- altitude: null; any air-targeting defence can target her (Air Defense named as the main threat) `[H]`
- trapRules: housing 14 → Seeking Air Mine targets her (3,350 > 2,200 hp); triggers Air Bombs; does not trigger Skeleton Traps `[H]`

### Super Bowler
- prefers: any `[H]`
- attack: ground only, range 3 to first target, 2.2 s, 726 per attack at max `[H]`
- special_bounce: 3 impacts (regular Bowler 2); each impact is a splash of radius 0.6; successive impacts 3 tiles apart along the throw line; "doing splash damage with each impact" (no reduction stated → full damage each) `[H]`; damage falloff per bounce null
- reach: first impact at up to 3 tiles, so impacts at ≈ 3 / 6 / 9 tiles from the Bowler `[M]`
- note: two 3×3 buildings 1–2 tiles apart: the rear one takes bounces 2 and 3; smaller Army Camp hitbox lets the line reach deeper `[H]`
- trapRules: housing 30 → not ejected by Spring Trap (takes damage + stun) `[H]`

### Ice Golem
- prefers: defences `[H]`
- attack: melee range 1, ground only, 2 s; each hit slows the target's fire rate by 50 % for 2 s `[H]`
- special_death_freeze_offence: radius 7.5; 9 s at L9 (L7 8, L8 8.5) `[H]`
- special_death_freeze_defence: radius 5.5; 3.5 s at L7–9 `[H]`
- freeze_effect: immobilises defences and enemy units, no damage; resets single-target Inferno ramp; does not stop traps triggering; no freeze if he is the last unit to die `[H]`
- trapRules: housing 15 → ejected by a Spring Trap of capacity ≥ 15 (L4+) `[H]`

### Apprentice Warden
- prefers: any; follows nearby groups of friendly troops like the Grand Warden and attacks what they attack `[H]`
- attack: single target, ranged 5, air and ground, 0.9 s `[H]`
- movement: ground unit, walks over walls `[H]`
- special_aura: radius 7; +26 % max hp at L4 (20/22/24/26); no hp cap and no housing cap; affects ground, air and heroes; not himself (two can buff each other) `[H]`
- aura_stacking: does not stack with Life Gem or other Apprentice Wardens; the larger bonus for that unit applies `[H]`
- aura_exclusions: Siege Machines (immune since Apr 2026, VH) and Totems (since Feb 2026, VH) `[H]`; FW page still has one stale line saying it boosts sieges
- weights: warden_weight 0, healer_weight 10 (GD) `[H]`
- trapRules: housing 20 → not ejected by Spring Trap `[H]`

### Super Wall Breaker
- prefers: walls, ×40 damage `[H]`
- target_rule: locks onto the nearest building that is fully or partly enclosed by walls, then attacks a wall on the route to it; ignores empty compartments, lone spikes and walls already bypassed by a Jump Spell; after a section is opened, later ones go for the next closest enclosing wall `[H]`
- min_wall_run: 3 connected segments (FW Wall Breaker) vs "two or more consecutive" (FW Wall) — conflict `[H]`
- attack: suicide, splash radius 1.6, range 0.6, speed 3.5 tile/s `[H]`
- damage_L11: on reaching target = normal 180 + death 438 → walls 7,200 + 17,520 = 24,720 (L20 wall 15,000 hp: one-shot); if killed first = death part only (438 / 17,520 to walls), bomb always goes off `[H]` (sum `[M]`)
- rage: death damage is not boosted by Rage (stated for Wall Breakers) `[H]`
- no_walls_left: behaves as "any" target `[H]`
- trapRules: housing 8 → Spring Trap ejects him but the bomb still explodes at that spot `[H]`
- regular Wall Breaker for reference: splash radius 2, range 0.5 (GD) / 1 (FW), same ×40 `[H]`

### Yeti
- prefers: any `[H]`
- attack: melee 0.8, ground only, single target, 1 s `[H]`
- special_spawn: carries 15 Yetimites at L9; releases 1 after 1,200 damage taken, then 1 per further 600 (several if one hit crosses several thresholds); on death releases all remaining in a circle, equidistant `[H]`
- yetimite_L9: hp 600, damage 94; ×4 vs defences (376), ×0.5 vs resource buildings (47), ×2 vs Town Hall with active weapon (188); one jump attack then dies; splash radius 0.8, air and ground; range 2; speed 3 tile/s; jumps walls; prefers defences; invulnerable and untargetable during the jump `[H]`
- yetimite_rules: housing 2 for Spring Trap / Clone / Recall; do not trigger traps (FW history) though FW strategy text says Spring Traps can remove them — conflict; not targeted by Eagle Artillery; not followed by the Grand Warden `[H]`
- trapRules: housing 18 → ejected by a max (capacity 18) Spring Trap `[M]`

### Super Yeti
- prefers: any `[H]`
- attack: melee 0.8, ground only, single target, 1 s `[H]`
- special_spawn: carries 14 Electromites at L9; first after 800 damage taken, then 1 per further 400; remaining released on death `[H]`
- electromite_L9: hp 600, damage 94, ×4 vs all buildings (376); chain lightning to 3 targets, −20 % per jump, chain distance 3; range 2; speed 3 tile/s; jumps walls; targets the closest building of any type; housing 3 `[H]`
- trapRules: housing 35 → not ejected by Spring Trap `[H]`

### Valkyrie
- prefers: any `[H]`
- attack: melee 0.5, splash radius 1 around herself, ground only, 1.8 s `[H]`
- positioning: moves to a point between two buildings in reach so one swing hits both; does not run past a building to do so; re-positions when one of them dies `[H]`
- first_attack: almost immediate on reaching target; retargets with little or no delay after a kill `[H]`
- trapRules: housing 8 → Spring Trap ejects; often outruns it `[H]`

### Super Valkyrie
- prefers: any `[H]`
- attack: melee splash (radius not given; assume Valkyrie's 1 `[L]`), 1.1 s; range 0.5 (GD) / 0.6 (FW); first attack "much slower" than later ones (no number) `[H]`
- special_death_rage: drops a rage effect equal to a L4 Rage Spell (+160 % damage, +26 speed) with radius 4; duration shorter than a Rage Spell, value null; a defending Super Valkyrie's rage boosts defences by +60 % `[H]`
- trapRules: housing 20 → not ejected by Spring Trap `[H]`

### Dragon Rider (added for step 2; Fandom wiki + game tables, 8 Dec 2026)
- L7: hp 6200, dps 510, 1.2 s, range 3.5, speed 2.5 tiles/s, housing 25, flying `[H GD]`
- prefers: defences; single target, ground and air `[H]`
- special_death: falls and explodes like a Balloon: 1300 damage, radius 2 `[H]`

### Rocket Balloon
- L10: hp 1500, dps 350 (3 s, 1050 per hit), death damage 790, speed 1.5, housing 8, splash 1.2 `[H GD]`
- prefers: defences `[H]`
- special_boosters: +52 game speed (+6.5 tiles/s) for the first 4 s after deployment `[H]`

### Thrower
- L5: hp 2800, dps 240 (2.5 s, 600 per hit), range 6, speed 2, housing 16; ground unit `[H GD]`
- prefers: any; single target, ground and air `[H]`

### Ruin Witch and Ruin Knight
- Ruin Witch L5: hp 3300, speed 1.5, housing 26; cannot attack `[H GD]`
- behaviour: stands still until a building is destroyed, then walks to rubble; ignores rubble inside closed wall compartments and rubble that is invisible or overgrown `[H]`
- summon: clears the rubble for 4 s (it disappears), 2 s later a Ruin Knight rises there, even if she has died since the rubble was cleared `[H]`
- limit: 10 Knights, then she destroys herself `[H]`
- Ruin Knight L5 (wiki only, no table row): hp 4100, dps 360, 1 s, range 0.6, speed 14 (1.75 tiles/s), housing 18; melee, single target, any target; x3 against walls `[H FW]`

### Super Barbarian
- L10: hp 1550, dps 290, 0.8 s, range 0.6, speed 2.5, housing 5 `[H GD]`
- special_rage: for the first 8 s after deployment +70 % damage and +16 game speed (+2 tiles/s); not active when he comes out of a Siege Machine `[H FW]`

### Barch Squad
- contents: 15 Barbarians and 15 Archers at the attacker's laboratory levels; 15 housing `[H]`
- deployment: faces the centre of the village; Barbarians in a straight line, 7 each side of the first; Archers on the same spots 0.4 s later, one tile back `[H]`; spacing along the line not stated (sim assumes 0.5 tile `[L]`)
- special_splash_resistance: one hit of splash damage harms at most 5 members at squad L3 (6 at L2); against a Poison Spell Tower the unharmed members stay immune until the harmed ones fall `[H]`

### Druid (not modelled)
- L7: hp 2000, heals 125/s in 1 s pulses, range 5, chains to 4 targets within 3 tiles, ground and air; turns into a defence-seeking Bear after 30 s or on death `[H]`

## 2. Siege machines

### Sky Wagon (siege 9, Workshop 9, added 27 Apr 2026, nerfed 26 May 2026)
- movement: flying, 2 tile/s, moves on its own `[H]` (GD 200, FW 16)
- prefers: defences (unlike the Troop Launcher, it does not follow troops) `[H]`; official note: "performs best when deployed behind air troops" `[H]`
- attack: launches a barrel at its target every 8 s from range 5.5; barrel impact 32 damage at L4 (hidden dps 4); ground targets only (GD `is_air_targeting` false) `[H]`
- first_barrel_delay: null; barrel_flight_time: null; landing_spread_of_troops: null
- hp: 3,600 / 3,800 / 4,000 / 4,200 (L1–4) `[H]`
- barrels: 4 at L1–2, 5 at L3–4 `[H]`
- barrel_contents_L4: 4 Minions L13 + 1 Balloon L12 + 1 Baby Dragon L11 + 1 Clan Castle troop (if any left) `[H]`
- barrel_contents_by_level: Minions 2/3/4/4; Balloon 1; Baby Dragon 1; troop levels Minion 10/11/12/13, Balloon 9/10/11/12, Baby Dragon 8/9/10/11 (fixed by siege level, not by Laboratory) `[H]`
- total_L4: 20 Minions, 5 Balloons, 5 Baby Dragons and up to 5 Clan Castle troops over ≥ 32–40 s `[M]`
- clan_castle_order: one Clan Castle troop per barrel, lowest housing first; ties by internal id (older troop first); same troop lowest level first `[H]`
- end: self-destructs after the last barrel; on any destruction (damage, out of barrels, manual) the remaining Clan Castle troops drop at its position; unused barrels are lost `[H]`
- immunities: all spells; Life Gem and Apprentice Warden aura (VH Apr 2026); still affected by Eternal Tome `[H]`; the FW Sky Wagon page still claims Life Gem works — stale `[M]`
- trapRules: Seeking Air Mines target Siege Machines; Air Bombs hit it; "a single Seeking Air Mine or several Air Bombs" shorten its life noticeably `[H]`
- pre_nerf_values (ignore): 6 barrels, 5 Minions L14, Balloon L13, Baby Dragon L12 `[H]`

### Troop Launcher (siege 8, Workshop 8)
- movement: none; stays where deployed; ground unit `[H]`
- targeting: throws barrels at friendly troops, at the group with the highest total housing space; re-evaluated for every barrel; range unlimited (GD 80 tiles); farther target = longer barrel flight (time null) `[H]`
- activation: needs a friendly unit of ≥ 2 housing on the field (or two 1-housing units close together); heroes count; Skeleton/Bat spell units, Furnaces and Firemites do not `[H]`
- attack_speed: 6 s per barrel `[H]`
- hp_and_lifetime: 2,000/80 s, 2,200/88 s, 2,400/96 s, 2,600/104 s (L1–4); loses hp continuously (≈ 25 hp/s `[M]`) `[H]`
- barrels: 5 / 5 / 6 / 7 `[H]`
- barrel_contents_L4: 2 Barbarians + 4 Archers + 1 Giant + 2 Wall Breakers, all L12, + 1 Clan Castle troop; the Giant spawns first `[H]`
- barrel_contents_by_level: Barbarians 2/2/2/2; Archers 3/3/4/4; Giants 1; Wall Breakers 1/2/2/2; troop level 9/10/11/12 `[H]`
- hidden_heal: heal splash radius 1, ground only, 1 hps (6 per hit) `[H]`
- clan_castle_order: same as Sky Wagon (lowest housing first) `[H]`
- end: destroyed after the last barrel, by damage, by lifetime, or manually; remaining Clan Castle troops appear at the launcher; unused barrels lost `[H]`
- immunities: spells (siege rule) `[H]`

## 3. Spells

Common: radius from GD; durations and effect numbers from FW (GD carries none except Rage 18 s). Siege Machines are immune to every spell `[H]`.

### Earthquake (dark, housing 1)
- radius: 4.7 at L5–8 (3.5 / 3.8 / 4.1 / 4.4 at L1–4) `[H]`
- L8 (max): 29 % of max hp to buildings and walls; 14.5 % of max hp to ground units (L6 5 %, L7 10 %); instant `[H]`
- targets: all buildings and walls except resource storages; hits Town Hall and Clan Castle; collectors are hit `[H]`
- units: only enemy ground units (defending heroes, Clan Castle troops, skeletons) from L6; never air `[H]`
- stacking_buildings: nth quake on the same target does 1/(2n−1) of its value (1, 1/3, 1/5, 1/7 …) of max hp; order matters with mixed levels; quakes alone never destroy a building (cap ≈ 67.7 % at L5+) `[H]`
- stacking_walls: nth quake does 1/n plus 5(n−1)² % of max hp; 4 quakes of any level always destroy walls, 3 never do `[H]`
- shared_counter: Earthquake Boots count as one quake in the sequence, both ways `[H]`
- misc: does not damage recalled units `[H]` (VH)

### Freeze (elixir, housing 1)
- radius: 3.5 `[H]`
- L8 (max): 6.0 s (2.5 s at L1, +0.5 per level) `[H]`
- effect: defences and enemy ground/air units (Clan Castle troops, heroes, skeletons) stop moving, attacking and healing `[H]`
- snapshot: only enemy units inside the radius at cast time; later entrants unaffected `[H]`
- defences: disables Town Hall weapons; resets single-target Inferno ramp; a hidden Tesla revealed inside an active Freeze stays inactive for the rest of it; Spiky Tower is immune `[H]` (FW, VH); Guardians "no longer activate while frozen" `[H]` (VH)
- stacking: null (not stated)

### Totem (elixir, housing 1; max L5 at TH19)
- radius: 5 (stun on landing) `[H]`
- L5 (max): Totem hp 14,000 (L1 10,000, +1,000 per level); loses 334 hp/s on its own → ≤ 41.9 s lifetime, less if shot `[H]` (lifetime `[M]`)
- stun: "briefly" stuns buildings and enemy troops in radius and makes defenders retarget; duration null; damage 0 (removed Feb 2026) `[H]`
- retarget_rule: defences are not forced onto the Totem; each picks its closest valid target, which is the Totem only if nothing is nearer `[H]`
- targetable_by: ground-only, air-only and both-type defences (counts as ground and air) `[H]`
- cannot: trigger traps, Clan Castle or Spell Towers; be cloned, recalled, ice-blocked, buffed by Life Gem / Apprentice Warden / Heroic Torch; be targeted by Healers; be displaced (Tornado) `[H]`
- can: be healed by a Healing Spell; take trap damage when another unit triggers the trap (absorbs a Spring Trap hit meant for a unit ≤ 18 housing standing on it) `[H]`
- eternal_tome: does not make it invulnerable for the full duration `[H]`
- housing_count: FW page says 20 (Spring Trap, Dark Crown) but VH Aug 2026 "fixed Totems counting as 20 housing space instead of 1" — conflict; Eagle Artillery counts it as 5 `[H]`
- placement: needs a free spot within a 7×7 area or the spell is wasted `[H]`

### Poison (dark, housing 1; max L13 at TH19)
- radius: 4; duration 16 s; lingers 6 s on a unit after it leaves `[H]`
- L12: max 380 dps, −52 % move speed, −74 % attack rate `[H]`
- L13 (max): max 400 dps, −53 %, −75 % `[H]`
- ramp: damage starts low and ramps up while the unit stays poisoned; curve null; extra Poisons speed the ramp but do not raise the maximum `[H]`
- targets: enemy Clan Castle troops, heroes, skeletons (ground and air); no effect on buildings `[H]`
- heroes: "deals much less damage against Heroes" (factor null); slows them normally `[H]`
- guardians: take 30 % of poison damage `[H]` (VH)
- ai: idle defending troops (not heroes, not Healers) walk out of the cloud `[H]`

### Overgrowth (dark, housing 2)
- radius: 6 `[H]`
- L5 (max): 26 s (22 s at L1, +1 per level) `[H]`
- effect: every building inside is disabled, invisible (untargetable) and invulnerable to all damage, including splash and spells `[H]`
- not_affected: walls, traps, defending troops, heroes, Builders; a covered Clan Castle still releases troops `[H]`
- attackers: troops targeting a covered building drop it and retarget; chain lightning can still jump through covered buildings (no damage) `[H]`
- sieges: Wall Wrecker / Log Launcher keep hitting covered buildings for 0 damage and get stuck `[H]`
- stacking: null

### Haste (dark, housing 1; max L8 at TH19)
- L7: radius 5, 30 s, +56 in-game speed (+7 tile/s; heroes and building-preferring troops +28) `[H]`
- L8 (max): radius 5, 30 s, +60 `[H]`
- lower: +28/34/40/46/52/56 at L1–6, 10/15/20/25/30/30 s; radius 4 at L1–6 `[H]`
- effect: movement speed only; no damage or attack-speed change; friendly troops and heroes `[H]`
- stacking: none with itself or with Rage speed; larger boost applies `[H]`

### Rage (elixir, housing 2; max L7)
- radius: 5; duration 18 s (60 pulses 0.3 s apart, each grants 1 s of boost) `[H]`
- L7 (max): +190 % damage (damage × 2.9; FW states the bonus is additive, L1 = ×2.3) and +32 in-game speed (+4 tile/s) `[H]`
- heroes: 50 % of both boosts; building-preferring troops: full damage, half speed; Healers heal more by the same factor `[H]`
- no_effect_on: attack speed, retarget delay, Wall Breaker death damage, Siege Machines `[H]`
- leaves_area: effect ends ≈ 1 s after leaving `[M]`
- stacking: none; highest-level Rage applies; versus other damage boosts (Rage Vial etc.) only the larger applies `[H]`
- defensive_variants: Rage Spell Tower / Smasher / Super Valkyrie on defence give +60 % `[H]`

### Invisibility (elixir, housing 1)
- radius: 4 `[H]`
- L4 (max): 4.25 s (3.5 / 3.75 / 4 at L1–3); applied as chained 0.25 s effects, so it ends ≈ 0.25 s after leaving the circle `[H]`
- effect: everything inside except walls and Siege Machines becomes untargetable: attacking units, defending units and buildings `[H]`
- defences: an invisible defence keeps shooting visible targets; projectiles already fired still land; splash can still hit invisible units; traps and hidden Teslas still trigger `[H]`
- attackers: troops whose target turns invisible retarget; if every target is invisible they stand still (Wall Breakers and Town Hall-seeking sieges keep going); Healers still heal invisible allies; Eagle Artillery fires if it had already locked `[H]`
- stacking: null (back-to-back casting to extend time is described) `[M]`

### Revive (elixir, housing 2)
- trigger_radius: 8 around the drop point; revives the closest knocked-out hero in range, or cast on the hero's bar icon `[H]`
- L5 (max): hero returns with 80 % hp (60/65/70/75 at L1–4) `[H]`
- rules: wasted if no downed hero in range; a hero may be revived several times; timed abilities keep counting down while knocked out and resume if time remains; the hero's pet is permanently decoupled after the first knock-out `[H]`
- with_auto_ability: if "Activate Hero Abilities on KO" is on, the ability fires before the knock-out `[H]`

### Recall (elixir, housing 2)
- radius: 5 `[H]`
- L7 (max): recalls up to 120 housing (83/89/95/101/107/113 at L1–6) `[H]`
- priority: heroes first (25 housing each), then highest housing, then earliest deployed; pets count 20 `[H]`
- effect: units return to the deployment bar with current hp; redeploy anywhere legal; most status timers keep running; paused: clone lifetime, Angry effect, active equipment timers, Phoenix revival `[H]`
- cannot: Siege Machines, Totems `[H]`

### Ice Block (dark, housing 1)
- radius: 5 `[H]`
- L6 (max): 7 s, friendly units take −96 % damage (86/88/90/92/94 at L1–5) and cannot move or attack `[H]`
- snapshot: only friendly units inside at cast time; later entrants and newly spawned sub-troops unaffected; units still coming out of Bat / Skeleton spells are frozen `[H]`
- not_affected: enemy buildings, Siege Machines, underground Miners `[H]`
- stacking: not with other damage reduction (Eternal Tome, Giant Gauntlet); best one applies; still displaced by Air Sweeper / Tornado; ability timers keep running `[H]`

### Heroic Spell (not requested; pointer only)
- r 5; 12.75 s at L4; −40 % damage taken; +8 speed (+4 for heroes, pets, building-preferring troops); ground troops walk through walls; attackers only; no sieges or Totems `[H]` (VH)

## 4. General attack rules

### Target choice
- no_preference: attack the closest building `[H]` (FW PreferredTarget template)
- awareness: a no-preference troop that is attacked, or is near a friendly troop under attack, by Clan Castle troops / heroes / skeletons and can hit them, drops its building and fights; afterwards it takes the nearest structure `[H]`
- defence_preferring (Balloon, Ice Golem, Yetimite): ignore all other buildings and all enemy units while any defence stands; Clan Castle is not a defence; an activated Town Hall weapon is `[H]`
- defences_gone: they behave as no-preference, but do not switch to enemy units until their current target is destroyed `[H]`
- air_defense_preferring (Lava Hound, Ice Hound): Air Defenses → remaining defences → anything `[H]`
- building_preferring (Electromite): buildings over units while any targetable building exists `[H]`
- wall_preferring (Wall Breakers): ignore everything while any wall segment exists (see Super Wall Breaker target rule) `[H]`
- distance_metric: "closest / nearest"; straight line vs path length is not stated `null`; an old user guide computes straight-line centre distances for Balloons `[L]` (FW Flammy's guide, 2013-era, last edit 2024)
- tie_noise: a troop's own offset position decides between near-equal targets, so a pack splits `[L]`

### Walls and pathing
- wall_rule: if a ground unit's target is behind a wall and it cannot find a path that bypasses the wall, it attacks the wall segment closest to its intended path `[H]` (FW Glossary)
- walk_vs_break_threshold: null in current pages; the old guide says a unit breaks the wall for the near target when the alternative target is "more than roughly 15–20 steps away" `[L]`
- wall_commitment: once attacking a wall it stops only when a nearby wall opens a path, not when the target behind it dies `[L]` (same guide)
- walls_block: only a continuous orthogonal wall line; any gap is walked through; buildings, obstacles and decorations do not plug gaps; two walls touching only diagonally are passable `[H]`
- wall_ignoring_ground_units: Hog Riders, Miners, Headhunters, Yetimites, Root Riders, Druids, Grand Warden, Royal Champion, Apprentice Warden, most ground pets `[H]`
- air_units: ignore walls; never target walls; splash can still break them `[H]`
- no_visible_target: most units stand still until something is targetable `[H]`

### Retargeting
- on_kill: units briefly hold no target after destroying a building ("millisecond retargeting delay") `[H]` (FW Warden Weight template); exact length null
- rage: does not shorten retarget or attack start-up `[H]`
- forced: target made invisible / overgrown → retarget `[H]`; defenders retarget after a stun (Totem, Lightning) `[H]`
- tesla: a Hidden Tesla popping up does not force flying units to retarget if their current target is better `[H]`

### Range and positioning
- measured_to: not stated in any page `null`; GD gives every building a `hitbox_width` smaller than its footprint (3×3 → 2, 4×4 Town Hall → 3, Army Camp 4×4 → 2) and FW says Army Camps have "a smaller hitbox … units must walk a little closer" → range is measured to the hitbox, not the footprint `[M]`
- flying_positioning: stop at attack range from the target; Balloons end up offset to the side they came from and hover slightly `[L]`
- melee_splash: Valkyries stand between buildings (see Valkyrie) `[H]`

### Deployment
- where: anywhere outside the defender's territory = every structure's tiles plus a 1-tile perimeter (walls and Hero Banners included); traps, decorations, obstacles and Hidden Teslas add none; the darker grass border outside the buildable grid is deployable `[H]`; grid 44×44 `[M]` and border width null (from th19-meta.md §5)
- interior_gaps: an empty area wider than 2 tiles inside the base is deployable `[H]`
- rate_limit: null (no troops-per-second or per-tick figure found)
- squads: one tap deploys the whole formation `[H]`
- siege: one Siege Machine per battle; siege / Clan Castle choice can be changed until deployed `[H]`
- clan_castle_exit_order: lowest housing first, then internal id, then lowest level `[H]`
- army_size: 352 troop housing (4 camps × 88) + Clan Castle 60 at TH19 `[H]` (FW Army Camp, VH)

### Battle, stars, percentage
- scout: 30 s; battle starts at first deployment (or when the 30 s run out in Ranked / Legend / war) `[H]`
- length: 3 minutes `[H]` (FW Multiplayer Battles; no separate Ranked figure found)
- percentage: buildings destroyed ÷ buildings total, rounded up to a whole percent `[H]`
- not_counted: walls, traps, Hero Banners, defending heroes, Clan Castle troops `[H]`
- stars: 50 % → 1; Town Hall destroyed → 1; 100 % → 1 `[H]`
- rounding_side_effect: with more than 100 buildings, > 99 % already shows 100 % `[H]`
- end_conditions: timer; "End Battle" once ≥ 1 star; surrender; "all units dead and nothing left to deploy" is not stated on the page `null`
- heroes_on_defence: need not be killed for 3 stars `[H]`

### Hero abilities (common rules only)
- uses: once per battle per hero; activation also restores some hp (amount steps every 5 hero levels) `[H]` (FW Barbarian King)
- auto: setting "Automatically use Hero Abilities on KO" fires the ability at the moment the hero would be knocked out `[H]`
- end_of_battle: an unused ability is auto-activated after the battle (affects recovery only) `[H]`
- knocked_out: timed ability clocks keep running while knocked out; Recall pauses active equipment timers `[H]`
- spells_on_heroes: Rage and Haste at 50 %; Healer rate has its own column; Recall counts a hero as 25 housing `[H]`

## 5. Not found / conflicts

1. Distance metric for target choice (straight line vs path) and the exact walk-around-versus-break-wall rule: no current page states it; only a 2013-era user guide (`[L]`).
2. How attack range is measured (edge / hitbox / centre) and where flying troops stop: not stated; hitbox reading is `[M]`.
3. Wiki lists +0.5 tile range for all flying troops versus GD (section 0); cause unknown.
4. Deployment speed (troops per second, per tick, hold-to-deploy rate): not found.
5. Squad formation geometry and per-member delays: only "one spot" for Balloon Squad and "less than a second" for Golem Witch.
6. Sky Wagon: first-barrel delay, barrel flight time, how it picks among defences (assumed nearest), troop scatter on landing: not found.
7. Ice Hound: death-freeze radius and slow percentage; Ice Pup slow percentage: not found.
8. Totem: stun duration not found; housing count 20 (page) vs 1 (Aug 2026 fix note).
9. Poison: ramp curve and hero damage factor not found.
10. Super Valkyrie: death-rage duration and splash radius not found. Lava Hound death radius 3.5 comes only from a history line.
11. Super Bowler: no statement of damage reduction per bounce (assumed none).
12. Freeze, Overgrowth, Invisibility: self-stacking rules not stated.
13. Inferno Dragon initial dps at L10–13: FW 86/88/90/92 vs GD 87/89/91/93 (GD consistent with FW's own later stages).
14. Wall Breaker minimum wall run: 3 connected (Wall Breaker page) vs 2 (Wall page). Range 1 (FW) vs 0.5 (GD). Super Valkyrie range 0.6 (FW) vs 0.5 (GD).
15. Yetimites and traps: history says they no longer trigger traps; strategy text says Spring Traps remove them.
16. Apprentice Warden / Life Gem on sieges: page text contradicts itself; Apr 2026 patch notes say sieges are immune.
17. FW Minion trivia "7.8 tile/s under max Haste" equals (32 + 30)/8, i.e. the half boost that applies to Goblins, not Minions; treat as a wiki slip `[L]`.
18. Healer: flight altitude and any defence-side targeting priority not found; GD `healer_weight` meaning unknown.
19. Battle end when all units are dead, and a Ranked-specific timer: not stated on the pages read.
