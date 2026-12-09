// Stat layer: turns the game tables (data/game.js), the owner's levels (data/village.js) and
// the mechanics notes in docs/research/ into the plain objects the simulator runs on.
//
// Every number here is either read from the game tables at the right level or is a mechanics
// constant from the research notes. Constants the sources do not give are marked ASSUMED and
// collected in ASSUMPTIONS so they can be tuned during calibration.

import { GAME } from '../../data/game.js';
import { VILLAGE_EXPORT } from '../../data/village.js';
import { DT, angDiff } from './common.js';
import { addZone } from './spells.js';

export const ASSUMPTIONS = {
  projFast: 14, // tiles/s for bolts, rockets, arrows (not in any source)
  projSlow: 8, // tiles/s for lobbed shells
  sweeperGustHalf: 0.35, // rad; width of one Air Sweeper blast (sources say 10, 30 or 60 degrees)
  sweeperPushTime: 1.0, // s a pushed unit is carried
  springDelay: 0.4,
  springStun: 1.5,
  giantBombDelay: 1.0,
  airBombSpeed: 3.0,
  gigaPush: 2.5,
  tornadoPull: 2.6, // tiles/s on the lightest units, scaled down by weight class
  ccGap: 0.45, // s between Clan Castle troops leaving
  heroTerritory: 1.0, // multiplier on the 9/10-tile hero "search radius"
  loggerWidth: 0.8, // half-width of a rolling log
  hunterPoisonDps: 60, // Hero Hunter poison is called negligible; small flat value
  iceHoundFreezeR: 5,
  totemStun: 1.5,
  heroPoison: 0.4, // share of Poison Spell damage a defending hero takes ("much less")
  poisonRamp: 8, // s for a Poison Spell to reach full damage
  spikyBallReach: 8, // tiles the King's ball can jump between buildings
  lifeGemHeroes: true, // other heroes take up Life Gem aura capacity (25 each)
  superValkRage: 6, // s the rage dropped by a dying Super Valkyrie lasts
  frost: { dur: 2, f: 0.7 }, // Frosty / Ice Hound slow on what they hit
  // Rocket Backpack: how far from the flight line the burn reaches a building's footprint. The game table says
  // 1.5 (meaning unclear), the wiki "4 tiles"; the owner's replay screenshots (9 Dec 2026) show 2x2 and 3x3
  // buildings centred 3.3-3.6 tiles from a corner-to-corner flight burnt, one at 5.1 untouched, walls to 2.1
  backpackR: 2.15,
  barrelFlight: 0.8, // s a Sky Wagon barrel is in the air
  launcherSpeed: 14, // tiles/s of a Troop Launcher barrel
  electromiteCd: 1,
  balloonFirst: 0.7, // s a Balloon hovers over a new target before its first bomb
  squadSpacing: 0.5, // tiles between neighbours in a Barch Squad's line
};

const index = (tbl) => {
  const m = new Map();
  for (const x of GAME[tbl]) if (!m.has(x.name)) m.set(x.name, x);
  return m;
};
export const TROOP = index('troops');
export const BUILDING = index('buildings');
export const HERO = index('heroes');
export const EQUIP = index('equipment');
export const PET = index('pets');
export const SPELL = index('spells');
export const TRAPS = index('traps');
export const GUARDIAN = index('guardians');
const BY_ID = new Map();
for (const k of ['buildings', 'traps', 'troops', 'heroes', 'guardians']) for (const x of GAME[k]) BY_ID.set(x._id, x);

export const at = (rec, level) => (level && rec.levels.find((l) => l.level === level)) || rec.levels[rec.levels.length - 1];

// layout type key -> game id
export const GID = {
  th: 1000001, cc: 1000014, shrine: 1000105, mono: 1000077, inferno: 1000027, revenge: 1000086, mgt: 1000079, fs: 1000089,
  xbow: 1000021, ad: 1000012, sweeper: 1000028, st: 1000072, craft: 1000097, swt: 1000102, fc: 1000108, spiky: 1000107,
  mat: 1000084, rico: 1000085, bt: 1000032, wt: 1000011, tesla: 1000019, bh: 1000015, mortar: 1000013, dstor: 1000024,
  gstor: 1000005, estor: 1000003, gmine: 1000004, ecoll: 1000002, drill: 1000023, herohall: 1000071, camp: 1000000,
  workshop: 1000059, barracks: 1000006, dbarracks: 1000026, sbarracks: 1000106, lab: 1000007, spellf: 1000020,
  dspellf: 1000029, smith: 1000070, pet: 1000068, helper: 1000093, bob: 1000064,
  bomb: 12000000, spring: 12000001, gbomb: 12000002, airbomb: 12000005, sam: 12000006, skel: 12000008, tornado: 12000016, giga: 12000020,
};
const WALL_ID = 1000010;

