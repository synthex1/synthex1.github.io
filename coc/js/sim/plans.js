// Scripted attack plans: how each army is played. A plan is { init(bt), tick(bt) }; it deploys
// units and casts spells through the Battle. Plans are parameterised by the side attacked
// (`angle`, radians, direction from the base centre to where the attack comes from) and by
// `jitter` (0 = robotic, 1 = sloppy): random delays, placement error and less-than-best choices.
//
// These are fixed scripts with a few reactive rules, not a search. Step 3 of the project
// replaces the fixed choices with a search and calibrates jitter against Legend results.

import { rectDist } from './common.js';
import { castSpell } from './spells.js';
import { troop, siege, heroKind, useAbility, barchSquad, SPELLS } from './roster.js';

const C = 22;

// ---------------------------------------------------------------- shared helpers
// Rough damage per second a defence deals to air / ground targets; used to rank threats.
function threat(b, air) {
  let w = b.w;
  if (!w || !b.alive) return 0;
  if (w.stages) w = w.stages[w.stages.length - 1];
  if (air ? !w.air : !w.ground) return 0;
  switch (w.kind) {
    case 'shoot':
    case 'hut':
      return ((w.dmg * (w.burst ? w.burst.n : w.n || 1)) / w.cd) * (w.splashR ? 2.5 : w.fan ? 3 : w.chain || w.bounce || w.back ? 1.6 : 1) + (w.pct ? 300 : 0);
    case 'beam':
      return w.ramp ? w.ramp[3] * 2 : w.dps;
    case 'multi':
      return w.dps * (typeof w.n === 'number' ? w.n : 5);
    case 'spit':
      return (w.dmg * w.shots * w.pierce) / (w.shots * w.gap + w.rest);
    case 'sweep':
      return 250;
    default:
      return 0;
  }
}

function centroid(us) {
  let x = 0;
  let y = 0;
  let n = 0;
  let hp = 0;
  for (const u of us) {
    if (!u.alive) continue;
    x += u.x;
    y += u.y;
    hp += u.hp + (u.shield || 0);
    n++;
  }
  return n ? { x: x / n, y: y / n, n, hp } : null;
}

// First legal drop point walking in from outside along -(nx, ny) toward (x, y).
function edge(bt, x, y, nx, ny) {
  let px = x + nx * 40;
  let py = y + ny * 40;
  let ok = null;
  for (let i = 0; i < 160; i++) {
    if (bt.base.canDrop(px, py)) ok = { x: px, y: py };
    else if (ok) break;
    px -= nx * 0.5;
    py -= ny * 0.5;
  }
  return ok || bt.base.legalDrop(x + nx * 24, y + ny * 24);
}

