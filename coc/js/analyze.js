// Scoring engine: structural metrics plus a simplified "pressure test" attack model.
//
// Nothing here is a real Clash simulator. The pressure test pushes one abstract army
// ("blob") through the base from many angles and records how far it gets. It is a
// consistent yardstick for comparing layouts against each other, not a predictor of
// actual star counts.
import { N, DEF, DEFS, WALL_BUDGET, RULES } from './core.js';

// ---------------------------------------------------------------- inventory totals
// Calibrated against the full TH19 inventory so partial layouts are not flattered.
export const INV = (() => {
  let hp = 0, g = 0, a = 0, val = 0, nb = 0, trapVal = 0;
  for (const d of DEFS) {
    if (d.cat === 'trap') { trapVal += (d.val || 1) * d.count; continue; }
    if (!d.nocount) nb += d.count;
    hp += (d.hp || 0) * d.count;
    val += (d.val || 0) * d.count;
    if (d.def) {
      if (d.def.tg.includes('g')) g += d.def.dps * d.count;
      if (d.def.tg.includes('a')) a += d.def.dps * d.count;
    }
  }
  return { hp, g, a, val, nb, trapVal };
})();

// ---------------------------------------------------------------- attack archetypes
// speed in tiles/s, reach = attack distance from the building edge, beta = how strongly
// the army keeps pushing along its entry direction instead of peeling sideways.
// mult = how much each defence style hurts this army relative to its listed DPS.
// share = rough share of Legend I attacks this stands for (Dec 2026 battle logs).
export const ARCHETYPES = [
  { id: 'gsmash', name: 'Ground push', eg: 'Super Bowlers, Throwers, Super Yetis with Healers', short: 'Gnd', share: 0.4,
    air: false, seek: false, walls: true, speed: 2.2, reach: 3, beta: 1.0,
    hpK: 58, clearT: 60, wallT: 0.8, spring: 0.01, trapMult: 9,
    mult: { single: 1, splash: 1.5, multi: 1.25, react: 1.3 } },
  { id: 'gseek', name: 'Ground hunters', eg: 'Hog-style troops that go defence to defence over walls', short: 'Hunt', share: 0.1,
    air: false, seek: true, walls: false, speed: 3, reach: 0.8, beta: 0.35,
    hpK: 48, clearT: 56, wallT: 0, spring: 0.02, trapMult: 8,
    mult: { single: 1.15, splash: 1.3, multi: 1.2, react: 1 } },
  { id: 'asmash', name: 'Dragons', eg: 'Dragons, Dragon Riders, Electro Dragons', short: 'Drag', share: 0.25,
    air: true, seek: false, walls: false, speed: 2, reach: 2.8, beta: 0.9,
    hpK: 56, clearT: 62, wallT: 0, spring: 0, trapMult: 7,
    mult: { single: 1.2, splash: 1.2, multi: 1.25, react: 1.2 } },
  { id: 'aseek', name: 'LaLo', eg: 'Balloon Squads with Inferno Dragons', short: 'LaLo', share: 0.25,
    air: true, seek: true, walls: false, speed: 1.7, reach: 0.4, beta: 0.3,
    hpK: 52, clearT: 54, wallT: 0, spring: 0, trapMult: 10,
    mult: { single: 0.9, splash: 1.6, multi: 1.2, react: 1.5 } },
];

// Ranked Battles trophies the attacker earns for a result (40 at stake).
export function trophies(stars, pct) {
  if (stars >= 3) return 40;
  if (stars === 2) return Math.min(32, 16 + (pct - 50) / 3);
  if (stars === 1) return Math.min(15, 5 + (pct - 1) / 9);
  return Math.min(4, pct / 10);
}

const SPELL_R = 3.5; // Freeze radius, used for the spell-value check
const THROWER_REACH = 6;

export const WEIGHTS = {
  sim: 0.34, depth: 0.16, coverG: 0.05, coverA: 0.05, spell: 0.12, comp: 0.08, th: 0.08, deploy: 0.04, traps: 0.08,
};

