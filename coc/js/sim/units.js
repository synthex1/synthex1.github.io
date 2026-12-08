// Unit behaviour: target choice, movement and attacks for attacking troops and for the
// units that defend (heroes at their banners, Clan Castle troops, the Guardian, skeletons).
//
// A unit's stat block `k` (see stats.js / roster.js) selects behaviour through plain fields:
//   prefer   ['ad', 'def', 'any']-style list of building classes tried in order
//   fight    true if it turns on enemy troops that come near
//   cont     true for continuous damage (dps applied every tick); `beam` adds ramp-up stages
//   splashR  radius of area damage around the thing it hits
//   strike   optional function(bt, u, target, tt, dmg) replacing the default hit
//   jump     walks over walls
//   ai       name of a function in UNIT_AI when the standard loop does not fit
//   tick     optional function(bt, u) run every tick before the unit acts

import { DT, rectDist, clampMap } from './common.js';
import { MAP, cellOf } from './nav.js';

const REACH = 0.15; // slack added to attack ranges so units do not jitter at the edge
const HEALER_SWITCH = 5; // tiles within which a Healer whose charge is at full health turns to a hurt friend
const RETARGET_PAUSE = 0.2; // seconds a unit holds no target after its target is destroyed

export function retarget(bt, u) {
  const k = u.k;
  u.wallT = -1;
  u.atk = false;
  u.fieldOf = null;
  u.ramp = 0;
  const pref = u.pref || k.prefer || ANY;
  for (let i = 0; i < pref.length; i++) {
    const b = bt.nearestBuilding(u.x, u.y, pref[i]);
    if (b) {
      u.tgt = b;
      u.tt = 1;
      return b;
    }
  }
  u.tgt = null;
  u.tt = 0;
  return null;
}
const ANY = ['any'];

// Damage of one attack against a building, with favourite-target multipliers.
function buildingDamage(u, b, dmg) {
  const k = u.k;
  if (k.favMul && (k.fav === 'res' ? b.resource : b.t === k.fav)) dmg *= k.favMul;
  if (k.pctHit) dmg += b.max * k.pctHit(u);
  return dmg;
}

function strike(bt, u, tg, tt, dmg) {
  const k = u.k;
  if (k.strike) {
    k.strike(bt, u, tg, tt, dmg);
  } else if (tt === 1) {
    if (k.splashR && k.splashBuildings) {
      // melee and bomb splash is centred on the attacker, ranged splash on the target
      if (k.range < 1.5) bt.blast(u.x, u.y, k.splashR + k.range, dmg, u, k.wallMul || 0);
      else bt.blast(tg.cx, tg.cy, k.splashR, dmg, u, 0);
    } else bt.hit(tg, buildingDamage(u, tg, dmg), u);
    if (k.splashR && k.ground && u.side === 0) bt.splash(k.range < 1.5 ? u.x : tg.cx, k.range < 1.5 ? u.y : tg.cy, k.splashR + (k.range < 1.5 ? k.range : 0), dmg, 1, false, true, u);
    if (k.onHit) k.onHit(bt, u, tg, tt, dmg);
  } else if (tt === 2) {
    if (k.splashR) bt.splash(tg.x, tg.y, k.splashR, dmg, tg.side, k.layer ? tg.fly : k.air, k.layer ? !tg.fly : k.ground, u);
    else bt.hurt(tg, dmg * (tg.k.hero && k.heroMul ? k.heroMul : 1) + (k.pctHit ? tg.max * k.pctHit(u) : 0), u); // Monolith Arrow: a share of any target's hitpoints
    if (k.onHit) k.onHit(bt, u, tg, tt, dmg);
  } else {
    if (k.splashR) bt.blastWalls((tg % MAP) + 0.5, Math.floor(tg / MAP) + 0.5, k.splashR, dmg * (k.wallMul || 1));
    else bt.hitWall(tg, dmg * (k.wallMul || 1));
  }
  if (k.suicide) {
    u.spent = true;
    bt.kill(u);
  }
}

