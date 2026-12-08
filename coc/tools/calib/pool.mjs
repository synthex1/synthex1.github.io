// A small pool of workers that run batches of attacks (tools/calib/worker.mjs).
import { Worker } from 'node:worker_threads';
import os from 'node:os';

export function makePool(set = {}, n = Math.max(1, os.cpus().length)) {
  const idle = [];
  const queue = [];
  const waiting = new Map();
  let nextId = 0;
  const pump = () => {
    while (idle.length && queue.length) {
      const w = idle.pop();
      const job = queue.shift();
      w.job = job.id;
      w.postMessage(job);
    }
  };
  const workers = Array.from({ length: n }, () => {
    const w = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { set } });
    w.on('message', (m) => {
      waiting.get(m.id)(m.out);
      waiting.delete(m.id);
      idle.push(w);
      pump();
    });
    w.on('error', (e) => {
      console.error('worker error', e);
      process.exit(1);
    });
    idle.push(w);
    return w;
  });
  return {
    // job: { base, army, league, wallCost, attacks: [{ angle, seed, jitter, v }] } -> [{ stars, pct, tr }]
    run(job) {
      return new Promise((resolve) => {
        const id = nextId++;
        waiting.set(id, resolve);
        queue.push({ ...job, id });
        pump();
      });
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}