// ---------------------------------------------------------------- context
export function buildCtx(layout) {
  const wall = new Uint8Array(N * N);
  for (const w of layout.walls) wall[w] = 1;
  const B = [], T = [];
  layout.items.forEach((it, i) => {
    const d = DEF[it.t];
    if (!d) return;
    const o = { i, t: it.t, d, x: it.x, y: it.y, s: d.size, cx: it.x + d.size / 2, cy: it.y + d.size / 2, r: it.r | 0 };
    (d.cat === 'trap' ? T : B).push(o);
  });
  const nb = B.length;
  const cx = new Float32Array(nb), cy = new Float32Array(nb), half = new Float32Array(nb), hp = new Float32Array(nb);
  const isDef = new Uint8Array(nb), isTH = new Uint8Array(nb), counts = new Uint8Array(nb);
  let nCount = 0;
  const D = []; // defences
  let sx = 0, sy = 0;
  B.forEach((b, j) => {
    cx[j] = b.cx; cy[j] = b.cy; half[j] = b.s / 2; hp[j] = b.d.hp || 1500;
    sx += b.cx; sy += b.cy;
    if (b.t === 'th') isTH[j] = 1;
    if (!b.d.nocount) { counts[j] = 1; nCount++; }
    if (b.d.def) {
      isDef[j] = b.d.noSeek ? 0 : 1;
      const f = b.d.def, ang = (b.r * Math.PI) / 4;
      D.push({ j, cx: b.cx, cy: b.cy, min2: f.min * f.min, max2: f.max * f.max, max: f.max, dps: f.dps,
        g: f.tg.includes('g'), a: f.tg.includes('a'), style: f.style, val: b.d.val || 0,
        // Directional defences only reach inside their arc.
        cos: f.cone ? Math.cos((f.cone * Math.PI) / 360) : -2, ux: Math.cos(ang), uy: Math.sin(ang) });
    }
  });
  const c0 = nb ? { x: sx / nb, y: sy / nb } : { x: N / 2, y: N / 2 };
  const solid = wall.slice(); // tiles a ground troop cannot stand on
  for (const b of B) for (let y = b.y; y < b.y + b.s; y++) solid.fill(1, y * N + b.x, y * N + b.x + b.s);
  // Which ground-capable defences cover each building (used for end-of-attack cleanup).
  const coverBy = B.map(() => []);
  D.forEach((d, k) => {
    if (!d.g || d.style === 'sweep') return;
    for (let j = 0; j < nb; j++) {
      const dx = cx[j] - d.cx, dy = cy[j] - d.cy, q = dx * dx + dy * dy;
      if (q <= d.max2 && q >= d.min2 && inArc(d, dx, dy, q)) coverBy[j].push(k);
    }
  });
  return { layout, wall, solid, B, T, D, nb, cx, cy, half, hp, isDef, isTH, counts, nCount, c0, coverBy };
}

// Is the offset (dx, dy) from a defence inside its firing arc? q = squared distance.
function inArc(d, dx, dy, q) {
  return d.cos < -1 || q < 1e-9 || (dx * d.ux + dy * d.uy) / Math.sqrt(q) >= d.cos;
}

// ---------------------------------------------------------------- maps
function redZone(ctx) {
  const red = new Uint8Array(N * N);
  const m = RULES.deployMargin;
  const mark = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++) red[y * N + x] = 1;
  };
  for (const b of ctx.B) if (!b.d.noRed) mark(b.x - m, b.y - m, b.x + b.s - 1 + m, b.y + b.s - 1 + m);
  if (RULES.wallsBlockDeploy) {
    for (let k = 0; k < N * N; k++) if (ctx.wall[k]) { const x = k % N, y = (k / N) | 0; mark(x - m, y - m, x + m, y + m); }
  }
  return red;
}

// Flood fill over a passable mask from the map border. Returns region ids: 0 = outside,
// 1.. = enclosed pockets, -1 = blocked tiles.
function regions(blocked, diag) {
  const reg = new Int16Array(N * N).fill(-1);
  const stack = [];
  const flood = (start, id) => {
    stack.length = 0; stack.push(start); reg[start] = id;
    let count = 0;
    while (stack.length) {
      const k = stack.pop(); count++;
      const x = k % N, y = (k / N) | 0;
      const tryN = (nx, ny) => {
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
        const q = ny * N + nx;
        if (reg[q] !== -1 || blocked[q]) return;
        reg[q] = id; stack.push(q);
      };
      tryN(x + 1, y); tryN(x - 1, y); tryN(x, y + 1); tryN(x, y - 1);
      if (diag) { tryN(x + 1, y + 1); tryN(x - 1, y - 1); tryN(x + 1, y - 1); tryN(x - 1, y + 1); }
    }
    return count;
  };
  for (let i = 0; i < N; i++) {
    for (const k of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!blocked[k] && reg[k] === -1) flood(k, 0);
  }
  let next = 1;
  const sizes = [0];
  for (let k = 0; k < N * N; k++) if (!blocked[k] && reg[k] === -1) { sizes[next] = flood(k, next); next++; }
  return { reg, count: next - 1, sizes };
}

// Fewest wall pieces that must be crossed to reach each tile from outside the map.
function wallLayers(wall) {
  const dist = new Int16Array(N * N).fill(32000);
  const dq = new Int32Array(N * N * 4);
  let head = N * N * 2, tail = head;
  for (let i = 0; i < N; i++) for (const k of [i, (N - 1) * N + i, i * N, i * N + N - 1]) {
    const c = wall[k] ? 1 : 0;
    if (c < dist[k]) { dist[k] = c; if (c) dq[tail++] = k; else dq[--head] = k; }
  }
  while (head < tail) {
    const k = dq[head++];
    const x = k % N, y = (k / N) | 0, dk = dist[k];
    const relax = (nx, ny) => {
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
      const q = ny * N + nx, c = wall[q] ? 1 : 0;
      if (dk + c < dist[q]) { dist[q] = dk + c; if (c) dq[tail++] = q; else dq[--head] = q; }
    };
    relax(x + 1, y); relax(x - 1, y); relax(x, y + 1); relax(x, y - 1);
  }
  return dist;
}

