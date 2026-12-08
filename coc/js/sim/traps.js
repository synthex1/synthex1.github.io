// Traps. A trap spec (stats.js) has: kind, x, y (centre), trig (trigger radius), air, ground,
// r (damage radius), dmg, delay (seconds from trigger to effect) and kind-specific fields.
// Traps stay hidden and armed until an eligible attacker walks or flies into the trigger radius.

import { DT } from './common.js';

const trapDmg = (u, dmg) => dmg * (u.k.trapDr || 1);

const FIRE = {
  // Bomb, Giant Bomb, Air Bomb, Giga Bomb: area damage after a short fuse.
  bomb(bt, tr) {
    bt.later(tr.delay, () => {
      bt.splash(tr.x, tr.y, tr.r, 0, 0, tr.air, tr.ground, tr, (u) => {
        if (tr.push && !u.k.noPush) {
          const a = Math.atan2(u.y - tr.y, u.x - tr.x);
          u.pushUntil = bt.t + tr.push.dur;
          u.pvx = (Math.cos(a) * tr.push.dist) / tr.push.dur;
          u.pvy = (Math.sin(a) * tr.push.dist) / tr.push.dur;
        }
        bt.hurt(u, trapDmg(u, tr.dmg * (tr.favMul && tr.fav(u) ? tr.favMul : 1)), tr);
      });
    });
  },
  // Air Bomb: flies to the air unit that set it off and bursts there.
  airbomb(bt, tr, u) {
    const fly = Math.hypot(u.x - tr.x, u.y - tr.y) / tr.speed + tr.delay;
    bt.later(fly, () => {
      const x = u.alive ? u.x : tr.x;
      const y = u.alive ? u.y : tr.y;
      bt.splash(x, y, tr.r, 0, 0, true, false, tr, (a) => bt.hurt(a, trapDmg(a, tr.dmg), tr));
    });
  },
  // Spring Trap: throws out ground troops up to its capacity, nearest first.
  spring(bt, tr) {
    bt.later(tr.delay, () => {
      const near = [];
      for (const u of bt.att) {
        if (!u.alive || u.fly) continue;
        const d = Math.hypot(u.x - tr.x, u.y - tr.y);
        if (d <= tr.r) near.push([d, u]);
      }
      near.sort((a, b) => a[0] - b[0]);
      let cap = tr.cap;
      for (const [, u] of near) {
        const h = u.k.housing || 1;
        if (u.k.noSpring || h > cap) {
          // too heavy to throw: knocked about instead
          if (cap === tr.cap && tr.heavyDmg) {
            bt.hurt(u, tr.heavyDmg * (u.k.hero || u.k.siege || u.k.pet ? 0.5 : 1), tr);
            u.stunUntil = Math.max(u.stunUntil, bt.t + (tr.heavyStun || 0));
            cap = 0;
          }
          continue;
        }
        cap -= h;
        bt.kill(u, tr);
      }
    });
  },
  // Seeking Air Mine: chases one air unit.
  mine(bt, tr, u) {
    const fly = Math.hypot(u.x - tr.x, u.y - tr.y) / (tr.speed || 4) + tr.delay;
    bt.later(fly, () => {
      let tg = u;
      if (!tg.alive) tg = bt.nearestUnit(0, tr.x, tr.y, 0, tr.trig + 2, true, false, tr.sees);
      if (tg) bt.hurt(tg, trapDmg(tg, tr.dmg), tr);
    });
  },
  // Skeleton Trap: skeletons climb out and fight.
  skel(bt, tr) {
    for (let i = 0; i < tr.n; i++) {
      bt.later(tr.delay + i * 0.15, () => bt.spawn(tr.unit, tr.x + (bt.rng.float() - 0.5), tr.y + (bt.rng.float() - 0.5), 1));
    }
  },
  // Tornado Trap: holds everything in its radius near the centre for its duration.
  tornado(bt, tr) {
    bt.zones.push({ kind: 'tornado', x: tr.x, y: tr.y, r: tr.r, t0: bt.t + tr.delay, t1: bt.t + tr.delay + tr.dur, dps: tr.dps || 0, pull: tr.pull || 2.6, src: tr });
  },
};

export function updateTraps(bt) {
  const att = bt.att;
  if (!att.length) return;
  for (let i = 0; i < bt.traps.length; i++) {
    const tr = bt.traps[i];
    if (!tr.armed) continue;
    const r2 = tr.trig * tr.trig;
    let first = null;
    let housing = 0;
    for (let j = 0; j < att.length; j++) {
      const u = att[j];
      if (!u.alive || (u.fly ? !tr.air : !tr.ground) || bt.t < u.awayUntil) continue;
      if (tr.sees && !tr.sees(u)) continue;
      const dx = u.x - tr.x;
      const dy = u.y - tr.y;
      if (dx * dx + dy * dy > r2) continue;
      if (!first) first = u;
      housing += u.k.housing || 1;
      if (!tr.needHousing) break;
    }
    if (!first || housing < (tr.needHousing || 0)) continue;
    tr.armed = false;
    bt.stats.trapHits++;
    bt.note('trap', i);
    FIRE[tr.kind](bt, tr, first);
  }
}

export { DT };
