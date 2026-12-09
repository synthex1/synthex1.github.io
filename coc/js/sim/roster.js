// Attacking side: troops, siege machines, heroes with their equipment and pets, and spells.
//
// Attackers are other Legend players, so everything here is at maximum level and attacking
// heroes carry the league penalty. Numbers come from the game tables where a row exists and
// from docs/research/mechanics-*.md otherwise; guesses are in stats.js ASSUMPTIONS.

import { DT, rectDist } from './common.js';
import { addZone, quake } from './spells.js';
import { ASSUMPTIONS as A, LEAGUES, HERO, EQUIP, at, troopKind, customKind, freezeAround } from './stats.js';

const CENTER = 22;

// ---------------------------------------------------------------- helpers
// Buildings and defending units near the segment from (x0, y0) along unit vector (ux, uy).
// With `foot` the strip only has to touch a building's footprint square (how far the square
// reaches towards the line depends on the line's direction); otherwise its hitbox.
function alongLine(bt, x0, y0, ux, uy, len, r, onBuilding, onUnit, foot) {
  const reach = foot ? (Math.abs(ux) + Math.abs(uy)) / 2 : 0;
  for (const b of bt.B) {
    if (!b.alive) continue;
    const px = b.cx - x0;
    const py = b.cy - y0;
    const along = px * ux + py * uy;
    const half = foot ? b.s * reach : b.hr;
    if (along < -half || along > len + half) continue;
    if (Math.abs(px * uy - py * ux) <= r + half) onBuilding(b, Math.max(0, along));
  }
  if (onUnit) {
    for (const d of bt.dfn) {
      if (!d.alive) continue;
      const px = d.x - x0;
      const py = d.y - y0;
      const along = px * ux + py * uy;
      if (along < 0 || along > len) continue;
      if (Math.abs(px * uy - py * ux) <= r) onUnit(d, along);
    }
  }
}

// Direction a hero is "facing": at its target, else at the middle of the base.
function facing(u) {
  if (u.aim) return u.aim;
  const tg = u.tgt && u.tgt.alive ? u.tgt : null;
  const tx = tg ? (u.tt === 1 ? tg.cx : tg.x) : CENTER;
  const ty = tg ? (u.tt === 1 ? tg.cy : tg.y) : CENTER;
  const dx = tx - u.x;
  const dy = ty - u.y;
  const d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}

// Chain lightning from a struck target to nearby buildings (Electro Fangs, Electromites).
function chainFrom(bt, u, x, y, first, dmg, n, r, keep) {
  const seen = new Set([first]);
  for (let i = 0; i < n; i++) {
    let best = null;
    let bd = r;
    for (const b of bt.B) {
      if (!b.alive || b.hidden || seen.has(b) || bt.t < b.hideUntil) continue;
      const d = rectDist(x, y, b);
      if (d <= bd) {
        bd = d;
        best = b;
      }
    }
    if (!best) break;
    seen.add(best);
    bt.hit(best, dmg, u, 'chain');
    dmg *= keep;
    x = best.cx;
    y = best.cy;
  }
}

const frostHit = (bt, u, tg, tt) => {
  if (tt === 1 && tg.alive) {
    tg.slowUntil = bt.t + A.frost.dur;
    tg.slowF = A.frost.f;
  }
};

// ---------------------------------------------------------------- troops
const T = (name, extra, level) => troopKind(name, level, extra, 'att');

const icePup = () =>
  customKind('a-icepup', () => ({ name: 'Ice Pup', hp: 50, dps: 35, dmg: 35, cd: 1, range: 2.25, speed: 4, fly: true, air: true, ground: true, housing: 1, weight: 0.5, fight: true, onHit: frostHit }));

const electromite = () =>
  customKind('a-electromite', () => ({
    name: 'Electromite', hp: 600, dps: 376, dmg: 376, cd: A.electromiteCd, range: 2, speed: 3, fly: false, air: false, ground: true, housing: 3, weight: 1, jump: true,
    onHit: (bt, u, tg, tt, dmg) => tt === 1 && chainFrom(bt, u, tg.cx, tg.cy, tg, dmg * 0.8, 2, 3, 0.8),
  }));

const ruinKnight = () =>
  customKind('a-ruinknight', () => ({ name: 'Ruin Knight', hp: 4100, dps: 360, dmg: 360, cd: 1, range: 0.6, speed: 1.75, fly: false, air: false, ground: true, housing: 18, weight: 10, wallMul: 3, fight: true }));

// A temporary boost from the moment of deployment (Super Barbarian's rage, Rocket Balloon's boosters).
const boosted = (dur, dmg, spd) => (bt, u) => {
  const m = (u.k.speed + spd) / u.k.speed;
  u.dmgMul *= dmg;
  u.spdMul *= m;
  bt.later(dur, () => {
    u.dmgMul /= dmg;
    u.spdMul /= m;
  });
};

const BALLOON = { prefer: ['def', 'any'], fight: false, first: A.balloonFirst, splashR: 1.2, splashBuildings: true, deathR: 1.2, halfBoost: true, trapDr: 0.8 };