function coverageMaps(ctx) {
  const g = new Float32Array(N * N), a = new Float32Array(N * N);
  for (const d of ctx.D) {
    if (d.style === 'sweep' || !d.dps) continue;
    const R = Math.ceil(d.max);
    const x0 = Math.max(0, Math.floor(d.cx - R)), x1 = Math.min(N - 1, Math.ceil(d.cx + R));
    const y0 = Math.max(0, Math.floor(d.cy - R)), y1 = Math.min(N - 1, Math.ceil(d.cy + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - d.cx, dy = y + 0.5 - d.cy, q = dx * dx + dy * dy;
      if (q > d.max2 || q < d.min2 || !inArc(d, dx, dy, q)) continue;
      if (d.g) g[y * N + x] += d.dps;
      if (d.a) a[y * N + x] += d.dps;
    }
  }
  return { g, a };
}

// ---------------------------------------------------------------- pressure test
function entryPoint(ctx, red, ang) {
  const ux = Math.cos(ang), uy = Math.sin(ang);
  for (let r = 34; r > 0; r -= 0.5) {
    const x = ctx.c0.x + ux * r, y = ctx.c0.y + uy * r;
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
    if (red[ty * N + tx]) return { x: x + ux * 1.2, y: y + uy * 1.2 };
  }
  return { x: ctx.c0.x, y: ctx.c0.y };
}

function runSim(ctx, red, arch, ang, record) {
  const { nb, cx, cy, half, hp: bhp, isDef, isTH, counts, D, T } = ctx;
  const alive = new Uint8Array(nb).fill(1);
  const dAlive = new Uint8Array(D.length).fill(1);
  const defOfB = new Int16Array(nb).fill(-1);
  D.forEach((d, k) => { defOfB[d.j] = k; });
  const wall = arch.walls ? ctx.wall.slice() : null;
  const tLive = new Uint8Array(T.length).fill(1);
  const start = entryPoint(ctx, red, ang);
  let px = start.x, py = start.y;
  const ux = -Math.cos(ang), uy = -Math.sin(ang);
  const H = arch.hpK * (arch.air ? INV.a : INV.g) || 1;
  const Dmax = INV.hp / arch.clearT;
  const TL = RULES.battleTime;
  let hp = H, t = 0, destroyed = 0, thDown = false, trapsHit = 0, defLeft = 0;
  for (let j = 0; j < nb; j++) if (isDef[j]) defLeft++;
  const path = record ? [[px, py]] : null;
  const hits = record ? [] : null;

  const intake = () => {
    let s = 0;
    for (let k = 0; k < D.length; k++) {
      if (!dAlive[k]) continue;
      const d = D[k];
      if (arch.air ? !d.a : !d.g) continue;
      if (d.style === 'sweep') continue;
      const dx = px - d.cx, dy = py - d.cy, q = dx * dx + dy * dy;
      if (q > d.max2 || q < d.min2 || !inArc(d, dx, dy, q)) continue;
      s += d.dps * (arch.mult[d.style] || 1);
    }
    return s;
  };
  // Air sweepers push flying armies back: model as a slow-down while inside the cone.
  const sweepSlow = () => {
    if (!arch.air) return 1;
    let f = 1;
    for (let k = 0; k < D.length; k++) {
      const d = D[k];
      if (d.style !== 'sweep' || !dAlive[k]) continue;
      const dx = px - d.cx, dy = py - d.cy, q = dx * dx + dy * dy;
      if (q > d.max2 || q < d.min2 || !inArc(d, dx, dy, q)) continue;
      f *= 0.55;
    }
    return f;
  };
  const traps = () => {
    for (let k = 0; k < T.length; k++) {
      if (!tLive[k]) continue;
      const tr = T[k], f = tr.d.trap;
      if ((f.tg === 'a') !== arch.air && f.tg !== 'ga') continue;
      const dx = px - tr.cx, dy = py - tr.cy;
      if (dx * dx + dy * dy > f.r * f.r) continue;
      tLive[k] = 0; trapsHit += tr.d.val || 1;
      if (hits) hits.push(tr.i);
      if (f.kind === 'spring') hp -= H * arch.spring;
      else if (f.kind === 'tornado') { const dur = f.dur || 5; hp -= intake() * dur; t += dur; }
      else if (f.kind === 'skel') { const dur = f.dur || 2; hp -= intake() * dur; t += dur; }
      else if (f.kind === 'mine') hp -= f.dmg * 1.5;
      else hp -= f.dmg * arch.trapMult;
    }
  };

  while (hp > 0 && t < TL) {
    // Pick the next target: nearest by edge distance, biased to keep moving forward.
    const seeking = arch.seek && defLeft > 0;
    let best = -1, bestEff = 1e9;
    for (let j = 0; j < nb; j++) {
      if (!alive[j] || (seeking && !isDef[j])) continue;
      const dx = cx[j] - px, dy = cy[j] - py, l = Math.sqrt(dx * dx + dy * dy) || 1e-6;
      const d = Math.max(0, l - half[j]);
      const eff = d * (1 + arch.beta * (1 - (dx * ux + dy * uy) / l)) + 0.001 * j;
      if (eff < bestEff) { bestEff = eff; best = j; }
    }
    if (best < 0) break;
    // Walk to attack range.
    const dx = cx[best] - px, dy = cy[best] - py, l = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    const travel = Math.max(0, l - half[best] - arch.reach);
    if (travel > 0) {
      const steps = Math.ceil(travel), sl = travel / steps, vx = dx / l, vy = dy / l;
      for (let s = 0; s < steps; s++) {
        px += vx * sl; py += vy * sl;
        let dt = sl / (arch.speed * sweepSlow());
        if (wall) {
          const tx = Math.floor(px), ty = Math.floor(py);
          if (tx >= 0 && ty >= 0 && tx < N && ty < N && wall[ty * N + tx]) { wall[ty * N + tx] = 0; dt += arch.wallT; }
        }
        hp -= intake() * dt; t += dt;
        traps();
        if (hp <= 0 || t >= TL) break;
      }
      if (path) path.push([px, py]);
      if (hp <= 0 || t >= TL) break;
    }
    // Attack until it falls. Damage output fades as the army takes losses.
    let thp = bhp[best];
    const inc = intake(), slow = sweepSlow();
    while (thp > 1e-6 && hp > 0 && t < TL) {
      const out = Dmax * (0.25 + 0.75 * (hp / H)) * (arch.air ? 0.6 + 0.4 * slow : 1);
      const dt = Math.min(1, thp / out + 1e-4);
      thp -= out * dt; hp -= inc * dt; t += dt;
    }
    if (thp > 1e-6) break;
    alive[best] = 0; destroyed += counts[best];
    if (isTH[best]) thDown = true;
    if (isDef[best]) defLeft--;
    if (defOfB[best] >= 0) dAlive[defOfB[best]] = 0;
  }

  // Cleanup: anything left that no surviving defence protects falls to the stragglers.
  const thr = INV.g * 0.02;
  for (let j = 0; j < nb; j++) {
    if (!alive[j] || defOfB[j] >= 0 || !counts[j]) continue;
    let cov = 0;
    for (const k of ctx.coverBy[j]) if (dAlive[k]) cov += D[k].dps;
    if (cov < thr) { alive[j] = 0; destroyed++; if (isTH[j]) thDown = true; }
  }

  const total = Math.max(ctx.nCount, INV.nb);
  const pct = total ? (100 * destroyed) / total : 0;
  const all = destroyed >= total;
  const stars = (pct >= 50 ? 1 : 0) + (thDown ? 1 : 0) + (all ? 1 : 0);
  const left = Math.max(0, hp) / H;
  // Attacker outcome 0..1 = share of the 40 trophies taken. The small extra terms keep the
  // optimiser moving when a change does not yet flip a star.
  const tr = trophies(stars, pct);
  const O = 0.92 * (tr / 40) + 0.05 * (pct / 100) + 0.03 * (all ? left : 0);
  return { arch: arch.id, ang, stars, pct, tr, left, t, O, trapsHit, path, hits, start, alive: record ? alive : null };
}

function pressureTest(ctx, red, nAng, record) {
  const perArch = [];
  const trapHitCount = record ? new Map() : null;
  const avg = (runs, f) => runs.reduce((s, r) => s + f(r), 0) / runs.length;
  let attacker = 0, trapUse = 0, tr = 0, triples = 0, shareSum = 0;
  for (const arch of ARCHETYPES) {
    const runs = [];
    for (let a = 0; a < nAng; a++) runs.push(runSim(ctx, red, arch, (a / nAng) * Math.PI * 2, record));
    const sorted = runs.slice().sort((p, q) => q.O - p.O);
    // Attackers scout first, so their better sides count for more than the average side.
    const top = sorted.slice(0, Math.max(1, Math.round(nAng / 4)));
    const A = 0.5 * avg(runs, (r) => r.O) + 0.5 * avg(top, (r) => r.O);
    attacker += arch.share * A;
    tr += arch.share * (0.5 * avg(runs, (r) => r.tr) + 0.5 * avg(top, (r) => r.tr));
    triples += arch.share * avg(runs, (r) => (r.stars === 3 ? 1 : 0));
    trapUse += avg(runs, (r) => r.trapsHit) / ARCHETYPES.length;
    shareSum += arch.share;
    const out = {
      id: arch.id, name: arch.name, eg: arch.eg, short: arch.short, air: arch.air, share: arch.share, A,
      avgStars: avg(runs, (r) => r.stars), avgPct: avg(runs, (r) => r.pct), avgTr: avg(runs, (r) => r.tr),
      worst: { ang: sorted[0].ang, stars: sorted[0].stars, pct: sorted[0].pct, tr: sorted[0].tr },
      byAngle: runs.map((r) => ({ ang: r.ang, stars: r.stars, pct: r.pct, tr: r.tr })),
    };
    if (record) {
      out.replay = { ang: sorted[0].ang, path: sorted[0].path, stars: sorted[0].stars, pct: sorted[0].pct };
      for (const r of runs) for (const i of r.hits) trapHitCount.set(i, (trapHitCount.get(i) || 0) + 1);
    }
    perArch.push(out);
  }
  return { score: 100 * (1 - attacker / shareSum), perArch, trapUse, trapHitCount, trophies: tr / shareSum, triples: triples / shareSum };
}

// ---------------------------------------------------------------- structural metrics
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerpScore = (v, lo, hi) => 100 * clamp01((v - lo) / (hi - lo));

function coverageMetric(ctx, maps) {
  const g = [], a = [];
  for (const b of ctx.B) {
    if (b.d.nocount) continue;
    const k = Math.min(N - 1, Math.floor(b.cy)) * N + Math.min(N - 1, Math.floor(b.cx));
    g.push({ b, v: maps.g[k] / (INV.g || 1) });
    a.push({ b, v: maps.a[k] / (INV.a || 1) });
  }
  const lowQ = (arr) => {
    if (!arr.length) return 0;
    const s = arr.map((o) => o.v).sort((p, q) => p - q);
    const n = Math.max(1, Math.floor(s.length / 4));
    return s.slice(0, n).reduce((x, y) => x + y, 0) / n;
  };
  const gq = lowQ(g), aq = lowQ(a);
  return {
    g: { score: lerpScore(gq, 0.015, 0.08), lowQ: gq, weak: g.filter((o) => o.v < 0.04).map((o) => o.b) },
    a: { score: lerpScore(aq, 0.015, 0.08), lowQ: aq, weak: a.filter((o) => o.v < 0.04).map((o) => o.b) },
  };
}

function spellMetric(ctx) {
  const pts = ctx.B.filter((b) => (b.d.val || 0) > 0);
  if (!pts.length) return { score: 0, cluster: 0, spread: 0, arrow: 0, share: 0, members: [], line: [], close: [], at: null };
  const r2 = SPELL_R * SPELL_R;
  let best = 0, bestAt = null, bestMembers = [];
  const test = (x, y) => {
    let s = 0;
    for (const p of pts) { const dx = p.cx - x, dy = p.cy - y; if (dx * dx + dy * dy <= r2) s += p.d.val; }
    if (s > best) { best = s; bestAt = { x, y }; }
  };
  for (let i = 0; i < pts.length; i++) {
    test(pts[i].cx, pts[i].cy);
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[i].cx - pts[j].cx, dy = pts[i].cy - pts[j].cy;
      if (dx * dx + dy * dy <= 4 * r2) test((pts[i].cx + pts[j].cx) / 2, (pts[i].cy + pts[j].cy) / 2);
    }
  }
  if (bestAt) bestMembers = pts.filter((p) => (p.cx - bestAt.x) ** 2 + (p.cy - bestAt.y) ** 2 <= r2);
  const share = best / (INV.val || 1);
  // Copies of the same defence bunched together are also easy value for the attacker.
  let pen = 0, penMax = 0;
  const close = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (!a.d.sep || a.d.count < 2) continue;
    penMax += a.d.val;
    const lim = a.d.sep * 0.6;
    let worst = 0;
    for (let j = 0; j < pts.length; j++) {
      if (j === i || pts[j].t !== a.t) continue;
      const d = Math.hypot(a.cx - pts[j].cx, a.cy - pts[j].cy);
      if (d < lim) { worst = Math.max(worst, 1 - d / lim); if (j > i && d < lim * 0.75) close.push([a, pts[j], d]); }
    }
    pen += a.d.val * worst;
  }
  const spread = penMax ? 100 * (1 - clamp01((pen / penMax) * 2.5)) : 100;
  const cluster = 100 - lerpScore(share, 0.05, 0.16);
  // Giant Arrow: a 2-tile-wide line that kills every Air Defense and Air Sweeper it crosses.
  const air = ctx.B.filter((b) => b.d.tags?.includes('ad') || b.d.def?.style === 'sweep');
  let line = [];
  for (let i = 0; i < air.length; i++) for (let j = i + 1; j < air.length; j++) {
    const ax = air[i].cx, ay = air[i].cy, dx = air[j].cx - ax, dy = air[j].cy - ay, l = Math.hypot(dx, dy) || 1;
    const on = air.filter((p) => Math.abs((p.cx - ax) * dy - (p.cy - ay) * dx) / l <= 1 + p.s * 0.25);
    if (on.length > line.length) line = on;
  }
  const arrow = line.length <= 2 ? 100 : line.length === 3 ? 45 : 0;
  return { score: 0.45 * cluster + 0.35 * spread + 0.2 * arrow, cluster, spread, arrow, line, close, share, members: bestMembers, at: bestAt };
}

