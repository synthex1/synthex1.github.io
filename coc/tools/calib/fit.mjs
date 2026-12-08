// Fit each army's execution noise (`jitter`) and scouting skill (`scout`) to the real Legend
// results. For every calibration base and jitter value the army scouts, then attacks several
// times with every scouted plan; from that the expected result for any scouting skill follows
// without more battles. Prints the fit and the table.
// Usage: node tools/calib/fit.mjs [armies] [runsPerPlan=3] [league=legend1]
import fs from 'node:fs';
import { makePool } from './pool.mjs';
import { ARMIES } from '../../js/sim/armies.js';
import { choosePlan } from '../../js/sim/index.js';

const ids = (process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(ARMIES));
const m = +(process.argv[3] || 3);
const league = process.argv[4] || 'legend1';
const JITTER = (process.env.JITTER || '0.1,0.35,0.6,0.9').split(',').map(Number);
const EDGE = (process.env.EDGE || '1').split(',').map(Number);
const SCOUT = [0, 0.2, 0.4, 0.6, 0.8, 1];
const nBases = JSON.parse(fs.readFileSync(new URL(`./${process.env.BASES || 'bases'}.json`, import.meta.url))).length;
const pool = makePool();

// expected result for a scouting skill: plans weighted as choosePlan would pick them
function expect(perBase, skill) {
  let stars = 0, pct = 0, three = 0, tr = 0;
  for (const plans of perBase) {
    const w = new Array(plans.length).fill(0);
    const N = 200;
    for (let i = 0; i < N; i++) w[plans.indexOf(choosePlan(plans, skill, (i + 0.5) / N))] += 1 / N;
    plans.forEach((p, r) => {
      for (const x of p.runs) {
        const f = w[r] / p.runs.length / perBase.length;
        stars += x.stars * f; pct += x.pct * f; tr += x.tr * f; three += (x.stars === 3 ? 1 : 0) * f;
      }
    });
  }
  return { stars, pct, three, tr };
}
const loss = (r, real) => ((r.stars - real.stars) / 0.12) ** 2 + ((r.pct - real.pct) / 3) ** 2 + ((r.three - real.three) / 0.07) ** 2;
const show = (r) => `${r.stars.toFixed(2)}★ ${r.pct.toFixed(1)}% 3★ ${Math.round(r.three * 100)}% tr ${r.tr.toFixed(1)}`;

const fitted = {};
for (const id of ids) {
  const army = ARMIES[id];
  let best = null;
  const lines = [];
  for (const edge of EDGE) {
    for (const jitter of JITTER) {
      const perBase = await Promise.all(Array.from({ length: nBases }, (_, b) => pool.run({ mode: 'ranked', base: b, army: id, jitter, edge, seed: 3 + b, m, league })));
      for (const skill of SCOUT) {
        const r = expect(perBase, skill);
        const l = loss(r, army.legend);
        if (!best || l < best.l) best = { l, jitter, edge, scout: skill, r };
        lines.push(`    edge ${edge} jitter ${jitter} scout ${skill}: ${show(r)}  loss ${l.toFixed(1)}`);
      }
    }
  }
  console.log(`${army.name}  real ${army.legend.stars.toFixed(2)}★ ${army.legend.pct.toFixed(1)}% 3★ ${Math.round(army.legend.three * 100)}%`);
  if (process.env.VERBOSE) console.log(lines.join('\n'));
  console.log(`  best: edge ${best.edge}, jitter ${best.jitter}, scout ${best.scout} -> ${show(best.r)}  (loss ${best.l.toFixed(1)})`);
  fitted[id] = { jitter: best.jitter, scout: best.scout, edge: best.edge };
}
console.log('FIT', JSON.stringify(fitted));
await pool.close();