// Shared attack step. tt: 1 building, 2 unit, 3 wall tile.
export function attack(bt, u, tg, tt) {
  const k = u.k;
  const mul = bt.damageOf(u);
  if (!u.atk || u.atkOn !== tg) {
    u.atk = true;
    u.atkOn = tg;
    u.ramp = 0;
    const first = bt.t + (k.first ?? 0);
    if (u.nextAt < first) u.nextAt = first;
  }
  if (k.cont) {
    let dps = k.dps;
    if (k.beam) {
      u.ramp += DT;
      dps = u.ramp < k.beam[0] ? k.beam[1] : u.ramp < k.beam[2] ? k.beam[3] : k.beam[4];
    }
    const dmg = dps * DT * mul;
    if (tt === 1) bt.hit(tg, buildingDamage(u, tg, dmg), u, 'cont');
    else if (tt === 2) bt.hurt(tg, dmg, u);
    else bt.hitWall(tg, dmg * (k.wallMul || 1));
    return;
  }
  // the cooldown runs on the clock, so time spent travelling between targets counts
  if (bt.t >= u.nextAt) {
    u.nextAt = bt.t + k.cd / ((bt.t < u.slowUntil ? u.slowAtk : 1) * (u.rateMul || 1));
    strike(bt, u, tg, tt, k.dmg * mul);
  }
}

function pushed(bt, u) {
  u.x = clampMap(u.x + u.pvx * DT);
  u.y = clampMap(u.y + u.pvy * DT);
}

// Walk or fly toward a building and attack it (or a wall in the way).
function assault(bt, u, tg) {
  const k = u.k;
  const step = bt.speedOf(u) * DT;
  const d = rectDist(u.x, u.y, tg);
  if (d <= k.range + REACH) {
    attack(bt, u, tg, 1);
    return;
  }
  if (u.fly) {
    u.atk = false;
    bt.moveToward(u, tg.cx + u.ox * 0.5, tg.cy + u.oy * 0.5, Math.min(step, d - k.range));
    return;
  }
  if (u.wallT >= 0 && (bt.wallHp[u.wallT] <= 0 || bt.t < u.ghostUntil)) u.wallT = -1;
  if (u.wallT < 0) {
    u.atk = false;
    u.wallT = bt.groundStep(u, tg, step);
    if (u.wallT < 0) return;
  }
  const wx = (u.wallT % MAP) + 0.5;
  const wy = Math.floor(u.wallT / MAP) + 0.5;
  const dw = Math.max(Math.abs(wx - u.x), Math.abs(wy - u.y)) - 0.5;
  if (dw <= k.range + REACH) attack(bt, u, u.wallT, 3);
  else bt.moveToward(u, wx, wy, Math.min(step, dw - k.range));
}

function duel(bt, u, tg) {
  const k = u.k;
  const d = Math.hypot(tg.x - u.x, tg.y - u.y);
  if (d <= k.range + 0.4) attack(bt, u, tg, 2);
  else {
    u.atk = false;
    bt.moveToward(u, tg.x, tg.y, Math.min(bt.speedOf(u) * DT, d - k.range));
  }
}

// Turn on a defending unit that has come close. Returns true if one was picked.
function lookForFight(bt, u) {
  const k = u.k;
  const t = bt.t;
  if (!k.fight || t < u.lookAt) return false;
  u.lookAt = t + 0.5;
  if (u.tt === 2 && u.tgt && u.tgt.alive && t >= u.tgt.invisUntil) return true;
  const e = bt.nearestUnit(1, u.x, u.y, 0, k.range + (k.aggro ?? 3), k.air, k.ground);
  if (!e) return false;
  u.tgt = e;
  u.tt = 2;
  u.wallT = -1;
  u.atk = false;
  return true;
}

// Current target if still valid, else a new one (after a short pause when the old one fell).
function currentTarget(bt, u) {
  const t = bt.t;
  let tg = u.tgt;
  if (tg && tg.alive && !(u.tt === 1 ? t < tg.hideUntil : t < tg.invisUntil)) return tg;
  if (tg && !tg.alive && u.tt === 1 && !u.paused) {
    u.paused = true;
    u.idleUntil = t + RETARGET_PAUSE;
  }
  if (t < u.idleUntil) return null;
  u.paused = false;
  return retarget(bt, u);
}

// Standard attacker.
function std(bt, u) {
  const t = bt.t;
  const k = u.k;
  if (t < u.stunUntil || t < u.awayUntil) return;
  if (t < u.pushUntil) pushed(bt, u);
  if (k.tick) k.tick(bt, u);
  lookForFight(bt, u);
  const tg = currentTarget(bt, u);
  if (!tg) return;
  if (u.tt === 2) duel(bt, u, tg);
  else assault(bt, u, tg);
}