function compartmentMetric(ctx) {
  const { reg, count } = regions(ctx.wall, !RULES.diagonalWallsBlock);
  const layers = wallLayers(ctx.wall);
  const comp = Array.from({ length: count + 1 }, () => ({ n: 0, defs: 0, items: [] }));
  let defVal = 0, defValIn = 0;
  for (const b of ctx.B) {
    const id = Math.max(0, reg[Math.min(N - 1, Math.floor(b.cy)) * N + Math.min(N - 1, Math.floor(b.cx))]);
    b.region = id;
    comp[id].n++; comp[id].items.push(b);
    if (b.d.def || b.t === 'th') {
      comp[id].defs++;
      defVal += b.d.val || 1;
      if (id > 0) defValIn += b.d.val || 1;
    }
  }
  const inside = defVal ? defValIn / defVal : 0;
  const rooms = comp.slice(1).filter((c) => c.n > 0);
  // Rooms of up to 5 buildings are ideal; each extra building costs.
  let over = 0;
  for (const c of rooms) over += Math.max(0, c.n - 5);
  const sizeScore = rooms.length ? 100 * clamp01(1 - over / 18) * clamp01(rooms.length / 10) : 0;
  const th = ctx.B.find((b) => b.t === 'th');
  const thLayers = th ? layers[Math.floor(th.cy) * N + Math.floor(th.cx)] : 0;
  const layerScore = [0, 55, 85, 100][Math.min(3, thLayers)];
  // Walls that do not separate two different regions are doing nothing.
  let used = 0, wasted = 0;
  const wastedTiles = [];
  for (let k = 0; k < N * N; k++) {
    if (!ctx.wall[k]) continue;
    used++;
    const x = k % N, y = (k / N) | 0;
    const seen = new Set();
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1], [x + 1, y + 1], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) { seen.add(0); continue; }
      const q = ny * N + nx;
      if (!ctx.wall[q]) seen.add(reg[q]);
    }
    if (seen.size < 2) { wasted++; wastedTiles.push(k); }
  }
  const effective = used - wasted;
  const wallScore = 100 * clamp01(effective / WALL_BUDGET);
  const big = rooms.filter((c) => c.n > 6);
  const score = 0.35 * 100 * inside * inside + 0.3 * sizeScore + 0.2 * layerScore + 0.15 * wallScore;
  return { score, reg, count: rooms.length, inside, thLayers, used, wasted, wastedTiles, unused: WALL_BUDGET - used, big, rooms, layers };
}

