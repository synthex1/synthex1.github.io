// Defensive building behaviour. Each armed building carries a weapon spec `w` (built in
// stats.js) whose `kind` picks one of the update functions below.
//
// Common spec fields: rMin, rMax (tiles from the building's centre), air, ground, dmg (per hit),
// cd (seconds between hits), first (delay before the first hit on a new target), proj (projectile
// speed in tiles/s, 0 = instant), splashR, name. Others are documented at each kind.

import { DT, angDiff, clampMap } from './common.js';

const inArc = (b, w, u) => Math.abs(angDiff(Math.atan2(u.y - b.cy, u.x - b.cx), b.face)) <= w.arcHalf;

function inReach(b, w, u) {
  const dx = u.x - b.cx;
  const dy = u.y - b.cy;
  const d = dx * dx + dy * dy;
  return d <= w.rMax * w.rMax && d >= w.rMin * w.rMin;
}

const rageOf = (bt, b) => (bt.t < b.rageUntil ? b.rageMul : 1);
const slowOf = (bt, b) => (bt.t < b.slowUntil ? b.slowF : 1);

function acquire(bt, b, w) {
  const pred = w.arcHalf ? (u) => inArc(b, w, u) : w.sees || null;
  const tg = (b.tgt = bt.nearestUnit(0, b.cx, b.cy, w.rMin, w.rMax, w.air, w.ground, pred));
  b.ramp = 0;
  if (tg && w.first && b.cd < w.first) b.cd = w.first;
  return tg;
}

function keep(bt, b, w) {
  const tg = b.tgt;
  if (tg && tg.alive && bt.t >= tg.invisUntil && inReach(b, w, tg) && (!w.arcHalf || inArc(b, w, tg))) return tg;
  return acquire(bt, b, w);
}

// What a landing shot does. x, y: where the target stood when the shot was fired.
function impact(bt, b, w, tg, x, y, dm) {
  if (!w.lands && tg.alive) {
    x = tg.x;
    y = tg.y;
  } else if (!w.lands && !w.splashR) {
    return; // homing single-target shot whose target died in flight
  }
  let dmg = w.dmg * dm;
  if (w.splashR) {
    // `layer`: the blast only reaches units on the same layer (air or ground) as the one aimed at
    const air = w.layer ? tg.fly : w.air;
    const ground = w.layer ? !tg.fly : w.ground;
    bt.splash(x, y, w.splashR, dmg, 0, air, ground, b);
  } else {
    if (w.pct) dmg += Math.min(tg.max * w.pct, w.pctCap || Infinity);
    if (w.heroMul && tg.k.hero) dmg *= w.heroMul;
    bt.hurt(tg, dmg, b);
    if (w.slow && tg.alive) {
      tg.slowUntil = bt.t + w.slow.dur;
      tg.slowF = w.slow.move;
      tg.slowAtk = w.slow.atk;
    }
  }
  // Fan: lesser bolts to other targets around the one hit (Super Wizard Tower).
  if (w.fan) {
    let left = w.fan.n;
    const r2 = w.fan.r * w.fan.r;
    const list = bt.att;
    for (let i = 0; i < list.length && left > 0; i++) {
      const u = list[i];
      if (!u.alive || u === tg || (u.fly ? !w.air : !w.ground) || bt.t < u.awayUntil) continue;
      const dx = u.x - x;
      const dy = u.y - y;
      if (dx * dx + dy * dy <= r2) {
        bt.hurt(u, dmg * w.fan.mul, b);
        left--;
      }
    }
  }
  // Ricochet: the shot carries on to the nearest other target.
  if (w.bounce) {
    const o = bt.nearestUnit(0, x, y, 0, w.bounce.r, w.air, w.ground, (u) => u !== tg);
    if (o) bt.hurt(o, w.bounce.dmg * dm, b);
  }
  // Chain: jumps between targets, never hitting one twice.
  if (w.chain) {
    const seen = new Set([tg]);
    let cx = x;
    let cy = y;
    let cd = dmg;
    for (let i = 1; i < w.chain.n; i++) {
      const o = bt.nearestUnit(0, cx, cy, 0, w.chain.r, w.air, w.ground, (u) => !seen.has(u));
      if (!o) break;
      seen.add(o);
      cd *= w.chain.keep;
      bt.hurt(o, cd, b);
      cx = o.x;
      cy = o.y;
    }
  }
  // Blast thrown backwards from the impact, away from the tower (Firecracker).
  if (w.back) {
    const dir = Math.atan2(y - b.cy, x - b.cx);
    const list = bt.att;
    const seen = bt.squadN ? new Map() : null;
    if (seen && tg.squad) bt.spared(tg, seen);
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.alive || u === tg || (u.fly ? !w.air : !w.ground)) continue;
      const dx = u.x - x;
      const dy = u.y - y;
      const d = Math.hypot(dx, dy);
      if (d > w.back.len) continue;
      if (d > 0.3 && Math.abs(angDiff(Math.atan2(dy, dx), dir)) > w.back.half) continue;
      if (seen && u.squad && bt.spared(u, seen)) continue;
      const f = d <= w.back.near ? 1 - (1 - w.back.mid) * (d / w.back.near) : w.back.mid - (w.back.mid - w.back.far) * ((d - w.back.near) / (w.back.len - w.back.near));
      bt.hurt(u, dmg * f, b);
    }
  }
}

