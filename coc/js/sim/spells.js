// Spells and other lasting area effects ("zones").
//
// A zone is { kind, x, y, r, t0, t1, ... }. castSpell() turns a spell stat block from stats.js
// into zones and instant effects; updateZones() applies every live zone once per tick.
// Spell Towers cast through the same code with side = 1.

import { DT, rectDist } from './common.js';
import { MAP } from './nav.js';

const inR = (z, x, y) => {
  const dx = x - z.x;
  const dy = y - z.y;
  return dx * dx + dy * dy <= z.r * z.r;
};

const ZONE = {
  // Attackers inside hit harder and move faster; the buff lingers briefly after leaving.
  rage(bt, z) {
    for (const u of bt.att) {
      if (!u.alive || u.k.siege || !inR(z, u.x, u.y)) continue;
      const m = u.k.hero ? 1 + (z.dmg - 1) * z.heroShare : z.dmg;
      if (bt.t >= u.rageUntil || m >= u.rageMul) {
        u.rageMul = m;
        u.rageSpd = z.spd * (u.k.hero ? z.heroShare : 1);
        u.rageUntil = bt.t + z.linger;
      }
    }
  },
  haste(bt, z) {
    for (const u of bt.att) {
      if (!u.alive || u.k.siege || !inR(z, u.x, u.y)) continue;
      u.hasteSpd = z.spd * (u.k.hero ? z.heroShare : 1);
      u.hasteUntil = bt.t + z.linger;
    }
  },
  // Defences and defending units inside cannot act.
  freeze(bt, z) {
    const until = bt.t + 2 * DT;
    for (const b of bt.B) if (b.alive && b.w && rectDist(z.x, z.y, b) <= z.r) b.offUntil = Math.max(b.offUntil, until);
    for (const u of bt.dfn) if (u.alive && !u.k.noFreeze && inR(z, u.x, u.y)) u.stunUntil = Math.max(u.stunUntil, until);
  },
  // Damage over time that builds up, with a slow, on defending units (or attackers when cast by a tower).
  poison(bt, z) {
    const list = z.side ? bt.att : bt.dfn;
    const seen = z.side && bt.squadN ? new Map() : null;
    for (const u of list) {
      if (!u.alive || !inR(z, u.x, u.y) || u.k.noPoison) continue;
      if (seen && u.squad && bt.spared(u, seen)) continue; // the rest of a squad is immune until these fall
      u.poisonT = (u.poisonT || 0) + DT;
      const f = Math.min(1, u.poisonT / z.ramp);
      bt.hurt(u, z.dps * f * DT * (u.k.poisonMul || 1), z.src);
      u.slowUntil = bt.t + 1;
      u.slowF = 1 - z.slowMove * f;
      u.slowAtk = 1 - z.slowAtk * f;
    }
  },
  // Attackers inside cannot be seen; buildings inside cannot be chosen as targets.
  invis(bt, z) {
    const until = bt.t + 2 * DT;
    for (const u of bt.att) if (u.alive && !u.k.siege && inR(z, u.x, u.y)) u.invisUntil = Math.max(u.invisUntil, until);
    for (const b of bt.B) if (b.alive && rectDist(z.x, z.y, b) <= z.r) b.hideUntil = Math.max(b.hideUntil, until);
  },
  // Defensive Invisibility Tower: buildings and defenders inside cannot be targeted.
  cloak(bt, z) {
    const until = bt.t + 2 * DT;
    for (const b of bt.B) if (b.alive && b !== z.src && rectDist(z.x, z.y, b) <= z.r) b.hideUntil = Math.max(b.hideUntil, until);
    for (const u of bt.dfn) if (u.alive && inR(z, u.x, u.y)) u.invisUntil = Math.max(u.invisUntil, until);
  },
  // Defensive Rage Tower: defences and defenders inside deal more damage.
  fury(bt, z) {
    const until = bt.t + 2 * DT;
    for (const b of bt.B) {
      if (b.alive && b.w && rectDist(z.x, z.y, b) <= z.r) {
        b.rageUntil = until;
        b.rageMul = z.dmg;
      }
    }
    for (const u of bt.dfn) {
      if (u.alive && inR(z, u.x, u.y) && !(u.k.hero && z.noHero)) {
        u.rageUntil = until;
        u.rageMul = u.k.hero ? z.heroDmg ?? z.dmg : z.dmg;
        u.rageSpd = 0;
      }
    }
  },
  // Buildings inside are wrapped: they cannot act and cannot be targeted or damaged.
  overgrow(bt, z) {
    const until = bt.t + 2 * DT;
    for (const b of z.held) {
      if (!b.alive) continue;
      b.offUntil = Math.max(b.offUntil, until);
      b.hideUntil = Math.max(b.hideUntil, until);
      b.shieldUntil = Math.max(b.shieldUntil, until);
    }
  },
  // Tornado Trap: drags units inside toward the centre and keeps them from moving on.
  tornado(bt, z) {
    for (const u of bt.att) {
      if (!u.alive || u.k.noPush || !inR(z, u.x, u.y)) continue;
      // pulled toward the centre; heavier units resist more (weight class = housing / 3, rounded up)
      const dx = z.x - u.x;
      const dy = z.y - u.y;
      const d = Math.hypot(dx, dy);
      const pull = Math.min(d, (z.pull * DT) / Math.max(1, Math.ceil((u.k.housing || 1) / 3) ** 0.5));
      if (d > 0.05) {
        u.x += (dx / d) * pull;
        u.y += (dy / d) * pull;
      }
      if (z.dps) bt.hurt(u, z.dps * DT, z.src);
    }
  },
  // Healing over time for attackers inside (Healing Spell, Warden's Healing Tome follows him).
  heal(bt, z) {
    if (z.follow) {
      if (!z.follow.alive) {
        z.t1 = 0;
        return;
      }
      z.x = z.follow.x;
      z.y = z.follow.y;
    }
    for (const u of bt.att) if (u.alive && !u.k.siege && !u.k.noHeal && inR(z, u.x, u.y)) bt.heal(u, z.hps * DT * (u.k.hero ? z.heroShare ?? 1 : 1));
  },
  // Generic: call z.fn every tick.
  custom(bt, z) {
    z.fn(bt, z);
  },
};