const TROOP_EXTRA = {
  Balloon: BALLOON,
  // boosters: +6.5 tiles/s for the first 4 s
  'Rocket Balloon': { ...BALLOON, onSpawn: boosted(4, 1, 6.5) },
  // falls and explodes like a Balloon when shot down
  'Dragon Rider': { prefer: ['def', 'any'], fight: false, halfBoost: true, deathR: 2 },
  // rage for the first 8 s: +70 % damage, +2 tiles/s
  'Super Barbarian': { onSpawn: boosted(8, 1.7, 2) },
  'Ruin Witch': {
    ai: 'witch', fight: false, passive: true, knights: 10, weight: 1,
    onSpawn: (bt, u) => {
      u.knights = 0;
      u.vac = 0;
    },
    onDeath: (bt, u) => {
      if (u.rub && !u.rub.rubGone) u.rub.rubTaken = null;
    },
  },
  'Ice Hound': {
    prefer: ['ad', 'def', 'any'], fight: false, halfBoost: true, onHit: frostHit,
    onDeath: (bt, u) => {
      freezeAround(bt, u.x, u.y, A.iceHoundFreezeR, 5.75, 0);
      for (let i = 0; i < 18; i++) bt.spawn(icePup(), u.x + Math.cos(i * 0.35) * 1.3, u.y + Math.sin(i * 0.35) * 1.3, 0);
    },
  },
  // stage 1 for 1.7 s on one target, then x2, then x20 after 3.2 s
  'Inferno Dragon': { cont: true, beam: [1.7, 93, 3.2, 186, 1860] },
  Dragon: { splashR: 0.3 },
  'Baby Dragon': { splashR: 0.3 },
  Wizard: { splashR: 0.3 },
  Healer: { ai: 'healer', fight: false, passive: true, heal: 58.8, heroHeal: 69.3 / 58.8, stack: [1, 1, 0.9, 0.9, 0.7, 0.4, 0.1, 0], splashR: 1.5, weight: 2 },
  'Super Bowler': {
    // the boulder lands three times, three tiles apart, on the line of the throw
    strike: (bt, u, tg, tt, dmg) => {
      const tx = tt === 1 ? tg.cx : tt === 2 ? tg.x : (tg % 44) + 0.5;
      const ty = tt === 1 ? tg.cy : tt === 2 ? tg.y : Math.floor(tg / 44) + 0.5;
      const dx = tx - u.x;
      const dy = ty - u.y;
      const d = Math.hypot(dx, dy) || 1;
      const first = Math.min(d, 3.2);
      for (let i = 0; i < 3; i++) {
        const x = u.x + (dx / d) * (first + 3 * i);
        const y = u.y + (dy / d) * (first + 3 * i);
        bt.later(0.15 + 0.25 * i, () => {
          bt.blast(x, y, 0.6, dmg, u, 1);
          bt.splash(x, y, 0.6, dmg, 1, false, true, u);
        });
      }
    },
  },
  'Ice Golem': { prefer: ['def', 'any'], fight: false, halfBoost: true, onHit: frostHit, onDeath: (bt, u) => freezeAround(bt, u.x, u.y, 7.5, 9, 0) },
  'Super Wall Breaker': { ai: 'breaker', fight: false, wallMul: 40, splashR: 1.6, suicide: true, deathR: 1.6, deathWallMul: 40, bomb: true },
  'Wall Breaker': { ai: 'breaker', fight: false, wallMul: 40, splashR: 2, suicide: true, deathR: 2, deathWallMul: 40, bomb: true },
  Valkyrie: { splashR: 1, splashBuildings: true },
  'Super Valkyrie': {
    splashR: 1, splashBuildings: true,
    onDeath: (bt, u) => {
      addZone(bt, { kind: 'rage', x: u.x, y: u.y, r: 4, t1: bt.t + A.superValkRage, dmg: 2.6, spd: 3.25, linger: 1, heroShare: 0.5 });
      bt.note('spell', 'Rage', +u.x.toFixed(1), +u.y.toFixed(1), { r: 4, dur: A.superValkRage, color: 'rgba(200,80,255,0.18)' });
    },
  },
  'Apprentice Warden': {
    ai: 'warden', jump: true, follow: 3.5,
    // Life aura: +26 % hitpoints for friends within 7 tiles (not sieges or Totems, not himself)
    tick: (bt, u) => {
      if (bt.tick % 5) return;
      for (const a of bt.att) {
        if (!a.alive || a === u || a.app || a.k.siege || a.k.noAura) continue;
        const dx = a.x - u.x;
        const dy = a.y - u.y;
        if (dx * dx + dy * dy > 49) continue;
        a.app = true;
        a.max *= 1.26;
        a.hp *= 1.26;
      }
    },
  },
  Headhunter: { jump: true, aggro: 6 },
  'Super Yeti': {
    onSpawn: (bt, u) => {
      u.mites = 14;
      u.miteAt = 800;
      u.taken = 0;
    },
    onHurt: (bt, u, dmg) => {
      u.taken += dmg;
      while (u.mites > 0 && u.taken >= u.miteAt) {
        u.miteAt += 400;
        u.mites--;
        bt.spawn(electromite(), u.x + (bt.rng.float() - 0.5), u.y + (bt.rng.float() - 0.5), 0);
      }
    },
    onDeath: (bt, u) => {
      for (; u.mites > 0; u.mites--) bt.spawn(electromite(), u.x + (bt.rng.float() - 0.5) * 2, u.y + (bt.rng.float() - 0.5) * 2, 0);
    },
  },
};

export function troop(name, level) {
  const k = T(name, TROOP_EXTRA[name], level);
  if (name === 'Ruin Witch' && !k.knight) k.knight = ruinKnight();
  if (k.bomb && !k.armed) {
    // Wall Breakers: the charge they carry goes off with their hit; killed early, only the death blast does
    k.armed = true;
    k.dmg = k.dps * k.cd + k.deathDmg;
  }
  return k;
}

// Barch Squad: 15 Barbarians in a line facing the middle of the base, then 15 Archers a tile
// behind them 0.4 s later. One splash hit harms at most five members of a squad.
export function barchSquad(bt, x, y) {
  const squad = (bt.squadN = (bt.squadN || 0) + 1);
  const barb = troopKind('Barbarian', undefined, { squadCap: 5 }, 'squad');
  const arch = troopKind('Archer', undefined, { squadCap: 5 }, 'squad');
  const p = bt.base.legalDrop(x, y);
  const dx = CENTER - p.x;
  const dy = CENTER - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const fx = dx / d;
  const fy = dy / d;
  const out = [];
  const line = (k, back) => {
    for (let i = -7; i <= 7; i++) {
      const q = bt.base.legalDrop(p.x - fy * i * A.squadSpacing - fx * back, p.y + fx * i * A.squadSpacing - fy * back);
      out.push(bt.spawn(k, q.x, q.y, 0, { squad }));
    }
  };
  line(barb, 0);
  bt.later(0.4, () => line(arch, 1));
  bt.deployedHousing = (bt.deployedHousing || 0) + 15;
  return out;
}

// Drop what is left of the Clan Castle at a siege machine's position.
const spill = (bt, u) => {
  for (const k of u.cc || []) bt.spawn(k, u.x + (bt.rng.float() - 0.5) * 2, u.y + (bt.rng.float() - 0.5) * 2, 0);
  u.cc = [];
};