class Script {
  constructor(o) {
    this.o = o;
    // the shape of the plan: the class's defaults, overridden by the variant asked for
    this.v = { ...this.constructor.SHAPE, ...(o.v || {}) };
    this.q = []; // timed actions
    this.left = {}; // spells not yet cast
  }
  setup(bt) {
    const a = this.o.angle ?? 0;
    this.j = this.o.jitter ?? 0.35;
    this.nx = Math.cos(a);
    this.ny = Math.sin(a);
    this.tx = -this.ny;
    this.ty = this.nx;
    this.rng = bt.rng;
    this.league = bt.base.league; // the attacking heroes carry this league's penalty
    this.E = edge(bt, C, C, this.nx, this.ny);
    for (const b of bt.B) {
      b.thrA = threat(b, true);
      b.thrG = threat(b, false);
    }
  }
  // point on the attacked side, `s` tiles along it from the middle and `back` tiles further out
  side(bt, s, back = 0) {
    const p = edge(bt, C + this.tx * s, C + this.ty * s, this.nx, this.ny);
    return back ? bt.base.legalDrop(p.x + this.nx * back, p.y + this.ny * back) : p;
  }
  hero(spec) {
    return heroKind(spec, this.league);
  }
  wobble(v = 1) {
    return (this.rng.float() - 0.5) * 2 * v * this.j;
  }
  at(t, fn) {
    this.q.push({ t: t + this.rng.float() * this.j * 1.2, fn });
    return this;
  }
  drop(bt, k, p, n = 1, extra) {
    return bt.deploy(k, p.x, p.y, n, extra);
  }
  cast(bt, key, x, y) {
    if (!this.left[key]) return false;
    this.left[key]--;
    castSpell(bt, SPELLS[key], x + this.wobble(1.5), y + this.wobble(1.5));
    return true;
  }
  run(bt) {
    const q = this.q;
    // nothing left on the field: whatever is still in hand goes down now
    if (bt.t > 12 && !bt.att.length) for (const e of q) e.t = Math.min(e.t, bt.t);
    for (let i = 0; i < q.length; ) {
      if (q[i].t <= bt.t) {
        const e = q[i];
        q[i] = q[q.length - 1];
        q.pop();
        e.fn(bt);
      } else i++;
    }
    bt.pending = q.length;
  }
  // Best centre for a circle of radius r over the defences that threaten `pack` right now.
  hotspot(bt, pack, r, air, reach = 12) {
    let best = null;
    let bs = 0;
    const t = bt.t;
    const cands = [];
    for (const b of bt.B) {
      if (!b.alive || b.hidden || t < b.offUntil || t < b.shieldUntil) continue;
      const th = air ? b.thrA : b.thrG;
      if (th <= 0) continue;
      const d = Math.hypot(b.cx - pack.x, b.cy - pack.y);
      if (d > reach) continue;
      const rng = b.w.rMax || (b.w.stages ? b.w.stages[0].rMax : 0);
      if (d > rng + 2) continue;
      cands.push(b);
    }
    for (const c of cands) {
      let s = 0;
      for (const b of cands) if (rectDist(c.cx, c.cy, b) <= r) s += air ? b.thrA : b.thrG;
      if (s > bs) {
        bs = s;
        best = c;
      }
    }
    return best ? { x: best.cx, y: best.cy, score: bs } : null;
  }
  // Damage per second the defences that can reach the pack right now could deal to it.
  pressure(bt, pack, air) {
    let s = 0;
    const t = bt.t;
    for (const b of bt.B) {
      if (!b.alive || b.hidden || t < b.offUntil || t < b.shieldUntil) continue;
      const th = air ? b.thrA : b.thrG;
      if (th <= 0) continue;
      const rng = b.w.rMax || (b.w.stages ? b.w.stages[0].rMax : 0);
      if (Math.hypot(b.cx - pack.x, b.cy - pack.y) <= rng + 1) s += th;
    }
    return s;
  }
  // Share of the pack's health lost over the last second.
  bleeding(bt, pack) {
    const h = (this.hist ||= []);
    h.push(pack ? pack.hp : 0);
    if (h.length > 3) h.shift();
    return h.length === 3 && h[0] > 0 ? (h[0] - h[2]) / h[0] : 0;
  }
  // Poison a knot of defending troops near the pack.
  poisonDefenders(bt, pack) {
    if (!this.left.poison || !pack) return;
    let n = 0;
    let x = 0;
    let y = 0;
    for (const d of bt.dfn) {
      if (!d.alive || d.k.noTrigger || Math.hypot(d.x - pack.x, d.y - pack.y) > 9) continue;
      n++;
      x += d.x;
      y += d.y;
    }
    if (n >= 2) this.cast(bt, 'poison', x / n, y / n);
  }
  // Opening shared by several armies: three Earthquakes, the Queen's Giant Arrow and the Duke's
  // Rocket Backpack placed where together they destroy the most valuable defences.
  opener(bt, A, air) {
    const opts = openerOptions(bt, air);
    const op = opts[Math.min(opts.length - 1, Math.floor(this.rng.float() * (1 + this.j * 8)))];
    if (!op) return null;
    if (op.e) for (let i = 0; i < 3; i++) this.at(0.2 * i, (b) => castSpell(b, SPELLS.quake, op.e.x + this.wobble(0.8), op.e.y + this.wobble(0.8)));
    this.at(1.0, (b) => {
      const [q] = this.drop(b, this.hero(A.heroes.queen), op.q.p);
      this.queen = q;
      q.aim = [op.q.ux, op.q.uy];
      this.at(b.t + 0.6, (b2) => useAbility(b2, q));
    });
    this.at(1.4, (b) => {
      const [d] = this.drop(b, this.hero(A.heroes.duke), op.d.p);
      this.duke = d;
      this.at(b.t + 0.6, (b2) => useAbility(b2, d));
    });
    return op;
  }
  // Revive the first hero to fall.
  reviveFallen(bt) {
    if (!this.left.revive) return;
    const d = bt.downed.find((u) => !u.alive);
    if (d) this.cast(bt, 'revive', d.x, d.y);
  }
  // Late drops for buildings left standing far from the army.
  cleanup(bt, kinds) {
    const ctr = centroid(bt.att.filter((u) => !u.k.passive)) || { x: C, y: C };
    const left = bt.B.filter((b) => b.alive && !b.hidden && b.counts).sort((p, q) => Math.hypot(q.cx - ctr.x, q.cy - ctr.y) - Math.hypot(p.cx - ctr.x, p.cy - ctr.y));
    kinds.forEach((k, i) => {
      const b = left[i % Math.max(1, left.length)];
      if (b) bt.deploy(k, b.cx, b.cy, 1);
    });
  }
}

// ---------------------------------------------------------------- shared opener search
const QUAKE3 = 0.29 * (1 + 1 / 3 + 1 / 5);

