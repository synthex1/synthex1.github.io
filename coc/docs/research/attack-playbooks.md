# TH19 attack playbooks: Super Bowler smash, Throwers, Balloon Squad LaLo (as of 8 Dec 2026)

## 0. How to read this

**Tags.** `[H]` two independent sources agree, or game data/wiki mechanics state it directly. `[M]` one decent source (usually one pro write-up). `[L]` inference, or old / other-Town-Hall / search-summary-only material. Every claim carries a source key from the table; the key is the URL citation.

**What could be read.** This session's network allows only blueprintcoc.com, clashofclans.fandom.com, supercell.com, theclick.gg, coc.guide and GitHub. Reddit, YouTube, clashchamps.com, goofygoblins.gg, allclash.com, sportskeeda.com, gameboost.com, cocbasedrop.com and clasharmies.com were blocked by the proxy; clash.ninja's robots.txt disallows this agent, so it was not fetched. Blocked sites appear only as **search-engine summaries** (key `SS`, never above `[L]`). No video transcript was read. Blueprint's "pro tips" posts are text summaries of paid masterclass videos: they give order and intent, rarely tiles or seconds.

**TH19-specific vs analogue.** Only BP19-3, BP19-5, BP19-E and LL are TH19. Everything else is TH17–TH18 (same troops, sieges, Totem, Duke) or older LaLo material, flagged where used.

| Key | Source | Date |
|---|---|---|
| LL | https://github.com/kebas3/companion-meta `meta-v2-th19.json` (465,171 TH19 attacks from Legend I logs; army lists, hero equipment, pets, CC contents per variation) | fetched 8 Dec 2026 |
| BP19-5 | https://blueprintcoc.com/blogs/town-hall-19/top-5-th19-army-links | 2 Dec 2026 |
| BP19-3 | https://blueprintcoc.com/blogs/town-hall-19/top-3-th19-army-links | 4 Dec 2026 |
| BP19-E | https://blueprintcoc.com/blogs/town-hall-19/easiest-th19-attack-strategy (Queen Charge technique) | 4 Dec 2026 |
| BP18-3 | https://blueprintcoc.com/blogs/town-hall-18/top-3-th18-army-links | 23 Aug 2026 |
| BP18-5 | https://blueprintcoc.com/blogs/town-hall-18/top-5-th18-army-links | 20 Jul 2026 |
| BP18-4 | https://blueprintcoc.com/blogs/town-hall-18/top-4-th18-army-links | 30 Jul 2026 |
| BP17-5 | https://blueprintcoc.com/blogs/town-hall-17/top-5-th17-army-links | Nov 2026 |
| BP-RW | https://blueprintcoc.com/blogs/town-hall-18/best-th18-ruin-witch-army-links | Jun 2026 |
| BP-TSB | https://blueprintcoc.com/blogs/coc-attack-strategies/trottino-super-bowler-pro-tips (Trottino) | 7 Oct 2026 |
| BP-SQC | https://blueprintcoc.com/blogs/coc-attack-strategies/soham-queen-charge-super-bowlers-pro-tips (Soham) | 22 Jul 2026 |
| BP-SBM | https://blueprintcoc.com/blogs/coc-attack-strategies/th18-super-bowler-smash-master-class (Trottino) | 20 Jan 2026 |
| BP-TT | https://blueprintcoc.com/blogs/coc-attack-strategies/trottino-thrower-pro-tips (Trottino) | 28 Oct 2026 |
| BP-NT | https://blueprintcoc.com/blogs/coc-attack-strategies/ninj-backpack-throwers-pro-tips (Ninj) | 1 Oct 2026 |
| BP-TA | https://blueprintcoc.com/blogs/town-hall-18/best-thrower-armies | 17 Feb 2026 |
| BP-GA | https://blueprintcoc.com/blogs/coc-attack-strategies/ghost-rocket-backpack-giant-arrow-pro-tips (Ghost) | 5 Jun 2026 |
| BP-RB | https://blueprintcoc.com/blogs/clash-of-clans-guides/rocket-backpack-equipment-guide | 24 Apr 2026 |
| BP-BH | https://blueprintcoc.com/blogs/coc-attack-strategies/trottino-backpack-hydra-pro-tips (air army with the same opener) | Jun 2026 |
| BP-SW | https://blueprintcoc.com/blogs/new-clash-of-clans-update/logger-guardian-sky-wagon-update | May 2026 |
| BP-EQ | Blueprint equipment tests: https://blueprintcoc.com/blogs/coc-attack-strategies/best-grand-warden-equipment-combos , `/best-archer-queen-equipment-combos` , `/best-minion-prince-equipment-combos` , `/best-barbarian-king-equipment-combos` | 23 Nov – 8 Dec 2026 |
| BP-BL | https://blueprintcoc.com/blogs/town-hall-17/th-17-blizzard-lalo-attack-strategy (TH17 LaLo tips) | 20 Jun 2025 |
| BP-SB23 | https://blueprintcoc.com/blogs/coc-legend-league/unstoppable-super-bowler-smash-attack-strategy (TH15) | 27 Jun 2023 |
| REPO | Mechanics already verified in this repo: `docs/research/mechanics-attack-troops.md`, `mechanics-heroes.md`, `th19-meta.md` | Dec 2026 |
| FW | https://clashofclans.fandom.com/wiki/ + page name (Troop_Launcher, Sky_Wagon, Balloon_Squad, Totem_Spell, Rocket_Backpack, Giant_Arrow, Monolith_Arrow, Magic_Mirror, Recall_Spell, Eternal_Tome, Heroic_Torch, Dragon_Duke, Dark_Orb, Dark_Crown, Ice_Hound, Lava_Hound, Inferno_Dragon/Home_Village, Ruin_Witch, Super_Bowler, Thrower, Healer, Headhunter, Earthquake_Spell, Overgrowth_Spell, Freeze_Spell, Invisibility_Spell, Spirit_Fox, Angry_Jelly) | revisions May–Dec 2026 |
| FW-QCL | https://clashofclans.fandom.com/wiki/Attack_Strategies:Micah's_Queen_Charge_LaLo_Attack_Strategy (TH14, user-written) | May 2023 |
| SS | Search summaries only: gameboost.com/blog/thrower-coc ; cocbasedrop.com/blog/best-th19-attack-strategy-2026-war-cwl ; cocbasedrop.com/blog/super-bowler-guide-coc-2026-smash-armies ; cocbasedrop.com/blog/thrower-troop-guide-coc-2026-healers ; coc-bases.vercel.app/guides/lalo-attack-guide ; allclash.com/lavaloon-3-star-attacking-strategy-th9-th10-th11 ; clashchamps.com/army-iq | 2026, unverified |

