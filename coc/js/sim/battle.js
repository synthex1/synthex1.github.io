// Unit-level battle simulator: one attack on one base, advanced in fixed ticks.
//
// The engine knows nothing about particular troops or defences. It is driven by plain stat
// objects built in stats.js / world.js (what a thing is) and by small behaviour functions in
// weapons.js, units.js, spells.js and traps.js (what it does). See docs/SIMULATOR.md.
//
// Units: tiles and seconds. Tile (x, y) spans [x, x+1). Buildings are axis-aligned squares.

import { Nav, MAP, MARGIN, cellOf, cellCx, cellCy } from './nav.js';
import { makeRng } from '../rng.js';
import { updateWeapon, onBuildingHit, onBuildingDestroyed } from './weapons.js';
import { UNIT_AI, onUnitDeath } from './units.js';
import { updateZones } from './spells.js';
import { updateTraps } from './traps.js';

import { DT, BATTLE_TIME, rectDist } from './common.js';

const FRAME_EVERY = 2; // ticks between replay frames

export class Battle {
  // base: from world.js buildBase(). opts: { seed, record, wallCost, time, edge }
  constructor(base, opts = {}) {
    this.base = base;
    this.opts = opts;
    this.t = 0;
    this.tick = 0;
    this.uid = 0;
    this.limit = opts.time || BATTLE_TIME;
    this.edge = opts.edge || 1; // calibration: attackers take 1/edge of all damage (see docs/SIMULATOR.md)
    this.rng = makeRng(opts.seed || 1);
    this.nav = new Nav(opts.wallCost ?? base.wallCost ?? 10);
    this.B = base.buildings.map((s, i) => ({
      ...s, i, hp: s.max, alive: true, tgt: null, cd: 0, ramp: 0, offUntil: 0, hideUntil: 0, rageUntil: 0, rageMul: 1,
      slowUntil: 0, slowF: 1, shieldUntil: 0, hidden: !!s.startsHidden, st: null,
    }));
    for (const b of this.B) this.nav.setBuilding(b, true);
    this.wallHp = Float32Array.from(base.wallHp);
    this.wallMax = base.wallMax;
    for (let i = 0; i < this.wallHp.length; i++) if (this.wallHp[i] > 0) this.nav.setWall(i, true);
    this.nav.ver = 0;
    this.cloakers = this.B.filter((b) => b.w && b.w.onDamage);
    this.traps = base.traps.map((s) => ({ ...s, armed: true, fireAt: 0 }));
    this.att = []; // living attacking units
    this.dfn = []; // living defending units (heroes, Clan Castle, Guardian, skeletons)
    this.zones = [];
    this.ev = [];
    this.total = 0;
    for (const b of this.B) if (b.counts) this.total++;
    this.destroyed = 0;
    this.thDown = false;
    this.pct = 0;
    this.stars = 0;
    this.pending = 0; // units the plan has not deployed yet (keeps the battle alive)
    this.over = false;
    this.endReason = '';
    this.housingLost = 0;
    this.rubble = []; // destroyed buildings, for Ruin Witches
    this.downed = []; // attacking heroes knocked out, for the Revive Spell
    this.stats = { dmgBy: {}, killsBy: {}, trapHits: 0 };
    this.rec = opts.record ? { frames: [], events: [], kinds: [], kindIx: new Map() } : null;
    for (const d of base.defenders) this.spawn(d.k, d.x, d.y, 1, d);
  }

  // ---- scheduling
  later(delay, fn) {
    this.ev.push({ t: this.t + delay, fn });
  }

  note(type, a, b, c, d) {
    if (this.rec) this.rec.events.push({ t: +this.t.toFixed(2), type, a, b, c, d });
  }