// Distance from each building's centre to the nearest tile where troops can be dropped
// (the strip outside the grid counts as droppable).
function dropDistances(ctx, red) {
  const open = [];
  for (let k = 0; k < N * N; k++) if (!red[k]) open.push((k % N) + 0.5, ((k / N) | 0) + 0.5);
  for (const b of ctx.B) {
    let d2 = Math.min(b.cx, b.cy, N - b.cx, N - b.cy) + 0.5;
    d2 *= d2;
    for (let i = 0; i < open.length; i += 2) {
      const dx = open[i] - b.cx, dy = open[i + 1] - b.cy, q = dx * dx + dy * dy;
      if (q < d2) d2 = q;
    }
    b.drop = Math.sqrt(d2);
  }
}

// Valuable defences should sit deep: the more a building matters and the closer its
// data says it belongs to the Town Hall, the further it should be from a drop point.
// Key defences should also be out of Thrower reach from any tile outside the walls.
function depthMetric(ctx, reg) {
  const stand = [];
  for (let k = 0; k < N * N; k++) if (reg[k] === 0 && !ctx.solid[k]) stand.push((k % N) + 0.5, ((k / N) | 0) + 0.5);
  let tot = 0, got = 0;
  const shallow = [], reachable = [];
  for (const b of ctx.B) {
    const v = b.d.val || 0;
    if (!v) continue;
    let f = 1;
    if (v >= 7 && (b.d.ring ?? 1) <= 0.35) {
      let r2 = 1e9;
      for (let i = 0; i < stand.length; i += 2) {
        const dx = Math.max(0, Math.abs(stand[i] - b.cx) - b.s / 2), dy = Math.max(0, Math.abs(stand[i + 1] - b.cy) - b.s / 2), q = dx * dx + dy * dy;
        if (q < r2) r2 = q;
      }
      b.reach = Math.sqrt(r2);
      if (b.reach <= THROWER_REACH) { reachable.push(b); f = 0.55 + 0.45 * (b.reach / THROWER_REACH); }
    }
    if (b.t === 'th') { tot += v; got += v * f; continue; }
    const want = 3 + 11 * (1 - (b.d.ring ?? 0.6));
    const g = clamp01(b.drop / want);
    tot += v; got += v * g * g * f;
    if (v >= 6 && g < 0.55) shallow.push(b);
  }
  return { score: tot ? (100 * got) / tot : 0, shallow, reachable };
}