function launch(bt, b, w, tg, dm) {
  const x = tg.x;
  const y = tg.y;
  const delay = w.proj ? Math.hypot(x - b.cx, y - b.cy) / w.proj : 0;
  if (delay < DT) impact(bt, b, w, tg, x, y, dm);
  else bt.later(delay, () => impact(bt, b, w, tg, x, y, dm));
}

// kind 'shoot': one target, discrete hits. n > 1 fires at up to n different targets per volley.
function shoot(bt, b, w) {
  if (b.cd > 0) b.cd -= DT * (bt.t < b.slowUntil ? b.slowF : 1);
  const tg = keep(bt, b, w);
  if (!tg || b.cd > 0) return;
  b.cd += w.cd;
  const dm = rageOf(bt, b);
  if (w.burst) {
    for (let i = 0; i < w.burst.n; i++) bt.later(i * w.burst.gap, () => tg.alive && b.alive && launch(bt, b, w, tg, dm));
  } else if (w.n > 1) {
    const seen = [];
    for (let i = 0; i < w.n; i++) {
      const o = i === 0 ? tg : bt.nearestUnit(0, b.cx, b.cy, w.rMin, w.rMax, w.air, w.ground, (u) => !seen.includes(u));
      const shot = o || (w.focus ? tg : null); // spare arrows go to the first target
      if (!shot) break;
      if (o) seen.push(o);
      launch(bt, b, w, shot, dm);
    }
  } else {
    launch(bt, b, w, tg, dm);
  }
}

// kind 'beam': continuous damage to one target. ramp: [t1, dps1, t2, dps2, dps3] gives
// dps1 until t1 seconds on the same target, dps2 until t2, then dps3.
function beam(bt, b, w) {
  const tg = keep(bt, b, w);
  if (!tg) return;
  b.ramp += DT;
  let dps = w.dps;
  if (w.ramp) dps = b.ramp < w.ramp[0] ? w.ramp[1] : b.ramp < w.ramp[2] ? w.ramp[3] : w.ramp[4];
  bt.hurt(tg, dps * DT * rageOf(bt, b) * slowOf(bt, b) * (w.heroMul && tg.k.hero ? w.heroMul : 1), b);
}