export const LEAGUES = {
  legend1: { name: 'Legend I', b: 1.25, dh: 1.25, g: 1.25, ah: 0.8 },
  legend2: { name: 'Legend II', b: 1.2, dh: 1.2, g: 1.15, ah: 0.85 },
  legend3: { name: 'Legend III', b: 1.15, dh: 1.15, g: 1.1, ah: 0.9 },
  none: { name: 'No modifier', b: 1, dh: 1, g: 1, ah: 1 },
};

// Defensive settings a layout does not fix by itself. All are search variables later.
export const DEFAULT_CFG = {
  league: 'legend1', guardian: 'longshot', craft: 'hunter', hall: 'archer', xbow: 'both', inferno: 'multi', mgt: 'long',
  st1: 'rage', st2: 'invis', heroes: 'king,queen,prince,duke', cc: 'mix', skel: 'air',
};
const HERO_SETS = ['king,queen,prince,duke', 'king,queen,warden,prince', 'king,queen,warden,duke', 'queen,warden,prince,duke', 'king,queen,rc,prince', 'king,queen,rc,duke', 'queen,rc,prince,duke', 'king,warden,prince,duke'];
const HERO_NAMES = { king: 'King', queen: 'Queen', warden: 'Warden', rc: 'Champion', prince: 'Prince', duke: 'Duke' };
export const CC_FILLS = {
  mix: { name: '2 Ice Golems, Dragon, Baby Dragon', troops: [['Ice Golem', 2], ['Dragon', 1], ['Baby Dragon', 1]] },
  dragons: { name: '3 Dragons', troops: [['Dragon', 3]] },
  golems: { name: '4 Ice Golems', troops: [['Ice Golem', 4]] },
  hound: { name: 'Lava Hound, Ice Golem, Headhunters', troops: [['Lava Hound', 1], ['Ice Golem', 1], ['Headhunter', 2]] },
  minions: { name: '5 Super Minions', troops: [['Super Minion', 5]] },
  empty: { name: 'Empty', troops: [] },
};
export const CFG_CHOICES = [
  { key: 'league', label: 'League modifier', options: Object.entries(LEAGUES).map(([k, v]) => [k, v.name]) },
  { key: 'guardian', label: 'Guardian', options: [['longshot', 'Longshot'], ['smasher', 'Smasher'], ['logger', 'Logger']] },
  { key: 'heroes', label: 'Defending heroes', options: HERO_SETS.map((s) => [s, s.split(',').map((h) => HERO_NAMES[h]).join(' · ')]) },
  { key: 'cc', label: 'Clan Castle troops', options: Object.entries(CC_FILLS).map(([k, v]) => [k, v.name]) },
  { key: 'hall', label: 'Town Hall troops', options: [['archer', 'Archer Hall'], ['wizard', 'Wizard Hall'], ['barb', 'Barbarian Hall']] },
  { key: 'inferno', label: 'Inferno Towers', options: [['multi', 'Multi'], ['single', 'Single'], ['mixed', '2 multi, 1 single']] },
  { key: 'xbow', label: 'X-Bows', options: [['both', 'Air and ground'], ['ground', 'Ground only'], ['mixed', 'Two of each']] },
  { key: 'mgt', label: 'Multi-Gear Tower', options: [['long', 'Long range'], ['fast', 'Fast attack']] },
  { key: 'st1', label: 'Spell Tower 1', options: [['rage', 'Rage'], ['invis', 'Invisibility'], ['poison', 'Poison'], ['eq', 'Earthquake']] },
  { key: 'st2', label: 'Spell Tower 2', options: [['rage', 'Rage'], ['invis', 'Invisibility'], ['poison', 'Poison'], ['eq', 'Earthquake']] },
  { key: 'craft', label: 'Crafted defence', options: [['hunter', 'Hero Hunter'], ['candle', 'Hot Candle'], ['cake', 'Cake-A-Pult']] },
  { key: 'skel', label: 'Skeleton Traps', options: [['air', 'Air'], ['ground', 'Ground']] },
];