function thMetric(ctx, red, maps, comp) {
  const th = ctx.B.find((b) => b.t === 'th');
  if (!th) return { score: 0, depth: 0, missing: true };
  const depth = th.drop;
  const k = Math.floor(th.cy) * N + Math.floor(th.cx);
  const cov = 0.5 * (maps.g[k] / (INV.g || 1)) + 0.5 * (maps.a[k] / (INV.a || 1));
  const score = 0.45 * lerpScore(depth, 5, 15) + 0.2 * [0, 55, 85, 100][Math.min(3, comp.thLayers)] + 0.35 * lerpScore(cov, 0.1, 0.4);
  return { score, depth, cover: cov };
}

function deployMetric(ctx, red) {
  const { reg, count, sizes } = regions(red, true);
  let tiles = 0;
  const pockets = [];
  for (let k = 0; k < N * N; k++) if (reg[k] > 0) { tiles++; pockets.push(k); }
  return { score: 100 * clamp01(1 - tiles / 12), tiles, count, pockets, sizes };
}

// 1 for every tile that cannot be reached from the map edge without crossing a wall.
export function enclosed(layout) {
  const wall = new Uint8Array(N * N);
  for (const w of layout.walls) wall[w] = 1;
  const { reg } = regions(wall, !RULES.diagonalWallsBlock);
  const out = new Uint8Array(N * N);
  for (let k = 0; k < N * N; k++) out[k] = reg[k] > 0 ? 1 : 0;
  return out;
}