// What a building is worth to an air (or ground) army's opening.
const worth = (b, air) => (air ? 0.2 + b.thrA / 400 + (b.t === 'ad' ? 2.5 : b.t === 'sweeper' ? 1.5 : b.t === 'cc' ? 2 : 0) : 0.2 + b.thrG / 400 + (b.t === 'cc' ? 2 : b.t === 'th' ? 1 : 0));

function openerOptions(bt, air = true) {
  const key = air ? '_opener' : '_openerG';
  if (bt.base[key]) return bt.base[key];
  const B = bt.B;
  const n = B.length;
  const value = B.map((b) => worth(b, air));
  const lineDamage = (x, y, ux, uy, len, r, dmg, adMul) => {
    const out = new Float32Array(n);
    for (const b of B) {
      const px = b.cx - x;
      const py = b.cy - y;
      const along = px * ux + py * uy;
      if (along < -b.hr || along > len + b.hr) continue;
      if (Math.abs(px * uy - py * ux) <= r + b.hr) out[b.i] = b.t === 'ad' ? dmg * adMul : dmg;
    }
    return out;
  };
  const Q = [];
  const D = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const p = edge(bt, C, C, nx, ny);
    // the arrow flies from the Queen through the first building she aims at
    const tg = bt.nearestBuilding(p.x, p.y, 'any');
    if (tg) {
      const d = Math.hypot(tg.cx - p.x, tg.cy - p.y) || 1;
      const ux = (tg.cx - p.x) / d;
      const uy = (tg.cy - p.y) / d;
      Q.push({ p, ux, uy, dmg: lineDamage(p.x, p.y, ux, uy, 75, 1, 1500, 2) });
    }
    D.push({ p, dmg: lineDamage(p.x, p.y, -nx, -ny, 60, 1.5, 2150, 1) });
  }
  const E = [];
  for (let y = 3; y <= 41; y += 2) {
    for (let x = 3; x <= 41; x += 2) {
      const list = B.filter((b) => !b.noQuake && rectDist(x, y, b) <= 4.7).map((b) => b.i);
      if (list.length >= 3) E.push({ x, y, list });
    }
  }
  const out = [];
  const tot = new Float32Array(n);
  for (const q of Q) {
    for (const d of D) {
      let base = 0;
      for (let i = 0; i < n; i++) {
        tot[i] = q.dmg[i] + d.dmg[i];
        if (tot[i] > 0) base += value[i] * (tot[i] >= B[i].max ? 1 : (0.25 * tot[i]) / B[i].max);
      }
      let best = null;
      let bs = -1;
      for (const e of E) {
        let s = 0;
        for (const i of e.list) {
          if (tot[i] >= B[i].max) continue;
          const after = tot[i] + QUAKE3 * B[i].max;
          s += value[i] * (after >= B[i].max ? 1 : 0.1) - (tot[i] > 0 ? (value[i] * 0.25 * tot[i]) / B[i].max : 0);
        }
        if (s > bs) {
          bs = s;
          best = e;
        }
      }
      out.push({ q, d, e: best, score: base + Math.max(0, bs) });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return (bt.base[key] = out.slice(0, 12));
}

// Best centres for Earthquakes meant to weaken ground defences and open walls: up to `n`
// spots at least `apart` tiles from each other and from the points in `avoid`, chosen among
// grid points for which `ok(x, y)` holds. wallW weighs wall tiles against defence value.
function quakeSpots(bt, n, wallW, apart, avoid, ok) {
  const cands = [];
  for (let y = 4; y <= 40; y += 2) {
    for (let x = 4; x <= 40; x += 2) {
      if (ok && !ok(x, y)) continue;
      let s = 0;
      for (const b of bt.B) if (b.alive && !b.noQuake && rectDist(x, y, b) <= 4.7) s += worth(b, false);
      if (wallW) {
        let w = 0;
        for (let ty = y - 5; ty <= y + 4; ty++) {
          for (let tx = x - 5; tx <= x + 4; tx++) {
            if (tx < 0 || ty < 0 || tx >= 44 || ty >= 44 || bt.wallHp[ty * 44 + tx] <= 0) continue;
            if ((tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2 <= 22) w++;
          }
        }
        s += w * wallW;
      }
      cands.push({ x, y, s });
    }
  }
  cands.sort((a, b) => b.s - a.s);
  const out = [];
  const far = (c, p) => Math.hypot(c.x - p.x, c.y - p.y) >= apart;
  for (const c of cands) {
    if (out.length >= n) break;
    if (out.every((p) => far(c, p)) && avoid.every((p) => far(c, p))) out.push(c);
  }
  return out;
}

// ---------------------------------------------------------------- air raids
// Shared by the air armies. Opener: three Earthquakes plus the Queen's Giant Arrow and the
// Duke's Rocket Backpack. Then the pack flies in on one side with the Warden and Sky Wagon
// behind it, and spells are cast as the pack needs them. Subclasses give the spells and troops.

class AirRaid extends Script {
  init(bt) {
    this.setup(bt);
    const A = this.o.army;
    this.left = this.spells();
    this.pack = [];
    this.opener(bt, A, true);
    this.t0 = 4.5;
    this.army(bt, A, this.t0);
    this.nextLook = 0;
  }

  tick(bt) {
    this.run(bt);
    if (bt.t < this.nextLook) return;
    this.nextLook = bt.t + 0.5;
    const t = bt.t;
    const pack = centroid(this.pack);
    const loss = this.bleeding(bt, pack);
    if (!pack || t < this.t0 + 1.5) return;

    // Overgrowth: wrap the strongest air-defence knot deeper in the base so the first ring falls in peace
    if (this.left.overgrowth && t > this.t0 + 2) {
      let best = null;
      let bs = 0;
      for (const c of bt.B) {
        if (!c.alive || c.thrA <= 0) continue;
        const d = Math.hypot(c.cx - pack.x, c.cy - pack.y);
        if (d < 11 || d > 22) continue;
        let s = 0;
        for (const b of bt.B) if (b.alive && rectDist(c.cx, c.cy, b) <= 6) s += b.thrA;
        if (s > bs) {
          bs = s;
          best = c;
        }
      }
      if (best) this.cast(bt, 'overgrowth', best.cx, best.cy);
      else this.left.overgrowth = 0;
    }

    // where the pack is flying
    let ax = 0;
    let ay = 0;
    let m = 0;
    for (const u of this.pack) {
      if (u.alive && u.tt === 1 && u.tgt) {
        ax += u.tgt.cx;
        ay += u.tgt.cy;
        m++;
      }
    }
    const fx = m ? ax / m : C;
    const fy = m ? ay / m : C;
    const fd = Math.hypot(fx - pack.x, fy - pack.y) || 1;
    const ahead = (d) => ({ x: pack.x + ((fx - pack.x) / fd) * Math.min(d, fd), y: pack.y + ((fy - pack.y) / fd) * Math.min(d, fd) });

    // Haste: keep the pack inside one
    if (this.left.haste && t >= (this.hasteAt || 0)) {
      let inside = 0;
      for (const u of this.pack) if (u.alive && t < u.hasteUntil) inside++;
      if (inside < pack.n * this.v.hasteFrac) {
        const p = ahead(3.5);
        this.cast(bt, 'haste', p.x, p.y);
        this.hasteAt = t + 5;
      }
    }

    // Rage: once the pack is under heavy fire
    if (this.left.rage && t > this.t0 + 5) {
      const hot = this.hotspot(bt, pack, 5, true, 10);
      if (hot && (hot.score > this.v.rageScore || loss > 0.05)) {
        const p = ahead(2.5);
        this.cast(bt, 'rage', p.x, p.y);
      }
    }

    // Totem: give the defences ahead something nearer than the pack
    if (this.left.totem && t >= (this.totemAt || 0)) {
      const hot = this.hotspot(bt, pack, 5, true, 10);
      if (hot && hot.score > this.v.totemScore) {
        this.cast(bt, 'totem', hot.x, hot.y);
        this.totemAt = t + this.v.totemGap;
      }
    }

    // Freeze: the worst knot of defences shooting the pack
    if (this.left.freeze && t >= (this.freezeAt || 0)) {
      const hot = this.hotspot(bt, pack, 3.5, true, 9);
      if (hot && (hot.score > this.v.freezeScore || (loss > 0.06 && hot.score > 700))) {
        this.cast(bt, 'freeze', hot.x, hot.y);
        this.freezeAt = t + 3;
      }
    }

    this.poisonDefenders(bt, pack);
    this.reviveFallen(bt);

    const w = this.warden;
    if (w && w.alive && !w.used && (loss > this.v.wardenLoss || w.hp < w.max * 0.5)) useAbility(bt, w);
    const p = this.prince;
    if (p && p.alive && !p.used && ((p.tt === 1 && p.tgt && p.tgt.isDef) || p.hp < p.max * 0.5 || t > this.t0 + this.v.princeAt)) useAbility(bt, p);
    const q = this.queen;
    if (q && q.alive && !q.used && t > 4) useAbility(bt, q);
  }
}

// Balloon Squad LaLo: Ice Hound, a line of Balloon Squads, Inferno Dragons on the flanks.
class LaLo extends AirRaid {
  spells() {
    return { freeze: 3, totem: 2, poison: 1, overgrowth: 1, haste: 4 };
  }

  army(bt, A, t0) {
    this.at(t0, (b) => this.drop(b, troop('Ice Hound'), this.side(b, 0)));
    const width = this.v.width + this.wobble(3);
    for (let i = 0; i < 16; i++) {
      const s = ((i + 0.5) / 16 - 0.5) * 2 * width;
      this.at(t0 + 1.2 + Math.abs(s) * 0.06, (b) => this.pack.push(...this.drop(b, troop('Balloon'), this.side(b, s), 4)));
    }
    this.at(t0 + 1.4, (b) => this.drop(b, troop('Inferno Dragon'), this.side(b, -width - 2)));
    this.at(t0 + 1.5, (b) => this.drop(b, troop('Inferno Dragon'), this.side(b, width + 2)));
    this.at(t0 + 2.6, (b) => this.drop(b, troop('Inferno Dragon'), this.side(b, 0, 1)));
    this.at(t0 + 2.8, (b) => {
      [this.warden] = this.drop(b, this.hero(A.heroes.warden), this.side(b, 0, 1.5));
    });
    this.at(t0 + 3.0, (b) => this.drop(b, siege('Sky Wagon'), this.side(b, 1, 2), 1, { cc: [troop('Dragon'), troop('Ice Hound')] }));
    this.at(t0 + 3.4, (b) => {
      [this.prince] = this.drop(b, this.hero(A.heroes.prince), this.side(b, -1, 1));
    });
    this.at(95, (b) => this.cleanup(b, [...Array(4).fill(troop('Minion')), ...Array(3).fill(troop('Archer'))]));
  }
}

// Dragons and Dragon Riders: Ice Hound and Rocket Balloons first, a line of Dragons, the
// Dragon Riders through the middle behind them.
class Dragons extends AirRaid {
  spells() {
    return { freeze: 2, totem: 4, rage: 1, overgrowth: 1 };
  }

  army(bt, A, t0) {
    this.at(t0, (b) => this.drop(b, troop('Ice Hound'), this.side(b, 0)));
    this.at(t0 + 0.4, (b) => this.drop(b, troop('Rocket Balloon'), this.side(b, 0), 3));
    const width = this.v.width + this.wobble(2);
    for (let i = 0; i < 8; i++) {
      const s = ((i + 0.5) / 8 - 0.5) * 2 * width;
      this.at(t0 + 1.2 + Math.abs(s) * 0.08, (b) => this.pack.push(...this.drop(b, troop('Dragon'), this.side(b, s))));
    }
    for (let i = 0; i < 5; i++) this.at(t0 + 2.4 + i * 0.1, (b) => this.pack.push(...this.drop(b, troop('Dragon Rider'), this.side(b, (i - 2) * 1.6, 0.5))));
    this.at(t0 + 2.8, (b) => {
      [this.warden] = this.drop(b, this.hero(A.heroes.warden), this.side(b, 0, 1.5));
    });
    this.at(t0 + 3.0, (b) => this.drop(b, siege('Sky Wagon'), this.side(b, 1, 2), 1, { cc: [troop('Inferno Dragon'), troop('Ice Hound'), troop('Balloon'), troop('Balloon')] }));
    this.at(t0 + 3.4, (b) => {
      [this.prince] = this.drop(b, this.hero(A.heroes.prince), this.side(b, -1, 1));
    });
    this.at(95, (b) => this.cleanup(b, [troop('Archer'), troop('Archer'), troop('Barbarian')]));
  }
}

// ---------------------------------------------------------------- ground smashes
// The King and a few troops open one flank, then the main pack goes in through the middle
// behind Super Wall Breakers and Ice Golems, with the Healers, Queen, Warden, Duke and a siege
// machine behind it. Spells are cast on the pack as it needs them. Subclasses give the troops.

class Smash extends Script {
  init(bt) {
    this.setup(bt);
    const A = this.o.army;
    this.left = this.spells();
    const flank = this.v.flank + this.wobble(2);
    this.pack = [];
    this.flanks(bt, A, flank);
    const t0 = (this.t0 = Math.max(1.5, this.v.lead + this.wobble(3)));
    this.core(bt, A, t0);
    this.nextLook = 0;
  }

  // Super Bowlers with a Troop Launcher
  spells() {
    return { rage: 3, invis: 3, freeze: 2, totem: 1, poison: 1 };
  }

  flanks(bt, A, flank) {
    this.at(0.8, (b) => {
      [this.king] = this.drop(b, this.hero(A.heroes.king), this.side(b, -flank));
      this.drop(b, troop('Baby Dragon'), this.side(b, -flank - 3));
      this.drop(b, troop('Wizard'), this.side(b, -flank + 2, 1), 2);
      this.drop(b, troop('Archer'), this.side(b, -flank - 1, 1), 3);
    });
  }

  core(bt, A, t0) {
    this.at(t0, (b) => this.drop(b, troop('Super Wall Breaker'), this.side(b, 0), 3));
    this.at(t0 + 0.3, (b) => {
      this.drop(b, troop('Ice Golem'), this.side(b, -2));
      this.drop(b, troop('Ice Golem'), this.side(b, 2));
      this.drop(b, troop('Balloon'), this.side(b, 0), 3);
    });
    for (let i = 0; i < 5; i++) this.at(t0 + 1 + i * 0.15, (b) => this.pack.push(...this.drop(b, troop('Super Bowler'), this.side(b, (i - 2) * this.v.spread, 0.5))));
    this.at(t0 + 1.2, (b) => this.drop(b, siege('Troop Launcher'), this.side(b, 0, 3), 1, { cc: [troop('Balloon'), troop('Super Valkyrie'), troop('Super Yeti')] }));
    this.at(t0 + 1.6, (b) => {
      this.drop(b, troop('Valkyrie'), this.side(b, -1), 2);
      this.drop(b, troop('Headhunter'), this.side(b, 1, 1));
      this.drop(b, troop('Apprentice Warden'), this.side(b, 0.5, 1.5));
    });
    this.heroes(bt, A, t0 + 2);
  }

  // Warden and Duke behind the pack, and the Healers on the pack itself
  heroes(bt, A, t) {
    this.at(t - 0.6, (b) => this.drop(b, troop('Healer'), this.side(b, 0, 2), 5));
    this.at(t - 0.3, (b) => {
      [this.queen] = this.drop(b, this.hero(A.heroes.queen), this.side(b, 1.5, 1.5));
    });
    this.at(t, (b) => {
      [this.warden] = this.drop(b, this.hero(A.heroes.warden), this.side(b, 0, 1.5));
      [this.duke] = this.drop(b, this.hero(A.heroes.duke), this.side(b, -1.5, 0.5));
    });
  }

  tick(bt) {
    this.run(bt);
    if (bt.t < this.nextLook) return;
    this.nextLook = bt.t + 0.5;
    const t = bt.t;
    const v = this.v;
    const pack = centroid(this.pack);
    const loss = this.bleeding(bt, pack);
    const q = this.queen;
    if (q && q.alive && !q.used && (q.hp < q.max * 0.5 || t > this.t0 + v.queenAt)) useAbility(bt, q);
    const k = this.king;
    if (k && k.alive && !k.used) {
      let near = 0;
      for (const b of bt.B) if (b.alive && !b.hidden && rectDist(k.x, k.y, b) <= 8) near++;
      if (k.hp < k.max * 0.45 || (near >= v.kingNear && t > this.t0 + 2) || t > this.t0 + v.kingAt) useAbility(bt, k);
    }
    this.reviveFallen(bt);
    if (!pack || t < this.t0 + 2.5) return;

    // where the pack is heading
    let ax = 0;
    let ay = 0;
    let m = 0;
    let raged = 0;
    for (const u of this.pack) {
      if (!u.alive) continue;
      if (t < u.rageUntil) raged++;
      if (u.tt === 1 && u.tgt) {
        ax += u.tgt.cx;
        ay += u.tgt.cy;
        m++;
      }
    }
    const fx = m ? ax / m : C;
    const fy = m ? ay / m : C;
    const fd = Math.hypot(fx - pack.x, fy - pack.y) || 1;
    const ahead = (d) => ({ x: pack.x + ((fx - pack.x) / fd) * Math.min(d, fd), y: pack.y + ((fy - pack.y) / fd) * Math.min(d, fd) });

    const fire = this.pressure(bt, pack, false); // what the defences in reach could deal
    const hot = this.hotspot(bt, pack, 3.5, false, 11);
    if (this.left.rage && t >= (this.rageAt || 0) && raged < pack.n * 0.5 && fire > v.rageFire) {
      const p = ahead(2.5);
      this.cast(bt, 'rage', p.x, p.y);
      this.rageAt = t + 8;
    }
    if (this.left.totem && t >= (this.totemAt || 0) && hot && fire > v.totemFire) {
      this.cast(bt, 'totem', hot.x, hot.y);
      this.totemAt = t + 8;
    }
    if (this.left.freeze && t >= (this.freezeAt || 0) && hot && fire > v.freezeFire && (hot.score > 1200 || loss > 0.05)) {
      this.cast(bt, 'freeze', hot.x, hot.y);
      this.freezeAt = t + 3;
    }
    // the Warden's ability when the pack is under real fire and bleeding, else Invisibility
    const w = this.warden;
    const hurt = pack.hp < this.packMax(pack) * v.tomeHp;
    if (w && w.alive && !w.used && ((fire > v.tomeFire && loss > 0.03) || hurt || w.hp < w.max * 0.4)) {
      useAbility(bt, w);
      this.calm = t + 7.5;
    } else if (this.left.invis && t >= (this.calm || 0) && loss > v.invisLoss && fire > v.invisFire) {
      // behind the pack, so that it is hidden while what it is shooting at stays in sight
      const p = ahead(-v.invisBack);
      this.cast(bt, 'invis', p.x, p.y);
      this.calm = t + 4;
    }
    const d = this.duke;
    if (d && d.alive && !d.used) {
      let near = 0;
      for (const b of bt.B) if (b.alive && b.isDef && !b.hidden && rectDist(d.x, d.y, b) <= 8) near++;
      if (near >= v.dukeNear || d.hp < d.max * 0.4) useAbility(bt, d);
    }
    this.poisonDefenders(bt, pack);
  }

  // The most health the pack has had (so reinforcements do not hide losses).
  packMax(pack) {
    this.top = Math.max(this.top || 0, pack.hp);
    return this.top;
  }
}

// Super Bowlers with a Sky Wagon: more Bowlers, a Ruin Witch behind them, Revive for a hero.
class BowlWagon extends Smash {
  spells() {
    return { rage: 3, totem: 3, revive: 1 };
  }

  flanks(bt, A, flank) {
    this.at(0.8, (b) => {
      [this.king] = this.drop(b, this.hero(A.heroes.king), this.side(b, -flank));
      this.drop(b, troop('Archer'), this.side(b, -flank - 1, 1), 3);
    });
  }

  core(bt, A, t0) {
    this.at(t0, (b) => this.drop(b, troop('Super Wall Breaker'), this.side(b, 0)));
    this.at(t0 + 0.3, (b) => this.drop(b, troop('Ice Golem'), this.side(b, 0)));
    for (let i = 0; i < 7; i++) this.at(t0 + 1 + i * 0.15, (b) => this.pack.push(...this.drop(b, troop('Super Bowler'), this.side(b, (i - 3) * 1.3, 0.5))));
    this.at(t0 + 1.2, (b) => this.drop(b, siege('Sky Wagon'), this.side(b, 0, 2), 1, { cc: [troop('Super Valkyrie'), troop('Super Yeti'), troop('Balloon')] }));
    this.at(t0 + 1.6, (b) => {
      this.drop(b, troop('Ruin Witch'), this.side(b, -1, 1.5));
      this.drop(b, troop('Apprentice Warden'), this.side(b, 0.5, 1.5));
    });
    this.heroes(bt, A, t0 + 2);
  }
}

// Throwers with a Troop Launcher: Earthquakes soften the way in, Ruin Witches raise Ruin
// Knights from what the Throwers knock down.
class Throwers extends Smash {
  spells() {
    return { totem: 4, freeze: 1, invis: 1, poison: 1 };
  }

  flanks(bt, A, flank) {
    this.at(0.8, (b) => {
      [this.king] = this.drop(b, this.hero(A.heroes.king), this.side(b, -flank));
      this.drop(b, troop('Super Barbarian'), this.side(b, -flank - 3), 2);
      this.drop(b, troop('Archer'), this.side(b, -flank - 1, 1), 3);
    });
  }

  core(bt, A, t0) {
    // three Earthquakes on the defences just inside the wall the army walks at
    const ex = this.E.x - this.nx * 9;
    const ey = this.E.y - this.ny * 9;
    const [spot] = quakeSpots(bt, 1, 0.03, 0, [], (x, y) => Math.hypot(x - ex, y - ey) <= 7);
    if (spot) for (let i = 0; i < 3; i++) this.at(t0 - 0.6 + 0.2 * i, (b) => castSpell(b, SPELLS.quake, spot.x + this.wobble(0.8), spot.y + this.wobble(0.8)));
    this.at(t0, (b) => this.drop(b, troop('Super Wall Breaker'), this.side(b, 0), 2));
    this.at(t0 + 0.3, (b) => {
      this.drop(b, troop('Ice Golem'), this.side(b, 0));
      this.drop(b, troop('Balloon'), this.side(b, 0), 2);
    });
    for (let i = 0; i < 8; i++) this.at(t0 + 1 + i * 0.15, (b) => this.pack.push(...this.drop(b, troop('Thrower'), this.side(b, (i - 3.5) * 1.2, 0.5))));
    this.at(t0 + 1.2, (b) => this.drop(b, siege('Troop Launcher'), this.side(b, 0, 3), 1, { cc: [troop('Ice Golem'), troop('Ice Golem'), troop('Rocket Balloon'), troop('Rocket Balloon')] }));
    this.at(t0 + 1.6, (b) => {
      this.drop(b, troop('Headhunter'), this.side(b, 1, 1));
      for (let i = -1; i <= 1; i++) this.drop(b, troop('Ruin Witch'), this.side(b, i * 2, 1.5));
    });
    this.heroes(bt, A, t0 + 2);
  }
}

// ---------------------------------------------------------------- Barch Squad spam
// Eleven Earthquakes and no plan to speak of: three with the Queen's Giant Arrow and the Duke's
// rocket on the best defences, eight in two sets of four to open walls, then Barch Squads all
// round most of the base in two waves with the King and Warden in the middle.

class Spam extends Script {
  init(bt) {
    this.setup(bt);
    const A = this.o.army;
    this.left = {};
    this.pack = [];
    const op = this.opener(bt, A, false);
    const spots = quakeSpots(bt, 2, 0.12, 7, op && op.e ? [op.e] : [], null);
    spots.forEach((p, k) => {
      for (let i = 0; i < 4; i++) this.at(2 + k * 0.9 + i * 0.2, (b) => castSpell(b, SPELLS.quake, p.x + this.wobble(0.8), p.y + this.wobble(0.8)));
    });
    const t0 = (this.t0 = 4.5);
    const a0 = this.o.angle ?? 0;
    const squad = (f) => (b) => {
      const a = a0 + (f + this.wobble(0.04)) * Math.PI * this.v.arc;
      const p = edge(b, C, C, Math.cos(a), Math.sin(a));
      this.pack.push(...barchSquad(b, p.x, p.y));
    };
    for (let i = 0; i < 13; i++) {
      const f = (i / 12 - 0.5) * 2;
      this.at(t0 + Math.abs(f) * 2.5, squad(f));
    }
    for (let i = 0; i < 10; i++) {
      const f = ((i + 0.5) / 10 - 0.5) * 1.2;
      this.at(t0 + this.v.gap + Math.abs(f) * 2.5, squad(f));
    }
    this.at(t0 + 1.5, (b) => {
      [this.king] = this.drop(b, this.hero(A.heroes.king), this.side(b, 0));
    });
    this.at(t0 + 2.2, (b) => {
      [this.warden] = this.drop(b, this.hero(A.heroes.warden), this.side(b, 0, 1.5));
    });
    this.nextLook = 0;
  }

  tick(bt) {
    this.run(bt);
    if (bt.t < this.nextLook) return;
    this.nextLook = bt.t + 0.5;
    const t = bt.t;
    const q = this.queen;
    if (q && q.alive && !q.used && t > 4) useAbility(bt, q);
    // Earthquake Boots and Spiky Ball: once the King stands among buildings
    const k = this.king;
    if (k && k.alive && !k.used) {
      let near = 0;
      for (const b of bt.B) if (b.alive && !b.hidden && rectDist(k.x, k.y, b) <= 8) near++;
      if (near >= this.v.kingNear || k.hp < k.max * 0.5 || t > this.t0 + 25) useAbility(bt, k);
    }
    // Fireball: when the defence nearest the Warden has company
    const w = this.warden;
    if (w && w.alive && !w.used) {
      const b = bt.nearestBuilding(w.x, w.y, 'def');
      let near = 0;
      if (b) for (const o of bt.B) if (o.alive && o.isDef && !o.hidden && rectDist(b.cx, b.cy, o) <= 6) near++;
      if (near >= this.v.wardenNear || w.hp < w.max * 0.5 || t > this.t0 + 20) useAbility(bt, w);
    }
  }
}

// Plan shapes: the numbers that say how a plan is played. SHAPE is the class's starting point,
// an army's own tuned values (`shape` in armies.js) override it, and a scouting attacker also
// weighs the alternatives in `shapes` there.
const AIR = { freezeScore: 1500, totemScore: 900, rageScore: 2200, wardenLoss: 0.07, princeAt: 12, hasteFrac: 0.4 };
LaLo.SHAPE = { ...AIR, width: 11, totemGap: 14 };
Dragons.SHAPE = { ...AIR, width: 9, totemGap: 9 };
Smash.SHAPE = { spread: 1.4, flank: 4, lead: 3, queenAt: 6, kingAt: 10, kingNear: 99, rageFire: 1, totemFire: 800, freezeFire: 700, tomeFire: 1, tomeHp: 0, invisLoss: 0.07, invisFire: 0, invisBack: 0, dukeNear: 5 };
Spam.SHAPE = { arc: 0.72, gap: 6, kingNear: 7, wardenNear: 5 };

export const PLANS = { lalo: LaLo, smash: Smash, dragons: Dragons, bowlwagon: BowlWagon, throwers: Throwers, spam: Spam };
export const makePlan = (army, o) => new PLANS[army.plan]({ ...o, army, v: { ...army.shape, ...(o.v || {}) } });
export const shapeOf = (army) => ({ ...PLANS[army.plan].SHAPE, ...army.shape });