  // ---- units
  spawn(k, x, y, side, extra) {
    const u = {
      id: ++this.uid, k, side, x, y, hp: k.hp, max: k.hp, fly: k.fly, alive: true,
      tgt: null, tt: 0, wallT: -1, cd: 0, nextAt: 0, field: null, fieldVer: -1, fieldOf: null, ghost: false,
      stunUntil: 0, rageUntil: 0, rageMul: 1, rageSpd: 0, hasteUntil: 0, hasteSpd: 0, slowUntil: 0, slowF: 1, slowAtk: 1,
      invisUntil: 0, invulnUntil: 0, ghostUntil: 0, dr: 1, dmgMul: 1, spdMul: 1, hpAura: 0, ramp: 0, lookAt: 0,
      pushUntil: 0, pvx: 0, pvy: 0, born: this.t, hx: x, hy: y, st: null, shield: 0, torchUntil: 0, awayUntil: 0, idleUntil: 0,
      auraUntil: 0, auraMul: 1,
      ox: (this.rng.float() - 0.5) * 1.2, oy: (this.rng.float() - 0.5) * 1.2,
    };
    if (!side && this.edge !== 1) u.dr = 1 / this.edge;
    if (extra) Object.assign(u, extra, { k });
    (side ? this.dfn : this.att).push(u);
    if (this.rec && !this.rec.kindIx.has(k.key)) {
      this.rec.kindIx.set(k.key, this.rec.kinds.length);
      this.rec.kinds.push({ key: k.key, name: k.name, fly: !!k.fly, hero: !!k.hero, side, size: k.draw || 1 });
    }
    if (k.onSpawn) k.onSpawn(this, u);
    return u;
  }

  // Deploy attackers. Returns the units, or [] if the spot is illegal.
  deploy(k, x, y, n = 1, extra) {
    const out = [];
    const p = this.base.legalDrop(x, y);
    this.deployedHousing = (this.deployedHousing || 0) + (k.hero ? 25 : k.siege ? 1 : k.housing || 0) * n;
    for (let i = 0; i < n; i++) {
      const jx = n > 1 ? (this.rng.float() - 0.5) * 0.9 : 0;
      const jy = n > 1 ? (this.rng.float() - 0.5) * 0.9 : 0;
      out.push(this.spawn(k, p.x + jx, p.y + jy, 0, extra));
    }
    return out;
  }

  hurt(u, dmg, src) {
    if (!u.alive || this.t < u.invulnUntil || dmg <= 0) return;
    dmg *= u.dr;
    if (this.t < u.torchUntil) dmg *= 0.85;
    if (u.shield > 0) {
      const s = Math.min(u.shield, dmg);
      u.shield -= s;
      dmg -= s;
    }
    u.hp -= dmg;
    u.lastHurt = this.t;
    if (u.k.onHurt) u.k.onHurt(this, u, dmg, src);
    if (src && u.side === 0) {
      const key = src.name || src.k?.name || 'other';
      this.stats.dmgBy[key] = (this.stats.dmgBy[key] || 0) + dmg;
    }
    if (u.hp <= 0) this.kill(u, src);
  }

  heal(u, amount) {
    if (!u.alive || u.reviving) return;
    const cap = u.max + (u.hpAura || 0);
    u.hp = Math.min(cap, u.hp + amount);
  }

  kill(u, src) {
    if (!u.alive) return;
    if (u.k.cheatDeath && u.k.cheatDeath(this, u)) return;
    u.alive = false;
    u.hp = 0;
    this.dirty = true;
    if (u.side === 0) {
      this.housingLost += u.k.housing || 0;
      if (u.k.hero && !u.k.clone) this.downed.push(u);
      if (src) {
        const key = src.name || src.k?.name || 'other';
        this.stats.killsBy[key] = (this.stats.killsBy[key] || 0) + 1;
      }
    }
    onUnitDeath(this, u);
  }