// ---------------------------------------------------------------- levels
const levelCache = new WeakMap();
// Expand an in-game export into per-building level lists (highest first).
export function resolveLevels(village = VILLAGE_EXPORT) {
  if (!village) village = VILLAGE_EXPORT;
  let lv = levelCache.get(village);
  if (lv) return lv;
  lv = { buildings: {}, traps: {}, walls: [], unit: new Map(), hero: new Map(), guardian: new Map(), craft: {} };
  for (const e of village.buildings || []) {
    if (e.types) {
      for (const ty of e.types) lv.craft[ty.data] = ty.modules.map((m) => m.lvl);
      (lv.buildings[e.data] ||= []).push({ lvl: 1 });
      continue;
    }
    if (e.data === WALL_ID) {
      for (let i = 0; i < (e.cnt || 1); i++) lv.walls.push(e.lvl);
      continue;
    }
    const list = (lv.buildings[e.data] ||= []);
    for (let i = 0; i < (e.cnt || 1); i++) list.push({ lvl: e.lvl, sc: e.supercharge || 0, gear: !!e.gear_up });
  }
  for (const id in lv.buildings) lv.buildings[id].sort((a, b) => b.lvl - a.lvl || b.sc - a.sc);
  lv.walls.sort((a, b) => b - a);
  for (const e of village.traps || []) {
    const list = (lv.traps[e.data] ||= []);
    for (let i = 0; i < (e.cnt || 1); i++) list.push({ lvl: e.lvl });
  }
  for (const id in lv.traps) lv.traps[id].sort((a, b) => b.lvl - a.lvl);
  for (const e of [...(village.units || []), ...(village.siege_machines || [])]) lv.unit.set(e.data, e.lvl);
  for (const e of village.heroes || []) lv.hero.set(e.data, e.lvl);
  for (const e of village.guardians || []) lv.guardian.set(e.data, e.lvl);
  levelCache.set(village, lv);
  return lv;
}

const WALL_REC = BUILDING.get('Wall');
export function wallHpAt(lv, i) {
  const L = lv.walls.length ? lv.walls[Math.min(i, lv.walls.length - 1)] : 0;
  return at(WALL_REC, L).hitpoints;
}

// ---------------------------------------------------------------- unit stat blocks
const kindCache = new Map();
// Generic troop from the game table. extra overrides or adds behaviour fields (see units.js).
export function troopKind(name, level, extra, tag = '') {
  const key = `${name}|${level || 'max'}|${tag}`;
  let k = kindCache.get(key);
  if (k) return k;
  const rec = TROOP.get(name) || PET.get(name);
  if (!rec) throw new Error(`Unknown troop: ${name}`);
  const L = at(rec, level);
  const cd = (rec.attack_speed || 1000) / 1000;
  k = {
    key, name, hp: L.hitpoints, dps: L.dps, dmg: L.dps * cd, cd, range: (rec.attack_range || 0) / 100,
    speed: (rec.movement_speed || 0) / 100, fly: !!rec.is_flying, air: !!rec.is_air_targeting, ground: !!rec.is_ground_targeting,
    housing: rec.housing_space || 0, deathDmg: L.death_damage || 0, weight: rec.warden_weight ?? 3, fight: true,
    ...extra,
  };
  kindCache.set(key, k);
  return k;
}
export const customKind = (key, make) => {
  let k = kindCache.get(key);
  if (!k) {
    k = make();
    k.key = key;
    kindCache.set(key, k);
  }
  return k;
};

// Freeze everything hostile to `side` within r for dur seconds (Ice Golem / Ice Hound deaths).
export function freezeAround(bt, x, y, r, dur, side, quiet) {
  const until = bt.t + dur;
  if (side === 0) {
    for (const b of bt.B) {
      if (b.alive && b.w && !b.hidden && !b.w.retal && Math.hypot(b.cx - x, b.cy - y) <= r + b.hr) {
        b.offUntil = Math.max(b.offUntil, until);
        b.ramp = 0;
      }
    }
    for (const u of bt.dfn) if (u.alive && Math.hypot(u.x - x, u.y - y) <= r) u.stunUntil = Math.max(u.stunUntil, until);
  } else {
    for (const u of bt.att) if (u.alive && !u.k.siege && Math.hypot(u.x - x, u.y - y) <= r) u.stunUntil = Math.max(u.stunUntil, until);
  }
  if (!quiet) bt.note('spell', 'Freeze', +x.toFixed(1), +y.toFixed(1), { r, dur, color: 'rgba(120,200,255,0.22)' });
}