// Defending unit: fights attackers inside its territory (or anywhere, with no leash), else walks home.
function guard(bt, u) {
  const t = bt.t;
  const k = u.k;
  if (t < u.stunUntil) return;
  if (k.tick) k.tick(bt, u);
  let tg = u.tgt;
  if (!tg || !tg.alive || t < tg.invisUntil || t < tg.awayUntil || t >= u.lookAt) {
    u.lookAt = t + 0.5;
    let pred = k.sees || null;
    if (k.leash) {
      const l2 = k.leash * k.leash;
      const hx = u.hx;
      const hy = u.hy;
      const sees = k.sees;
      pred = (a) => (a.x - hx) * (a.x - hx) + (a.y - hy) * (a.y - hy) <= l2 && (!sees || sees(a));
    }
    const n = bt.nearestUnit(0, u.x, u.y, 0, 99, k.air, k.ground, pred);
    if (n !== tg) {
      u.atk = false;
      tg = u.tgt = n;
    }
  }
  if (!tg) {
    u.atk = false;
    if (k.leash) {
      const dh = Math.hypot(u.hx - u.x, u.hy - u.y);
      if (dh > 1) bt.moveToward(u, u.hx, u.hy, bt.speedOf(u) * DT);
    }
    return;
  }
  duel(bt, u, tg);
}

// Healer: locks onto a friendly ground unit, follows and heals it and those around it.
// Several Healers on one target heal less each.
function healer(bt, u) {
  const t = bt.t;
  const k = u.k;
  if (t < u.stunUntil) return;
  if (t < u.pushUntil) pushed(bt, u);
  let tg = u.tgt;
  if (!tg || !tg.alive || t < tg.awayUntil || tg.benched) {
    if (t < u.lookAt) return;
    u.lookAt = t + 0.5;
    let best = null;
    let bs = Infinity;
    for (const a of bt.att) {
      if (!a.alive || a.fly || a.k.noHeal || a === u) continue;
      const d = Math.hypot(a.x - u.x, a.y - u.y) - (a.hp < a.max ? 3 : 0);
      if (d < bs) {
        bs = d;
        best = a;
      }
    }
    tg = u.tgt = best;
    if (!tg) return;
  } else if (tg.hp >= tg.max && t >= u.lookAt) {
    // her charge is at full health: turn to a hurt friend in the same group, if there is one
    u.lookAt = t + 1;
    let best = null;
    let bs = HEALER_SWITCH;
    for (const a of bt.att) {
      if (!a.alive || a.fly || a.k.noHeal || a === u || a.hp >= a.max * 0.9 || a.max < 1500) continue; // not for chaff
      const d = Math.hypot(a.x - tg.x, a.y - tg.y);
      if (d < bs) {
        bs = d;
        best = a;
      }
    }
    if (best) tg = u.tgt = best;
  }
  const d = Math.hypot(tg.x - u.x, tg.y - u.y);
  if (d > k.range) {
    bt.moveToward(u, tg.x, tg.y, Math.min(bt.speedOf(u) * DT, d - k.range + 0.2));
    return;
  }
  u.cd -= DT;
  if (u.cd <= 0) {
    u.cd += k.cd;
    const r2 = k.splashR * k.splashR;
    const boost = bt.damageOf(u);
    for (const a of bt.att) {
      if (!a.alive || a.fly || a.k.noHeal) continue;
      const dx = a.x - tg.x;
      const dy = a.y - tg.y;
      if (dx * dx + dy * dy > r2) continue;
      // stacking: each further Healer pulse landing within one cycle heals less
      const slot = Math.floor(t / k.cd);
      if (a.healT !== slot) {
        a.healT = slot;
        a.healN = 0;
      }
      const stack = k.stack[Math.min(a.healN++, k.stack.length - 1)];
      bt.heal(a, k.heal * stack * boost * (a.k.hero ? k.heroHeal : 1));
    }
  }
}

