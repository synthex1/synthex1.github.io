// Draws one moment of a recorded battle on top of the base drawn by render.js.
//
// rep is Battle's `replay`: { frames: [{t, u: Int16Array(id, kind, x*16, y*16, hp%), b: Uint8Array, pct, stars}],
// events: [{t, type, a, b, c, d}], kinds: [{key, name, fly, hero, side}] }.

import { DEF } from './core.js';

const MAP = 44;
const KIND_COLORS = ['#6ec1ff', '#ffd166', '#b4f06a', '#ff9ecb', '#c9a6ff', '#7ff0d8', '#ffb26b', '#e8e8e8'];

export function frameAt(rep, t) {
  const f = rep.frames;
  let lo = 0;
  let hi = f.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (f[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function replayLength(rep) {
  return rep.frames.length ? rep.frames[rep.frames.length - 1].t : 0;
}

// Building index in the simulator -> layout item, in the same order world.js builds them.
export function simItems(layout) {
  return layout.items.filter((it) => DEF[it.t] && DEF[it.t].cat !== 'trap' && it.t !== 'banner');
}

export function drawReplay(ctx, view, layout, rep, t, opts = {}) {
  const dpr = opts.dpr || 1;
  const [a, b, c, d] = view.m();
  ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * view.ox, dpr * view.oy);
  const px = 1 / view.z;
  const fi = frameAt(rep, t);
  const fr = rep.frames[fi];
  if (!fr) return;
  const next = rep.frames[Math.min(fi + 1, rep.frames.length - 1)];
  const k = next.t > fr.t ? Math.min(1, (t - fr.t) / (next.t - fr.t)) : 0;
  const items = opts.items || simItems(layout);
  const traps = layout.items.filter((it) => DEF[it.t] && DEF[it.t].cat === 'trap');

  // walls that have fallen, spells in the air, traps that have gone off
  const spells = [];
  const lines = [];
  const sprung = new Set();
  ctx.fillStyle = '#243222';
  for (const e of rep.events) {
    if (e.t > t) break;
    if (e.type === 'wall') {
      ctx.fillRect(e.a % MAP, Math.floor(e.a / MAP), 1, 1);
    } else if ((e.type === 'spell' || e.type === 'ability') && e.d && e.t + e.d.dur >= t) {
      spells.push(e);
    } else if (e.type === 'line' && e.t + 1.2 >= t) {
      lines.push(e);
    } else if (e.type === 'trap') {
      sprung.add(e.a);
    }
  }

  // destroyed and damaged buildings
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const s = DEF[it.t].size;
    const hp = fr.b[i];
    if (hp === 0) {
      ctx.fillStyle = 'rgba(15,20,16,0.82)';
      ctx.fillRect(it.x, it.y, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = px;
      ctx.beginPath();
      ctx.moveTo(it.x + 0.5, it.y + 0.5);
      ctx.lineTo(it.x + s - 0.5, it.y + s - 0.5);
      ctx.moveTo(it.x + s - 0.5, it.y + 0.5);
      ctx.lineTo(it.x + 0.5, it.y + s - 0.5);
      ctx.stroke();
    } else if (hp < 100) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(it.x + 0.2, it.y + 0.08, s - 0.4, 0.22);
      ctx.fillStyle = hp > 50 ? '#7bd66b' : hp > 25 ? '#f2c14e' : '#ef6351';
      ctx.fillRect(it.x + 0.2, it.y + 0.08, ((s - 0.4) * hp) / 100, 0.22);
    }
  }

  // sprung traps
  ctx.strokeStyle = 'rgba(255,120,90,0.9)';
  ctx.lineWidth = 2 * px;
  for (const i of sprung) {
    const it = traps[i];
    if (!it) continue;
    const s = DEF[it.t].size;
    ctx.strokeRect(it.x + 0.1, it.y + 0.1, s - 0.2, s - 0.2);
  }

  // spell areas
  for (const e of spells) {
    ctx.beginPath();
    ctx.arc(e.b, e.c, e.d.r, 0, Math.PI * 2);
    ctx.fillStyle = e.d.color || 'rgba(160,120,255,0.18)';
    ctx.fill();
    ctx.lineWidth = px;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
  }

  // hero shots that cross the map (Giant Arrow, Rocket Backpack, Dark Orb)
  for (const e of lines) {
    ctx.beginPath();
    ctx.moveTo(e.b, e.c);
    ctx.lineTo(e.b + e.d.ux * e.d.len, e.c + e.d.uy * e.d.len);
    ctx.lineWidth = e.d.w * 2;
    ctx.strokeStyle = `rgba(255,240,170,${0.32 * (1 - (t - e.t) / 1.2)})`;
    ctx.stroke();
  }

  // units, interpolated between frames when the same unit is in both
  const pos = new Map();
  if (k > 0) {
    const nu = next.u;
    for (let i = 0; i < nu.length; i += 5) pos.set(nu[i], i);
  }
  const u = fr.u;
  const r0 = Math.max(0.28, 3.2 * px);
  for (let i = 0; i < u.length; i += 5) {
    const kind = rep.kinds[u[i + 1]];
    let x = u[i + 2] / 16;
    let y = u[i + 3] / 16;
    const j = pos.get(u[i]);
    if (j !== undefined) {
      x += (next.u[j + 2] / 16 - x) * k;
      y += (next.u[j + 3] / 16 - y) * k;
    }
    const r = r0 * (kind.hero ? 1.5 : kind.size || 1);
    ctx.beginPath();
    if (kind.fly) {
      ctx.moveTo(x, y - r * 1.25);
      ctx.lineTo(x + r * 1.1, y + r * 0.8);
      ctx.lineTo(x - r * 1.1, y + r * 0.8);
      ctx.closePath();
    } else {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = kind.side ? '#ff5a4d' : KIND_COLORS[u[i + 1] % KIND_COLORS.length];
    ctx.fill();
    ctx.lineWidth = (kind.hero ? 2 : 1) * px;
    ctx.strokeStyle = kind.hero ? '#fff' : 'rgba(0,0,0,0.7)';
    ctx.stroke();
    const hp = u[i + 4];
    if (hp < 100 && (kind.hero || view.z > 9)) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - r, y - r * 1.9, r * 2, r * 0.4);
      ctx.fillStyle = kind.side ? '#ff9a90' : '#9be37f';
      ctx.fillRect(x - r, y - r * 1.9, (r * 2 * Math.max(0, hp)) / 100, r * 0.4);
    }
  }
  return fr;
}

// Legend for the unit colours in a replay.
export function replayLegend(rep) {
  return rep.kinds.map((kd, i) => ({ name: kd.name, color: kd.side ? '#ff5a4d' : KIND_COLORS[i % KIND_COLORS.length], side: kd.side, fly: kd.fly }));
}