// Troops as they behave when defending (Clan Castle, Halls): no leash, they chase across the map.
const DEF_EXTRA = {
  'Ice Golem': { onDeath: (bt, u) => freezeAround(bt, u.x, u.y, 5.5, 3.5, 1) },
  Dragon: { splashR: 0.3 },
  'Baby Dragon': { splashR: 0.3 },
  Wizard: { splashR: 0.3 },
  'Lava Hound': {
    onDeath: (bt, u) => {
      const pup = customKind('d-lavapup', () => ({ name: 'Lava Pup', hp: 50, dps: 35, dmg: 35, cd: 1, range: 2, speed: 4, fly: true, air: true, ground: true, housing: 1, ai: 'guard', noTrigger: true }));
      for (let i = 0; i < 16; i++) bt.spawn(pup, u.x + Math.cos(i * 0.39) * 1.2, u.y + Math.sin(i * 0.39) * 1.2, 1);
    },
  },
};
export function defendingTroop(name, level) {
  return troopKind(name, level, { ai: 'guard', ...(DEF_EXTRA[name] || {}) }, 'def');
}

const HERO_DEF = {
  king: ['Barbarian King', 9], queen: ['Archer Queen', 10], warden: ['Grand Warden', 10], rc: ['Royal Champion', 9],
  prince: ['Minion Prince', 10], duke: ['Dragon Duke', 10],
};
// A hero defending at a banner: table hp/dps at the owner's level, league modifier, no equipment, no pet.
export function heroDefender(key, lv, league) {
  const [name, search] = HERO_DEF[key];
  const rec = HERO.get(name);
  const level = lv.hero.get(rec._id);
  const m = LEAGUES[league] || LEAGUES.none;
  return customKind(`dh|${key}|${level}|${league}`, () => {
    const L = at(rec, level);
    const cd = rec.attack_speed / 1000;
    return {
      name: `${name} (defending)`, hp: L.hitpoints * m.dh, dps: L.dps * m.dh, dmg: L.dps * cd * m.dh, cd, range: rec.attack_range / 100,
      speed: rec.movement_speed / 100, fly: !!rec.is_flying, air: !!rec.is_air_targeting, ground: !!rec.is_ground_targeting,
      hero: true, ai: 'guard', leash: search * ASSUMPTIONS.heroTerritory, housing: 25, draw: 1.4, poisonMul: ASSUMPTIONS.heroPoison,
    };
  });
}

const GUARD = { longshot: 'Longshot', smasher: 'Smasher', logger: 'Logger' };
export function guardianDefender(key, lv, league) {
  const name = GUARD[key];
  const rec = GUARDIAN.get(name);
  const level = lv.guardian.get(rec._id);
  const m = LEAGUES[league] || LEAGUES.none;
  return customKind(`g|${key}|${level}|${league}`, () => {
    const L = at(rec, level);
    const cd = rec.attack_speed / 1000;
    const k = {
      name, hp: L.hitpoints * m.g, dps: L.dps * m.g, dmg: L.dps * cd * m.g, cd, range: rec.attack_range / 100, speed: rec.movement_speed / 100,
      fly: false, air: true, ground: true, ai: 'guard', guardian: true, poisonMul: 0.3, housing: 30, draw: 1.5,
    };
    if (key === 'longshot') Object.assign(k, { leash: 19, splashR: 1, layer: true, deathDmg: 1000, deathR: 3.5, deathAir: true });
    if (key === 'smasher') {
      Object.assign(k, {
        leash: 14, splashR: 2.5,
        onTownHallDown: (bt, u) => {
          u.dmgMul *= 1.6;
          u.spdMul *= 1.6;
        },
        onDeath: (bt, u) => addZone(bt, { kind: 'fury', x: u.x, y: u.y, r: 5, t1: bt.t + 18, dmg: 1.6, heroDmg: 1.3 }),
      });
    }
    if (key === 'logger') {
      Object.assign(k, {
        leash: 15,
        // a log rolls from the Logger through its target and 6 tiles beyond, hitting both layers
        strike: (bt, u, tg, tt, dmg) => {
          const dx = tg.x - u.x;
          const dy = tg.y - u.y;
          const d = Math.hypot(dx, dy) || 1;
          const len = d + 6;
          const ux = dx / d;
          const uy = dy / d;
          for (const a of bt.att) {
            if (!a.alive) continue;
            const px = a.x - u.x;
            const py = a.y - u.y;
            const along = px * ux + py * uy;
            if (along < 0 || along > len) continue;
            if (Math.abs(px * uy - py * ux) > ASSUMPTIONS.loggerWidth) continue;
            bt.hurt(a, dmg, u);
            if (a.alive && !a.k.noPush) {
              a.x += ux;
              a.y += uy;
            }
          }
        },
      });
    }
    return k;
  });
}