  // Recall Spell: friendly units within r of (x, y) leave the field with the health they have,
  // up to `cap` housing space: heroes first (25 each, their pet with them for 20), then the
  // biggest units, then the earliest deployed. Siege machines, Totems and summoned units stay.
  // Returns the units taken; put them back with redeploy().
  recall(x, y, r, cap) {
    const r2 = r * r;
    const near = this.att.filter((u) => u.alive && !u.k.siege && !u.k.noRecall && !u.k.pet && !u.k.clone && (u.x - x) ** 2 + (u.y - y) ** 2 <= r2);
    const size = (u) => (u.k.hero ? 25 : u.k.housing || 0);
    near.sort((a, b) => (b.k.hero ? 1 : 0) - (a.k.hero ? 1 : 0) || size(b) - size(a) || a.born - b.born);
    const out = [];
    let room = cap;
    for (const u of near) {
      const pet = u.k.hero ? this.att.find((p) => p.alive && p.k.pet && p.owner === u) : null;
      const need = size(u) + (pet ? 20 : 0);
      if (need <= 0 || need > room) continue;
      room -= need;
      out.push(u);
      if (pet) out.push(pet);
    }
    if (!out.length) return out;
    const gone = new Set(out);
    this.att = this.att.filter((u) => !gone.has(u));
    for (const u of out) {
      u.benched = true;
      u.bx = u.x;
      u.by = u.y;
      u.x = u.y = -99; // out of every defence's reach
      u.tgt = null;
      u.tt = 0;
      u.atk = false;
      if (!u.k.pet) this.deployedHousing -= size(u); // pets never counted
    }
    this.note('spell', 'Recall', +x.toFixed(1), +y.toFixed(1), { r });
    return out;
  }

  // Put recalled units back on the field around (x, y).
  redeploy(units, x, y) {
    const p = this.base.legalDrop(x, y);
    for (const u of units) {
      if (!u.benched || !u.alive) continue;
      u.benched = false;
      u.x = p.x + (this.rng.float() - 0.5) * 1.2;
      u.y = p.y + (this.rng.float() - 0.5) * 1.2;
      u.hx = u.x;
      u.hy = u.y;
      u.tgt = null;
      u.tt = 0;
      u.field = null;
      u.fieldOf = null;
      u.wallT = -1;
      u.lookAt = 0;
      if (!u.k.pet) this.deployedHousing += u.k.hero ? 25 : u.k.housing || 0;
      this.att.push(u);
    }
  }

  // Revive Spell: a knocked-out hero stands up again where it fell with part of its hitpoints.
  revive(u, frac) {
    if (u.alive) return;
    u.alive = true;
    u.hp = u.max * frac;
    u.reviving = false;
    u.invulnUntil = 0;
    u.stunUntil = 0;
    u.tgt = null;
    u.tt = 0;
    u.atk = false;
    u.wallT = -1;
    this.downed = this.downed.filter((d) => d !== u);
    this.att.push(u);
  }

  // ---- buildings
  hit(b, dmg, u, flags) {
    if (!b.alive || dmg <= 0 || this.t < b.shieldUntil) return;
    if (u && this.cloakers.length) {
      // Invisibility Spell Tower: fires when a troop damages a building near it
      for (const c of this.cloakers) {
        if (c.alive && c.cd <= 0 && this.t >= c.offUntil && Math.hypot(c.cx - b.cx, c.cy - b.cy) <= c.w.r + b.hr) {
          c.cd = c.w.cd;
          c.w.cast(this, c, c.w, u);
        }
      }
    }
    b.hp -= dmg;
    if (b.hp <= 0) {
      this.destroy(b, u);
    } else {
      onBuildingHit(this, b, u, dmg, flags);
    }
  }

  destroy(b, u) {
    if (!b.alive) return;
    b.alive = false;
    b.hp = 0;
    this.nav.setBuilding(b, false);
    if (b.counts) {
      this.destroyed++;
      this.pct = Math.ceil((this.destroyed * 100) / this.total); // the game rounds up
      if (b.t === 'th') this.thDown = true;
      this.stars = (this.pct >= 50 ? 1 : 0) + (this.thDown ? 1 : 0) + (this.destroyed === this.total ? 1 : 0);
    }
    this.rubble.push(b);
    this.note('down', b.i);
    onBuildingDestroyed(this, b, u);
  }

  hitWall(tile, dmg) {
    const hp = this.wallHp[tile];
    if (hp <= 0) return;
    if (hp - dmg <= 0) {
      this.wallHp[tile] = 0;
      this.nav.setWall(tile, false);
      this.note('wall', tile);
    } else {
      this.wallHp[tile] = hp - dmg;
    }
  }

  // Damage every building and wall within r of a point. mul.wall multiplies wall damage.
  blast(x, y, r, dmg, u, wallMul = 1, flags) {
    for (const b of this.B) {
      if (b.alive && !b.untargetable && rectDist(x, y, b) <= r) this.hit(b, dmg, u, flags);
    }
    if (wallMul > 0) this.blastWalls(x, y, r, dmg * wallMul);
  }

