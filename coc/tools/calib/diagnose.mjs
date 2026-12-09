// Why attacks fall short: plays one army from every side of every calibration base and prints,
// per attack, how it ended and when the main troops and heroes died, then a summary.
// Usage: [BASES=holdout] node tools/calib/diagnose.mjs <army> [edge=1] [jitter=0.2] ['<shape json>'] [league=legend1] [verbose 0|1]
import fs from 'node:fs';
import { buildBase } from '../../js/sim/world.js';
import { Battle } from '../../js/sim/battle.js';
import { makePlan } from '../../js/sim/plans.js';
import { ARMIES } from '../../js/sim/armies.js';
import { trophies } from '../../js/sim/index.js';
import { ASSUMPTIONS } from '../../js/sim/stats.js';

Object.assign(ASSUMPTIONS, JSON.parse(process.env.SET || '{}')); // SET='{"backpackR":2}' tries another assumption

const [id = 'bowlers', edge = '1', jitter = '0.2', vjson = '{}', league = 'legend1', verbose = '1'] = process.argv.slice(2);
const army = ARMIES[id];
const layouts = JSON.parse(fs.readFileSync(new URL(`./${process.env.BASES || 'bases'}.json`, import.meta.url)));
const v = JSON.parse(vjson);
const rows = [];
for (const [bi, layout] of layouts.entries()) {
  const base = buildBase(layout, { village: {}, cfg: { league } });
  for (let s = 0; s < 8; s++) {
    const angle = (s / 8) * Math.PI * 2 + Math.PI / 8;
    const bt = new Battle(base, { seed: 500 + bi * 100 + s, edge: +edge });
    const plan = makePlan(army, { angle, jitter: +jitter, v });
    bt.plan = plan;
    plan.init(bt);
    const dead = {};
    const kill = bt.kill.bind(bt);
    bt.kill = (u, src) => {
      const was = u.alive;
      kill(u, src);
      if (was && !u.alive && u.side === 0 && u.k.hero && !u.k.clone) dead[u.k.name.split(' ').pop()[0]] = Math.round(bt.t);
    };
    let packGone = null, pctAtGone = 0, packSeen = false, thAt = null, half = null;
    const th = bt.B.find((b) => b.t === 'th');
    while (!bt.over) {
      bt.step();
      const pack = plan.pack || [];
      let alive = 0;
      for (const u of pack) if (u.alive) alive++;
      if (pack.length) packSeen = true;
      if (packSeen && packGone === null && alive <= pack.length * 0.2 && bt.t > 8) { packGone = bt.t; pctAtGone = bt.pct; }
      if (thAt === null && th && !th.alive) thAt = bt.t;
      if (half === null && bt.pct >= 50) half = bt.t;
    }
    const left = bt.B.filter((b) => b.alive && b.counts);
    const defs = left.filter((b) => b.isDef).length;
    const far = left.filter((b) => Math.hypot(b.cx - th.cx, b.cy - th.cy) > 12).length;
    const heroes = bt.att.filter((u) => u.k.hero && !u.k.clone && u.alive).length;
    const why = bt.stars === 3 ? '3star' : bt.endReason === 'time' ? 'time' : !thAt ? 'died-noTH' : far >= left.length * 0.6 ? 'died-outside-left' : 'died-core-left';
    if (plan.qStat) (globalThis.QS ||= []).push(plan.qStat);
    rows.push({ bi, s, stars: bt.stars, pct: bt.pct, tr: trophies(bt.stars, bt.pct), t: bt.t, why, packGone, pctAtGone, thAt, half, left: left.length, defs, far, dead, heroes });
    if (verbose === '1') console.log(`${layout.name.padEnd(12)} s${s} ${bt.stars}★ ${String(bt.pct).padStart(3)}% end ${bt.t.toFixed(0).padStart(3)}s ${bt.endReason.padEnd(9)} pack gone ${packGone === null ? '  -' : packGone.toFixed(0).padStart(3)}s at ${String(pctAtGone).padStart(2)}%  TH ${thAt === null ? '  -' : thAt.toFixed(0).padStart(3)}s  left ${String(left.length).padStart(2)} (def ${String(defs).padStart(2)}, far ${String(far).padStart(2)})  heroes dead ${Object.entries(dead).map(([k, t]) => k + t).join(' ') || '-'}  ${why}`);
  }
}
const n = rows.length;
const avg = (f) => rows.reduce((a, r) => a + f(r), 0) / n;
console.log(`${army.name}: edge ${edge} jitter ${jitter} ${league} v=${vjson}`);
console.log(`  ${avg((r) => r.stars).toFixed(2)}★ ${avg((r) => r.pct).toFixed(1)}% 3★ ${Math.round(avg((r) => (r.stars === 3 ? 1 : 0)) * 100)}% tr ${avg((r) => r.tr).toFixed(1)}   real ${army.legend.stars.toFixed(2)}★ ${army.legend.pct.toFixed(1)}% 3★ ${Math.round(army.legend.three * 100)}%`);
const by = {};
for (const r of rows) by[r.why] = (by[r.why] || 0) + 1;
console.log('  outcomes: ' + Object.entries(by).map(([k, c]) => `${k} ${c}`).join(', '));
const g = rows.filter((r) => r.packGone !== null);
if (g.length) console.log(`  main troops gone in ${g.length}/${n} attacks, on average at ${(g.reduce((a, r) => a + r.packGone, 0) / g.length).toFixed(0)}s with ${(g.reduce((a, r) => a + r.pctAtGone, 0) / g.length).toFixed(0)}% done; battle ends at ${avg((r) => r.t).toFixed(0)}s on average`);
if (globalThis.QS) {
  const q = globalThis.QS;
  const m = (f) => (q.reduce((a, r) => a + f(r), 0) / q.length).toFixed(2);
  console.log(`  Queen charge: ${m((r) => r.t)}s, ${m((r) => r.pct)}% taken, Queen back alive ${m((r) => (r.hp > 0 ? 1 : 0))} with ${m((r) => r.hp)} health and ${m((r) => r.healers)} Healers`);
}