const skeleton = (air) =>
  customKind(`skel|${air}`, () => ({
    name: 'Skeleton', hp: 45, dps: 30, dmg: 21, cd: 0.7, range: 0.4, speed: air ? 2.2 : 3, fly: air, air, ground: !air, housing: 1, ai: 'guard', noTrigger: true,
  }));

// ---------------------------------------------------------------- spell tower spells
const noTrigger = (u) => !u.k.noTrigger;
const TOWER_SPELL = {
  rage: {
    rMax: 9, air: true, ground: true, cd: 70, first: 1.2,
    cast: (bt, b) => {
      addZone(bt, { kind: 'fury', x: b.cx, y: b.cy, r: 5, t1: bt.t + 18, dmg: 1.6, heroDmg: 1.3 });
      bt.note('spell', 'Rage tower', b.cx, b.cy, { r: 5, dur: 18, color: 'rgba(255,90,70,0.16)' });
    },
  },
  poison: {
    rMax: 9, air: true, ground: true, cd: 70, first: 1.2,
    cast: (bt, b, w, u) => {
      const x = u ? u.x : b.cx;
      const y = u ? u.y : b.cy;
      addZone(bt, { kind: 'poison', side: 1, x, y, r: 5, t1: bt.t + 12, dps: 60, ramp: 6, slowMove: 0.35, slowAtk: 0.25, src: b });
      bt.note('spell', 'Poison tower', x, y, { r: 5, dur: 12, color: 'rgba(160,220,60,0.18)' });
    },
  },
  invis: {
    onDamage: true, r: 4.5, cd: 50, first: 0,
    cast: (bt, b) => {
      addZone(bt, { kind: 'cloak', x: b.cx, y: b.cy, r: 4.5, t1: bt.t + 4.5, src: b });
      bt.note('spell', 'Invisibility tower', b.cx, b.cy, { r: 4.5, dur: 4.5, color: 'rgba(200,200,255,0.2)' });
    },
  },
  eq: {
    rMax: 9, air: false, ground: true, cd: 50, first: 1.2,
    cast: (bt, b, w, u) => {
      const x = u ? u.x : b.cx;
      const y = u ? u.y : b.cy;
      bt.splash(x, y, 4.7, 0, 0, false, true, b, (a) => {
        const n = (a.quakes = (a.quakes || 0) + 1);
        bt.hurt(a, (a.max * 0.3) / (2 * n - 1), b);
      });
      bt.note('spell', 'Earthquake tower', x, y, { r: 4.7, dur: 1, color: 'rgba(190,150,90,0.25)' });
    },
  },
};

// ---------------------------------------------------------------- buildings
const DEF_TYPES = new Set(['mono', 'inferno', 'revenge', 'mgt', 'fs', 'xbow', 'ad', 'sweeper', 'st', 'craft', 'swt', 'fc', 'spiky', 'mat', 'rico', 'bt', 'wt', 'tesla', 'bh', 'mortar']);
const STORAGE = new Set(['gstor', 'estor', 'dstor']);
const RESOURCE = new Set(['gstor', 'estor', 'dstor', 'gmine', 'ecoll', 'drill']);
const SEASONAL = { hunter: 'Hero Hunter', candle: 'Hot Candle', cake: 'Cake-A-Pult' };

function pickMode(setting, n, a, b) {
  if (setting === 'mixed') return n % 2 === 0 ? a : b;
  return setting;
}