// kind 'multi': continuous damage to the n nearest targets at once.
function multi(bt, b, w) {
  const n = typeof w.n === 'function' ? w.n(bt, b) : w.n;
  const dmg = w.dps * DT * rageOf(bt, b) * slowOf(bt, b);
  const picked = b.st || (b.st = []);
  // drop lost targets, then fill free beams with the nearest new ones
  for (let i = picked.length - 1; i >= 0; i--) {
    const u = picked[i];
    if (!u.alive || bt.t < u.invisUntil || !inReach(b, w, u)) picked.splice(i, 1);
  }
  while (picked.length > n) picked.pop();
  while (picked.length < n) {
    const o = bt.nearestUnit(0, b.cx, b.cy, w.rMin, w.rMax, w.air, w.ground, (u) => !picked.includes(u));
    if (!o) break;
    picked.push(o);
  }
  for (let i = 0; i < picked.length; i++) bt.hurt(picked[i], dmg, b);
}

// kind 'cone': damages everything inside its fixed arc (Firespitter).
function cone(bt, b, w) {
  if (b.cd > 0) b.cd -= DT;
  // it only fires while something is inside the arc
  const tg = keep(bt, b, w);
  if (!tg) return;
  const list = bt.att;
  const dm = rageOf(bt, b);
  if (w.cont) {
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (u.alive && (u.fly ? w.air : w.ground) && inReach(b, w, u) && inArc(b, w, u)) bt.hurt(u, w.dps * DT * dm, b);
    }
    return;
  }
  if (b.cd > 0) return;
  b.cd += w.cd;
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    if (u.alive && (u.fly ? w.air : w.ground) && inReach(b, w, u) && inArc(b, w, u)) bt.hurt(u, w.dmg * dm, b);
  }
}

// kind 'spit': a burst of shots along the line to its target, each passing through the first few
// units on that line, then a pause (Firespitter). Only fires at targets inside its fixed arc.
function spit(bt, b, w) {
  const st = b.st || (b.st = { left: 0, acc: 0, rest: 0 });
  if (st.rest > 0) {
    st.rest -= DT;
    return;
  }
  const tg = keep(bt, b, w);
  if (!tg) {
    st.left = 0;
    return;
  }
  if (st.left <= 0) {
    st.left = w.shots;
    st.acc = 0;
  }
  st.acc += (DT * slowOf(bt, b)) / w.gap;
  const dx = tg.x - b.cx;
  const dy = tg.y - b.cy;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  const dm = rageOf(bt, b);
  while (st.acc >= 1 && st.left > 0) {
    st.acc -= 1;
    st.left--;
    // the nearest `pierce` units along the line
    const hits = [];
    const list = bt.att;
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.alive || (u.fly ? !w.air : !w.ground) || bt.t < u.awayUntil) continue;
      const px = u.x - b.cx;
      const py = u.y - b.cy;
      const along = px * ux + py * uy;
      if (along < 0 || along > w.rMax || Math.abs(px * uy - py * ux) > w.width) continue;
      hits.push([along, u]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < hits.length && i < w.pierce; i++) bt.hurt(hits[i][1], w.dmg * dm, b);
  }
  if (st.left <= 0) st.rest = w.rest;
}

// kind 'sweep': pushes air units in its arc away from the building (Air Sweeper).
function sweep(bt, b, w) {
  if (b.cd > 0) b.cd -= DT;
  const tg = keep(bt, b, w);
  if (!tg || b.cd > 0) return;
  b.cd += w.cd;
  const dir = Math.atan2(tg.y - b.cy, tg.x - b.cx);
  const delay = w.proj ? Math.hypot(tg.x - b.cx, tg.y - b.cy) / w.proj : 0;
  bt.later(delay, () => {
    const list = bt.att;
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.alive || !u.fly || u.k.noPush || !inReach(b, w, u)) continue;
      const a = Math.atan2(u.y - b.cy, u.x - b.cx);
      if (Math.abs(angDiff(a, dir)) > w.gust) continue;
      u.pushUntil = bt.t + w.push.dur;
      u.pvx = (Math.cos(a) * w.push.dist) / w.push.dur;
      u.pvy = (Math.sin(a) * w.push.dist) / w.push.dur;
      u.atk = false;
    }
  });
}

