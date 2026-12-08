// Worker for the calibration tools: runs a batch of attacks on one base (all defences at max level).
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { ASSUMPTIONS } from '../../js/sim/stats.js';

Object.assign(ASSUMPTIONS, workerData.set || {});
const { buildBase } = await import('../../js/sim/world.js');
const { Battle } = await import('../../js/sim/battle.js');
const { makePlan } = await import('../../js/sim/plans.js');
const { ARMIES } = await import('../../js/sim/armies.js');
const { trophies, attack, scout, choosePlan } = await import('../../js/sim/index.js');
// ARMY_SET='{"bowlers":{"variants":20}}' tries other army settings without editing armies.js
for (const [id, o] of Object.entries(JSON.parse(process.env.ARMY_SET || '{}'))) Object.assign(ARMIES[id], o);

const layouts = JSON.parse(fs.readFileSync(new URL(`./${process.env.BASES || 'bases'}.json`, import.meta.url)));
const bases = new Map();
const baseOf = (i, league) => {
  const key = `${i}|${league}`;
  if (!bases.has(key)) bases.set(key, buildBase(layouts[i], { village: {}, cfg: { league } }));
  return bases.get(key);
};

parentPort.on('message', (job) => {
  const base = baseOf(job.base, job.league || 'legend1');
  if (job.mode === 'ranked') {
    // scout, then attack `m` times with every scouted plan: lets the caller work out the
    // result for any scouting skill without running again
    const army = ARMIES[job.army];
    const plans = scout(base, army, { jitter: job.jitter, edge: job.edge, seed: job.seed });
    const out = plans.map((p, r) => ({
      rehearsal: { stars: p.stars, pct: p.pct, tr: p.trophies },
      runs: Array.from({ length: job.m }, (_, k) => {
        const x = attack(base, { army: job.army, angle: p.angle, v: p.v, seed: job.seed * 1000 + r * 37 + k * 7 + 1, jitter: job.jitter, edge: job.edge });
        return { stars: x.stars, pct: x.pct, tr: x.trophies };
      }),
    }));
    parentPort.postMessage({ id: job.id, out });
    return;
  }
  if (job.mode === 'check') {
    // the army exactly as the app's stress test plays it: its own jitter, scout and edge
    const army = ARMIES[job.army];
    const plans = scout(base, army, { seed: job.seed, edge: job.edge });
    const out = Array.from({ length: job.per }, (_, i) => {
      const p = choosePlan(plans, army.scout ?? 0.5, (i + 0.5) / job.per);
      const x = attack(base, { army: job.army, angle: p.angle, v: p.v, seed: job.seed * 1000 + i * 7 + 1, edge: job.edge });
      return { stars: x.stars, pct: x.pct, tr: x.trophies };
    });
    parentPort.postMessage({ id: job.id, out });
    return;
  }
  const out = job.attacks.map((a) => {
    const bt = new Battle(base, { seed: a.seed, wallCost: job.wallCost });
    const r = bt.run(makePlan(ARMIES[job.army], { angle: a.angle, jitter: a.jitter, v: a.v }));
    return { stars: r.stars, pct: r.pct, tr: trophies(r.stars, r.pct), time: r.time, end: r.end };
  });
  parentPort.postMessage({ id: job.id, out });
});