function weaponFor(t, it, rec, L, e, cfg, m, lv, nth) {
  const A = ASSUMPTIONS;
  const LB = m.b;
  const cd = (L.attack_speed || 1000) / 1000;
  const sc = e && e.sc >= 1 && L.supercharge ? L.supercharge.levels[0].dps_buff : 0;
  const dps = (L.dps || 0) + sc;
  const rMax = (L.attack_range || 0) / 100;
  const rMin = (L.min_range || 0) / 100;
  const name = rec.name;
  const both = { air: true, ground: true };
  switch (t) {
    case 'ad':
      return { kind: 'shoot', name, rMin, rMax, air: true, ground: false, dmg: dps * cd * LB, cd, proj: A.projFast };
    case 'sweeper':
      return { kind: 'sweep', name, rMin: 1, rMax, air: true, ground: false, cd, arcHalf: ((rec.cone_angle || 105) * Math.PI) / 360, gust: A.sweeperGustHalf, proj: 9, push: { dist: 1.6 + 0.4 * (L.level - 1), dur: A.sweeperPushTime } };
    case 'mortar': {
      if (e && e.gear && L.alt) {
        // geared up: three shells half a second apart in a five-second cycle
        return { kind: 'shoot', name: 'Burst Mortar', rMin, rMax, air: false, ground: true, dmg: (((L.alt.dps + sc) * 5) / 3) * LB, cd: 5, burst: { n: 3, gap: 0.5 }, splashR: 1.5, lands: true, proj: A.projSlow };
      }
      return { kind: 'shoot', name, rMin, rMax, air: false, ground: true, dmg: dps * cd * LB, cd, splashR: 1.5, lands: true, proj: A.projSlow };
    }
    case 'wt':
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: dps * cd * LB, cd, splashR: 1, layer: true, proj: A.projFast };
    case 'tesla':
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: dps * cd * LB, cd, proj: 0, revealR: 6, revealPct: 51 };
    case 'xbow': {
      const mode = it.m || pickMode(cfg.xbow, nth, 'both', 'ground');
      if (mode === 'ground') return { kind: 'beam', name, rMin, rMax, air: false, ground: true, dps: dps * LB };
      return { kind: 'beam', name, rMin, rMax: (L.alt?.attack_range || 1150) / 100, ...both, dps: (L.alt?.dps ?? dps) * LB };
    }
    case 'inferno': {
      const mode = it.m || (cfg.inferno === 'mixed' ? (nth === 2 ? 'single' : 'multi') : cfg.inferno);
      if (mode === 'single') {
        // three damage stages on one target; ratios hold at every level (155 / 330 / 3300 at level 12)
        return { kind: 'beam', name: 'Inferno Tower (single)', rMin, rMax, ...both, dps: dps * LB, ramp: [1.5, dps * LB, 5.25, dps * (330 / 155) * LB, dps * (3300 / 155) * LB] };
      }
      return { kind: 'multi', name: 'Inferno Tower (multi)', rMin, rMax: (L.alt?.attack_range || 1000) / 100, ...both, dps: (L.alt?.dps ?? dps) * LB + sc * LB, n: L.level >= 8 ? 6 : 5 };
    }
    case 'bt':
      return { kind: 'shoot', name, rMin, rMax, air: false, ground: true, dmg: dps * cd * LB, cd, splashR: 1.5, proj: A.projSlow, deathDmg: 700 - 50 * Math.max(0, 13 - L.level), deathR: 2.75, deathDelay: 1 };
    case 'mono':
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: dps * cd * LB, cd, pct: 0.15, proj: A.projFast };
    case 'mgt': {
      if ((it.m || cfg.mgt) === 'fast' && L.alt) {
        // bursts of four balls 0.192 s apart in a 0.958 s cycle
        return { kind: 'shoot', name: 'Multi-Gear Tower (fast)', rMin, rMax: L.alt.attack_range / 100, ...both, dmg: ((L.alt.dps * 0.958) / 4) * LB, cd: 0.958, burst: { n: 4, gap: 0.192 }, proj: A.projFast };
      }
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: dps * cd * LB, cd, proj: A.projFast };
    }
    case 'mat':
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: L.damage * LB, cd, n: 3, focus: true, proj: A.projFast };
    case 'rico':
      return { kind: 'shoot', name, rMin, rMax, air: false, ground: true, dmg: dps * cd * LB, cd, bounce: { r: 3.5, dmg: dps * cd * 0.7 * LB }, proj: A.projFast };
    case 'fs': {
      // twenty shots over 1.216 s, then a pause: 2.232 s per cycle, each shot passes through two units
      return { kind: 'spit', name, rMin, rMax, ...both, arcHalf: ((rec.cone_angle || 150) * Math.PI) / 360, dmg: ((dps * 2.232) / 20) * LB, shots: 20, gap: 0.064, rest: 1.0167, pierce: 2, width: 0.6 };
    }
    case 'revenge': {
      const d1 = (L.level >= 2 ? 500 : 450) * LB;
      const d2 = (L.level >= 2 ? 250 : 225) * LB;
      const base = { kind: 'shoot', name, rMin, rMax, ...both, proj: A.projFast };
      return {
        name, stages: [
          { ...base, after: 5, dmg: d1, cd: 1.2 },
          { ...base, after: 25, dmg: d2, cd: 0.6, chain: { n: 2, r: 2, keep: 0.6 } },
          { ...base, after: 50, dmg: d2, cd: 0.35, chain: { n: 3, r: 2, keep: 0.6 } },
        ],
      };
    }
    case 'swt':
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: dps * cd * LB, cd, fan: { n: 15, r: 4, mul: 0.4 }, proj: 0 };
    case 'spiky':
      return { kind: 'react', name, retal: (L.level >= 2 ? 0.09 : 0.06) * LB };
    case 'fc': {
      const hit = dps * cd;
      const mid = L.level >= 2 ? 385 : 365;
      const far = L.level >= 2 ? 200 : 190;
      return { kind: 'shoot', name, rMin, rMax, ...both, dmg: hit * LB, cd, proj: A.projFast, back: { half: Math.PI / 4, len: 5, near: 1, mid: mid / hit, far: far / hit } };
    }
    case 'bh':
      return { kind: 'hut', name, rMin, rMax, ...both, dmg: dps * cd * LB, cd, proj: 0, repair: { r: 7, rate: 100 - 5 * Math.max(0, 9 - L.level) } };
    case 'st': {
      const mode = it.m || (nth === 0 ? cfg.st1 : cfg.st2);
      return { kind: 'spell', name: `Spell Tower (${mode})`, ...TOWER_SPELL[mode] };
    }
    case 'craft': {
      const key = it.m || cfg.craft;
      const sd = rec.seasonal_defenses.find((s) => s.name === SEASONAL[key]);
      if (!sd) return null;
      const mods = lv.craft[sd._id] || [10, 10, 10];
      const mod = (i) => at(sd.modules[i], mods[i]).ability_data;
      const dmgMod = mod(1);
      if (key === 'hunter') {
        return { kind: 'shoot', name: sd.name, rMin: 0, rMax: 9.5, ...both, dmg: dmgMod.DPS * 0.6 * LB, cd: 0.6, heroMul: 2, proj: A.projFast, slow: { dur: 3, move: 0.54, atk: 0.32 }, hp: mod(0).HealthOverride };
      }
      if (key === 'candle') {
        // six flames, dropping to four and three as it melts; the clock starts with the first building lost
        const t1 = 61 + ((mods[2] - 2) * 16) / 8;
        const t2 = 98 + ((mods[2] - 2) * 33) / 8;
        return {
          kind: 'multi', name: sd.name, rMin: 0, rMax: 10.5, ...both, dps: (dmgMod.Damage / 0.5) * LB, hp: mod(0).HealthOverride,
          n: (bt, b) => {
            if (!bt.destroyed) return 6;
            if (b.meltT === undefined) b.meltT = bt.t;
            const dt = bt.t - b.meltT;
            return dt < t1 ? 6 : dt < t2 ? 4 : 3;
          },
        };
      }
      return { kind: 'shoot', name: sd.name, rMin: 3, rMax: 12, ...both, dmg: dmgMod.DPS * 3 * LB, cd: 3, splashR: 2.5, lands: true, layer: true, proj: A.projSlow, hp: mod(0).HealthOverride };
    }
    case 'th': {
      const hall = cfg.hall;
      const [tn, n, wave] = hall === 'wizard' ? ['Wizard', 4, 1] : hall === 'barb' ? ['Barbarian', 15, 3] : ['Archer', 15, 4];
      const k = defendingTroop(tn, lv.unit.get(TROOP.get(tn)._id));
      return { kind: 'release', name: `${tn} Hall`, rMax: 13, air: hall !== 'barb', ground: true, sees: noTrigger, troops: Array(n).fill(k), gap: hall === 'wizard' ? 0.128 : 0.5 / wave, first: 0 };
    }
    case 'cc': {
      const fill = CC_FILLS[cfg.cc] || CC_FILLS.empty;
      const troops = [];
      for (const [tn, n] of fill.troops) for (let i = 0; i < n; i++) troops.push(defendingTroop(tn));
      troops.sort((a, b) => a.housing - b.housing);
      return { kind: 'release', name: 'Clan Castle', rMax: 13, air: true, ground: true, sees: noTrigger, troops, gap: A.ccGap, first: 0.3 };
    }
    default:
      return null;
  }
}

