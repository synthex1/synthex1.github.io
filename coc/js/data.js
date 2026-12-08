// Town Hall 19 home-village data (Clash of Titans update, November 2026).
//
// Counts, sizes, ranges and hitpoints come from Supercell's release notes and the
// Clash of Clans wiki as of 8 Dec 2026, for a village with everything built and every
// merge done. See DATA_NOTES for the values that are estimates or stand-ins.
//
// Field guide
//   id, name, ab (label drawn on the tile), cat, size (tiles per side), count
//   hp      hitpoints at max level
//   val     0-10 defensive importance (drives core placement and spell-value scoring)
//   ring    0 = wants to sit beside the Town Hall, 1 = outermost
//   sep     preferred spacing in tiles between copies of the same building
//   def     { min, max (range in tiles), tg: 'g' | 'a' | 'ga', dps, style, cone, facings }
//           style: single | splash | multi | react | sweep
//           cone: firing arc in degrees for directional defences (facings: 4 or 8 directions)
//   trap    { r (trigger radius), tg, kind: bomb | spring | tornado | mine | skel, dmg, dur }
//   near    building ids or tags a trap starts next to; dist = how far from that building's edge
//   inside  non-defence worth walling in (high hitpoints)
//   nocount not a building for destruction % (Hero Banners)
//   noRed   does not block troop deployment (Hidden Tesla)
//   noSeek  defence-targeting troops do not treat it as a defence

export const MAP = 44;
export const WALL_BUDGET = 350;

export const RULES = {
  battleTime: 180,
  deployMargin: 1, // tiles around a structure where troops cannot be dropped
  wallsBlockDeploy: true,
  diagonalWallsBlock: false, // diagonal wall joints leak: troops walk through them
};

