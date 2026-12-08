# TH19 Ranked / Legend League defence briefing (as of 8 Dec 2026)

## 0. How to read this

**Confidence tags:** `[H]` verified in primary data I read directly; `[M]` two or more independent secondary sources agree, or one good source plus game data; `[L]` single secondary source, stale source, or my inference.

**What was read directly and what was not.** The page-fetch tool failed for every site, and support.supercell.com and goofygoblins.gg stayed unreachable by any route. Three sources were read directly and carry almost all the numbers:

| Tag | Source | What it is | Freshness |
|---|---|---|---|
| **GD** | https://github.com/ClashKingInc/ClashKingAssets (`assets/static_data/*.json`) | Game-file-derived static data: building sizes, ranges, trap/spell radii, hero equipment, squads, battle modifiers | commit 2026-11-23 (post-TH19) |
| **LL** | https://github.com/kebas3/companion-meta (`meta-v2.json`, `meta-v2-th19.json`, `meta-v2-th18.json`) | Army usage summed from official-API battle logs of Legend League I players and a per-TH player panel | commit 2026-12-08 02:17 UTC, 7-day window (1–8 Dec) |
| **FW** | https://clashofclans.fandom.com (wikitext pulled through the MediaWiki API) | Community wiki pages for Ranked Battles, Legend League Tournaments, each defence, Guardians, spells, walls, layouts | Ranked Battles page revised 17 Nov 2026; TH19 pages are post-release |

Everything attributed to Supercell support, Goofy Goblins, Blueprint CoC, cocbasedrop and other guide sites was read only through **search-engine summaries**, so it is capped at `[M]`. Fandom is a community wiki: where it disagrees with GD I say so.

Local copies (reusable for the scorer):
- `dl/ClashKingAssets/assets/static_data/` (buildings.json, traps.json, spells.json, guardians.json, abilities.json, troops.json, battle_modifiers.json)
- `dl/companion-meta/`
- `wiki2/` and `wiki/` (Fandom wikitext, one file per page)

Units in GD are 1/100 tile (range 1000 = 10 tiles). Many SEO base/guide sites returned by search (cocbasedrop, 1337wiki, clashvault, cocwarbase, handmadelytics, fbasd…) look auto-generated; where LL data contradicts them I say so.

---

## 1. How Ranked / Legend League works now