// One building of the base. `e` is the owner's level entry ({ lvl, sc, gear }) or null for max level.
export function buildingSpec(it, d, e, cfg, league, lv, n = 0) {
  const rec = BY_ID.get(GID[it.t]);
  const L = at(rec, e?.lvl);
  const m = LEAGUES[league] || LEAGUES.none;
  const s = d.size;
  const hb = rec.hitbox_width ?? s;
  const w = weaponFor(it.t, it, rec, L, e, cfg, m, lv, n);
  let max = L.hitpoints;
  if (e && e.sc >= 2 && L.supercharge) max += L.supercharge.levels[1].hitpoints_buff;
  if (w && w.hp) max = w.hp;
  return {
    t: it.t, name: rec.name, x: it.x, y: it.y, s, cx: it.x + s / 2, cy: it.y + s / 2, hb, hr: hb / 2, max,
    counts: true, isDef: DEF_TYPES.has(it.t), storage: STORAGE.has(it.t), resource: RESOURCE.has(it.t), noQuake: STORAGE.has(it.t),
    startsHidden: it.t === 'tesla', face: ((it.r | 0) * Math.PI) / 4, w, level: L.level,
  };
}

// ---------------------------------------------------------------- traps
export function trapSpec(it, d, e, cfg) {
  const A = ASSUMPTIONS;
  const rec = BY_ID.get(GID[it.t]);
  const L = at(rec, e?.lvl);
  const s = d.size;
  const base = { t: it.t, name: rec.name, x: it.x + s / 2, y: it.y + s / 2, trig: rec.trigger_radius / 100, air: !!rec.air_trigger, ground: !!rec.ground_trigger, dmg: L.damage, level: L.level, sees: noTrigger };
  switch (it.t) {
    case 'bomb':
      return { ...base, kind: 'bomb', r: 3, delay: 1.5 };
    case 'gbomb':
      return { ...base, kind: 'bomb', r: L.level >= 12 ? 4.2 : 4.0, delay: A.giantBombDelay };
    case 'airbomb':
      return { ...base, kind: 'airbomb', r: 3, delay: 0.5, speed: A.airBombSpeed };
    case 'giga':
      return { ...base, kind: 'bomb', r: 4.5, delay: 1, needHousing: 18, push: { dist: A.gigaPush, dur: 0.5 } };
    case 'spring':
      return { ...base, kind: 'spring', r: 1, delay: A.springDelay, cap: L.level >= 5 ? 18 : 8 + 2 * L.level, heavyDmg: L.damage, heavyStun: A.springStun };
    case 'sam':
      return { ...base, kind: 'mine', delay: 0.3, speed: 3.5, sees: (u) => !u.k.noTrigger && !u.k.noMine && (u.k.housing >= 5 || u.k.siege || u.k.hero || u.k.pet) };
    case 'skel': {
      const air = (it.m || cfg.skel) === 'air';
      return { ...base, kind: 'skel', air, ground: !air, delay: 0.5, n: L.level, unit: skeleton(air) };
    }
    case 'tornado':
      return { ...base, kind: 'tornado', r: 3, delay: 0.3, dur: L.level >= 3 ? 7 : 5 + L.level * 0.5, dps: 8, pull: A.tornadoPull };
    default:
      return { ...base, kind: 'bomb', r: 3, delay: 1 };
  }
}

export { DT, angDiff };
