// Runs generation and refinement off the main thread.
import { generateOne, refine } from './generate.js';
import { analyze } from './analyze.js';
import { simulate, stress } from './sim/index.js';

function summary(layout) {
  const a = analyze(layout);
  return {
    score: a.score,
    parts: a.parts,
    trophies: a.metrics.sim.trophies,
    arch: a.metrics.sim.perArch.map((p) => ({ short: p.short, stars: p.avgStars, pct: p.avgPct, tr: p.avgTr })),
  };
}

self.onmessage = (e) => {
  const m = e.data;
  const progress = (p, score) => self.postMessage({ type: 'progress', id: m.id, p, score });
  try {
    if (m.type === 'sim' || m.type === 'stress') {
      const result = m.type === 'sim' ? simulate(m.layout, m.o, (p) => progress(p)) : stress(m.layout, m.o, (p) => progress(p));
      self.postMessage({ type: 'done', id: m.id, result });
      return;
    }
    let layout = null;
    if (m.type === 'gen') layout = generateOne(m.seed, m.style, m.opts, progress);
    else if (m.type === 'refine') layout = refine(m.layout, m.seed, m.iters, progress);
    if (!layout) self.postMessage({ type: 'fail', id: m.id });
    else self.postMessage({ type: 'done', id: m.id, layout, summary: summary(layout) });
  } catch (err) {
    self.postMessage({ type: 'fail', id: m.id, error: String(err?.message || err) });
  }
};
