// Checks the fitted armies (jitter, scout, edge in js/sim/armies.js) against the real Legend
// figures, played exactly as the app's stress test plays them, on a set of max-level bases.
// Usage: [BASES=holdout] [EDGE=1] node tools/calib/check.mjs [attacksPerArmyPerBase=16] [league=legend1]
import fs from 'node:fs';
import { makePool } from './pool.mjs';
import { ARMIES } from '../../js/sim/armies.js';

const per = +(process.argv[2] || 16);
const league = process.argv[3] || 'legend1';
const edge = process.env.EDGE ? +process.env.EDGE : undefined; // override every army's fitted edge
const names = JSON.parse(fs.readFileSync(new URL(`./${process.env.BASES || 'bases'}.json`, import.meta.url))).map((b) => b.name);
const pool = makePool();
const avg = (xs, f) => xs.reduce((s, x) => s + f(x), 0) / xs.length;
const show = (xs) => `${avg(xs, (x) => x.stars).toFixed(2)}★ ${avg(xs, (x) => x.pct).toFixed(1)}% 3★ ${Math.round(avg(xs, (x) => (x.stars === 3 ? 1 : 0)) * 100)}% tr ${avg(xs, (x) => x.tr).toFixed(1)}`;

console.log(`${process.env.BASES || 'bases'}: ${names.join(', ')}; ${per} attacks per army per base, ${league}`);
const jobs = Object.keys(ARMIES).map((id) => Promise.all(names.map((_, b) => pool.run({ mode: 'check', base: b, army: id, seed: 11 + b, per, league, edge }))));
let mix = 0, mixReal = 0, w = 0;
const perBase = names.map(() => 0);
for (const [k, id] of Object.keys(ARMIES).entries()) {
  const army = ARMIES[id];
  const res = await jobs[k];
  const all = res.flat();
  const L = army.legend;
  console.log(`${army.name.padEnd(30)} sim ${show(all)}   real ${L.stars.toFixed(2)}★ ${L.pct.toFixed(1)}% 3★ ${Math.round(L.three * 100)}%`);
  mix += avg(all, (x) => x.tr) * army.share;
  res.forEach((xs, b) => { perBase[b] += avg(xs, (x) => x.tr) * army.share; });
  w += army.share;
}
console.log(`weighted trophies per defence: ${(mix / w).toFixed(1)}`);
console.log('by base: ' + names.map((n, b) => `${n} ${(perBase[b] / w).toFixed(1)}`).join(', '));
await pool.close();
