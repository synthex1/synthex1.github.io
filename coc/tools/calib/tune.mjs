// Tune one army's plan shape by coordinate search: for each number in turn, try the listed
// values and keep the one that earns the attacker the most trophies over every calibration
// base and side. Prints the best shape as JSON to paste into js/sim/armies.js.
// Usage: node tools/calib/tune.mjs <army> [passes=2] [seedsPerSide=2]
import fs from 'node:fs';
import { makePool } from './pool.mjs';
import { ARMIES } from '../../js/sim/armies.js';
import { shapeOf } from '../../js/sim/plans.js';

const GRID = {
  smash: {
    flank: [2, 4, 6, 9], lead: [2, 3, 5, 8, 11], queenAt: [3, 6, 12, 20], kingAt: [5, 10, 20, 35], kingNear: [6, 8, 99],
    rageFire: [1, 1000, 2000, 3000], totemFire: [300, 800, 1500, 2500], freezeFire: [300, 700, 1500, 2500],
    tomeFire: [1, 1500, 3000, 4500], tomeHp: [0, 0.5, 0.7], invisLoss: [0.03, 0.07, 0.12], invisFire: [0, 1500, 3000], invisBack: [0, 2, 3], dukeNear: [3, 5, 8],
  },
  air: {
    width: [5, 7, 9, 11, 13], totemGap: [6, 9, 14], freezeScore: [1000, 1500, 2200, 3000], totemScore: [500, 900, 1500, 2200],
    rageScore: [1200, 2200, 3200], wardenLoss: [0.04, 0.07, 0.11], princeAt: [6, 12, 20], hasteFrac: [0.25, 0.4, 0.6],
  },
  spam: { arc: [0.3, 0.45, 0.6, 0.72, 0.9], gap: [2, 4, 6, 9], kingNear: [5, 7, 10], wardenNear: [3, 5, 7] },
};
const FAMILY = { lalo: 'air', dragons: 'air', smash: 'smash', bowlwagon: 'smash', throwers: 'smash', spam: 'spam' };

const id = process.argv[2];
const passes = +(process.argv[3] || 2);
const per = +(process.argv[4] || 2);
const army = ARMIES[id];
const grid = GRID[FAMILY[army.plan]];
const nBases = JSON.parse(fs.readFileSync(new URL(`./${process.env.BASES || 'bases'}.json`, import.meta.url))).length;
const pool = makePool();
const angle = (i) => (i / 8) * Math.PI * 2 + Math.PI / 8;

async function score(v, salt = 0) {
  const jobs = [];
  for (let b = 0; b < nBases; b++) {
    const attacks = [];
    for (let i = 0; i < 8; i++) for (let k = 0; k < per; k++) attacks.push({ angle: angle(i), seed: 9000 + salt + b * 131 + i * 17 + k * 7, v });
    jobs.push(pool.run({ base: b, army: id, attacks }));
  }
  const all = (await Promise.all(jobs)).flat();
  const avg = (f) => all.reduce((s, r) => s + f(r), 0) / all.length;
  return { tr: avg((r) => r.tr), stars: avg((r) => r.stars), pct: avg((r) => r.pct), three: avg((r) => (r.stars === 3 ? 1 : 0)) };
}
const show = (r) => `${r.stars.toFixed(2)}★ ${r.pct.toFixed(0)}% 3★ ${Math.round(r.three * 100)}% tr ${r.tr.toFixed(2)}`;

let best = shapeOf(army);
let cur = await score(best);
console.log(id, 'start', show(cur), JSON.stringify(best));
for (let pass = 0; pass < passes; pass++) {
  let moved = false;
  for (const key of Object.keys(grid)) {
    if (!(key in best)) continue;
    for (const val of grid[key]) {
      if (val === best[key]) continue;
      const v = { ...best, [key]: val };
      const r = await score(v);
      if (r.tr > cur.tr + 0.4) {
        console.log(`  ${key} ${best[key]} -> ${val}: ${show(r)}`);
        best = v;
        cur = r;
        moved = true;
      }
    }
  }
  if (!moved) break;
}
const check = await score(best, 50000);
const before = await score(shapeOf(army), 50000);
console.log(id, 'tuned', show(cur), '| fresh seeds: tuned', show(check), 'start', show(before));
console.log('SHAPE', id, JSON.stringify(best));
await pool.close();