// Sky Wagon: flies at defences and lobs barrels of troops at them.
const skyWagon = () =>
  T('Sky Wagon', {
    siege: true, noHeal: true, noAura: true, prefer: ['def', 'any'], fight: false, weight: 1,
    onSpawn: (bt, u) => {
      u.barrels = 5;
      u.nextAt = bt.t + 1.5;
    },
    strike: (bt, u, tg) => {
      const dx = tg.cx - u.x;
      const dy = tg.cy - u.y;
      const d = Math.hypot(dx, dy) || 1;
      const x = tg.cx - (dx / d) * (tg.hr + 0.8);
      const y = tg.cy - (dy / d) * (tg.hr + 0.8);
      const extra = u.cc && u.cc.length ? u.cc.shift() : null;
      bt.later(A.barrelFlight, () => {
        const put = (k) => bt.spawn(k, x + (bt.rng.float() - 0.5) * 1.6, y + (bt.rng.float() - 0.5) * 1.6, 0);
        for (let i = 0; i < 4; i++) put(troop('Minion', 13));
        put(troop('Balloon', 12));
        put(troop('Baby Dragon', 11));
        if (extra) put(extra);
      });
      if (--u.barrels <= 0) bt.kill(u);
    },
    onDeath: spill,
  });

// Troop Launcher: stands where it is dropped and throws barrels of troops at the biggest group.
const troopLauncher = () =>
  T('Troop Launcher', {
    siege: true, noHeal: true, noAura: true, ai: 'idle', fight: false, speed: 0, noPush: true, weight: 1,
    onSpawn: (bt, u) => {
      u.barrels = 7;
      u.next = bt.t + 1.5;
    },
    tick: (bt, u) => {
      u.hp -= 25 * DT; // falls apart on its own: 104 s at level 4
      if (u.hp <= 0) return bt.kill(u);
      if (bt.t < u.next) return;
      // the friend with the most housing space gathered around it
      let best = null;
      let bs = 1.9;
      for (const a of bt.att) {
        if (!a.alive || a.k.siege || a.k.noAura || bt.t < a.awayUntil) continue;
        let h = 0;
        for (const o of bt.att) {
          if (!o.alive || o.k.siege) continue;
          const dx = o.x - a.x;
          const dy = o.y - a.y;
          if (dx * dx + dy * dy <= 9) h += o.k.hero ? 25 : o.k.housing || 1;
        }
        if (h > bs) {
          bs = h;
          best = a;
        }
      }
      if (!best) return;
      u.next = bt.t + 6;
      const x = best.x;
      const y = best.y;
      const extra = u.cc && u.cc.length ? u.cc.shift() : null;
      bt.later(Math.hypot(x - u.x, y - u.y) / A.launcherSpeed, () => {
        const put = (k) => bt.spawn(k, x + (bt.rng.float() - 0.5) * 1.6, y + (bt.rng.float() - 0.5) * 1.6, 0);
        put(troop('Giant', 12));
        for (let i = 0; i < 2; i++) put(troop('Barbarian', 12));
        for (let i = 0; i < 4; i++) put(troop('Archer', 12));
        for (let i = 0; i < 2; i++) put(troop('Wall Breaker', 12));
        if (extra) put(extra);
      });
      if (--u.barrels <= 0) bt.kill(u);
    },
    onDeath: spill,
  });

export const siege = (name) => (name === 'Sky Wagon' ? skyWagon() : troopLauncher());

// ---------------------------------------------------------------- pets
const P = (name, extra) => troopKind(name, undefined, { ai: 'pet', pet: true, housing: 20, weight: 3, ...extra }, 'pet');

const booger = () =>
  customKind('a-booger', () => ({ name: 'Booger', hp: 2000, dps: 150, dmg: 150, cd: 1, range: 1.5, speed: 2, fly: true, air: true, ground: true, housing: 4, weight: 1, noTrigger: true, fight: true }));

// Frosty's Frostmites: run at the nearest defence, jump walls, burst on it and frost what stands
// within 2 tiles. Three every 8 s, twelve in a battle.
const frostmite = () =>
  customKind('a-frostmite', () => ({
    name: 'Frostmite', hp: 450, dps: 15, dmg: 15, cd: 1, range: 0.5, speed: 3, fly: false, air: false, ground: true, housing: 1, weight: 0.5,
    jump: true, prefer: ['def', 'any'], fight: false, suicide: true,
    onHit: (bt, u, tg, tt) => {
      const x = tt === 1 ? tg.cx : u.x;
      const y = tt === 1 ? tg.cy : u.y;
      for (const b of bt.B) {
        if (!b.alive || rectDist(x, y, b) > 2) continue;
        b.slowUntil = bt.t + A.frost.dur;
        b.slowF = A.frost.f;
      }
    },
  }));

// Poison Lizard against defending troops and heroes: poison that builds to 140 damage a second,
// 42 % off their movement and 55 % off their attack rate. Buildings take plain damage.
const lizardHit = (bt, u, tg, tt) => {
  if (tt !== 2 || !tg.alive) return;
  if (bt.t - (tg.lizAt ?? -9) > 2) tg.liz0 = bt.t;
  tg.lizAt = bt.t;
  tg.slowUntil = Math.max(tg.slowUntil, bt.t + 2);
  tg.slowF = 0.58;
  tg.slowAtk = 0.45;
  bt.hurt(tg, Math.min(140, 35 * (bt.t - tg.liz0 + 1)) * u.k.cd, u);
};