**Structure**
- Trophies come only from Ranked Battles since Oct 2025; Legend League was split into **Legend I / II / III** in the April 2026 update (migration week from 20 Apr; top 12,500 → Legend I, next 50,000 → Legend II, rest → Legend III). `[M]` (Supercell blog via search: https://supercell.com/en/games/clashofclans/blog/news/big-changes-are-coming-to-ranked-this-april/ ; https://gamingonphone.com/news/clash-of-clans-all-the-ranked-mode-changes-coming-this-april-2026-explained/)
- **Legend I:** tournament of daily League Days (24 h, starting 05:00 GMT), **8 attacks and up to 8 defences per day, from 8 different attackers**. You can be attacked while online. Below rank 10,000 at week end → demoted. Missed defences are filled in at your average loss. `[H]` (FW: /wiki/Legend_League_Tournaments, rev. 24 Jul 2026)
- **Weekly leagues:** groups of 100; attacks = defences per week: Legend II 30, Legend III 24, Electro 18, Dragon 14, Titan 12, down to 6 at the bottom. No "Next" button. `[H]` (FW: /wiki/Ranked_Battles, rev. 17 Nov 2026)

**Scoring an attack (40 trophies at stake)** `[H]` (FW Ranked Battles; agrees with Supercell support via search: https://support.supercell.com/clash-of-clans/en/articles/trophy-matchmaking-and-calculation-in-multiplayer-2.html)

| Result | Attacker earns | Detail |
|---|---|---|
| 3 stars | 40 | flat |
| 2 stars | 16–32 | 16 at 50 %, +1 per 3 % (32 at 98 %) |
| 1 star | 5–15 | 5 at 1 %, +1 per 9 % (15 at 91 %) |
| 0 stars | 0–4 | 1 per 10 %, nothing at ≤ 9 % |

- **Weekly leagues (Legend II/III and below): the defender *gains* `40 − attacker's trophies`, and the full 40 on a zero-star.** `[H]` (FW Ranked Battles)
- **Legend I: the defender *loses* what the attacker earns**, nothing on a zero-star. `[H]` (FW Legend League Tournaments)
- Tie-breaks in order: highest average destruction per attack, lowest average destruction per defence, shortest average attack duration. `[H]` (FW Ranked Battles)
- Battle timer: 3 minutes is stated for Multiplayer Battles (FW); the Ranked page gives no different figure, so 3:00 is `[M]`.

**League battle modifiers** — `[H]`: GD `battle_modifiers.json` and the FW Ranked Battles table agree. (FW's Legend League Tournaments page still shows the older 20 % figure; it predates the 16 Nov change.)

| Tier | Defending building damage | Defending hero dmg & HP | Guardian dmg & HP | Attacking hero dmg & HP |
|---|---|---|---|---|
| Legend I | +25 % | +25 % | +25 % | −20 % |
| Legend II | +20 % | +20 % | +15 % | −15 % |
| Legend III | +15 % | +15 % | +10 % | −10 % |
| eSports "Hard Mode" (not ladder) | +30 % | +30 % | +25 % | −25 %, equipment −3/−6 levels |

The modifier does **not** affect: death damage, knockback, Builder's Hut repair, Spell Tower spell strength/radius/duration, the Monolith's percentage damage, defending Clan Castle troops, or trap damage (Tornado Trap excepted). Fixed-damage attacker abilities such as Giant Arrow and Seeking Shield are not reduced by the hero penalty. `[H]` (FW Ranked Battles)

**Layout locking, CC, heroes** `[H]` (FW Ranked Battles and Legend League Tournaments) unless tagged
- The Ranked layout can be any saved home or war layout, with defensive Clan Castle troops chosen for it.
- **Weekly leagues:** the layout is snapshotted for the week; changes take effect from the next weekly season. **Legend I:** changes take effect from the next League Day, and a newly modified layout is on cooldown (as in Friendly Challenges) and cannot be selected for the next day.
- The snapshot behaves like a war base: **traps are always armed, heroes always defend (even while upgrading), and upgrading defences stay active at their current level.**
- Guardians defend in Ranked (they do not in ordinary Multiplayer Battles) and are not treated as heroes, so they get the full defensive Rage Spell Tower effect. (FW Guardian pages)
- Defending heroes patrol around **Hero Banners**: 2×2, up to 4, untargetable, no hitpoints, and they do block troop deployment. Minion Prince and Dragon Duke fly on defence; the Warden defends in ground mode. (FW /wiki/Hero_Banner)
- Temporary/event troops and spells cannot be used in Ranked.
- Defensive CC capacity at CC level 15 (TH19): 60 housing (up from 55). `[L]`

**What changes versus war**
1. **Percentage is linear money.** Every 3 % on a two-star is one trophy; a 3-star is worth only ~8 more than a 98 % two-star but 24 more than a 50 % two-star. `[H]`
2. **Keeping the Town Hall alive caps the attacker at 15.** A 90 % one-star costs you ~14–15; a 60 % two-star costs ~19. TH survival is worth more than ~30 % of destruction. `[H, derived from the table]`
3. **The realistic outcome is a high-percent two-star.** LL data, TH19 attackers vs TH19-or-higher defenders, last 7 days: 3-star rate ≈ 25–37 % by army, overall ≈ 30 %; average ≈ 2.2 stars and ≈ 87 % destruction (so the average two-star costs ≈ 28 trophies; roughly 54 % two-stars / 11 % one-stars / 33 % triples, my decomposition). `[H]` for the rates, `[L]` for the decomposition.
4. With 97 buildings at max TH19 (GD count, see §3), **one building ≈ 1.03 %**, i.e. three surviving buildings ≈ one trophy. `[H]` count, assuming all placed buildings count equally (walls do not).
5. You face up to 8 different attackers a day against one fixed layout, with no scouting-time limit known; layouts can be rotated daily in Legend I.

---

## 2. What people actually attack with (Legend League I, 1–8 Dec 2026)

Source: LL `meta-v2.json` — 550,560 battles from 11,285 Legend I players' logs; and `meta-v2-th19.json` — 465,171 attacks by TH19 players (372,748 confirmed TH19-vs-TH19). `[H]`

Caveat found 8 Dec 2026: the source counts battle-log entries of type `legend`, `homeVillage` and `ranked` together (`dist/job.mjs`: `LEGEND_TYPES`, `TOWN_HALL_TYPES`) and publishes no split, so these are not purely Legend I tournament battles. Battle counts suggest the bulk are; see `docs/SIMULATOR.md`, "What the real figures cover".

| Army family (main troops) | Share (Legend I) | 3★ rate | TH19 vs TH19+ 3★ | Avg destr. |
|---|---|---|---|---|
| **Super Bowler smash** (5 Super Bowlers, 5 Healers, Ice Golems, Apprentice Warden, Super Wall Breakers) | 24.5 % (29.0 % of TH19 attacks) | 29.7 % | 25.5 % | 87 % |
| **Balloon Squad LaLo** (16 Balloon Squads = 64 Balloons, Ice Hound, 3 Inferno Dragons) | 21.1 % (25.3 %) | 39.5 % | 36.9 % | 90 % |
| **Dragon + Dragon Rider** ("Hydra"; 8 Dragons, 5 Dragon Riders, often Ice Hound / Rocket Balloons) | 12.9 % (+1.6 % Dragons Squad) | 31.6 % | 25.2 % | 83–86 % |
| **Thrower** (9–10 Throwers, 5 Healers, 2–3 Ruin Witches) | 9.5 % | 42.3 % | 34.3 % | 87–89 % |
| **Electro Dragon spam** | 8.1 % | 24.8 % | 24.2 % | 78–82 % |
| Barch Squad (looks like low-effort hits) | 5.6 % | 12.9 % | 12.8 % | 73 % |
| **Super Yeti smash** (7–8 Super Yetis, Apprentice Warden, Ruin Witches/Druids) | 4.9 % | 40.0 % | 30.5 % | 88 % |
| Rocket Balloon + Super Minion + Furnace + Healers | 3.2 % | 25.8 % | 24.4 % | 91 % |

Cross-check: goofygoblins.gg/meta (top-1,000 players, 30 Nov–6 Dec, 55,565 attacks) also has Balloon Squad + Inferno Dragon + Ice Hound as the most-played comp at ≈ 28–29 %. `[M]`

**Headline facts**
- Air ≈ 44 % of attacks (LaLo + dragons + E-drags); Healer-backed ground ≈ 42 %. `[H]`
- **Squads matter; the Heroic Spell does not (yet).** Balloon Squad is in ≈ 27 % of TH19 attacks. The Heroic Spell and the P.E.K.K.A Titan Squad appear in **no** listed army (< 5 % everywhere). This contradicts cocbasedrop's "three strongest TH19 attacks all use the Heroic Spell" article. `[H]`
- **Root Riders are ≈ 0.6 % of TH19 attacks** — anti-Root-Rider design is no longer a priority. `[H]`
- TH18 panel (smaller, mixed leagues; 25,803 attacks): Thrower 22.6 %, Electro Dragon 21.6 %, Dragon 15.4 %, Dragon + Dragon Rider 11.8 %; overall 3★ ≈ 50 %. `[H]`

**Spells carried (approximate share of TH19 attacks; the source only lists a spell when ≥ 5 % of an army type brings it)** `[H]`: Totem 67 %, Freeze 64 %, Rage 44 %, Poison 41 %, Earthquake 41 %, Invisibility 34 %, Revive 33 %, Overgrowth 26 %, Ice Block 19 %, Haste 8 %. Lightning 3 %.

**Siege machines** `[H]`: Sky Wagon 53 %, Troop Launcher 27 %, none 8 %, Flame Flinger / Log Launcher / Siege Barracks 4 % each. Sky Wagon is a flying, spell-immune siege that moves and targets on its own and launches a limited number of barrels (Minions, a Balloon, a Baby Dragon and one Clan Castle troop each), then self-destructs and drops the rest of the Clan Castle `[H]` (FW /wiki/Sky_Wagon).

**Heroes and equipment** (Legend I) `[H]`
- Line-up is almost always four of Grand Warden, Dragon Duke, Archer Queen, Minion Prince (air) or Barbarian King (ground). Royal Champion is rare.
- Grand Warden: Eternal Tome in nearly every army. Second slot: Life Gem (LaLo 87 %), **Heroic Torch (98 % of Super Bowler, ~80–87 % of Super Yeti)**, Healing Tome (dragons), Rage Gem (Throwers). Fireball is now niche (99 % of the Rocket Balloon army, ≈ 11 % of LaLo, 20–42 % of E-drag/Barch).
- Archer Queen: Giant Arrow + Action Figure dominant for air; Magic Mirror + Action Figure for Throwers/Yetis; Monolith Arrow for Super Bowlers.
- Dragon Duke: mixes of Rocket Backpack, Electro Fangs, Revenge Deck, Fire Heart, Stun Blaster.
- Minion Prince: Dark Orb + Dark Crown or Meteor Staff. Barbarian King: Spiky Ball + Snake Bracelet, or Earthquake Boots (88–93 % of Super Yeti).

**Per-army detail and what should make each harder.** The compositions are `[H]`. The "harder" bullets are **my inferences from mechanics unless a source is cited** — treat as hypotheses to validate, `[L]`.

1. **Balloon Squad LaLo** — spells Freeze ×3, Totem ×2, Earthquake ×3, Poison, Overgrowth; CC Ice Hound + Haste ×3; Sky Wagon.
   - Balloon Squad (4 Balloons for 16 housing instead of 20) gets 15–20 % trap-damage reduction at squad level 2–3 `[H]`, so Air Bombs / Seeking Air Mines are worth less than before.
   - Why three Earthquakes: each max Earthquake does 29 % of a building's max HP in r 4.7, with repeats at 1/3 and 1/5, so three remove ≈ 44.5 % of every building in the circle `[H]` (FW /wiki/Earthquake_Spell). FW's Longshot page says max Fireball + triple Earthquake + Giant Arrow is a common way to delete the Town Hall from outside the Longshot's trigger range `[M]`. My arithmetic on a TH19 hall (11,200 HP): 4,981 + 4,100 + 1,500 = 10,581, i.e. 94 % — a few hero shots finish it. Only ≈ 11 % of LaLo armies carry Fireball, so for most of them the quakes are probably spent on a defence cluster instead; that part is a hypothesis.
   - **Spiky Tower hard-counters Inferno Dragons** (present in ≈ 90 % of these armies) because it retaliates per hit with no rate limit `[H]` (FW /wiki/Spiky_Tower).
   - Harder: no two Air Defences inside one Earthquake (r 4.7) or one Freeze (r 3.5); Air Defences and Sweepers not collinear in a 2-tile-wide line from the edge (Giant Arrow); air-targeting splash (Firecracker, Super Wizard Tower, Multi-Archer, Giga Bomb, Air Bombs) spread so one Freeze/Totem/Overgrowth covers at most one; Sweepers pointed across the most likely Balloon approach rather than at each other; Town Hall more than 6 tiles (Fireball) from the nearest outer defence the Warden would target, and not sharing an r 4.7 circle with other high-value buildings.
2. **Super Bowler smash** — Rage ×2, Invisibility ×3, Totem ×2, Freeze, Revive; Troop Launcher or Sky Wagon.
   - Warden's Heroic Torch makes the pack walk through walls for 26.5 s inside a 9-tile aura `[H]`; walls slow the opening only.
   - Harder: Air Defence + Seeking Air Mine coverage on the Healer line (5 Healers in ~90 % of these armies; mines only fire at air units ≥ 5 housing `[M]`); avoid 3-deep straight rows of buildings (bounce value); Spiky Towers and single-target damage on the core approach; distance between high-value clusters larger than a Rage (r 5).
3. **Dragons / Hydra / E-drag** — Totem ×3, Freeze ×2, Rage, Revive; Sky Wagon.
   - Harder: same Air Defence spacing rules; loose building spacing against chain lightning (cocwarbase: E-drags "suit tightly packed buildings") `[L]`; outer trash ring wide enough to cost time (E-drag avg destruction is only ≈ 78–82 %, i.e. many time/funnel failures).
4. **Thrower** — Totem ×3, Revive ×2, Freeze ×2, Poison; Troop/Log Launcher.
   - Thrower range is 6 tiles `[H]`; key defences should be > 6 tiles from any tile Throwers can stand on (Goofy Goblins reachability rule, §4).
   - Harder: Healer coverage as above; Longshot/Monolith/X-Bow outranging them; compartments that force re-targeting.
5. **Super Yeti smash** — Revive ×3, Freeze, Totem; King with Earthquake Boots (r 8, destroys walls `[H]`), Warden Heroic Torch.
   - Harder: Spiky Tower (max-HP-based retaliation) and Monolith on the entry; don't rely on walls.

---

## 3. Mechanics of defensive pieces (placement-relevant)

All sizes/ranges/HP below are `[H]` from GD unless tagged. "hitbox" is the game-file `BuildingW` field (see §5).

### 3.1 TH19 inventory (max, all merges done) `[H]`
47 defences: Air Defense ×5 (new 5th), Air Sweeper ×2, Mortar ×4, Wizard Tower ×2, Hidden Tesla ×5, X-Bow ×4, Inferno Tower ×3, Bomb Tower ×2, Spell Tower ×2, Monolith ×1, Multi-Archer Tower ×3, Ricochet Cannon ×3, Multi-Gear Tower ×1, Firespitter ×2, Revenge Tower ×1, Super Wizard Tower ×2, **Spiky Tower ×2, Firecracker Tower ×2**, Crafting Station (crafted defence) ×1. No Cannons, Archer Towers, Scattershots or Eagle Artillery remain.
Plus Town Hall, Clan Castle, **Guardian Shrine**, 5 Builder's Huts (armed), 16 army buildings, 26 resource buildings → **97 buildings, 832 footprint tiles of 1,936 (44×44)**, **350 walls** (+25).
Traps: Bomb ×8, Spring Trap ×10 (+1), Air Bomb ×8, Giant Bomb ×8, Seeking Air Mine ×9, Skeleton Trap ×4, Tornado Trap ×1, Giga Bomb ×1.
(goofygoblins.gg also counts "47 defenses" on its TH19 base page — consistent.)

### 3.2 New at TH19
**Spiky Tower** — 3×3, hitbox 2, HP 5,959 / 6,363, Dark Elixir, 2 per base, flagged air + ground, **attack_range = 0** `[H]`.
All bullets below are `[H]` from FW /wiki/Spiky_Tower unless tagged.
- Never attacks first. **Every hit it takes sends a spike back at the attacker for 6 % (L1) / 9 % (L2) of the attacker's maximum hitpoints**, with no limit on how fast it retaliates. It is therefore strongest against fast attackers (Inferno Dragon) and high-HP units (Barbarian King, Golems, Yetis).
- The 11-tile "trigger range" is only when the weapon pops up and animates; it does no damage at range.
- It retaliates while frozen and against invisible units. It retaliates against indirect splash (Super Bowler bounces, Super Dragon) but **not** against chain damage (Electro Dragon, Super Wizard), aura damage (Electro Titan, Electro Boots) or burn-over-time.
- A hit that destroys it outright is not retaliated; Fireball, Earthquake, Spiky Ball and Earthquake Boots remove it for free. So keep it out of Fireball/Earthquake value with other targets.
- FW's own advice: keep a splash or multi-target defence (multi Inferno, Firecracker) in range of it. Guide-site advice: on the path heroes/tanks must take to the core rather than on the edge `[L]`.

**Firecracker Tower** — merge of Archer Tower L21 + Scattershot L7 (irreversible), 3×3, hitbox 2, HP 6,500 / 6,700, DPS 270 / 280, one rocket per ~1.8 s, **range 10, no minimum range**, air + ground `[H]` (GD).
- Splash geometry `[H]` (FW /wiki/Firecracker_Tower): damage goes to the target and to units **behind it in a 90° cone**; units beside or in front of the target are unharmed. Two fall-off zones: full damage at the target dropping to minimum 1 tile behind, and a second zone 1–5 tiles behind the impact. (This reconciles the "5-tile cone" and "90° cone" descriptions: both are right.)
- Out-ranged by Flame Flingers and Rocket Spear (≈ 10+), so FW advises covering it with Mortar, X-Bow or Monolith.
- Guide-site advice: one ring back from the edge; the two on different sides; covering funnels/queues; near a Rage Spell Tower `[L]`.

**Guardian Shrine** — 3×3, **hitbox 3 (fully blocks)**, free and instant `[H]`. **HP conflict: GD says 6,200, FW says 2,000** — unresolved; treat it as easy to destroy until checked in game. Houses the Guardian, which no longer stands on the Town Hall; one of three Guardians is selected.

| Guardian | Attack range | Max HP / DPS (GD) | Trigger / patrol (FW) | Notes |
|---|---|---|---|---|
| Longshot | 11 | 11,000 / 450 (L5) | trigger 19, patrol 17 | ranged splash r 1, air + ground; death damage r 3.5 |
| Smasher | 1.25 (melee) | 21,000 / 950 (L10 at TH19) | trigger 14, search 12 | splash r 2.5, hits air; **+60 % damage and speed once the Town Hall is destroyed, lasting until he dies**; drops a defensive Rage Spell on death |
| Logger (Apr 2026) | 7 | 12,000 / 350 (L5) | trigger 15, patrol 14 | piercing logs roll 7–8 tiles, 1-tile pushback |

- Legend I adds +25 % to Guardian damage and HP `[H]`.
- **The Smasher's rage is tied to the Town Hall, not the Shrine.** FW's advice: place the Shrine away from the Town Hall and let it fall so the Smasher fights away from the crossfire. FW's Longshot advice is the opposite style: Town Hall in the core with Invisibility/Rage Spell Towers so she is active when the army arrives. `[H]` that the wiki says this; effectiveness untested.
- Guardian pick rates at TH19: **not found.** Only stale data (119 Legend II logs, Apr–May 2026: Longshot 78 %) `[L]`.

**Town Hall 19** — 4×4, hitbox 3, HP 11,200, **no weapon** (removed at TH18) `[H]`. Instead a selectable "Hall" releases troops (your lab level) when an enemy comes within **13 tiles**, like a Clan Castle, and is not triggered by units that do not trigger a Clan Castle (e.g. Skeletons) `[H]` (GD + FW):
- Barbarian Hall (default): 15 Barbarians — **triggers on ground units only**.
- Archer Hall (needs Archer L15): 15 Archers — air + ground trigger.
- Wizard Hall (needs Wizard L15): 4 Wizards — air + ground trigger.

### 3.3 TH18 and other key pieces `[H]`

| Defence | Range (tiles) | Notes |
|---|---|---|
| Revenge Tower (TH18) | 11 | inactive at the start; stage 1 after 5 buildings are destroyed, stage 2 after 25, stage 3 after 50 (FW `[H]`); later stages reach ≈ 13–15 tiles through bounces; HP 6,200. Late-fight piece: put it where it dies last |
| Super Wizard Tower (TH18, ×2) | 8 | first strike chains to up to 15 units; air + ground; HP 6,300 |
| Monolith | 11 | HP 5,959 |
| Multi-Gear Tower | 12 (long range) / 8 (fast attack) | DPS 430 / 770 |
| Multi-Archer Tower | 10 | |
| Ricochet Cannon | 9 | ground only |
| Firespitter (×2) | 16 | **150° cone, fixed facing in 90° steps** |
| Inferno Tower | 9 single / 10 multi | 2×2 |
| X-Bow | 14 ground / 11.5 air + ground | |
| Air Defense | 10 | HP 2,150 |
| Air Sweeper | 1–15 | **facing in 45° steps (8 directions)**; cone 105° in GD, but FW says "90-degree arc" (and "120-degree" elsewhere) — use 105° and treat ± as uncertain; HP 1,050 |
| Mortar | 4–11 | |
| Wizard Tower / Hidden Tesla / Builder's Hut | 7 | Tesla 2×2 |
| Bomb Tower | 6 | |
| Spell Tower (×2, 2×2) | Rage / Poison: trigger 9, effect r 5. Invisibility: trigger 4.5, effect r 4.5. Earthquake: trigger 9, effect r 4.7 (ground) | |
| Clan Castle | trigger 13 | HP 6,200 |

Hidden Teslas pop up at a 6-tile trigger radius or at 51 % destruction (FW) `[H]`.

Crafted defences this phase (Season 4), one occupies the Crafting Station `[H]` (FW pages):
- **Hot Candle**: range 10.5, 0.5 s, air + ground, hits up to 6 targets, dropping to 4 then 3 as it melts (after about 1 and 1.5 minutes at low module level).
- **Hero Hunter**: range 9.5, 0.6 s, single target, double damage to heroes, slows and poisons.
- **Cake-A-Pult**: range 3–12, 3 s, splash r 2.5, leaves a delayed bomb (r 2.5, 3 s).
Which one Legend players pick: not found.

### 3.4 Traps `[H]`

| Trap | Size | Trigger r | Damage r | Notes |
|---|---|---|---|---|
| Bomb | 1×1 | 1.5 | 3 | ground |
| Spring Trap | 1×1 | 1 | – | flings units up to its housing capacity; a bigger unit is stunned and damaged instead (half damage to heroes, pets, sieges) (FW); capacity number not extracted |
| Giant Bomb | 2×2 | 2 | n/a in data | ground |
| Air Bomb | 1×1 | 4 | 3 | air |
| Seeking Air Mine | 1×1 | 4 | single target | 3,350 dmg (L8); ignores air units < 5 housing (FW `[H]`) — it does target Balloons, Healers, heroes, sieges |
| Skeleton Trap | 1×1 | 5 | – | ground or air mode |
| Tornado Trap | 1×1 | 3 | 3 | air + ground, only 1 |
| Giga Bomb | 2×2 | 3.5 | 4.5 | air + ground, 1,400 dmg (L4), knockback, only 1; **visible to attackers**; needs 18 housing space inside its trigger radius to go off (FW `[H]`) |

---

## 4. Base-design principles and numbers for scoring rules

### 4.1 Verified radii (the hard numbers) `[H]` (GD)

| Effect | Radius (tiles) | Diameter |
|---|---|---|
| Lightning | 2.0 | 4 |
| Freeze | 3.5 | 7 |
| Jump | 3.5 | 7 |
| Invisibility | 4.0 | 8 |
| Poison | 4.0 | 8 |
| Earthquake (L5+) | 4.7 (3.5 at L1) | 9.4 |
| Rage / Heal / Recall / Ice Block | 5.0 | 10 |
| Haste (L7+) | 5.0 (4.0 below) | 10 |
| **Totem** | 5.0 | 10 |
| **Heroic Spell** | 5.0 | 10 |
| Overgrowth | 6.0 | 12 |
| Angry Spell (dark, new; unused in Legend) | 6.0 | 12 |
| Revive | 8.0 trigger radius; revives the closest downed hero in range (FW `[H]`) | 16 |
| Fireball (Warden) | 6.0 damage radius, 4,100 dmg at max; **aims at the defence closest to the Warden**, whatever the distance (FW `[H]`) | 12 |
| Giant Arrow (Queen) | line across the whole map along the Queen-to-her-target direction, projectile radius 1.0 (2 tiles wide), 1,500 dmg, **double to Air Defenses**, not boosted by Rage (FW `[H]`) | – |
| Earthquake Boots (King) | 8.0, destroys walls | 16 |
| Stun Blaster (Duke) | 8.0, 7.5 s stun | 16 |
| Flame Blower (Duke) | 12-tile, 60° cone | – |
| Electro Boots (RC) | 4.5 aura | 9 |
| Eternal Tome / Heroic Torch / Life Gem / Rage Gem aura | 9.0 (Life/Rage Gem capped at 260 housing) | 18 |
| Fire Heart death burst | 4.0, 3,000 dmg | 8 |

Attacker reach `[H]`: Thrower 6, Archer Queen 5, Apprentice Warden 5, Grand Warden 7, Minion Prince 4.5, Super Bowler 3 (plus bounce), Dragon Rider / Inferno Dragon / Super Minion 3.5, Sky Wagon 5.5, Flame Flinger ≈ 10, RC Rocket Spear ≈ 10.

**Generic "spell value" rule (derived).** Two buildings can share one circular effect of radius *r* if their nearest edges are ≤ 2*r* apart (edge-touch test) or their centres are ≤ 2*r* apart (centre test). The Goblin Family guide states the edge-touch test for Fireball ("hits any defence with at least one tile touching the blast radius") `[L]`; which test each spell uses is **not verified**, so make it a parameter. For three or more buildings use the minimum enclosing circle.

Suggested scoring rules (derived from the above; weights are yours to tune) `[L]`:
- **Freeze value:** count of high-value defences coverable by one r 3.5 circle. Target ≤ 1 for {Air Defense, Firecracker, Monolith, Inferno, Super Wizard Tower, Multi-Archer, Revenge Tower}. Freeze is in 64 % of attacks.
- **Totem / Rage / Heroic value:** same with r 5 (Totem is in 67 % of attacks; it stuns and re-targets defences in its landing zone).
- **Overgrowth value:** r 6 (26 % of attacks) — penalise 3+ key defences in one circle.
- **Earthquake value:** r 4.7; three quakes take ≈ 44.5 % off every building inside (walls: four quakes destroy any). Penalise the Town Hall, Air Defences, Sweepers and Spiky Towers sharing one circle.
- **Fireball value:** r 6, centred on the outer defence nearest the Warden's entry; a max Fireball one-shots anything ≤ 4,100 HP: Air Defense (2,150), Air Sweeper (1,050), Hidden Tesla (1,950), Mortar (2,550), Wizard Tower (3,300), Bomb Tower (3,050), Spell Tower (3,200), Builder's Hut (2,200). Lower weight now — Fireball is niche in Legend I.
- **Giant Arrow value:** max number of {Air Defense, Air Sweeper} whose footprints intersect any straight 2-tile-wide corridor entering from the edge. One arrow kills a Sweeper (1,050 HP) and, with double damage (3,000), an Air Defense (2,150 HP).
- **Invisibility Spell Tower:** only covers r 4.5 and only triggers at 4.5 — it must sit within 4.5 tiles of what it protects.
- **Reachability:** for each key defence, minimum distance from any tile a ground troop can stand on outside its compartment; want > 6 (Thrower) and > 5 (Queen). Goofy Goblins' check: count the L-shaped offset (x, y) from the building's nearest edge tile to the troop tile; out of reach if x² + y² > range² (e.g. 5² + 4² = 41 > 36) `[M]` (https://goofygoblins.gg/guides/base-building, https://clashgoblin.com/guides/base-building via search).
- **Healer denial:** Air Defense (r 10) coverage and Seeking Air Mine (trigger 4) presence along the outer 6–10 tiles of each side, since ~90 % of ground armies bring 5 Healers.
- **Hall trigger:** Town Hall's 13-tile troop release; Barbarian Hall does nothing versus all-air armies (≈ 44 % of attacks).
- **Spiky Tower exposure:** reward Spiky Towers that sit on likely Inferno Dragon / hero / tank paths with a splash or multi-target defence in range, and that share no Fireball (r 6) or triple-Earthquake (r 4.7) circle with other key targets.
- **Guardian reach:** Longshot trigger 19 / range 11 and Smasher trigger 14 measured from the **Shrine**, not the Town Hall; Smasher's +60 % needs the Town Hall to fall first.
- **Revenge Tower depth:** it only reaches full power after 50 of 97 buildings are down, so score it by how late it is reached.
- **No interior drop zones:** flag any empty 3×3 area with no building, wall or Hero Banner in or adjacent to it (see §5).

### 4.2 What base builders say (thin, mostly without numbers)
- **Process** (Goofy Goblins / Goblin Family "Base Building School"): pick key defences → wall skeleton → reachability → dead zones → fill → pathing → traps/baits. Key defences at TH15/16 were TH, Eagle, Monolith, Scattershots, Infernos. Defences mostly on the outer layer with a few inside so defence-targeting troops are pulled around; the last ring should path such troops *around* the Town Hall. Spread Giant Arrow value along one axis; put Teslas where Rocket Spear value is high. `[M]` (single clan, two sites)
- **Dead zones**: walled, deliberately empty tiles used to separate key defences and bend pathing; any shape works `[M]` (same source).
- **Sweepers and Air Defences should not line up** for a single Giant Arrow `[M]` (skycoach + Goblin guide).
- **Traps** (generic guides): Seeking Air Mines between the edge and the nearest Air Defense on the Balloon path; Tornado/Skeleton traps in the core; cluster traps rather than scatter; don't fill every gap `[L]`.
- **Open layouts are current.** goofygoblins.gg's top TH19 base ("TH19 Longshot Core", week of 23 Nov) is described as **Town Hall 11 tiles off centre, 6 compartments, only 12 of 47 defences behind walls** `[M]` (one site, counted from the layout). Consistent with LL data: ≈ 44 % of attacks are air and a further ≈ 30 % of all attacks (Super Bowler and Super Yeti smashes) carry Heroic Torch, so walls stop few attackers.
- **Town Hall placement.** Public TH19 Legend base listings (clash-bases.com, Nov–Dec 2026) are heavily tagged **"corner TH"**, plus "box base", "island base", "symmetric" (https://clash-bases.com/th19-bases). No builder explanation or win-rate data was found. Other sites describe offset-compartment or central TH. **Sources disagree; no evidence which performs better at TH19** `[L]`.
- **Spell Tower settings.** Listing tags show "double rage", "double poison", "invis tower"; the only data is stale (77 % double Rage, Legend II, Apr–May 2026) `[L]`.
- **Multi-Gear Tower mode**: long range 61 % / fast attack 39 % in the same stale sample `[L]`.
- **Symmetric vs asymmetric**: both are published for TH19 Legend; one SEO site claims asymmetric suits Legend. No evidence `[L]`.

- **Generic wiki layout advice** (FW /wiki/Layouts and Building Strategy Guides; long-standing, not TH19-specific) `[M]`: Air Defences in a triangle or diamond for coverage, with Sweepers covering one or two sides and Air Defences the others; do not put two of the same splash defence adjacent (shared spell value and shared blind spot); Clan Castle central so it cannot be lured; Army Camps (4×4) outside as buffers because they push the no-deploy zone outward; double walls need a 1-tile gap or Wall Breaker splash opens both; Spring Traps in deliberate wall gaps; Hidden Teslas lose their surprise in corners (they reveal at 51 %).

### 4.3 Not found (do not invent rules from these)
Typical compartment sizes in tiles; Town Hall depth conventions; Giga Bomb / Tornado Trap placement conventions specific to TH19; sweeper-direction conventions from top builders; corner-building ("time fail") conventions and how often TH19 Legend attacks run out of time; moat/dead-zone widths; anti-Queen-charge specifics (Queen charges are not a headline Legend army now).

---

## 5. Movement / pathing facts

- **Diagonal walls leak.** "Troops and Heroes can walk through two walls that are diagonally to each other" `[H]` (FW /wiki/Walls).
- **Only a continuous orthogonally-connected wall line blocks ground troops.** Any gap makes the wall useless; buildings, decorations and obstacles do not plug a wall gap `[H]` (FW Walls).
- **Buildings obstruct but have walkable margins.** GD gives each building a footprint `width` and a smaller `hitbox_width` (game field `BuildingW`): most 3×3 buildings → 2; 2×2 → 1; 4×4 Town Hall / Hero Hall → 3; Army Camp 4×4 → 2. **Full-footprint blockers: Guardian Shrine (3), Laboratory (3), Workshop (4).** `[H]` for the values; **`[L]` for my reading** that the hitbox is the pathing-blocked area, leaving a 0.5-tile margin so two touching 3×3 buildings leave a 1-tile lane. One fan analysis independently describes "a 0.5-tile gap around most buildings". Troops route around the blocked part. Minimum passable gap width is otherwise **not verified**.
- **Wall Breakers** only target walls that fully or partly enclose buildings; they ignore empty compartments and wall spikes; splash can open adjacent layers unless there is a 1-tile gap between them `[H]` (FW Walls, Layouts).
- **Jump Spell** r 3.5, 20 s at L1 up to 100 s at L5 `[H]`; jumping troops do not open the wall for others `[M]`.
- **Earthquake**: four Earthquake Spells of any level destroy any walls in radius; on buildings repeats do 1, 1/3, 1/5, 1/7 of 29 % max HP, so quakes alone never destroy a building `[H]` (FW). Earthquake Boots destroy walls in r 8 `[H]`.
- **Walk-through-walls effects** `[H]`: Heroic Torch (9-tile aura around the Warden, 26.5 s at max; heroes get half the speed boost; sieges unaffected) and Heroic Spell (r 5, 9.75–12.75 s by level, ground units only, +speed and 34–40 % damage reduction; currently unused in Legend). Root Riders break walls on their path (rare now).
- **Deployment no-go zone** `[H]` (FW Walls, Hidden Tesla, Hero Banner): every structure, **walls and Hero Banners included**, blocks deployment on its own tiles plus a one-tile perimeter. **Traps, decorations, obstacles and Hidden Teslas do not.** So any empty 3×3 or larger area (ignoring traps and Teslas) inside the base is a drop zone; gaps of 2 tiles are safe. Whether the perimeter includes diagonals is implied by the "3×3" wording but not stated. Extra walls or Hero Banners can be used to close a drop zone or push the outer deploy line out.
- Map is 44×44 buildable tiles `[M]`; attackers can also deploy on the border outside the grid (width not found).

---

## 6. Could not verify (explicit gaps)
1. **Builder conventions with numbers at TH19**: compartment sizes, Town Hall depth, sweeper directions, corner buildings, Giga Bomb / Tornado / Seeking Air Mine spots, dead-zone widths. Nothing numeric from a credible builder was found.
2. **Defence results by base archetype** (corner vs offset vs central Town Hall, symmetric vs asymmetric, open vs walled). No data; sources disagree.
3. **Pick rates at TH19** for Guardians, crafted defences, Spell Tower settings, Multi-Gear mode, Hall type, and defensive Clan Castle fills. Only stale Apr–May 2026 Legend II figures exist.
4. **Guardian Shrine hitpoints**: 6,200 (GD) vs 2,000 (FW).
5. **Edge or centre test** for whether a spell or ability circle affects a building.
6. **Pathing blocked area of a building**: that `hitbox_width` is the blocked area, and the minimum gap a troop can pass, are my reading of the data.
7. **Deployment perimeter**: whether it includes diagonals, and the width of the outer deployable border.
8. **Ranked battle timer** (3:00 assumed from the Multiplayer page) and how often TH19 Legend attacks fail on time.
9. **Why most LaLo armies carry three Earthquakes** when only ≈ 11 % carry Fireball.
10. **Spiky Tower versus Inferno Dragon in numbers** (the wiki says it hard-counters them; no damage-per-second figure), and whether the 6 % / 9 % is scaled by the Legend building-damage modifier.
11. **Spring Trap capacity** at max level; defensive CC capacity 60 at TH19 (single source).
12. Supercell support pages and goofygoblins.gg were never read directly; claims from them rest on search summaries.

## 7. Source list
- Game data (read directly): https://github.com/ClashKingInc/ClashKingAssets
- Legend League I battle-log meta (read directly): https://github.com/kebas3/companion-meta
- Supercell (via search summaries): https://supercell.com/en/games/clashofclans/blog/release-notes/the-clash-of-titans-update-is-rolling-out/ ; https://support.supercell.com/clash-of-clans/en/articles/whats-new-cc-nov26.html ; https://support.supercell.com/clash-of-clans/en/articles/trophy-matchmaking-and-calculation-in-multiplayer-2.html ; https://support.supercell.com/clash-of-clans/en/articles/battle-vs-ranked-battle-whats-the-difference.html ; https://supercell.com/en/games/clashofclans/blog/news/big-changes-are-coming-to-ranked-this-april/ ; https://supercell.com/en/games/clashofclans/blog/news/balance-changes-4/
- Fandom wiki (wikitext read directly through the API): https://clashofclans.fandom.com/wiki/Ranked_Battles ; /wiki/Legend_League_Tournaments ; /wiki/Spiky_Tower ; /wiki/Firecracker_Tower ; /wiki/Guardian_Shrine ; /wiki/Longshot ; /wiki/Smasher ; /wiki/Logger ; /wiki/Hero_Banner ; /wiki/Town_Hall ; /wiki/Revenge_Tower ; /wiki/Hot_Candle ; /wiki/Hero_Hunter ; /wiki/Cake-A-Pult ; /wiki/Walls ; /wiki/Layouts ; /wiki/Hidden_Tesla ; /wiki/Giga_Bomb ; /wiki/Seeking_Air_Mine ; /wiki/Spring_Trap ; /wiki/Earthquake_Spell ; /wiki/Revive_Spell ; /wiki/Totem_Spell ; /wiki/Overgrowth_Spell ; /wiki/Fireball ; /wiki/Giant_Arrow ; /wiki/Heroic_Torch ; /wiki/Heroic_Spell ; /wiki/Sky_Wagon ; /wiki/Balloon_Squad ; /wiki/Multiplayer_Battles
- Goofy Goblins / Goblin Family: https://goofygoblins.gg/meta ; https://goofygoblins.gg/bases ; https://goofygoblins.gg/guides/base-building ; https://clashgoblin.com/guides/base-building ; https://goofygoblins.gg/tier-list/equipment
- Clash Champs: https://www.clashchamps.com/army-iq/ ; https://www.clashchamps.com/2026/11/16/town-hall-19-update-new-defenses-spiky-tower-firecracker-tower-more/
- Blueprint CoC (via search): https://blueprintcoc.com/blogs/new-clash-of-clans-update/th19-sneak-peek-2 ; https://blueprintcoc.com/blogs/town-hall-19/top-5-th19-army-links
- Ranked explainers: https://gamgem.com/clash-of-clans/ranked ; https://trophycoach.com/clash-of-clans/guides/trophy-pushing-legend-league-guide ; https://cocwiki.com/guides/ranked-battles ; https://www.clashvault.app/guides/defensive-base-building-principles
- TH19 pieces (low-trust guide sites): https://cocbasedrop.com/blog/spiky-tower-coc-how-it-works-how-to-beat-it-2026 ; https://cocbasedrop.com/blog/firecracker-tower-coc-merge-worth-it-th19-2026 ; https://cocbasedrop.com/blog/th19-town-hall-weapon-barbarian-archer-wizard-hall-coc-2026 ; https://gameboost.com/blog/guardian-shrine-clash-of-clans ; https://gameboost.com/blog/th19-spiky-tower-firecracker-tower
- Base listings: https://clash-bases.com/th19-bases ; https://clashbuilder.com/clash-of-clans/articles/best-th19-bases
- Stale Legend defence sample (Apr–May 2026): https://gamingonphone.com/news/clash-of-clans-legend-league-meta-best-bases-guardians-crafted-defenses-you-need-to-know-in-june-2026