**Three structural findings that apply before any step list**
1. The Legend "Super Bowler smash" list is a **Queen Charge, then Recall, then smash**. LL: the 3-Invisibility lists pair Queen Monolith Arrow + Action Figure + Angry Jelly with CC spells **Recall + Totem (+ Poison)**; Recall is in 46 % of this family's Clan Castles. BP19-5 describes exactly this army (Heroic Torch, Stun Blaster, Invisibility, Recall). `[H]` The Invisibilities are for the Queen, not the Bowler pack.
2. In LL, the Thrower lists that carry **3 Earthquakes have Queen Giant Arrow + Duke Rocket Backpack**, i.e. the same core snipe as LaLo (BP19-3 "Thrower Charge", BP17-5 #4). The Magic Mirror lists carry Ice Block/Totem/Revive and a Fire Heart + Revenge Deck Duke instead. `[H]` for the data; check which Duke equipment your simulated list has before deciding what the quakes hit.
3. No write-up deploys everything at once. All use **value first (hero charge or ability snipe), funnel second, main army third**; even the simplest Thrower spam drops King and Queen on both edges before the pack. `[H]` (BP19-5, BP19-3, BP18-3, BP18-5, BP18-4, BP-SQC, BP-NT)

---

## 1. Super Bowler smash (Queen Charge Super Bowlers, Troop Launcher)

List (LL top 3-Invis variation): 5 Super Bowlers, 5 Healers, 2 Ice Golems, 3 Super Wall Breakers, 3 Balloons, 3 Archers, 2 Valkyries, 2 Wizards, Baby Dragon, Headhunter, Apprentice Warden; 3 Rage, 3 Invisibility, 2 Freeze; Troop Launcher with Balloon + Super Valkyrie + Super Yeti; CC spells Recall + Totem + Poison. King Spiky Ball + Snake Bracelet (Frosty); Queen Monolith Arrow + Action Figure (Angry Jelly); Warden Eternal Tome + Heroic Torch (Poison Lizard); Duke Stun Blaster + Electro Fangs (Spirit Fox). `[H]` LL

### Entry choice
- Pick the Queen's entry by what she can **remove**, not by safety: Town Hall, defending heroes (Soham's example kills the defending Warden), Monolith, Revenge Tower, an Invisibility Tower. A "safe" side that clears a compartment but reaches none of these is rejected. `[H]` BP-SQC, BP18-5, BP19-5
- "Getting the Town Hall in the Queen Charge is the single biggest factor." `[M]` BP18-5
- Do not enter into Air Sweeper pressure (Healers pushed back = troops die); enter opposite to where the Firespitters point. `[M]` BP-SBM
- Bowlers then go in **from the same general side the Queen opened** `[H]` BP19-5, BP18-5. Check for high-HP buildings (a Gold Storage in Trottino's replay) beside the lane that pull Bowlers sideways. `[M]` BP-TSB

### Deployment steps
1. **Queen funnel helper.** Baby Dragon on the outside buildings beside her entry so she turns inward. `[M]` BP-SQC. One Balloon ahead of the Healers to pop Seeking Air Mines. `[M]` FW Healer, FW-QCL
2. **Queen + 5 Healers** at the edge of the chosen compartment. `[H]` BP18-5, BP19-3 (QC step), FW Ice_Golem. Angry Jelly makes her prefer defences for its duration, so she leaves non-defensive buildings behind. `[H]` FW Angry_Jelly
3. **Ice Golem in front of her**, then **Super Wall Breakers** to open the compartment she must enter; the Golem's death freeze buys her time on heroes and key defences. `[H]` BP18-5, BP19-E
4. **Keep her alive:** cycle Invisibility when the Guardian or a heavy defence locks on; Rage when she starts taking heavy damage; Totem to pull nearby defences. `[H]` BP18-5, BP19-E, BP-SQC. Headhunter slipped in when she meets a defending hero saves her ability. `[M]` FW Headhunter
5. **Stop condition:** one full compartment cleared and the target objective dead, then **Recall** the Queen. `[H]` BP19-5, BP18-5, LL. With any pet other than the Phoenix, a level-4 Recall brings back the hero, the pet and only four Healers. `[H]` FW Recall_Spell
6. **Second funnel:** King, and in the TH18 write-up also the Duke, on the flank opposite the Queen's cleared side; the Duke pushes into a side compartment. `[M]` BP18-5. BP19-5 instead puts the Duke **behind the Bowlers** as support. Sources disagree; with Stun Blaster he is used with the pack, with Fire Heart/Revenge Deck he opens alone (see variant). `[M]`
7. **Main push, in this order:** Wall Breaker into the entry wall, **immediately** the remaining Ice Golem (Trottino: because the entry held a defence and two heroes), then Super Bowlers, Warden, the recalled Queen with Healers, Troop Launcher. `[H]` BP-TSB, BP18-5, BP18-3. Trottino also drops a Rage on the entry section with the Bowlers when it is defended. `[M]` BP-TSB. Apprentice Warden goes in with the pack; he does not reliably follow troops, so he needs the same funnel. `[M]` FW Apprentice_Warden. No source gives second-level delays.
8. **Troop Launcher** is stationary with unlimited range; each barrel lands on the group with the most housing and holds a Giant (lands first), Barbarians, Archers, Wall Breakers and one CC troop, lowest housing first (Balloon, then Super Valkyrie, then Super Yeti). It needs at least a 2-housing unit on the field to start, and loses HP over time. `[H]` FW Troop_Launcher. Its Wall Breakers keep opening walls as the push advances. `[M]` BP18-5 (Meteor Golem army)
9. **Core entry:** Rage and the Warden ability **together** as the pack is grouped and about to enter the core, the next Rage immediately after; keep cycling Rage with the Bowlers. `[H]` BP18-5, BP18-3
10. **King** walks an outside section while the pack is heading to the core, so nothing is left to pull Bowlers out. `[M]` BP-TSB
11. **Cleanup:** Baby Dragon on free outside buildings during the push; Wizards and Archers late. `[M]` BP18-5, BP-SBM

### Spells
| Spell | Used on | When |
|---|---|---|
| Invisibility ×3 | The Queen (and her target area) during the charge | Each time the Guardian / heavy single-target fire locks on `[H]` BP18-5, BP19-5 |
| Rage ×3 | 1 on the Queen if she is dying (or on a defended entry section); the rest on the Bowler pack + Healers | Pack Rage at core entry together with the Warden ability, next one straight after `[H]` BP18-5, BP18-3 |
| Freeze ×2 | Monolith, single-target Inferno, Ricochet Cannon (the Bowler's stated counters); Revenge Tower on the back end | When the pack first comes into their range; keep one for the back end `[M]` FW Super_Bowler, BP18-5 |
| Totem (CC) | Away from the pack, on the far side of the defences firing at it; a defence only switches if the Totem is its nearest target | At peak incoming damage, planned in advance, not as a panic button `[M]` BP-SBM, BP-TSB, FW Totem_Spell |
| Poison (CC) | Defending Clan Castle troops | As they reach the Queen or the pack `[M]` BP-TSB |
| Recall (CC) | Queen + Healers | End of the charge `[H]` |

### Hero abilities
- **Warden, Heroic Torch:** when the pack is grouped and ready to enter the core (through walls, faster, less damage; 26.5–27.5 s). `[H]` BP19-5, BP-EQ, FW Heroic_Torch
- **Warden, Eternal Tome:** planned for one named spot, the most dangerous section (core / Town Hall blast). Trottino was forced to fire it early by a crafted defence. `[M]` BP-TSB, FW Eternal_Tome
- **Queen:** Monolith Arrow is passive and is strongest while little housing is on the field, which is why she goes first. Action Figure Giant as a tank when she enters the compartment. `[H]` FW Monolith_Arrow, BP-EQ
- **Duke, Stun Blaster:** on the cluster of high single-target defences (Monolith, single Inferno, Revenge Tower) as the pack meets it. `[M]` FW Dragon_Duke. His triple-damage passive is off whenever another air unit (Healers, Balloons) is within 6 tiles. `[H]` FW Dragon_Duke
- **King, Spiky Ball:** to weaken several defences at once on the flank or back end. `[M]` BP18-5

### Variant: 7 Super Bowlers, Sky Wagon, Ruin Witch, 3 Rage, 3 Totem, Revive
LL list: Queen Giant Arrow + Action Figure, Duke Fire Heart + Revenge Deck, King Earthquake Boots + Spiky Ball, CC Sky Wagon with 2 more Revives. `[H]` LL. This is the "Dragon Duke Charge Super Bowlers" plan:
1. **Duke alone first** from a corner or into a compartment holding several defences (Trottino: beside a Ricochet Cannon with an Air Defence, Longshot, Multi-Archer and the Clan Castle); he clears one whole side. `[H]` BP18-3, BP-TSB
2. Ice Golems + Bowlers along the Duke's cleared path with Healers, Warden and **Sky Wagon together**; the Wagon's Balloons take the Seeking Air Mines for the Healers. `[H]` BP18-3, BP17-5, BP-SW
3. King and Queen on the opposite side for the second funnel; Queen's Giant Arrow fired to snipe defences on that flank. `[M]` BP18-3
4. Rage + Warden ability together at the core, second Rage immediately after. `[H]` BP18-3
5. **Revive the Duke only once the pack has reached where he fell.** `[H]` BP18-3; same tip in https://blueprintcoc.com/blogs/town-hall-18/best-th18-hydra-army-link
6. Ruin Witch behind the Bowlers, never first. `[H]` BP-RW, FW Ruin_Witch. Totems replace the Invisibilities as the protection tool.

### Failure modes
- Bowlers dropped before both sides are funnelled, so they circle the outside. The most repeated warning. `[H]` BP19-5, BP17-5, BP-SQC
- A tanky building beside the lane drags the pack off the planned compartment. `[M]` BP-TSB
- Healers lost: pushed by Sweepers, or left with the Queen ("the Queen steals the Healers"). `[M]` BP-SBM, BP-SQC
- Warden ability burned early on unplanned burst damage. `[M]` BP-TSB
- Rage or Warden ability placed before the pack arrives, or off its path. `[L]` BP-SB23
- Long bounces wake the Town Hall weapon early. `[M]` FW Super_Bowler
- Queen charge that misses its objective: the pack then meets the full core. `[M]` BP18-5

---

## 2. Throwers with Troop Launcher

LL family: 8–9 Throwers, 5 Healers (93 %), 2–4 Ruin Witches (85 %), Ice Golem, 2 Super Wall Breakers, Balloons, Archers, Headhunter; Warden Life Gem + Rage Gem in every top variation; King mostly Spiky Ball + Snake Bracelet. Two openers exist `[H]` LL:
- **A. Snipe list:** 3 Earthquake, 3–4 Totem, Freeze, Poison, Invisibility/Skeleton; Queen Giant Arrow + Action Figure (Unicorn); Duke Rocket Backpack (+ Fire Heart or Revenge Deck).
- **B. Duke-opener list:** 3 Ice Block, 3 Totem, 2–3 Revive; Queen Magic Mirror + Action Figure; Duke Fire Heart + Revenge Deck.

### Entry choice
- Opener target: the **core and the Clan Castle** plus defences on that line. `[H]` BP19-3, BP17-5
- The Rocket Backpack line is fixed: from the Duke's position straight through the centre of the map to the far edge. Move the Duke along the edge to choose which buildings lie on it; "a little off = huge miss". `[H]` FW Rocket_Backpack, BP-RB
- Thrower entry is **one point**, on a side whose two flanks heroes can clear; Ninj starts from a corner, BP19-3 from 7 o'clock next to a Warden-cleared 6 o'clock. `[M]` BP-NT, BP19-3, BP-TA
- Look at Sweepers on the Healer lane and at likely Spring Trap tiles behind the entry. `[M]` BP-TT

### Deployment steps
1. **First funnel:** Warden with Healers walks one side (BP19-3, BP17-5 #5, BP-RW), or the Duke takes one side (BP-NT). Cap the walk at about **50 s**; 70 s ends in a time fail. `[M]` BP-TA
2. **List A snipe:** Queen and Duke from opposite sides (about 3 and 9 o'clock) `[M]` BP19-3, or both on one line "corner to corner through the core" `[M]` BP17-5. Let the Duke fly in close to the target first, drop the Earthquakes on the buildings in the middle of the line, then fire Backpack and Giant Arrow. `[M]` BP18-3, BP-RW, BP17-5. Earthquakes are dropped fast (armed Builder's Huts repair) and never under Overgrowth. `[H]` FW Earthquake_Spell
3. **List B opener:** Duke alone into a defence cluster, kept alive with Ice Blocks; not his ability on arrival. `[M]` BP-RW, and BP-TSB (same opener described for Bowlers)
4. **Second funnel:** Queen on the other flank, ability popped there (Magic Mirror + Action Figure is Blueprint's "side funnel" set). `[H]` BP18-3, BP-EQ, BP-NT. One Ruin Witch beside the Queen so Knights tank for her. `[M]` BP-RW
5. **Main push:** Ice Golem first, then **all Throwers at the one entry point**, Healers behind, Warden with them. `[H]` BP18-3, BP18-5, BP-TA
6. **Ruin Witches behind the Throwers** once the first buildings are rubble; never near defences. One early death costs up to 8 Knights. `[H]` BP-RW, FW Ruin_Witch. (BP-TT says to send them ahead so their summons take the Spring Traps; this conflicts and reads like a transcript error. `[L]`)
7. **Walls:** Super Wall Breaker for the first compartment; a second later to turn the Queen into the next one. `[M]` BP18-3. Troop Launcher barrels add Wall Breakers on the pack. `[H]` FW. One summary says to hold the Launcher until the Throwers stand at the wall that must open, because early barrels open outer compartments and split the pack `[L]` SS gameboost; BP18-5 drops it with the push `[M]`. Unresolved.
8. **Keep them grouped:** Throwers out-range walls (6 tiles) but split easily; pros narrow the path (Overgrowth in their lists) and push enough troops into a Rage Tower compartment to finish it quickly. `[H]` BP18-3, BP-NT

### Spells
| Spell | Used on | When |
|---|---|---|
| Earthquake ×3 | Buildings on the Backpack/Arrow line in the core (list A) | Just before the two abilities `[M]` BP17-5, BP18-3 |
| Totem ×3–4 | Defences, defending heroes and the Guardian firing at Throwers or at King/Queen; crafted defences | **Early**, as each new section starts shooting, about one per section; unused Totems at the end are a mistake `[H]` BP-NT, BP17-5, BP18-5 |
| Freeze | Firespitters or Inferno Towers mid-push; Revenge Tower on the back end | Reactively at the heaviest damage `[M]` BP-RW, BP18-5 |
| Invisibility | The Thrower pack | When it is taking heavy fire, to buy time `[M]` BP18-5 |
| Poison | Defending CC troops | Immediately on contact `[M]` BP-TA |
| Revive (list B) | Duke | When the pack reaches where he fell `[H]` BP18-3 |

### Hero abilities
- **Warden** has **no active ability** with Life Gem + Rage Gem (both auras). Nothing saves the pack from burst except Totems, and the Warden himself is a target: "bad Totem timing = dead Warden". `[H]` FW Life_Gem, FW Rage_Gem, BP-TA, BP-TT
- **Queen, Magic Mirror:** popped on the flank when defences or CC troops focus her (clones + brief invisibility); too early is a named mistake. `[M]` BP-TA, FW Magic_Mirror. **Giant Arrow (list A):** direction is the line from the Queen through her current target. `[H]` FW Giant_Arrow
- **Duke, Rocket Backpack:** after walking close and after the Earthquakes. `[M]` BP18-3. He is untargetable in flight and ends on the far edge, where he clears alone. `[H]` FW
- **King, Spiky Ball:** late, on several back-end defences. `[M]` BP18-5

### Failure modes
- Throwers split, walk outside or miss the core because the funnel was not finished. `[H]` BP-NT, BP17-5
- Totems and Freezes saved too long; troops they were meant to protect are already dead. `[M]` BP-NT
- Time fail from a greedy hero walk or a slow push. `[M]` BP-TA, BP-NT
- Warden killed (a crafted defence targeted him in Trottino's replay). `[M]` BP-TT, BP-TA
- Spring Traps under the entry; Giant Bombs, Tornado Trap and splash on the clump. `[M]` BP-TT, FW Thrower
- Opening spells on the wrong cluster. `[M]` BP18-5
- Healers shot by Air Defences the Throwers have not reached. `[L]` SS cocbasedrop

---

## 3. Balloon Squad LaLo (Sky Wagon)

LL top list: 16 Balloon Squads, Ice Hound, 3 Inferno Dragons, **4 Minions + 3 Archers**; 3 Earthquake, 3 Freeze, 2 Totem, Poison, Overgrowth; Sky Wagon with Dragon + Ice Hound and 4 Haste. Warden Eternal Tome + Life Gem (Sneezy); Duke Rocket Backpack + Electro Fangs (Phoenix); Queen Giant Arrow + Action Figure (Frosty); Prince Dark Crown + Dark Orb (Greedy Raven). `[H]` LL. **No written TH19 guide for this exact army was found**; steps 4–10 are assembled from the TH19 Fireball LavaLoon write-up, TH17–18 air guides and older LaLo material.

### Entry choice
- Opener first, then the Balloons enter **through the hole it made**: "once a Sweeper and the nearby Air Defences are down the air troops have a clean lane". `[L]` SS cocbasedrop; consistent with BP-BH, BP-EQ (Giant Arrow "taking down an Air Sweeper can make a follow-up air attack much easier") `[M]`
- Balloons from the side or back end relative to what the heroes removed, not into a live Sweeper's face. `[M]` BP19-3, FW-QCL, SS allclash
- What the opener is aimed at: Air Defences and Sweepers `[M]` BP-RB, FW Giant_Arrow; the Clan Castle `[M]` BP-BH, BP19-3; splash that kills clumps (one TH19 showcase put all three Earthquakes on a Firecracker Tower, the third shifted to catch neighbours) `[L]` SS.

### Deployment steps
1. **Aim the Backpack:** the Duke's flight is the straight line from his position through the map centre to the far edge; choose his start tile so Air Defences / Sweeper / core splash sit on it. Let him fly close before firing. He must be alone: any air unit within 6 tiles removes his triple damage. `[H]` FW Rocket_Backpack, FW Dragon_Duke, BP-RB, BP-RW
2. **Aim the Giant Arrow:** it flies along the line Queen → her current target, so her tile and her first target decide it; control nearby buildings first so she targets what you need. An appropriately levelled Arrow kills Air Defences and Sweepers outright; tougher buildings need the Earthquakes. `[H]` FW Giant_Arrow, BP-GA
3. **Earthquakes:** all three quickly on the cluster both lines cross, just before the abilities. Three max quakes remove about 44.5 % of each building's HP in r 4.7 (REPO); quakes alone never destroy a building. `[M]` BP17-5, BP18-3 for the pairing; `[H]` FW Earthquake_Spell for the damage rule
4. **Ice Hound first** toward the remaining Air Defences on the entry side; it prefers Air Defences, absorbs Seeking Air Mines, and should die inside the base so its freeze lands on defences. `[M]` FW Ice_Hound, FW Lava_Hound, FW-QCL. "Wait about 3 s for lock-on" is from an old generic guide. `[L]` SS
5. **Balloon Squads:** one tap drops 4 Balloons on one spot `[H]` FW Balloon_Squad, so a squad is the natural surgical unit: about one squad per outer defence along the entry side, behind the Hound (older guides: 2–3 Balloons per defence, groups of 3–4 behind each Hound). `[L]` FW-QCL, SS. Send them in **controlled waves, not all at once**. `[M]` BP19-3. Wave size, spacing and width at TH19: not found.
6. **Warden directly behind the Balloons** (air mode). `[M]` FW-QCL
7. **Inferno Dragons with the main wave**, on high-HP buildings and stationary defending heroes; keep them out of Sweeper cones (push-back resets the beam) and away from Spiky Towers. `[M]` FW Inferno_Dragon, docs/research/th19-meta.md
8. **Sky Wagon behind the Balloons**, not ahead: about 4,200 HP at release, flies and picks defences itself, 6 barrels each with 5 Minions + Balloon + Baby Dragon + one CC troop, lowest housing first (Dragon, then Ice Hound); the rest of the CC drops when it dies. Eternal Tome protects it; spells do not affect it. `[H]` FW Sky_Wagon, BP-SW
9. **Minion Prince with the main wave.** `[M]` BP-EQ
10. **Cleanup Minions and Archers right after the Warden ability**, not at the end; the Sky Wagon's Minions and Baby Dragons help. `[M]` BP-BL, FW-QCL

### Spells
| Spell | Used on | When |
|---|---|---|
| Earthquake ×3 | Opener cluster (Air Defence / Sweeper / Clan Castle / splash) | Before Backpack + Arrow `[M]` |
| Haste ×4 (CC) | The Balloon wave | As it reaches the first Air Defence, then across gaps between defence rings ("dead air") `[L]` SS, FW-QCL. Balloons get half the speed bonus (building-preferring). `[H]` REPO |
| Freeze ×3 | Splash / multi-target fire on a clump; back-end Super Wizard Tower or Multi-Gear Tower; a Sweeper; Town Hall weapon | Kept in hand and dropped where the wave is losing the most, not pre-placed `[H]` BP18-5, BP19-3, FW-QCL; Sweeper and Town Hall `[M]` FW Eternal_Tome, FW Freeze_Spell |
| Overgrowth | A dangerous section on one side or the back end, to cut damage and narrow the path | As the wave passes it; again later on the back end if a second is carried `[H]` BP19-3, BP18-5, BP17-5. Balloons ignore overgrown buildings. `[H]` FW |
| Totem ×2 | Defending heroes, Guardian, a key defence; also to hold ground defenders that would stall the finish | Cycled during the push `[M]` BP18-3, FW Totem_Spell |
| Poison | Defending CC troops | On release `[M]` FW-QCL |

### Hero abilities
- **Warden, Eternal Tome:** when the main wave enters the core / highest-damage zone. Too late kills the Balloons; too early leaves the core unprotected. Tome does not stop Sweeper push-back. `[H]` BP-EQ, BP-BL, FW Eternal_Tome
- **Prince, Dark Orb:** straight after the Tome to slow the core, or saved for the back end, whichever has more pressure. It travels far and can wake the Town Hall weapon or an Invisibility Tower. `[M]` BP18-3, BP18-5, FW Dark_Orb. Dark Crown grows as troops die, making him the late finisher. `[M]` FW Dark_Crown
- **Duke, Rocket Backpack:** opener only; the flight ends at the far edge, so he then fights alone on the far side with the Phoenix as his second life. `[H]` for the flight (FW Rocket_Backpack), `[L]` for his role afterwards
- **Queen, Giant Arrow:** opener; she then works a flank as a funnel hero with the Action Figure Giant. `[L]` inference from BP-EQ, BP18-3

### Failure modes
- Arrow or Backpack line off by a tile; anti-arrow layouts. `[M]` BP-GA, BP-RB
- Warden ability late ("late Warden = sad loons") or early. `[M]` BP-BL
- All Balloons in one clump into splash, Air Bombs, Town Hall poison or a Rage Tower. `[M]` BP-BL, BP19-3
- Hound popped before the Balloons arrive. `[L]` SS, FW Ice_Hound
- Freeze on the wrong Inferno. `[L]` SS
- Cleanup started too late: 97–99 % time fails. `[M]` BP-BL, FW Totem_Spell
- Watching the heroes instead of the Balloons. `[M]` BP-BL
- Inferno Dragons into a Sweeper or Spiky Tower. `[M]` FW

---

## 4. Not found / uncertain

- **No TH19 written guide for Balloon Squad LaLo.** Blueprint's TH19 pages cover Fireball LavaLoon (Lava Hounds, Rocket Balloons, Fireball Warden) only. Balloon wave size, width, delay behind the Hound, and where the four Hastes go are `[L]`.
- **What the three Earthquakes hit in LaLo** is not stated by any primary source read. Air Defences / Sweepers / Clan Castle / splash are each supported by one source; no ranking.
- **Support troop roles** in the Bowler list (2 Valkyries, 2 Wizards, the 3 Archers) are not described anywhere; cleanup/funnel use is assumed.
- **Seconds and tiles.** No source gives delays between Wall Breaker, Ice Golem, Bowlers, siege and Healers, or funnel distances in tiles. Only timings found: Warden walk ≤ 50 s (BP-TA); Torch 26.5–27.5 s; TH14 advice to start the LaLo with 1:15 used at most (FW-QCL, `[L]`).
- **Typical time left** at the end: not found.
- **Troop Launcher timing** (with the pack vs held until the wall): one `[M]`, one `[L]`, conflicting.
- **Duke placement in the Queen Charge list** (opposite flank vs behind the pack): BP18-5 and BP19-5 differ.
- **Thrower spacing:** wiki says spread in a line against splash; every pro write-up drops them together. Pro sources preferred.
- **Thrower list identity:** the brief's "3 Earthquake + Magic Mirror" combination is not among LL's top six Thrower/Troop Launcher variations except one 85-battle list with Lightning (4.7 % triples).
- **Stun Blaster and Electro Fangs timing:** only the wiki's general statement.
- **Blocked, would help most:** YouTube (Blueprint's linked videos, Itzu, Eric OneHive, CarbonFin), r/ClashOfClans, clashchamps.com/army-iq, goofygoblins.gg.