const PETS = {
  // does not fight while her hero lives; makes a Booger every 10 s, two at a time
  Sneezy: () =>
    P('Sneezy', {
      passive: true, solo: true, prefer: ['def', 'any'],
      onSpawn: (bt, u) => {
        u.next = bt.t + 10;
        u.kids = [];
      },
      tick: (bt, u) => {
        if (bt.t < u.next) return;
        u.next = bt.t + 10;
        u.kids = u.kids.filter((b) => b.alive);
        if (u.kids.length < 2) u.kids.push(bt.spawn(booger(), u.x, u.y, 0));
      },
    }),
  // an egg until her hero first falls; then both fight on, untouchable, for 8.5 s
  Phoenix: () => P('Phoenix', { splashR: 0.5, egg: true }),
  Frosty: () =>
    P('Frosty', {
      fight: true, near: 4.5, onHit: frostHit,
      onSpawn: (bt, u) => {
        u.next = bt.t + 8;
        u.mites = 0;
      },
      tick: (bt, u) => {
        if (bt.t < u.next || u.mites >= 12 || bt.t < u.awayUntil) return;
        u.next = bt.t + 8;
        for (let i = 0; i < 3 && u.mites < 12; i++, u.mites++) bt.spawn(frostmite(), u.x + (bt.rng.float() - 0.5) * 1.5, u.y + (bt.rng.float() - 0.5) * 1.5, 0);
      },
    }),
  'Greedy Raven': () => P('Greedy Raven', { prefer: ['res', 'any'], near: 8, fav: 'res', favMul: 5, tether: 7 }),
  // rides on the hero for 40 s (untouchable), steering it onto defences; then fights beside it
  'Angry Jelly': () =>
    P('Angry Jelly', {
      onSpawn: (bt, u) => {
        u.awayUntil = bt.t + 40;
        if (u.owner) {
          u.owner.pref = ['def', 'any'];
          bt.later(40, () => {
            if (u.owner) u.owner.pref = null;
          });
        }
      },
    }),
  'Poison Lizard': () => P('Poison Lizard', { fight: true, aggro: 6.5, jump: true, onHit: lizardHit }),
  // never fights: heals its hero 75 hp/s, or the most hurt friend near it once the hero is gone
  Unicorn: () =>
    P('Unicorn', {
      passive: true, dps: 0, dmg: 0,
      tick: (bt, u) => {
        const h = u.owner;
        if (h && h.alive) {
          if (bt.t >= h.awayUntil && Math.hypot(h.x - u.x, h.y - u.y) <= 3.5) bt.heal(h, 75 * DT);
          return;
        }
        let best = null;
        for (const a of bt.att) {
          if (!a.alive || a === u || a.k.noHeal || a.hp >= a.max || Math.hypot(a.x - u.x, a.y - u.y) > 2.5) continue;
          if (!best || a.max - a.hp > best.max - best.hp) best = a;
        }
        if (best) bt.heal(best, 75 * DT);
      },
    }),
  // hides itself and its hero for 4 s out of every 10
  'Spirit Fox': () =>
    P('Spirit Fox', {
      near: 4.5,
      onSpawn: (bt, u) => {
        u.next = bt.t + 1;
      },
      tick: (bt, u) => {
        if (bt.t < u.next) return;
        u.next = bt.t + 10;
        u.invisUntil = bt.t + 4;
        if (u.owner && u.owner.alive) u.owner.invisUntil = Math.max(u.owner.invisUntil, bt.t + 4);
      },
    }),
};

// ---------------------------------------------------------------- hero equipment
const BASE_HEAL = { 'Grand Warden': 295, 'Archer Queen': 460, 'Barbarian King': 3400, 'Minion Prince': 1100, 'Dragon Duke': 5000, 'Royal Champion': 1600 };

const giantGiant = () =>
  customKind('a-giantgiant', () => ({
    name: 'Giant Giant', noRecall: true, hp: 18500, dps: 700, dmg: 1400, cd: 2, range: 1, speed: 1.65, fly: false, air: false, ground: true, housing: 50, weight: 38,
    prefer: ['def', 'any'], halfBoost: true, splashR: 0.6, splashBuildings: true, wallMul: 2, draw: 1.5,
    // at half health: +50 % damage and +1.5 tiles/s for 20 s
    onHurt: (bt, u) => {
      if (u.angry || u.hp > u.max / 2) return;
      u.angry = true;
      u.dmgMul *= 1.5;
      u.spdMul *= 1.9;
      bt.later(20, () => {
        u.dmgMul /= 1.5;
        u.spdMul /= 1.9;
      });
    },
  }));

const snake = () =>
  customKind('a-snake', () => ({ name: 'Snake', hp: 500, dps: 50, dmg: 50, cd: 1, range: 0.5, speed: 3, fly: false, air: false, ground: true, housing: 1, weight: 0.5, noTrigger: true }));

const totemKind = () =>
  customKind('a-totem', () => ({
    name: 'Totem', hp: 14000, dps: 0, dmg: 0, cd: 1, range: 0, speed: 0, fly: false, both: true, air: false, ground: false, housing: 1, weight: 0,
    ai: 'idle', passive: true, noHeal: true, noAura: true, noPush: true, noTrigger: true, draw: 1.3,
    tick: (bt, u) => {
      u.hp -= 334 * DT;
      if (u.hp <= 0) bt.kill(u);
    },
  }));

const queenClone = () =>
  customKind('a-queenclone', () => {
    const rec = HERO.get('Archer Queen');
    return {
      name: 'Queen clone', hp: 3216, dps: 765, dmg: 765 * 0.75, cd: 0.75, range: rec.attack_range / 100, speed: rec.movement_speed / 100,
      fly: false, air: true, ground: true, hero: true, clone: true, housing: 25, weight: 5, fight: true,
      tick: (bt, u) => {
        if (bt.t - u.born >= 30) bt.kill(u);
      },
    };
  });

// Everything hostile inside a cone from the hero: buildings via onBuilding, defenders via onUnit.
function inCone(bt, u, ux, uy, len, half, onBuilding, onUnit) {
  const cos = Math.cos(half);
  for (const b of bt.B) {
    if (!b.alive) continue;
    const px = b.cx - u.x;
    const py = b.cy - u.y;
    const d = Math.hypot(px, py);
    if (d > len + b.hr) continue;
    if (d <= b.hr + 0.5 || (px * ux + py * uy) / d >= cos) onBuilding(b);
  }
  for (const e of bt.dfn) {
    if (!e.alive) continue;
    const px = e.x - u.x;
    const py = e.y - u.y;
    const d = Math.hypot(px, py);
    if (d <= len && (d < 0.5 || (px * ux + py * uy) / d >= cos)) onUnit(e);
  }
}

