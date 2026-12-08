# TH19 home-village inventory — notes

Data file: `th19_inventory.json`
Compiled 8 Dec 2026 for the "Clash of Titans" update (TH19, released 16 Nov 2026).

## Sources actually read

- Official Supercell release notes (fetched in full):
  https://supercell.com/en/games/clashofclans/blog/release-notes/the-clash-of-titans-update-is-rolling-out/
- Clash of Clans Fandom wiki, wikitext of ~75 pages pulled through its public MediaWiki API
  (`clashofclans.fandom.com/api.php`), all revisions dated 13 Nov – 8 Dec 2026 unless noted.
  The normal wiki HTML pages are behind a Cloudflare challenge and could not be fetched.
- Wiki "Version History/2025" and "Version History/2026" (copies of official patch notes) for the
  TH18 update and the Feb / Apr 2026 updates.
- clash.ninja, blueprintcoc.com and theclick.gg were fetched but only repeat the release notes or
  give level caps, not per-building counts.

## Totals (all buildings placed, every merge done)

- 97 buildings excluding walls, traps and Hero Banners. The per-building counts in the JSON sum to
  97, which matches the wiki Town Hall page's "maximum number of buildings" figure for TH19.
- 49 traps: 8 Bomb, 10 Spring Trap, 8 Air Bomb, 8 Giant Bomb, 9 Seeking Air Mine, 4 Skeleton Trap,
  1 Tornado Trap, 1 Giga Bomb. No new trap type at TH18 or TH19.
- 350 walls (official). Only 150 can be level 20; the other 200 cap at level 19.
- 4 Hero Banners (2x2, not buildings).
- Tile area of everything placed: 1,274 of 1,936 tiles.

## Merges (all permanent; all are required before the next Town Hall)

| Merged defence | Count | Unlocks | Each one consumes |
|---|---|---|---|
| Multi-Archer Tower | 3 | 2 at TH16, 3rd at TH17 | 2 Archer Towers (level 21, not geared-up) |
| Ricochet Cannon | 3 | 2 at TH16, 3rd at TH17 | 2 Cannons (level 21, not geared-up) |
| Multi-Gear Tower | 1 | TH17 | the geared-up Cannon + the geared-up Archer Tower (both level 21) |
| Inferno Artillery | TH17 only | TH17 | Eagle Artillery (level 7) + the TH16 Town Hall weapon; it is the Town Hall's weapon, not a building |
| Super Wizard Tower | 2 | TH18 | 2 Wizard Towers (level 17) |
| Firecracker Tower | 2 | TH19 | 1 Archer Tower (level 21) + 1 Scattershot (level 7) |

Source buildings left after merging:
- Cannon: 7 − 6 − 1 = 0
- Archer Tower: 9 − 6 − 1 − 2 = 0
- Wizard Tower: 6 − 4 = 2
- Scattershot: 2 − 2 = 0
- Eagle Artillery: 0 (gone since TH17)

These zero-count buildings are kept in the JSON with `count: 0` so a generator can recognise them.

## The six things I was asked to verify

1. Status of special buildings
   - Eagle Artillery: not placeable from TH17 on (merged into the Town Hall).
   - Town Hall weapon: none at TH18 or TH19. Inferno Artillery exists only on a level-17 Town Hall.
     At TH19 the 4x4 Town Hall can instead house defending troops (15 Barbarians, 15 Archers or
     4 Wizards) that come out when an attacker is within 13 tiles.
   - Guardians: defensive units, not buildings. Three exist (Longshot, Smasher, Logger); one is
     selected. At TH18 they stood on the Town Hall; at TH19 they live in the Guardian Shrine.
   - Guardian Shrine: new at TH19, 1 allowed, 3x3, 2,000 HP, free and instant.
   - Hero Hall: 1, 4x4. Hero Banners: 4, 2x2 (replace the old altars).
   - Helper Hut 1 (3x3), Blacksmith 1 (3x3), Pet House 1 (3x3), Workshop 1 (4x4),
     Squad Barracks 1 (3x3, new in this update).
   - Crafting Station: 1, 3x3, holds one of three seasonal Crafted Defenses.
   - Builder's Huts: 5, 2x2, still weaponised defences (level 9 at TH19).
   - B.O.B's Hut: 1, 2x2, only if B.O.B Control is maxed in the Builder Base.
2. Walls: 350 confirmed by the official release notes.
3. Traps: list above, 49 total.
4. Map: 44x44 buildable tiles. See "Not verified" for the caveat.
5. Clan Castle is 3x3. Every non-3x3 footprint:
   - 4x4: Town Hall, Army Camp (x4), Hero Hall, Workshop
   - 2x2: Air Sweeper, Hidden Tesla, Inferno Tower, Spell Tower, Builder's Hut, B.O.B's Hut,
     Hero Banner, Giant Bomb, Giga Bomb
   - 1x1: Wall, Bomb, Spring Trap, Air Bomb, Seeking Air Mine, Skeleton Trap, Tornado Trap
   - Everything else is 3x3.