// Tiles inside the base where troops could be dropped (used by the generator to plug gaps).
export function deployPockets(layout) {
  const ctx = buildCtx(layout);
  return deployMetric(ctx, redZone(ctx)).pockets;
}

// ---------------------------------------------------------------- main entry
// opts.fast: optimiser mode (fewer angles, no maps or insights returned).
export function analyze(layout, opts = {}) {
  const fast = !!opts.fast;
  const ctx = buildCtx(layout);
  const red = redZone(ctx);
  const maps = coverageMaps(ctx);
  const sim = pressureTest(ctx, red, opts.angles || (fast ? 12 : 24), !fast);
  const cover = coverageMetric(ctx, maps);
  const spell = spellMetric(ctx);
  const comp = compartmentMetric(ctx);
  dropDistances(ctx, red);
  const depth = depthMetric(ctx, comp.reg);
  const th = thMetric(ctx, red, maps, comp);
  const deploy = deployMetric(ctx, red);
  const traps = { score: lerpScore(sim.trapUse / (INV.trapVal || 1), 0.12, 0.5), use: sim.trapUse / (INV.trapVal || 1) };

  const parts = { sim: sim.score, depth: depth.score, coverG: cover.g.score, coverA: cover.a.score, spell: spell.score, comp: comp.score, th: th.score, deploy: deploy.score, traps: traps.score };
  let score = 0;
  for (const k in WEIGHTS) score += WEIGHTS[k] * parts[k];
  // Unplaced buildings drag the whole score down so partial layouts never look good.
  const placed = ctx.B.length + ctx.T.length;
  const totalInv = DEFS.reduce((s, d) => s + d.count, 0);
  const completeness = clamp01(placed / totalInv);
  score *= 0.4 + 0.6 * completeness;

  if (fast) return { score, parts };
  const metrics = { sim, depth, cover, spell, comp, th, deploy, traps };
  return { score, parts, completeness, metrics, maps: { g: maps.g, a: maps.a, red, region: comp.reg }, insights: insights(ctx, metrics, completeness), c0: ctx.c0 };
}

// ---------------------------------------------------------------- insights
// Text uses {side:<radians>} placeholders; the UI renders them for the active view.
function names(list, max = 4) {
  const c = {};
  for (const b of list) c[b.d.name] = (c[b.d.name] || 0) + 1;
  const parts = Object.entries(c).map(([n, k]) => (k > 1 ? `${k}× ${n}` : n));
  return parts.length > max ? parts.slice(0, max).join(', ') + ` +${parts.length - max} more` : parts.join(', ');
}