// Each entry: what the piece does when the ability button is pressed (`use`), every tick
// (`tick`), per hit (`onHit`, `pctHit`), when hurt (`onHurt`), at deployment (`init`) and when
// the hero is finally knocked out (`onDeath`).
const GEAR = {
  'Healing Tome': {
    // 150 hp/s for 20 s to friends within 9 tiles of the Warden, heroes included
    use: (bt, u) => {
      addZone(bt, { kind: 'heal', follow: u, x: u.x, y: u.y, r: 9, t1: bt.t + 20, hps: 150 });
      bt.note('ability', 'Healing Tome', +u.x.toFixed(1), +u.y.toFixed(1), { r: 9, dur: 20, color: 'rgba(120,255,160,0.14)', follow: u.id });
    },
  },
  'Rage Gem': {
    rate: 1.22,
    // friends within 9 tiles deal +50 % damage (heroes +25 %), up to 260 housing space, biggest first
    tick: (bt, u) => {
      if (bt.tick % 5) return;
      const near = [];
      for (const a of bt.att) {
        if (!a.alive || a === u || a.k.siege || a.k.noAura) continue;
        const dx = a.x - u.x;
        const dy = a.y - u.y;
        if (dx * dx + dy * dy <= 81) near.push(a);
      }
      const size = (a) => (a.k.hero ? 25 : a.k.housing || 1);
      near.sort((p, q) => size(q) - size(p));
      let cap = 260;
      const until = bt.t + 0.6;
      for (const a of near) {
        const h = size(a);
        if (h > cap) continue;
        cap -= h;
        a.auraUntil = until;
        a.auraMul = a.k.hero ? 1.25 : 1.5;
      }
    },
  },
  Fireball: {
    // 4100 damage within 6 tiles of the defence nearest the Warden, however far away
    use: (bt, u) => {
      const b = bt.nearestBuilding(u.x, u.y, 'def') || bt.nearestBuilding(u.x, u.y, 'any');
      const x = b ? b.cx : u.x;
      const y = b ? b.cy : u.y;
      bt.later(Math.hypot(x - u.x, y - u.y) / A.projFast, () => {
        bt.blast(x, y, 6, 4100, null, 0, 'spell');
        bt.splash(x, y, 6, 4100, 1, true, true, u);
      });
      bt.note('spell', 'Fireball', +x.toFixed(1), +y.toFixed(1), { r: 6, dur: 1.2, color: 'rgba(255,120,40,0.3)' });
    },
  },
  'Meteor Staff': {
    init: (bt, u) => {
      u.meteorAt = bt.t + 5;
    },
    // every 5 s a meteor on the nearest defence, at any distance: 850 damage within 2 tiles
    tick: (bt, u) => {
      if (bt.t < u.meteorAt) return;
      u.meteorAt = bt.t + 5;
      const b = bt.nearestBuilding(u.x, u.y, 'def') || bt.nearestBuilding(u.x, u.y, 'any');
      if (!b) return;
      const x = b.cx;
      const y = b.cy;
      bt.later(0.6, () => {
        bt.blast(x, y, 2, 850, null, 0, 'spell');
        bt.splash(x, y, 2, 850, 1, true, true, u);
      });
    },
  },
  'Revenge Deck': {
    // whatever damages him is hit back for 225 and he heals 60; 0.8 s between counters per attacker
    onHurt: (bt, u, dmg, src) => {
      if (!src || !src.alive || src === u || bt.t < (src.revAt || 0)) return;
      if (src.k && src.side === 1) bt.hurt(src, 225, u);
      else if (src.cx !== undefined) bt.hit(src, 225, null, 'spell');
      else return;
      src.revAt = bt.t + 0.8;
      bt.heal(u, 60);
    },
  },
  'Fire Heart': {
    init: (bt, u) => {
      u.regen = (u.regen || 0) + 140;
    },
    // the first time he is finally knocked out: 3000 damage within 4 tiles
    onDeath: (bt, u) => {
      if (u.heartDone) return;
      u.heartDone = true;
      bt.blast(u.x, u.y, 4, 3000, null, 0, 'spell');
      bt.splash(u.x, u.y, 4, 3000, 1, true, true, u);
      bt.note('spell', 'Fire Heart', +u.x.toFixed(1), +u.y.toFixed(1), { r: 4, dur: 1, color: 'rgba(255,120,40,0.3)' });
    },
  },
  'Flame Blower': {
    // a cone of flame ahead of him: 2500 damage, 12 tiles long, 60 degrees wide
    use: (bt, u) => {
      const [ux, uy] = facing(u);
      inCone(bt, u, ux, uy, 12, Math.PI / 6, (b) => bt.hit(b, 2500, null, 'spell'), (e) => bt.hurt(e, 2500, u));
      bt.note('line', 'Flame Blower', +u.x.toFixed(1), +u.y.toFixed(1), { ux, uy, len: 12, w: 3 });
    },
  },
  'Earthquake Boots': {
    // within 8 tiles of the King: every wall falls, buildings (storages too) lose 40 % of their
    // hitpoints in five jolts, defenders 10 %. Shares the Earthquake Spell's diminishing scale.
    use: (bt, u) => {
      const x = u.x;
      const y = u.y;
      const list = [];
      for (const b of bt.B) {
        if (!b.alive || b.untargetable || rectDist(x, y, b) > 8) continue;
        const n = (b.quakes = (b.quakes || 0) + 1);
        list.push([b, (b.max * 0.08) / (2 * n - 1)]);
      }
      for (let i = 0; i < 5; i++) bt.later(0.4 * i, () => list.forEach(([b, d]) => bt.hit(b, d, null, 'spell')));
      bt.blastWalls(x, y, 8, Infinity);
      bt.splash(x, y, 8, 0, 1, false, true, null, (d) => bt.hurt(d, d.max * 0.1, u));
      bt.note('spell', 'Earthquake Boots', +x.toFixed(1), +y.toFixed(1), { r: 8, dur: 2, color: 'rgba(190,150,90,0.25)' });
    },
  },
  'Magic Mirror': {
    // the Queen vanishes for 1 s and two clones fight beside her for 30 s
    use: (bt, u) => {
      u.invisUntil = Math.max(u.invisUntil, bt.t + 1);
      for (let i = 0; i < 2; i++) bt.spawn(queenClone(), u.x + (i ? 0.8 : -0.8), u.y + 0.5, 0);
    },
  },
  'Eternal Tome': {
    // Warden and friends within 9 tiles take no damage for 7.2 s (1 s linger outside)
    use: (bt, u) => {
      addZone(bt, {
        kind: 'custom', x: u.x, y: u.y, r: 9, t1: bt.t + 7.2,
        fn: (b, z) => {
          if (!u.alive) {
            z.t1 = 0;
            return;
          }
          const until = b.t + 1;
          for (const a of b.att) {
            if (!a.alive || a.k.both) continue;
            const dx = a.x - u.x;
            const dy = a.y - u.y;
            if (dx * dx + dy * dy <= 81) a.invulnUntil = Math.max(a.invulnUntil, until);
          }
        },
      });
      bt.note('ability', 'Eternal Tome', +u.x.toFixed(1), +u.y.toFixed(1), { r: 9, dur: 7.2, color: 'rgba(255,230,120,0.2)', follow: u.id });
    },
  },
  'Life Gem': {
    // friends within 9 tiles gain +120 % of their current hitpoints (at most 1200) as a shield,
    // for up to 260 housing space, biggest units first
    tick: (bt, u) => {
      if (bt.tick % 5) return;
      const near = [];
      for (const a of bt.att) {
        if (!a.alive || a === u || a.k.siege || a.k.noAura || (a.k.hero && !A.lifeGemHeroes)) continue;
        const dx = a.x - u.x;
        const dy = a.y - u.y;
        if (dx * dx + dy * dy <= 81) near.push(a);
      }
      const size = (a) => (a.k.hero ? 25 : a.k.housing || 1);
      near.sort((p, q) => size(q) - size(p));
      let cap = 260;
      for (const a of near) {
        const h = size(a);
        if (h > cap) continue;
        cap -= h;
        if (!a.gem) {
          a.gem = true;
          a.shield += Math.min(1200, a.hp * 1.2);
        }
      }
    },
  },
  'Heroic Torch': {
    // 26.5 s: friends within 9 tiles take 15 % less damage, move faster and walk through walls
    use: (bt, u) => {
      addZone(bt, {
        kind: 'custom', x: u.x, y: u.y, r: 9, t1: bt.t + 26.5,
        fn: (b, z) => {
          if (!u.alive) {
            z.t1 = 0;
            return;
          }
          const until = b.t + 1;
          for (const a of b.att) {
            if (!a.alive || a.k.siege || a.k.noAura) continue;
            const dx = a.x - u.x;
            const dy = a.y - u.y;
            if (dx * dx + dy * dy <= 81) {
              a.torchUntil = until;
              a.ghostUntil = until;
            }
          }
        },
      });
      bt.note('ability', 'Heroic Torch', +u.x.toFixed(1), +u.y.toFixed(1), { r: 9, dur: 26.5, color: 'rgba(255,160,60,0.14)', follow: u.id });
    },
  },
  'Giant Arrow': {
    // 1500 damage (double on Air Defenses) to everything on a two-tile-wide line to the map edge
    use: (bt, u) => {
      const [ux, uy] = facing(u);
      alongLine(bt, u.x, u.y, ux, uy, 75, 1, (b) => bt.hit(b, b.t === 'ad' ? 3000 : 1500, null, 'spell'), (d) => bt.hurt(d, 1500, u));
      bt.note('line', 'Giant Arrow', +u.x.toFixed(1), +u.y.toFixed(1), { ux, uy, len: 75, w: 1 });
    },
  },
  'Action Figure': {
    init: (bt, u) => {
      u.regen = (u.regen || 0) + 40;
    },
    use: (bt, u) => {
      u.invisUntil = Math.max(u.invisUntil, bt.t + 1);
      bt.spawn(giantGiant(), u.x + 0.5, u.y + 0.5, 0);
    },
  },
  'Monolith Arrow': {
    init: (bt, u) => {
      u.dr *= 0.9;
    },
    // extra damage per shot as a share of the target's hitpoints; shrinks as more army is deployed
    pctHit: (u) => (u.bt.deployedHousing <= 180 ? 0.14 : u.bt.deployedHousing <= 250 ? 0.1 : 0.05),
  },
  'Rocket Backpack': {
    // flies straight over the middle of the base to the far edge at 15 tiles/s: 2150 damage to every
    // building whose footprint comes within `backpackR` of the flight line
    use: (bt, u) => {
      const dx = CENTER - u.x;
      const dy = CENTER - u.y;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      // distance to where the line leaves the map
      const lim = (p, v) => (v > 0 ? (45 - p) / v : v < 0 ? (-1 - p) / v : Infinity);
      const len = Math.min(lim(u.x, ux), lim(u.y, uy));
      alongLine(
        bt, u.x, u.y, ux, uy, len, A.backpackR,
        (b, along) => bt.later(along / 15, () => {
          if (b.hidden) b.hidden = false;
          bt.hit(b, 2150, null, 'spell');
        }),
        (e, along) => bt.later(along / 15, () => bt.hurt(e, 2150, u)),
        true,
      );
      u.awayUntil = bt.t + len / 15;
      u.tgt = null;
      const ex = u.x + ux * len;
      const ey = u.y + uy * len;
      bt.note('line', 'Rocket Backpack', +u.x.toFixed(1), +u.y.toFixed(1), { ux, uy, len, w: A.backpackR });
      bt.later(len / 15, () => {
        u.x = ex;
        u.y = ey;
      });
    },
  },
  'Electro Fangs': {
    onHit: (bt, u, tg, tt) => chainFrom(bt, u, tt === 1 ? tg.cx : tg.x, tt === 1 ? tg.cy : tg.y, tt === 1 ? tg : null, 400, 4, 3, 0.8),
  },
  'Stun Blaster': {
    // shockwave: 400 damage and 7.5 s stun to defences and defenders within 8 tiles
    use: (bt, u) => {
      const until = bt.t + 7.5;
      for (const b of bt.B) {
        if (!b.alive || b.resource || rectDist(u.x, u.y, b) > 8) continue;
        if (b.w && !b.w.retal) {
          b.offUntil = Math.max(b.offUntil, until);
          b.ramp = 0;
        }
        bt.hit(b, 400, null, 'spell');
      }
      for (const d of bt.dfn) if (d.alive && Math.hypot(d.x - u.x, d.y - u.y) <= 8) {
        d.stunUntil = Math.max(d.stunUntil, until);
        bt.hurt(d, 400, u);
      }
      bt.note('spell', 'Stun Blaster', +u.x.toFixed(1), +u.y.toFixed(1), { r: 8, dur: 7.5, color: 'rgba(120,160,255,0.2)' });
    },
  },
  'Dark Crown': {
    rate: 1.11,
    // +10 % damage and hitpoints for each 60 housing space of friends lost, three times at most
    tick: (bt, u) => {
      const n = Math.min(3, Math.floor(bt.housingLost / 60));
      while ((u.crown || 0) < n) {
        u.crown = (u.crown || 0) + 1;
        u.dmgMul += 0.1;
        u.max += u.k.hp * 0.1;
        u.hp += u.k.hp * 0.1;
      }
    },
  },
  'Dark Orb': {
    // a crystal flies the way he faces: 200 damage and half speed for 18 s to defences and defenders
    use: (bt, u) => {
      const [ux, uy] = facing(u);
      const until = bt.t + 18;
      alongLine(
        bt, u.x, u.y, ux, uy, 22, 5,
        (b) => {
          if (!b.isDef) return;
          b.slowUntil = until;
          b.slowF = 0.5;
          bt.hit(b, 200, null, 'spell');
        },
        (d) => {
          d.slowUntil = until;
          d.slowF = 0.5;
          d.slowAtk = 0.5;
          bt.hurt(d, 200, u);
        },
      );
      bt.note('line', 'Dark Orb', +u.x.toFixed(1), +u.y.toFixed(1), { ux, uy, len: 22, w: 5 });
    },
  },
  'Spiky Ball': {
    // bounces between buildings: 3250 damage to each of eight, never the same one twice
    use: (bt, u) => {
      const seen = new Set();
      let x = u.x;
      let y = u.y;
      for (let i = 0; i < 8; i++) {
        let best = null;
        let bd = A.spikyBallReach;
        for (const b of bt.B) {
          if (!b.alive || b.hidden || seen.has(b) || bt.t < b.hideUntil) continue;
          const d = rectDist(x, y, b);
          if (d < bd) {
            bd = d;
            best = b;
          }
        }
        if (!best) break;
        seen.add(best);
        const b = best;
        bt.later(0.3 + i * 0.25, () => bt.hit(b, 3250, null, 'spell'));
        x = b.cx;
        y = b.cy;
      }
    },
  },
  'Snake Bracelet': {
    rate: 1.1,
    // a Snake for every 300 damage he takes, 54 at most
    onHurt: (bt, u, dmg) => {
      u.bitten = (u.bitten || 0) + dmg;
      while (u.bitten >= 300 && (u.snakes || 0) < 54) {
        u.bitten -= 300;
        u.snakes = (u.snakes || 0) + 1;
        bt.spawn(snake(), u.x + (bt.rng.float() - 0.5) * 2, u.y + (bt.rng.float() - 0.5) * 2, 0);
      }
    },
  },
};