6. Deployment zone: every structure blocks troop deployment on its own tiles plus a one-tile
   perimeter (wiki Walls page). Walls and Hero Banners count. Traps, decorations, obstacles and
   Hidden Teslas do not. So an empty pocket of 3x3 or larger inside the base is deployable, and
   2-tile gaps between structures are safe. Attackers can also deploy on the dark-grass border
   outside the buildable grid.

## Conventions used in the JSON

- `dps` / `hp` are for the maximum normal level available at TH19, without Supercharge.
  Where optional Supercharge charges currently exist, they are in a separate `supercharged` object
  (Mortar, Bomb Tower, Inferno Tower, Monolith, Firespitter, Revenge Tower, Super Wizard Tower).
- `minRange: 0` means no blind spot. For traps, `maxRange` is the trigger radius.
- For Town Hall and Clan Castle, `maxRange` is the 13-tile trigger radius for their defenders.
- For multi-mode defences the top-level range is the longest mode; each mode is in `modes`.
- Extra field `maxLevelAtTH19` was added to every entry.
- Categories follow the requested list. Town Hall, Clan Castle, Guardian Shrine, Helper Hut and
  B.O.B's Hut are `other`; Builder's Hut and Crafting Station are `defense`.

## Not verified, uncertain, or left null

- **Cross-checking.** Only the TH19 deltas (5th Air Defense, 10th Spring Trap, 350 walls, 2 Spiky
  Towers, 2 Firecracker Towers, 1 Guardian Shrine) and the 8th Air Bomb (Apr 2026 notes) are
  confirmed by official text. All other counts come from the wiki alone; they agree between the
  wiki's Town Hall tables and each building's own page, and they sum to the wiki's stated 97, but
  no independent second site gave per-building TH19 counts.
- **Trap total.** The wiki Town Hall page's summary row says 48 traps at TH19; its own per-trap
  table and the trap pages add up to 49. The summary row missed the Air Bomb added in April 2026.
  I used 49.
- **Map size 44x44.** Stated in the wiki glossary (entries last edited 2025 and March 2026) and
  unchanged since the Dec 2015 update; the 2025 and 2026 patch notes mention no map change. No
  Nov-2026 source states it explicitly.
- **Outer deploy border width.** Not found; left as a note, no number.
- **Whether the one-tile perimeter includes diagonals.** The wiki wording ("3x3 or greater empty
  region is deployable", "2x2 is safe") implies a square ring including diagonals, but it is not
  stated outright.
- **X-Bow footprint.** 3x3 is long-standing, but the wiki X-Bow page has no size template in
  either the current or a Dec-2025 revision.
- **Air Sweeper angle.** The wiki says "120-degree sector" in one place and "90-degree arc" in
  another. JSON uses 120.
- **Builder's Hut turret range 7.** From page history plus a table that is currently commented
  out on the wiki page.
- **Revenge Tower thresholds.** Wiki now says 5 / 25 / 50 buildings; TH18 launch notes said
  5 / 20 / 40.
- **Blacksmith level.** Blacksmith page says level 11 (1,700 HP); the Town Hall page's level table
  says 9. Count and size are unaffected.
- **Wiki trap level table is stale** for Giant Bomb, Seeking Air Mine and Giga Bomb; I used the
  individual trap pages (levels 12, 8 and 4).
- **Guardian radii centre.** Patrol/trigger radii are from each Guardian's page; that they are
  measured from the Shrine at TH19 is implied, not stated. Logger's damage radius is "??" on the
  wiki. Smasher's rage is still tied to the Town Hall, not the Shrine.
- **Guardian Shrine / TH19 Town Hall as "defence" targets.** Whether defence-targeting troops
  (Giants, Balloons) treat them as defences is not stated. Wiki says the weaponless TH18 Town Hall
  is not a defensive building.
- **Spiky Tower activation.** Official notes say it wakes at 11 tiles after a 1-second spin-up;
  the wiki reports a bug where it is already active during the attacker's preparation time.
- **Crafted Defenses expire.** Hot Candle / Hero Hunter / Cake-A-Pult are Crafting Phase 4, which
  ends 31 Dec 2026. The station stays (1, 3x3); its stats will change.
- **Null by design.** `dps` is null for Spell Tower, Spiky Tower, Crafting Station (per-mode
  values are in `modes`), and for all traps (one-shot damage is in `modes`). `hp` is null for
  traps and Hero Banners (they have none). Stats are null for the zero-count merged-away
  buildings.
- **Objects not included.** Decorations, obstacles, Loot Cart, and the fixed scenery structures
  (Boat, Airship, Forge, Strongman's Caravan, Super Sauna, Goblin Builder). Their wiki pages have
  no footprint template, which suggests they are not on the layout grid, but I did not confirm
  that for each one.