function insights(ctx, m, completeness) {
  const out = [];
  const add = (sev, text, items) => out.push({ sev, text, items: items ? items.map((b) => b.i) : [] });
  if (completeness < 1) {
    const have = {};
    for (const it of ctx.layout.items) have[it.t] = (have[it.t] || 0) + 1;
    const miss = DEFS.filter((d) => (have[d.id] || 0) < d.count).map((d) => `${d.count - (have[d.id] || 0)}× ${d.name}`);
    add('bad', `Not placed yet: ${miss.slice(0, 6).join(', ')}${miss.length > 6 ? ` +${miss.length - 6} more types` : ''}.`);
  }
  // Pressure test
  const worstArch = m.sim.perArch.slice().sort((a, b) => b.A - a.A)[0];
  if (worstArch && ctx.nb) {
    add(worstArch.worst.stars >= 3 ? 'bad' : 'warn',
      `Weakest matchup: ${worstArch.name} from the {side:${worstArch.worst.ang.toFixed(3)}} takes ${worstArch.worst.stars}★ ${Math.round(worstArch.worst.pct)}% (${Math.round(worstArch.worst.tr)} trophies) in the pressure test; its average side takes ${Math.round(worstArch.avgTr)}.`);
    for (const a of m.sim.perArch) {
      const spread = a.worst.tr - a.avgTr;
      if (a !== worstArch && spread > 6) add('warn', `${a.name}: the {side:${a.worst.ang.toFixed(3)}} side gives up ${Math.round(spread)} more trophies than the average side.`);
    }
    const strong = m.sim.perArch.slice().sort((a, b) => a.A - b.A)[0];
    if (strong && strong !== worstArch) add('good', `Holds best against ${strong.name} (average ${strong.avgStars.toFixed(1)}★ ${Math.round(strong.avgPct)}%).`);
  }
  if (m.depth.shallow.length) add('warn', `Key defences close to a drop point: ${names(m.depth.shallow)}.`, m.depth.shallow);
  if (m.depth.reachable.length) add('warn', `Within Thrower reach (${THROWER_REACH} tiles) of ground outside the walls: ${names(m.depth.reachable)}.`, m.depth.reachable);
  if (m.spell.line.length >= 3) add(m.spell.line.length >= 4 ? 'bad' : 'warn', `One Giant Arrow line crosses ${names(m.spell.line)}.`, m.spell.line);
  // Coverage
  if (m.cover.g.weak.length) add('warn', `Thin ground cover on ${names(m.cover.g.weak)}.`, m.cover.g.weak);
  if (m.cover.a.weak.length) add('warn', `Thin air cover on ${names(m.cover.a.weak)}.`, m.cover.a.weak);
  // Spell value
  if (m.spell.members.length >= 2 && m.spell.share > 0.1)
    add(m.spell.share > 0.14 ? 'bad' : 'warn', `One Freeze (${SPELL_R}-tile radius) covers ${names(m.spell.members)} — ${Math.round(m.spell.share * 100)}% of the base's defensive value.`, m.spell.members);
  // Compartments
  const c = m.comp;
  if (ctx.layout.walls.length === 0 && ctx.nb) add('bad', 'No walls placed.');
  else {
    if (c.unused > 0) add(c.unused > 20 ? 'warn' : 'good', `${c.unused} of ${WALL_BUDGET} wall pieces unused.`);
    if (c.wasted > 6) add('warn', `${c.wasted} wall pieces do not separate anything (open or doubled sections).`);
    for (const b of c.big.slice(0, 2)) add('warn', `A compartment holds ${b.n} buildings (${names(b.items, 3)}); one wall break opens all of them.`, b.items);
    if (c.inside < 0.7 && ctx.nb) add('warn', `${Math.round((1 - c.inside) * 100)}% of defensive value sits outside the walls.`);
  }
  // Town Hall
  if (m.th.missing) add('bad', 'Town Hall is not placed.');
  else {
    if (c.thLayers === 0) add('bad', 'The Town Hall can be reached without breaking a wall.');
    if (m.th.depth < 8) add('warn', `Troops can be dropped ${m.th.depth.toFixed(1)} tiles from the Town Hall.`);
    else if (m.th.depth >= 12) add('good', `Town Hall sits ${m.th.depth.toFixed(1)} tiles from the nearest drop point behind ${c.thLayers} wall layer${c.thLayers === 1 ? '' : 's'}.`);
  }
  if (m.deploy.tiles > 0) add('bad', `${m.deploy.tiles} tile${m.deploy.tiles === 1 ? '' : 's'} inside the base ${m.deploy.tiles === 1 ? 'is' : 'are'} open for troop drops.`);
  // Traps
  if (ctx.T.length && m.sim.trapHitCount) {
    const cold = ctx.T.filter((t) => !m.sim.trapHitCount.has(t.i));
    if (cold.length) add('warn', `${cold.length} trap${cold.length === 1 ? '' : 's'} never triggered in any simulated attack (${names(cold)}).`, cold);
  }
  // Same-type spacing and facings
  for (const [p, q, d] of m.spell.close.sort((x, y) => x[2] - y[2]).slice(0, 3))
    add('warn', `Two ${p.d.name}s are only ${d.toFixed(1)} tiles apart.`, [p, q]);
  const sw = ctx.B.filter((b) => b.d.def?.style === 'sweep');
  if (sw.length >= 2 && new Set(sw.map((s) => s.r)).size === 1) add('warn', 'All Air Sweepers face the same way.', sw);
  const fsp = ctx.B.filter((b) => b.t === 'fs');
  if (fsp.length >= 2 && new Set(fsp.map((s) => s.r)).size === 1) add('warn', 'Both Firespitters face the same way.', fsp);
  const order = { bad: 0, warn: 1, good: 2 };
  return out.sort((a, b) => order[a.sev] - order[b.sev]);
}