// Press the hero's ability button: health recovery plus every active piece equipped.
export function useAbility(bt, u) {
  if (u.used || !u.alive) return false;
  u.used = true;
  if (!u.reviving) u.hp = Math.min(u.max, Math.max(1, u.hp) + u.k.heal);
  for (const g of u.k.gear) if (g.use) g.use(bt, u);
  bt.note('ability', u.k.name, +u.x.toFixed(1), +u.y.toFixed(1));
  return true;
}

// A hero about to fall: the ability fires by itself if unused; a Phoenix buys 8.5 more seconds.
function heroCheat(bt, u) {
  if (u.final) return false;
  if (!u.used) {
    u.hp = 0;
    useAbility(bt, u);
    return true;
  }
  const pet = u.pet;
  if (pet && pet.k.egg && !u.reviving && !u.revived) {
    u.reviving = true;
    u.revived = true;
    u.hp = 1;
    u.invulnUntil = bt.t + 8.5;
    pet.hatched = true;
    bt.later(8.5, () => {
      u.final = true;
      u.invulnUntil = 0;
      bt.kill(u);
    });
    return true;
  }
  return false;
}

const HERO_SHAPE = {
  'Grand Warden': { ai: 'warden', weight: 0, follow: 3.5, fight: true },
  'Archer Queen': { fight: true },
  'Barbarian King': { fight: true },
  'Minion Prince': { fight: true },
  'Dragon Duke': { fight: true },
  'Royal Champion': { fight: true, jump: true, prefer: ['def', 'any'] },
};