// kind 'release': lets defending troops out one at a time once an attacker is near (Clan Castle, Halls).
function release(bt, b, w) {
  const st = b.st || (b.st = { open: false, i: 0, next: 0 });
  if (st.i >= w.troops.length) return;
  if (!st.open) {
    if (!bt.nearestUnit(0, b.cx, b.cy, 0, w.rMax, w.air, w.ground, w.sees)) return;
    st.open = true;
    st.next = bt.t + (w.first || 0);
  }
  while (st.i < w.troops.length && bt.t >= st.next) {
    const k = w.troops[st.i++];
    bt.spawn(k, b.cx + (bt.rng.float() - 0.5), b.cy + b.hr + 0.6, 1);
    st.next += w.gap;
  }
}

// kind 'spell': casts its spell when attackers come into trigger range, then recharges.
function spell(bt, b, w) {
  if (b.cd > 0) {
    b.cd -= DT;
    return;
  }
  if (w.onDamage) return; // cast from Battle.hit when a nearby building is damaged
  const u = bt.nearestUnit(0, b.cx, b.cy, 0, w.rMax, w.air, w.ground, w.sees);
  if (!u) return;
  b.cd = w.cd;
  w.cast(bt, b, w, u);
}

// kind 'hut': shoots like 'shoot' and repairs the nearest damaged building in range.
function hut(bt, b, w) {
  shoot(bt, b, w);
  const st = b.st || (b.st = { fix: null, look: 0 });
  if (bt.t >= st.look || (st.fix && (!st.fix.alive || st.fix.hp >= st.fix.max))) {
    st.look = bt.t + 1;
    st.fix = null;
    let bd = w.repair.r;
    for (const o of bt.B) {
      if (!o.alive || o === b || o.hp >= o.max || o.untargetable) continue;
      const d = Math.hypot(o.cx - b.cx, o.cy - b.cy);
      if (d < bd) {
        bd = d;
        st.fix = o;
      }
    }
  }
  if (st.fix) st.fix.hp = Math.min(st.fix.max, st.fix.hp + w.repair.rate * DT);
}

const KIND = { shoot, beam, multi, cone, spit, sweep, release, spell, hut };

export function updateWeapon(bt, b) {
  let w = b.w;
  const t = bt.t;
  if (b.hidden) {
    // Hidden Tesla: appears when a troop comes close or once enough of the base is gone
    if (bt.pct >= w.revealPct || bt.nearestUnit(0, b.cx, b.cy, 0, w.revealR, true, true)) {
      b.hidden = false;
      bt.note('reveal', b.i);
    } else return;
  }
  if (t < b.offUntil && w.kind !== 'release') {
    b.tgt = null;
    b.ramp = 0;
    if (b.st && Array.isArray(b.st)) b.st.length = 0;
    return;
  }
  if (w.stages) {
    // Revenge Tower: weapon depends on how many buildings have fallen
    let s = -1;
    for (let i = 0; i < w.stages.length; i++) if (bt.destroyed >= w.stages[i].after) s = i;
    if (s < 0) return;
    w = w.stages[s];
  }
  const f = KIND[w.kind];
  if (f) f(bt, b, w);
}

// A building survived a hit. Spiky Tower answers every direct hit.
export function onBuildingHit(bt, b, u, dmg, flags) {
  const w = b.w;
  if (w && w.retal && u && u.alive && flags !== 'dot' && flags !== 'chain' && flags !== 'aura' && flags !== 'spell') {
    // per hit; continuous attackers (0.128 s ticks in the game) are scaled to this simulator's tick
    bt.hurt(u, u.max * w.retal * (flags === 'cont' ? DT / 0.128 : 1), b);
  }
}

export function onBuildingDestroyed(bt, b, u) {
  const w = b.w;
  if (w && w.deathDmg) {
    bt.later(w.deathDelay || 0, () => bt.splash(b.cx, b.cy, w.deathR, w.deathDmg, 0, false, true, b));
  }
  if (b.t === 'th') {
    for (const d of bt.dfn) if (d.k.onTownHallDown) d.k.onTownHallDown(bt, d);
  }
  if (b.onDestroyed) b.onDestroyed(bt, b, u);
}

export { inArc, inReach, clampMap };