export const DEFS = [
  // ---- core
  { id: 'th', name: 'Town Hall', ab: 'TH', cat: 'core', size: 4, count: 1, hp: 11200, val: 10, ring: 0 },
  { id: 'cc', name: 'Clan Castle', ab: 'CC', cat: 'core', size: 3, count: 1, hp: 6200, val: 6, ring: 0.2, noSeek: true,
    def: { min: 0, max: 13, tg: 'ga', dps: 320, style: 'multi' } },
  { id: 'shrine', name: 'Guardian Shrine', ab: 'GS', cat: 'core', size: 3, count: 1, hp: 2000, val: 6, ring: 0.3, noSeek: true,
    def: { min: 0, max: 13, tg: 'ga', dps: 450, style: 'single' } },
  { id: 'banner', name: 'Hero Banner', ab: 'HB', cat: 'hero', size: 2, count: 4, hp: 9000, val: 5, ring: 0.4, sep: 10, nocount: true, noSeek: true,
    def: { min: 0, max: 8, tg: 'ga', dps: 420, style: 'single' } },

  // ---- defences
  { id: 'mono', name: 'Monolith', ab: 'Mo', cat: 'defense', size: 3, count: 1, hp: 5959, val: 8, ring: 0.2,
    def: { min: 0, max: 11, tg: 'ga', dps: 520, style: 'single' } },
  { id: 'inferno', name: 'Inferno Tower', ab: 'IT', cat: 'defense', size: 2, count: 3, hp: 5100, val: 8, ring: 0.28, sep: 11,
    def: { min: 0, max: 10, tg: 'ga', dps: 620, style: 'multi' } },
  { id: 'revenge', name: 'Revenge Tower', ab: 'RT', cat: 'defense', size: 3, count: 1, hp: 6200, val: 7, ring: 0.3,
    def: { min: 0, max: 11, tg: 'ga', dps: 416, style: 'single' } },
  { id: 'mgt', name: 'Multi-Gear Tower', ab: 'MG', cat: 'defense', size: 3, count: 1, hp: 4700, val: 6, ring: 0.35,
    def: { min: 0, max: 12, tg: 'ga', dps: 430, style: 'single' } },
  { id: 'fs', name: 'Firespitter', ab: 'FS', cat: 'defense', size: 3, count: 2, hp: 5300, val: 7, ring: 0.45, sep: 14,
    def: { min: 0, max: 16, tg: 'ga', dps: 455, style: 'multi', cone: 150, facings: 4 } },
  { id: 'xbow', name: 'X-Bow', ab: 'XB', cat: 'defense', size: 3, count: 4, hp: 5450, val: 6, ring: 0.4, sep: 10,
    def: { min: 0, max: 11.5, tg: 'ga', dps: 270, style: 'single' } },
  { id: 'ad', name: 'Air Defense', ab: 'AD', cat: 'defense', size: 3, count: 5, hp: 2150, val: 7, ring: 0.45, sep: 12, tags: ['ad'],
    def: { min: 0, max: 10, tg: 'a', dps: 790, style: 'single' } },
  { id: 'sweeper', name: 'Air Sweeper', ab: 'AS', cat: 'defense', size: 2, count: 2, hp: 1050, val: 5, ring: 0.4, sep: 14,
    def: { min: 1, max: 15, tg: 'a', dps: 0, style: 'sweep', cone: 105, facings: 8 } },
  { id: 'st', name: 'Spell Tower', ab: 'ST', cat: 'defense', size: 2, count: 2, hp: 3200, val: 5, ring: 0.3, sep: 12,
    def: { min: 0, max: 9, tg: 'ga', dps: 150, style: 'splash' } },
  { id: 'craft', name: 'Crafted Defense', ab: 'CD', cat: 'defense', size: 3, count: 1, hp: 6000, val: 6, ring: 0.5,
    def: { min: 0, max: 10, tg: 'ga', dps: 350, style: 'single' } },
  { id: 'swt', name: 'Super Wizard Tower', ab: 'SW', cat: 'defense', size: 3, count: 2, hp: 6300, val: 6, ring: 0.5, sep: 12,
    def: { min: 0, max: 8, tg: 'ga', dps: 320, style: 'splash' } },
  { id: 'fc', name: 'Firecracker Tower', ab: 'FC', cat: 'defense', size: 3, count: 2, hp: 6700, val: 7, ring: 0.55, sep: 12,
    def: { min: 0, max: 10, tg: 'ga', dps: 280, style: 'splash' } },
  { id: 'spiky', name: 'Spiky Tower', ab: 'SP', cat: 'defense', size: 3, count: 2, hp: 6363, val: 5, ring: 0.7, sep: 14,
    def: { min: 0, max: 5, tg: 'ga', dps: 350, style: 'react' } }, // hits back only when attacked
  { id: 'mat', name: 'Multi-Archer Tower', ab: 'MA', cat: 'defense', size: 3, count: 3, hp: 5900, val: 6, ring: 0.7, sep: 12, tags: ['outer'],
    def: { min: 0, max: 10, tg: 'ga', dps: 408, style: 'multi' } },
  { id: 'rico', name: 'Ricochet Cannon', ab: 'RC', cat: 'defense', size: 3, count: 3, hp: 6500, val: 6, ring: 0.7, sep: 12, tags: ['outer'],
    def: { min: 0, max: 9, tg: 'g', dps: 440, style: 'multi' } },
  { id: 'bt', name: 'Bomb Tower', ab: 'BT', cat: 'defense', size: 3, count: 2, hp: 3050, val: 4, ring: 0.65, sep: 12, tags: ['outer'],
    def: { min: 0, max: 6, tg: 'g', dps: 122, style: 'splash' } },
  { id: 'wt', name: 'Wizard Tower', ab: 'WT', cat: 'defense', size: 3, count: 2, hp: 3300, val: 3, ring: 0.6, sep: 12,
    def: { min: 0, max: 7, tg: 'ga', dps: 110, style: 'splash' } },
  { id: 'tesla', name: 'Hidden Tesla', ab: 'HT', cat: 'defense', size: 2, count: 5, hp: 1950, val: 4, ring: 0.5, sep: 6, noRed: true,
    def: { min: 0, max: 7, tg: 'ga', dps: 210, style: 'single' } },
  { id: 'bh', name: "Builder's Hut", ab: 'BH', cat: 'defense', size: 2, count: 5, hp: 2200, val: 3, ring: 0.85, sep: 12,
    def: { min: 0, max: 7, tg: 'ga', dps: 195, style: 'single' } },
  { id: 'mortar', name: 'Mortar', ab: 'Mt', cat: 'defense', size: 3, count: 4, hp: 2550, val: 2, ring: 0.6, sep: 10,
    def: { min: 4, max: 11, tg: 'g', dps: 72, style: 'splash' } },

  // ---- resources
  { id: 'dstor', name: 'Dark Elixir Storage', ab: 'DS', cat: 'resource', size: 3, count: 1, hp: 4900, inside: true },
  { id: 'gstor', name: 'Gold Storage', ab: 'G$', cat: 'resource', size: 3, count: 4, hp: 4400, inside: true },
  { id: 'estor', name: 'Elixir Storage', ab: 'E$', cat: 'resource', size: 3, count: 4, hp: 4400, inside: true },
  { id: 'gmine', name: 'Gold Mine', ab: 'gm', cat: 'resource', size: 3, count: 7, hp: 1450 },
  { id: 'ecoll', name: 'Elixir Collector', ab: 'ec', cat: 'resource', size: 3, count: 7, hp: 1450 },
  { id: 'drill', name: 'Dark Elixir Drill', ab: 'dd', cat: 'resource', size: 3, count: 3, hp: 1650 },

  // ---- army and utility
  { id: 'herohall', name: 'Hero Hall', ab: 'HH', cat: 'army', size: 4, count: 1, hp: 6200 },
  { id: 'camp', name: 'Army Camp', ab: 'ac', cat: 'army', size: 4, count: 4, hp: 950 },
  { id: 'workshop', name: 'Workshop', ab: 'ws', cat: 'army', size: 4, count: 1, hp: 1800 },
  { id: 'barracks', name: 'Barracks', ab: 'bk', cat: 'army', size: 3, count: 1, hp: 1520 },
  { id: 'dbarracks', name: 'Dark Barracks', ab: 'db', cat: 'army', size: 3, count: 1, hp: 1100 },
  { id: 'sbarracks', name: 'Squad Barracks', ab: 'sb', cat: 'army', size: 3, count: 1, hp: 1160 },
  { id: 'lab', name: 'Laboratory', ab: 'lb', cat: 'army', size: 3, count: 1, hp: 1550 },
  { id: 'spellf', name: 'Spell Factory', ab: 'sf', cat: 'army', size: 3, count: 1, hp: 1220 },
  { id: 'dspellf', name: 'Dark Spell Factory', ab: 'df', cat: 'army', size: 3, count: 1, hp: 1070 },
  { id: 'smith', name: 'Blacksmith', ab: 'bs', cat: 'army', size: 3, count: 1, hp: 1700 },
  { id: 'pet', name: 'Pet House', ab: 'ph', cat: 'army', size: 3, count: 1, hp: 1400 },
  { id: 'helper', name: 'Helper Hut', ab: 'hh', cat: 'army', size: 3, count: 1, hp: 500 },
  { id: 'bob', name: "B.O.B's Hut", ab: 'bo', cat: 'army', size: 2, count: 1, hp: 250, keepOut: true },

  // ---- traps
  { id: 'giga', name: 'Giga Bomb', ab: 'GG', cat: 'trap', size: 2, count: 1, val: 6, near: ['th'], dist: 1.5,
    trap: { r: 3.5, tg: 'ga', kind: 'bomb', dmg: 1400 } },
  { id: 'tornado', name: 'Tornado Trap', ab: 'To', cat: 'trap', size: 1, count: 1, val: 5, near: ['th'], dist: 2,
    trap: { r: 3, tg: 'ga', kind: 'tornado', dur: 7 } },
  { id: 'gbomb', name: 'Giant Bomb', ab: 'GB', cat: 'trap', size: 2, count: 8, val: 2, near: ['outer', 'spiky'], dist: 1.5,
    trap: { r: 2, tg: 'g', kind: 'bomb', dmg: 490 } },
  { id: 'sam', name: 'Seeking Air Mine', ab: 'SM', cat: 'trap', size: 1, count: 9, val: 3, near: ['ad'], dist: 2.5,
    trap: { r: 4, tg: 'a', kind: 'mine', dmg: 3350 } },
  { id: 'airbomb', name: 'Air Bomb', ab: 'AB', cat: 'trap', size: 1, count: 8, val: 2, near: ['ad', 'xbow', 'sweeper'], dist: 3,
    trap: { r: 4, tg: 'a', kind: 'bomb', dmg: 450 } },
  { id: 'skel', name: 'Skeleton Trap', ab: 'Sk', cat: 'trap', size: 1, count: 4, val: 2, near: ['inferno', 'mono', 'cc'], dist: 2,
    trap: { r: 5, tg: 'ga', kind: 'skel', dur: 2 } },
  { id: 'spring', name: 'Spring Trap', ab: 'Sp', cat: 'trap', size: 1, count: 10, val: 2, near: ['rico', 'mat', 'bt', 'fc', 'mortar'], dist: 1,
    trap: { r: 1, tg: 'g', kind: 'spring' } },
  { id: 'bomb', name: 'Bomb', ab: 'Bo', cat: 'trap', size: 1, count: 8, val: 1, near: ['bh', 'tesla', 'wt'], dist: 1.5,
    trap: { r: 1.5, tg: 'g', kind: 'bomb', dmg: 200 } },
];