// spec: { hero, gear: [name, name], pet, air } - `air` puts the Warden in the air.
export function heroKind(spec, league = 'legend1') {
  const key = `hero|${spec.hero}|${spec.gear.join('+')}|${spec.pet || ''}|${spec.air ? 1 : 0}|${league}`;
  return customKind(key, () => {
    const rec = HERO.get(spec.hero);
    const L = at(rec);
    const m = (LEAGUES[league] || LEAGUES.none).ah;
    let hp = L.hitpoints;
    let dps = L.dps;
    let heal = BASE_HEAL[spec.hero] || 0;
    let rate = 1;
    const gear = [];
    for (const name of spec.gear) {
      const e = at(EQUIP.get(name));
      hp += e.hitpoints || 0;
      dps += e.dps || 0;
      heal += e.heal_on_activation || 0;
      const g = GEAR[name];
      if (!g) throw new Error(`No model for equipment: ${name}`);
      gear.push(g);
      if (g.rate) rate *= g.rate;
    }
    const cd = rec.attack_speed / 1000 / rate;
    const each = (f) => gear.filter((g) => g[f]).map((g) => g[f]);
    const ticks = each('tick');
    const hits = each('onHit');
    const hurts = each('onHurt');
    const inits = each('init');
    const deaths = each('onDeath');
    const pct = each('pctHit')[0];
    const isWarden = spec.hero === 'Grand Warden';
    const duke = spec.hero === 'Dragon Duke';
    return {
      name: rec.name.replace('Barbarian ', '').replace('Archer ', '').replace('Grand ', '').replace('Minion ', '').replace('Dragon ', '').replace('Royal ', ''),
      hp: hp * m, dps: dps * m, dmg: dps * m * (rec.attack_speed / 1000), cd, range: rec.attack_range / 100, speed: rec.movement_speed / 100,
      fly: isWarden ? !!spec.air : !!rec.is_flying, jump: isWarden && !spec.air, air: !!rec.is_air_targeting, ground: !!rec.is_ground_targeting,
      hero: true, housing: 25, weight: 21, draw: 1.4, heal, gear, petName: spec.pet || null, cheatDeath: heroCheat, pctHit: pct,
      ...HERO_SHAPE[spec.hero],
      onSpawn: (bt, u) => {
        u.bt = bt;
        for (const f of inits) f(bt, u);
        if (spec.pet) {
          u.pet = bt.spawn(PETS[spec.pet](), u.x + 0.6, u.y + 0.6, 0, { owner: u });
          if (u.pet.k.egg) u.pet.awayUntil = Infinity; // the egg cannot be touched until it hatches
        }
      },
      onHurt: hurts.length ? (bt, u, dmg, src) => hurts.forEach((f) => f(bt, u, dmg, src)) : undefined,
      onDeath: deaths.length ? (bt, u) => deaths.forEach((f) => f(bt, u)) : undefined,
      onHit: hits.length ? (bt, u, tg, tt, dmg) => hits.forEach((f) => f(bt, u, tg, tt, dmg)) : undefined,
      tick: (bt, u) => {
        for (const f of ticks) f(bt, u);
        if (u.regen && u.hp < u.max && !u.reviving) u.hp = Math.min(u.max, u.hp + u.regen * DT);
        if (duke && bt.tick % 5 === 0) {
          // Royal Rampage: double damage and half again the attack rate with no other air unit near
          let alone = true;
          for (const a of bt.att) {
            if (!a.alive || a === u || a === u.pet || !a.fly) continue;
            const dx = a.x - u.x;
            const dy = a.y - u.y;
            if (dx * dx + dy * dy <= 36) {
              alone = false;
              break;
            }
          }
          u.dmgMul = alone ? 2 : 1;
          u.rateMul = alone ? 1.5 : 1;
        }
        const pet = u.pet;
        if (pet && pet.hatched && pet.awayUntil === Infinity) {
          pet.awayUntil = 0;
          pet.invulnUntil = bt.t + 8.5;
        }
      },
    };
  });
}

