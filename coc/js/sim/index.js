// Entry point of the battle simulator: one attack, or a stress test of many.

import { buildBase } from './world.js';
import { Battle } from './battle.js';
import { makePlan } from './plans.js';
import { ARMIES, ARMY_LIST } from './armies.js';
import { CFG_CHOICES, DEFAULT_CFG } from './stats.js';

export { ARMY_LIST, CFG_CHOICES, DEFAULT_CFG, buildBase };

// Trophies an attack takes in Ranked battles (out of 40).
export function trophies(stars, pct) {
  if (stars >= 3) return 40;
  if (stars === 2) return Math.min(32, 16 + Math.floor((pct - 50) / 3));
  if (stars === 1) return Math.min(15, 5 + Math.floor(Math.max(0, pct - 1) / 9));
  return Math.min(4, Math.floor(pct / 10));
}

const ANGLES = 8;
const angleOf = (i) => (i / ANGLES) * Math.PI * 2 + Math.PI / 8;

// One attack on a prepared base. o: { army, angle, seed, jitter, record, wallCost }
export function attack(base, o = {}) {
  const army = ARMIES[o.army] || ARMIES.lalo;
  const angle = o.angle ?? 0;
  const bt = new Battle(base, { seed: o.seed || 1, record: !!o.record, wallCost: o.wallCost });
  const r = bt.run(makePlan(army, { angle, jitter: o.jitter }));
  return { army: army.id, angle, seed: o.seed || 1, stars: r.stars, pct: r.pct, time: r.time, end: r.end, trophies: trophies(r.stars, r.pct), stats: r.stats, replay: r.replay };
}

// One attack on a layout. With no angle given, the attacker scouts: every side is tried and
// the best one for the attacker is kept.
export function simulate(layout, o = {}) {
  const base = buildBase(layout, { cfg: o.cfg, village: o.village });
  if (o.angle !== undefined && o.angle !== null) return attack(base, o);
  let best = null;
  for (let i = 0; i < ANGLES; i++) {
    const r = attack(base, { ...o, angle: angleOf(i), record: false });
    if (!best || r.trophies > best.trophies || (r.trophies === best.trophies && r.pct > best.pct)) best = r;
  }
  return o.record ? attack(base, { ...o, angle: best.angle }) : best;
}

// Many attacks by every army from every side. o: { cfg, perArmy, armies, jitter, seed }
export function stress(layout, o = {}, onProgress) {
  const t0 = Date.now();
  const base = buildBase(layout, { cfg: o.cfg, village: o.village });
  const list = (o.armies || Object.keys(ARMIES)).map((id) => ARMIES[id]);
  const per = Math.max(1, o.perArmy || 12);
  const total = list.length * per;
  let done = 0;
  const rows = [];
  for (const army of list) {
    let stars = 0;
    let pct = 0;
    let three = 0;
    let tr = 0;
    let worst = null;
    const sides = Array.from({ length: ANGLES }, () => ({ n: 0, tr: 0 }));
    for (let i = 0; i < per; i++) {
      const a = i % ANGLES;
      const seed = (o.seed || 1) * 1000 + i * 7 + 1;
      const r = attack(base, { army: army.id, angle: angleOf(a), seed, jitter: o.jitter });
      stars += r.stars;
      pct += r.pct;
      tr += r.trophies;
      if (r.stars === 3) three++;
      sides[a].n++;
      sides[a].tr += r.trophies;
      if (!worst || r.trophies > worst.trophies || (r.trophies === worst.trophies && r.pct > worst.pct)) worst = { angle: r.angle, seed, trophies: r.trophies, stars: r.stars, pct: r.pct };
      done++;
      if (onProgress && done % 2 === 0) onProgress(done / total);
    }
    // a scouting attacker picks the weakest side: also report the average over the worst side only
    let weak = 0;
    for (const s of sides) if (s.n) weak = Math.max(weak, s.tr / s.n);
    rows.push({ id: army.id, name: army.name, share: army.share, stars: stars / per, pct: pct / per, three: three / per, trophies: tr / per, weakSide: weak, legend: army.legend, worst });
  }
  const w = rows.reduce((s, r) => s + r.share, 0) || 1;
  const overall = { trophies: rows.reduce((s, r) => s + r.trophies * r.share, 0) / w, weakSide: rows.reduce((s, r) => s + r.weakSide * r.share, 0) / w };
  return { n: total, ms: Date.now() - t0, overall, rows };
}