// Shown in the app's "About the data" panel.
export const DATA_NOTES = [
  'Counts assume every merge is done: 3 Multi-Archer Towers, 3 Ricochet Cannons, 1 Multi-Gear Tower, 2 Super Wizard Towers and 2 Firecracker Towers, leaving no Cannons, Archer Towers or Scattershots.',
  'Only the TH19 additions (5th Air Defense, 10th Spring Trap, 350 walls, Spiky Towers, Firecracker Towers, Guardian Shrine) are confirmed by Supercell; other counts come from the wiki alone.',
  'Stand-in damage numbers: Inferno Tower, Monolith, Spell Tower, Spiky Tower, Crafted Defense, Clan Castle, Guardian Shrine and Hero Banners do not have a simple DPS, so the pressure test uses an estimate for each.',
  'X-Bows are scored in air-and-ground mode (11.5 tiles). The Guardian Shrine is scored as a Longshot-style ranged Guardian.',
  'Crafted Defense stats change when the seasonal set rotates (the current set ends 31 Dec 2026).',
  'Supercharge levels are ignored.',
  'Sources disagree on a few values: Air Sweeper arc (105° used; 90° and 120° also quoted) and Guardian Shrine hitpoints (2,000 used; game data says 6,200).',
  'Attack mix and trophy rules come from Legend I battle logs for 1–8 Dec 2026 (about 550,000 battles) and the Ranked Battles rules: 3 stars = 40 trophies, 2 stars = 16 plus 1 per 3% over 50%, and no more than 15 if the Town Hall survives.',
];