// ---------------------------------------------------------------- spells
const zoneNote = { rage: 'rgba(200,80,255,0.18)', haste: 'rgba(255,120,200,0.16)', poison: 'rgba(255,140,40,0.2)', invis: 'rgba(230,230,255,0.22)', freeze: 'rgba(120,200,255,0.22)', quake: 'rgba(190,150,90,0.25)', over: 'rgba(70,170,80,0.28)', totem: 'rgba(240,220,160,0.2)' };

export const SPELLS = {
  quake: {
    name: 'Earthquake', r: 4.7, dur: 1, color: zoneNote.quake,
    cast: (bt, s, x, y) => {
      quake(bt, x, y, 4.7, 0.29);
      bt.splash(x, y, 4.7, 0, 1, false, true, null, (d) => {
        const n = (d.quakes = (d.quakes || 0) + 1);
        bt.hurt(d, (d.max * 0.145) / (2 * n - 1), null);
      });
    },
  },
  freeze: { name: 'Freeze', r: 3.5, dur: 6, color: zoneNote.freeze, cast: (bt, s, x, y) => freezeAround(bt, x, y, 3.5, 6, 0, true) },
  totem: {
    name: 'Totem', r: 5, dur: 1.5, color: zoneNote.totem,
    cast: (bt, s, x, y) => {
      const until = bt.t + A.totemStun;
      for (const b of bt.B) {
        if (b.alive && b.w && !b.w.retal && !b.hidden && rectDist(x, y, b) <= 5) {
          b.offUntil = Math.max(b.offUntil, until);
          b.tgt = null;
        }
      }
      for (const d of bt.dfn) if (d.alive && Math.hypot(d.x - x, d.y - y) <= 5) {
        d.stunUntil = Math.max(d.stunUntil, until);
        d.tgt = null;
      }
      return bt.spawn(totemKind(), x, y, 0);
    },
  },
  poison: {
    name: 'Poison', r: 4, dur: 16, color: zoneNote.poison,
    cast: (bt, s, x, y) => addZone(bt, { kind: 'poison', side: 0, x, y, r: 4, t1: bt.t + 16, dps: 400, ramp: A.poisonRamp, slowMove: 0.53, slowAtk: 0.75, src: { name: 'Poison Spell' }, kills: true }),
  },
  overgrowth: {
    name: 'Overgrowth', r: 6, dur: 26, color: zoneNote.over,
    cast: (bt, s, x, y) => addZone(bt, { kind: 'overgrow', x, y, r: 6, t1: bt.t + 26, held: bt.B.filter((b) => b.alive && rectDist(x, y, b) <= 6) }),
  },
  haste: { name: 'Haste', r: 5, dur: 30, color: zoneNote.haste, cast: (bt, s, x, y) => addZone(bt, { kind: 'haste', x, y, r: 5, t1: bt.t + 30, spd: 7.5, linger: 1, heroShare: 0.5 }) },
  rage: { name: 'Rage', r: 5, dur: 18, color: zoneNote.rage, cast: (bt, s, x, y) => addZone(bt, { kind: 'rage', x, y, r: 5, t1: bt.t + 18, dmg: 2.9, spd: 4, linger: 1, heroShare: 0.5 }) },
  // the nearest knocked-out hero within 8 tiles stands up again with 80 % of its hitpoints
  revive: {
    name: 'Revive', r: 8, dur: 1, color: 'rgba(120,255,160,0.25)',
    cast: (bt, s, x, y) => {
      let best = null;
      let bd = 8;
      for (const u of bt.downed) {
        const d = Math.hypot(u.x - x, u.y - y);
        if (!u.alive && d <= bd) {
          bd = d;
          best = u;
        }
      }
      if (best) bt.revive(best, 0.8);
    },
  },
  invis: { name: 'Invisibility', r: 4, dur: 4.25, color: zoneNote.invis, cast: (bt, s, x, y) => addZone(bt, { kind: 'invis', x, y, r: 4, t1: bt.t + 4.25 }) },
};
