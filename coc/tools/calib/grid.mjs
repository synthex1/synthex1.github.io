// Explore plan shapes: every army in `armies` with every shape in `shapes`, from all eight
// sides of every calibration base.
// Usage: node tools/calib/grid.mjs bowlers,throwers '[{"flank":9,"lead":11},{"flank":4,"lead":3}]' [jitter]
import fs from 'node:fs';
import { makePool } from './pool.mjs';

const armies = (process.argv[2] || 'bowlers').split(',');
const shapes = JSON.parse(process.argv[3] || '[{}]');
const jitter = process.argv[4] ? +process.argv[4] : undefined;
const set = process.argv[5] ? JSON.parse(process.argv[5]) : {};
const nBases = JSON.parse(fs.readFileSync(new URL(`./${process.env.BASES || 'bases'}.json`, import.meta.url))).length;
const pool = makePool(set);
const angle = (i) => (i / 8) * Math.PI * 2 + Math.PI / 8;

for (const army of armies) {
  for (const v of shapes) {
    const jobs = [];
    for (let b = 0; b < nBases; b++) {
      jobs.push(pool.run({ base: b, army, attacks: Array.from({ length: 8 }, (_, i) => ({ angle: angle(i), seed: 500 + b * 100 + i, jitter, v })) }));
    }
    const res = (await Promise.all(jobs));
    const all = res.flat();
    const avg = (f) => all.reduce((s, r) => s + f(r), 0) / all.length;
    // per base: the best side, as a scouting attacker would pick
    const best = res.reduce((s, r) => s + Math.max(...r.map((x) => x.tr)), 0) / res.length;
    console.log(army.padEnd(10), JSON.stringify(v).padEnd(28), `${avg((r) => r.stars).toFixed(2)}★ ${avg((r) => r.pct).toFixed(0)}% 3★ ${Math.round(avg((r) => (r.stars === 3 ? 1 : 0)) * 100)}% tr ${avg((r) => r.tr).toFixed(1)} best-side tr ${best.toFixed(1)} time-outs ${Math.round(avg((r) => (r.end === 'time' ? 1 : 0)) * 100)}%`);
  }
}
await pool.close();