  blastWalls(x, y, r, dmg) {
    const x0 = Math.max(0, Math.floor(x - r));
    const x1 = Math.min(MAP - 1, Math.floor(x + r));
    const y0 = Math.max(0, Math.floor(y - r));
    const y1 = Math.min(MAP - 1, Math.floor(y + r));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const i = ty * MAP + tx;
        if (this.wallHp[i] <= 0) continue;
        const dx = tx + 0.5 - x;
        const dy = ty + 0.5 - y;
        if (dx * dx + dy * dy <= r * r) this.hitWall(i, dmg);
      }
    }
  }

  // Damage units of one side within r of a point. air/ground select who is hit.
  splash(x, y, r, dmg, side, air, ground, src, each) {
    const list = side ? this.dfn : this.att;
    const r2 = r * r;
    const seen = this.squadN && side === 0 ? new Map() : null;
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.alive || (u.fly ? !air : !ground)) continue;
      const dx = u.x - x;
      const dy = u.y - y;
      if (dx * dx + dy * dy > r2 || (seen && u.squad && this.spared(u, seen))) continue;
      if (each) each(u);
      else this.hurt(u, dmg, src);
    }
  }

  // Splash Resistance: one blast harms only so many members of a squad. `seen` counts, per
  // squad, the members this blast has already harmed; true means this one is spared.
  spared(u, seen) {
    const n = seen.get(u.squad) || 0;
    if (n >= u.k.squadCap) return true;
    seen.set(u.squad, n + 1);
    return false;
  }

  // Nearest living unit of a side to (x, y) within [rMin, rMax] that the asker can see and hit.
  nearestUnit(side, x, y, rMin, rMax, air, ground, pred) {
    const list = side ? this.dfn : this.att;
    const t = this.t;
    let best = null;
    let bd = rMax * rMax;
    const mn = rMin * rMin;
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (!u.alive || (u.k.both ? !(air || ground) : u.fly ? !air : !ground) || t < u.invisUntil || t < u.awayUntil || u.k.untargetable) continue;
      const dx = u.x - x;
      const dy = u.y - y;
      const d = dx * dx + dy * dy;
      if (d <= bd && d >= mn && (!pred || pred(u))) {
        bd = d;
        best = u;
      }
    }
    return best;
  }

  // Nearest building an attacking unit would choose. cls: 'any' | 'def' | a building type key.
  nearestBuilding(x, y, cls, skip) {
    const t = this.t;
    let best = null;
    let bd = Infinity;
    for (const b of this.B) {
      if (!b.alive || b.untargetable || b.hidden || t < b.hideUntil || b === skip) continue;
      if (cls === 'def' ? !b.isDef : cls === 'res' ? !b.resource : cls !== 'any' && b.t !== cls) continue;
      const d = rectDist(x, y, b);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  // ---- movement helpers
  speedOf(u) {
    const t = this.t;
    let s = u.k.speed * u.spdMul;
    // Rage and Haste do not stack: the larger boost applies; troops that prefer a building type get half
    let boost = t < u.rageUntil ? u.rageSpd : 0;
    if (t < u.hasteUntil && u.hasteSpd > boost) boost = u.hasteSpd;
    if (boost) s += u.k.halfBoost ? boost * 0.5 : boost;
    if (t < u.torchUntil) s += u.k.hero ? 0.56 : 1.125;
    if (t < u.slowUntil) s *= u.slowF;
    return s;
  }

  damageOf(u) {
    // Rage and the Warden's Rage Gem do not stack: the stronger one applies
    let r = this.t < u.rageUntil ? u.rageMul : 1;
    if (this.t < u.auraUntil && u.auraMul > r) r = u.auraMul;
    return u.dmgMul * r;
  }

  moveToward(u, x, y, step) {
    const dx = x - u.x;
    const dy = y - u.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= step || d < 1e-6) {
      u.x = x;
      u.y = y;
      return d;
    }
    u.x += (dx / d) * step;
    u.y += (dy / d) * step;
    return step;
  }

  // One step of ground movement toward building b. Returns a wall tile index if a wall is in the way, else -1.
  groundStep(u, b, step) {
    const nav = this.nav;
    const ghost = this.t < u.ghostUntil || !!u.k.jump;
    if (u.fieldOf !== b || u.ghost !== ghost || (!ghost && u.fieldVer !== nav.ver)) {
      u.field = nav.fieldTo(b, ghost);
      u.fieldOf = b;
      u.ghost = ghost;
      u.fieldVer = nav.ver;
    }
    const n = nav.next(u.field, u.x, u.y);
    if (n < 0) {
      this.moveToward(u, b.cx, b.cy, step);
      return -1;
    }
    const w = nav.wall[n];
    if (w && !ghost) return w - 1;
    this.moveToward(u, cellCx(n) + u.ox * 0.4, cellCy(n) + u.oy * 0.4, step);
    return -1;
  }

  // ---- main loop
  step() {
    const t = (this.t = this.tick * DT);
    if (this.plan) this.plan.tick(this);
    if (this.ev.length) {
      for (let i = 0; i < this.ev.length; ) {
        const e = this.ev[i];
        if (e.t <= t) {
          this.ev[i] = this.ev[this.ev.length - 1];
          this.ev.pop();
          e.fn(this);
        } else i++;
      }
    }
    if (this.zones.length) updateZones(this);
    const att = this.att;
    for (let i = 0; i < att.length; i++) {
      const u = att[i];
      if (u.alive) UNIT_AI[u.k.ai || 'std'](this, u);
    }
    const dfn = this.dfn;
    for (let i = 0; i < dfn.length; i++) {
      const u = dfn[i];
      if (u.alive) UNIT_AI[u.k.ai || 'guard'](this, u);
    }
    for (const b of this.B) if (b.alive && b.w) updateWeapon(this, b);
    if ((this.tick & 1) === 0) updateTraps(this);
    if (this.dirty) {
      this.att = this.att.filter((u) => u.alive);
      this.dfn = this.dfn.filter((u) => u.alive);
      this.dirty = false;
    }
    if (this.rec && this.tick % FRAME_EVERY === 0) this.frame();
    this.tick++;
    if (this.destroyed === this.total) this.end('all destroyed');
    else if (t >= this.limit) this.end('time');
    else if (!this.att.length && !this.pending && t > 1) {
      // nothing left on the field; spells and delayed damage may still be in flight
      if (!this.ev.length && !this.zones.some((z) => z.kills)) this.end('army dead');
    } else if (this.tick % 20 === 0 && !this.pending && t > 5 && !this.att.some((u) => !u.k.passive || u.busy)) {
      this.end('army dead'); // only Healers, Totems and the like are left
    }
  }

  end(reason) {
    this.over = true;
    this.endReason = reason;
  }

  run(plan) {
    this.plan = plan || null;
    if (plan && plan.init) plan.init(this);
    while (!this.over) this.step();
    this.nav.release();
    return this.result();
  }

  result() {
    return {
      stars: this.stars,
      pct: this.pct,
      destroyed: this.destroyed,
      total: this.total,
      thDown: this.thDown,
      time: +this.t.toFixed(1),
      end: this.endReason,
      housingLost: this.housingLost,
      survivors: this.att.length,
      stats: this.stats,
      floods: this.nav.floods,
      replay: this.rec,
    };
  }

  frame() {
    const us = [];
    const push = (list) => {
      for (const u of list) {
        if (!u.alive) continue;
        us.push(u.id, this.rec.kindIx.get(u.k.key), Math.round(u.x * 16), Math.round(u.y * 16), Math.min(100, Math.round((u.hp / u.max) * 100)));
      }
    };
    push(this.att);
    push(this.dfn);
    const hp = new Uint8Array(this.B.length);
    for (const b of this.B) hp[b.i] = b.alive ? Math.max(1, Math.round((b.hp / b.max) * 100)) : 0;
    this.rec.frames.push({ t: +this.t.toFixed(2), u: Int16Array.from(us), b: hp, pct: this.pct, stars: this.stars });
  }
}

export { MAP, MARGIN, cellOf, DT, BATTLE_TIME, rectDist };