// Wall Breakers: run at the nearest building that walls keep them from, and blow up on the
// first wall in the way. With no such building they behave like any other troop.
function breaker(bt, u) {
  const t = bt.t;
  const k = u.k;
  if (t < u.stunUntil) return;
  let tg = u.tgt;
  if (!tg || !tg.alive) {
    u.wallT = -1;
    u.fieldOf = null;
    tg = null;
    // candidates by distance; "walled" means the walking route is much longer than the open one
    const cands = [];
    for (const b of bt.B) if (b.alive && !b.hidden && t >= b.hideUntil) cands.push([rectDist(u.x, u.y, b), b]);
    cands.sort((p, q) => p[0] - q[0]);
    const c = cellOf(u.x, u.y);
    for (let i = 0; i < cands.length && i < 10; i++) {
      const b = cands[i][1];
      if (bt.nav.fieldTo(b, false)[c] > bt.nav.fieldTo(b, true)[c] + 2) {
        tg = b;
        break;
      }
    }
    u.walled = !!tg;
    if (!tg) tg = cands.length ? cands[0][1] : null;
    u.tgt = tg;
    u.tt = 1;
    if (!tg) return;
  }
  assault(bt, u, tg);
}

// Grand Warden and Apprentice Warden: stay with the heaviest group of friendly troops and shoot
// what it is attacking. Alone, they act like a normal ranged troop.
function warden(bt, u) {
  const t = bt.t;
  const k = u.k;
  if (t < u.stunUntil || t < u.awayUntil) return;
  if (t < u.pushUntil) pushed(bt, u);
  if (k.tick) k.tick(bt, u);
  if (t >= u.lookAt) {
    u.lookAt = t + 0.5;
    // weight of friends in view, and the heaviest one's position as the group to follow
    let total = 0;
    let lead = null;
    let best = 0;
    for (const a of bt.att) {
      if (!a.alive || a === u || t < a.awayUntil) continue;
      const w = a.k.weight ?? 3;
      if (w <= 0) continue;
      const dx = a.x - u.x;
      const dy = a.y - u.y;
      if (dx * dx + dy * dy > 169) continue;
      total += w;
      // score a friend by the weight gathered around it
      let local = 0;
      for (const o of bt.att) {
        if (!o.alive) continue;
        const ex = o.x - a.x;
        const ey = o.y - a.y;
        if (ex * ex + ey * ey <= 16) local += o.k.weight ?? 3;
      }
      if (local > best) {
        best = local;
        lead = a;
      }
    }
    u.lead = total >= 20 ? lead : null;
  }
  const lead = u.lead;
  if (lead && lead.alive) {
    const d = Math.hypot(lead.x - u.x, lead.y - u.y);
    const tg = lead.tt === 1 && lead.tgt && lead.tgt.alive ? lead.tgt : null;
    if (tg && rectDist(u.x, u.y, tg) <= k.range + REACH && t >= tg.hideUntil) {
      u.tgt = tg;
      u.tt = 1;
      attack(bt, u, tg, 1);
      return;
    }
    u.atk = false;
    if (d > (k.follow ?? 3)) {
      if (u.fly || k.jump) bt.moveToward(u, lead.x, lead.y, Math.min(bt.speedOf(u) * DT, d - (k.follow ?? 3) + 0.1));
      else if (tg) assault(bt, u, tg);
      else bt.moveToward(u, lead.x, lead.y, bt.speedOf(u) * DT);
      return;
    }
    if (tg) assault(bt, u, tg);
    return;
  }
  lookForFight(bt, u);
  const tg = currentTarget(bt, u);
  if (!tg) return;
  if (u.tt === 2) duel(bt, u, tg);
  else assault(bt, u, tg);
}

