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
const DEFAULT_SCOUT = 0.5;

// One attack on a prepared base. o: { army, angle, seed, jitter, edge, v, record, wallCost }
// `v` overrides parts of the army's plan shape (see plans.js).
export function attack(base, o = {}) {
  const army = ARMIES[o.army] || ARMIES.lalo;
  const angle = o.angle ?? 0;
  const bt = new Battle(base, { seed: o.seed || 1, record: !!o.record, wallCost: o.wallCost, edge: o.edge ?? army.edge });
  const r = bt.run(makePlan(army, { angle, jitter: o.jitter ?? army.jitter, v: o.v }));
  return { army: army.id, angle, v: o.v || null, seed: o.seed || 1, stars: r.stars, pct: r.pct, time: r.time, end: r.end, trophies: trophies(r.stars, r.pct), stats: r.stats, replay: r.replay };
}

// Scouting: the ways this army can attack this base, best first. A real attacker reads the base
// and works out where and when to place things; here every side is rehearsed once with the
// army's standard plan, then `army.variants` random variations of the plan (drawn from
// `army.grid`, see plans.js for what the numbers mean) on each of the best `army.sides` sides,
// and the leaders are rehearsed again (`army.rounds`) so that one lucky run does not decide.
// Rehearsals use their own seeds, so the attack that follows does not repeat one exactly.
export function scout(base, army, o = {}, onStep) {
  const cache = (base._scout ||= new Map());
  const key = `${army.id}|${o.jitter ?? ''}|${o.edge ?? ''}|${o.seed || 1}`;
  if (cache.has(key)) return cache.get(key);
  const seed0 = (o.seed || 1) * 7919;
  const rehearse = (angle, v, i) => {
    const r = attack(base, { army: army.id, angle, v, seed: seed0 + i * 13 + 5, jitter: o.jitter, edge: o.edge });
    if (onStep) onStep();
    return { angle, v, stars: r.stars, pct: r.pct, trophies: r.trophies };
  };
  const better = (a, b) => b.trophies - a.trophies || b.pct - a.pct;
  const list = [];
  for (let i = 0; i < ANGLES; i++) list.push(rehearse(angleOf(i), null, i));
  list.sort(better);
  const n = army.grid ? army.variants || 0 : 0;
  if (n) {
    let x = (seed0 % 2147483647) + 17;
    const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
    const keys = Object.keys(army.grid);
    const top = list.slice(0, army.sides || 2);
    top.forEach((p, a) => {
      for (let k = 0; k < n; k++) {
        const v = {};
        for (const g of keys) v[g] = army.grid[g][Math.floor(rnd() * army.grid[g].length)];
        list.push(rehearse(p.angle, v, 100 + a * 60 + k));
      }
    });
    // finals: the leaders are rehearsed again, round by round, and ranked by their average.
    // Whoever reached a later round ranks above whoever did not: a plan seen once and lucky
    // must not beat one that held up over several rehearsals.
    const ranked = (a, b) => (b.lvl || 0) - (a.lvl || 0) || better(a, b);
    let i = 900;
    (army.rounds || ROUNDS).forEach(([keep, times], lvl) => {
      list.sort(ranked);
      for (const p of list.slice(0, keep)) {
        p.n ||= 1;
        p.lvl = lvl + 1;
        for (let k = 0; k < times; k++) {
          const r = rehearse(p.angle, p.v, i++);
          p.trophies = (p.trophies * p.n + r.trophies) / (p.n + 1);
          p.pct = (p.pct * p.n + r.pct) / (p.n + 1);
          p.stars = (p.stars * p.n + r.stars) / (p.n + 1);
          p.n++;
        }
      }
    });
    list.sort(ranked);
  }
  cache.set(key, list);
  return list;
}
const ROUNDS = [[4, 1]]; // [how many leaders, how many more rehearsals each]
export const scoutCost = (army) => ANGLES + (army.grid && army.variants ? (army.sides || 2) * army.variants + (army.rounds || ROUNDS).reduce((t, [k, n]) => t + k * n, 0) : 0);

// Which scouted plan the attacker goes with. skill 1 always takes the best, skill 0 takes any
// with equal chance; in between, each step down the ranking is (1 - skill) times as likely.
// u in [0, 1) selects along that distribution.
export function choosePlan(list, skill, u) {
  const q = 1 - skill;
  if (q <= 0) return list[0];
  const w = list.map((_, r) => q ** r);
  let x = u * w.reduce((s, y) => s + y, 0);
  for (let r = 0; r < list.length; r++) {
    x -= w[r];
    if (x <= 0) return list[r];
  }
  return list[list.length - 1];
}

// One attack on a layout. With no angle given, the attacker scouts and takes the best plan found.
export function simulate(layout, o = {}, onProgress) {
  const base = buildBase(layout, { cfg: o.cfg, village: o.village });
  if (o.angle !== undefined && o.angle !== null) return attack(base, o);
  const army = ARMIES[o.army] || ARMIES.lalo;
  const total = scoutCost(army) + 1;
  let done = 0;
  const best = scout(base, army, { jitter: o.jitter, edge: o.edge, seed: o.seed }, () => onProgress && ++done % 2 === 0 && onProgress(done / total))[0];
  return attack(base, { ...o, angle: best.angle, v: best.v });
}

// Many attacks by every army, each scouted first. o: { cfg, village, perArmy, armies, jitter,
// scout, edge, skill: { armyId: { jitter, scout, edge } }, seed }
export function stress(layout, o = {}, onProgress) {
  const t0 = Date.now();
  const base = buildBase(layout, { cfg: o.cfg, village: o.village });
  const list = (o.armies || Object.keys(ARMIES)).map((id) => ARMIES[id]);
  const per = Math.max(1, o.perArmy || 8);
  const total = list.reduce((s, a) => s + scoutCost(a) + per, 0);
  let done = 0;
  const step = () => {
    done++;
    if (onProgress && done % 2 === 0) onProgress(done / total);
  };
  const rows = [];
  for (const army of list) {
    const own = o.skill?.[army.id] || {};
    const jitter = own.jitter ?? o.jitter ?? army.jitter;
    const skill = own.scout ?? o.scout ?? army.scout ?? DEFAULT_SCOUT;
    const edge = own.edge ?? o.edge ?? army.edge;
    const plans = scout(base, army, { jitter, edge, seed: o.seed }, step);
    let stars = 0;
    let pct = 0;
    let three = 0;
    let tr = 0;
    let worst = null;
    for (let i = 0; i < per; i++) {
      const plan = choosePlan(plans, skill, (i + 0.5) / per);
      const seed = (o.seed || 1) * 1000 + i * 7 + 1;
      const r = attack(base, { army: army.id, angle: plan.angle, v: plan.v, seed, jitter, edge });
      stars += r.stars;
      pct += r.pct;
      tr += r.trophies;
      if (r.stars === 3) three++;
      if (!worst || r.trophies > worst.trophies || (r.trophies === worst.trophies && r.pct > worst.pct)) worst = { angle: r.angle, v: r.v, seed, trophies: r.trophies, stars: r.stars, pct: r.pct };
      step();
    }
    rows.push({ id: army.id, name: army.name, share: army.share, stars: stars / per, pct: pct / per, three: three / per, trophies: tr / per, legend: army.legend, worst, scouted: plans[0] });
  }
  const w = rows.reduce((s, r) => s + r.share, 0) || 1;
  const overall = { trophies: rows.reduce((s, r) => s + r.trophies * r.share, 0) / w };
  return { n: total, ms: Date.now() - t0, overall, rows };
}