export function updateZones(bt) {
  const zs = bt.zones;
  const t = bt.t;
  let drop = false;
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    if (t >= z.t1) {
      drop = true;
      if (z.end) z.end(bt, z);
      continue;
    }
    if (t >= z.t0) ZONE[z.kind](bt, z);
  }
  if (drop) bt.zones = zs.filter((z) => t < z.t1);
}

// Earthquake damage: a share of each building's maximum hitpoints that shrinks with every
// quake that building has already taken (1, 1/3, 1/5, 1/7 ...). Four quakes level any wall.
export function quake(bt, x, y, r, pct, opts = {}) {
  for (const b of bt.B) {
    if (!b.alive || b.untargetable || b.noQuake || rectDist(x, y, b) > r) continue;
    if (opts.skipStorage && b.storage) continue;
    const n = (b.quakes = (b.quakes || 0) + 1);
    bt.hit(b, (b.max * pct) / (2 * n - 1), null, 'spell');
  }
  const x0 = Math.max(0, Math.floor(x - r));
  const x1 = Math.min(MAP - 1, Math.floor(x + r));
  const y0 = Math.max(0, Math.floor(y - r));
  const y1 = Math.min(MAP - 1, Math.floor(y + r));
  if (!bt.wallQuakes) bt.wallQuakes = new Uint8Array(MAP * MAP);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const i = ty * MAP + tx;
      if (bt.wallHp[i] <= 0) continue;
      const dx = tx + 0.5 - x;
      const dy = ty + 0.5 - y;
      if (dx * dx + dy * dy > r * r) continue;
      const n = opts.wallKill ? 4 : ++bt.wallQuakes[i];
      if (n >= 4) bt.hitWall(i, Infinity);
      else bt.hitWall(i, bt.wallMax[i] * 0.25);
    }
  }
}

// Cast an attacker's spell. s: spell stat block from stats.js ({ key, name, r, ... , cast(bt, s, x, y) }).
export function castSpell(bt, s, x, y) {
  bt.note('spell', s.name, +x.toFixed(1), +y.toFixed(1), { r: s.r, dur: s.show ?? s.dur ?? 1, color: s.color });
  s.cast(bt, s, x, y);
}

export function addZone(bt, z) {
  if (z.t0 === undefined) z.t0 = bt.t;
  bt.zones.push(z);
  return z;
}