// Hero pets: stay near their hero and attack around it; once the hero is gone they act alone.
function pet(bt, u) {
  const t = bt.t;
  const k = u.k;
  const h = u.owner;
  if (t < u.stunUntil) return;
  if (k.tick) k.tick(bt, u);
  if (h && h.alive) {
    if (t < u.awayUntil) {
      // riding on the hero
      u.x = h.x;
      u.y = h.y;
      return;
    }
    if (t < h.awayUntil) return;
    const d = Math.hypot(h.x - u.x, h.y - u.y);
    if (k.passive || d > (k.tether ?? 5)) {
      u.atk = false;
      const keep = k.passive ? 2 : 2.5;
      if (d > keep) bt.moveToward(u, h.x, h.y, Math.min((bt.speedOf(u) + 1) * DT, d - keep));
      return;
    }
    lookForFight(bt, u);
    if (u.tt === 2 && u.tgt && u.tgt.alive) {
      duel(bt, u, u.tgt);
      return;
    }
    // a preferred building near the hero, else what the hero is hitting
    let tg = u.tgt && u.tgt.alive && u.tt === 1 && t >= u.tgt.hideUntil ? u.tgt : null;
    if (!tg && t >= u.idleUntil) {
      u.idleUntil = t + 0.3;
      if (k.prefer) {
        const b = bt.nearestBuilding(h.x, h.y, k.prefer[0]);
        if (b && rectDist(h.x, h.y, b) <= (k.near ?? 8)) tg = b;
      }
      if (!tg && h.tt === 1 && h.tgt && h.tgt.alive) tg = h.tgt;
      u.tgt = tg;
      u.tt = 1;
      u.wallT = -1;
      u.fieldOf = null;
    }
    if (tg) assault(bt, u, tg);
    return;
  }
  if (k.passive && !k.solo) return;
  lookForFight(bt, u);
  const tg = currentTarget(bt, u);
  if (!tg) return;
  if (u.tt === 2) duel(bt, u, tg);
  else assault(bt, u, tg);
}

// Ruin Witch: cannot attack. Walks to the rubble of a destroyed building she can reach without
// breaking a wall, clears it for 4 s and two seconds later a Ruin Knight rises there.
function witch(bt, u) {
  const t = bt.t;
  if (t < u.stunUntil) return;
  if (t < u.pushUntil) pushed(bt, u);
  let r = u.rub;
  if (!r) {
    u.busy = false;
    if (t < u.lookAt || u.knights >= u.k.knights) return;
    u.lookAt = t + 0.5;
    const cands = [];
    for (const b of bt.rubble) if (!b.rubTaken && t >= b.hideUntil) cands.push([rectDist(u.x, u.y, b), b]);
    if (!cands.length) return;
    cands.sort((p, q) => p[0] - q[0]);
    const c = cellOf(u.x, u.y);
    for (let i = 0; i < cands.length && i < 6 && !r; i++) {
      const b = cands[i][1];
      if (bt.nav.fieldTo(b, false)[c] <= bt.nav.fieldTo(b, true)[c] + 2) r = b;
    }
    if (!r) return;
    r.rubTaken = u;
    u.rub = r;
    u.busy = true;
    u.vac = 0;
    u.fieldOf = null;
  }
  if (u.vac === 0 && rectDist(u.x, u.y, r) > 0.6) {
    if (bt.groundStep(u, r, bt.speedOf(u) * DT) >= 0) {
      // a wall after all: give this one up
      r.rubTaken = null;
      u.rub = null;
      u.lookAt = t + 1;
    }
    return;
  }
  u.vac += DT;
  if (u.vac >= 4 && !r.rubGone) {
    r.rubGone = true;
    u.knights++;
    const last = u.knights >= u.k.knights;
    bt.later(2, () => {
      bt.spawn(u.k.knight, r.cx, r.cy, 0);
      if (last) bt.kill(u);
    });
  }
  if (u.vac >= 6) u.rub = null;
}

// Things that only stand there (Totem) or run entirely from their `tick` (siege machines).
function idle(bt, u) {
  if (bt.t < u.pushUntil && !u.k.noPush) pushed(bt, u);
  if (u.k.tick) u.k.tick(bt, u);
}

export const UNIT_AI = { std, guard, healer, breaker, warden, pet, idle, witch };

export function onUnitDeath(bt, u) {
  const k = u.k;
  if (k.deathDmg && !u.spent) {
    const x = u.x;
    const y = u.y;
    const side = u.side;
    bt.later(k.deathDelay || 0, () => {
      if (side === 0) {
        bt.blast(x, y, k.deathR, k.deathDmg, null, k.deathWallMul || 0);
        bt.splash(x, y, k.deathR, k.deathDmg, 1, false, true, null);
      } else {
        bt.splash(x, y, k.deathR, k.deathDmg, 0, !!k.deathAir, true, k);
      }
    });
  }
  if (k.onDeath) k.onDeath(bt, u);
}

export { assault, duel, lookForFight, currentTarget };
