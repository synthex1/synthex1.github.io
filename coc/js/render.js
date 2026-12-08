// Canvas renderer: top-down grid view or the game's diamond view, plus analysis overlays.
import { N, DEF } from './core.js';

const ISO_K = 0.75; // vertical squash of the in-game diamond
const R2 = Math.SQRT1_2;

// Fill / text colour per building family.
const PALETTE = {
  th: ['#f2c14e', '#1b1403'],
  core: ['#b48cf2', '#160b2b'],
  hero: ['#f08bd0', '#2b0a22'],
  air: ['#58b4f5', '#04192a'],
  ground: ['#f0884a', '#2a1203'],
  both: ['#ec6a6a', '#2a0707'],
  support: ['#4fd1c5', '#032421'],
  storage: ['#c9a85b', '#231a04'],
  collector: ['#7d8f58', '#10160a'],
  army: ['#6f7f99', '#0c1118'],
  trapG: ['#e2e2e2', '#111'],
  trapA: ['#9fd4ff', '#111'],
  trapX: ['#ffd166', '#111'],
};

export function familyOf(d) {
  if (d.id === 'th') return 'th';
  if (d.cat === 'core') return 'core';
  if (d.cat === 'hero') return 'hero';
  if (d.cat === 'trap') return d.trap.tg === 'a' ? 'trapA' : d.trap.tg === 'g' ? 'trapG' : 'trapX';
  if (d.def) {
    if (d.def.style === 'sweep' || d.id === 'st') return 'support';
    return d.def.tg === 'a' ? 'air' : d.def.tg === 'g' ? 'ground' : 'both';
  }
  if (d.cat === 'resource') return d.inside ? 'storage' : 'collector';
  return 'army';
}
export const colorOf = (d) => PALETTE[familyOf(d)];

export const FAMILY_LABELS = [
  ['th', 'Town Hall'], ['core', 'Clan Castle / Shrine'], ['hero', 'Hero Banner'], ['both', 'Hits air + ground'],
  ['ground', 'Ground only'], ['air', 'Air only'], ['support', 'Sweeper / Spell Tower'], ['storage', 'Storage'],
  ['collector', 'Collector'], ['army', 'Army / utility'],
];
export const familyColor = (f) => PALETTE[f][0];

export class View {
  constructor() { this.z = 10; this.ox = 0; this.oy = 0; this.iso = false; }
  // World (tile) -> screen (CSS px)
  m() {
    const z = this.z;
    return this.iso ? [z * R2, z * R2 * ISO_K, -z * R2, z * R2 * ISO_K] : [z, 0, 0, z];
  }
  toScreen(x, y) {
    const [a, b, c, d] = this.m();
    return [a * x + c * y + this.ox, b * x + d * y + this.oy];
  }
  toWorld(sx, sy) {
    const [a, b, c, d] = this.m();
    const det = a * d - b * c, px = sx - this.ox, py = sy - this.oy;
    return [(d * px - c * py) / det, (-b * px + a * py) / det];
  }
  // `top` reserves room for the overlay buttons above the map.
  fit(w, h, pad = 6, top = 0) {
    const spanX = this.iso ? N * Math.SQRT2 : N, spanY = this.iso ? N * Math.SQRT2 * ISO_K : N;
    this.z = Math.max(2, Math.min((w - 2 * pad) / spanX, (h - top - 2 * pad) / spanY));
    const [a, b, c, d] = this.m();
    this.ox = w / 2 - (a + c) * (N / 2); this.oy = top + (h - top) / 2 - (b + d) * (N / 2);
  }
  zoomAt(sx, sy, f) {
    const [wx, wy] = this.toWorld(sx, sy);
    this.z = Math.max(3, Math.min(60, this.z * f));
    const [nx, ny] = this.toScreen(wx, wy);
    this.ox += sx - nx; this.oy += sy - ny;
  }
}

const ROOM_COLORS = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6', '#bfef45', '#fabed4', '#469990', '#dcbeff', '#9a6324', '#aaffc3', '#808000', '#ffd8b1'];

// opts: { dpr, w, h, analysis, heat: 'g'|'a'|null, rooms, red, paths: [replay], ranges: bool,
//         selected: Set, highlight: Set, ghost: {t,x,y,r,ok}, build: {done:Set, current}, labels: bool, plain: bool }
export function draw(ctx, view, layout, opts = {}) {
  const dpr = opts.dpr || 1, w = opts.w, h = opts.h;
  const [a, b, c, d] = view.m();
  const world = () => ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * view.ox, dpr * view.oy);
  const screen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  screen();
  ctx.fillStyle = '#0f1410';
  ctx.fillRect(0, 0, w, h);
  world();
  ctx.fillStyle = '#243222';
  ctx.fillRect(0, 0, N, N);
  const px = 1 / view.z; // one CSS pixel in world units

  // Grid
  if (view.z >= 6 && !opts.plain) {
    ctx.lineWidth = px;
    ctx.strokeStyle = 'rgba(255,255,255,0.055)';
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { ctx.moveTo(i, 0); ctx.lineTo(i, N); ctx.moveTo(0, i); ctx.lineTo(N, i); }
    ctx.stroke();
  }
  ctx.lineWidth = 2 * px;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(0, 0, N, N);

  const an = opts.analysis;
  // Tile overlays
  if (an && opts.rooms) {
    const reg = an.maps.region;
    for (let k = 0; k < N * N; k++) {
      if (reg[k] <= 0) continue;
      ctx.fillStyle = ROOM_COLORS[reg[k] % ROOM_COLORS.length] + '55';
      ctx.fillRect(k % N, (k / N) | 0, 1, 1);
    }
  }
  if (an && opts.heat) {
    const map = an.maps[opts.heat];
    let max = 0;
    for (let k = 0; k < N * N; k++) if (map[k] > max) max = map[k];
    const rgb = opts.heat === 'a' ? '70,170,255' : '255,140,50';
    for (let k = 0; k < N * N; k++) {
      if (!map[k]) continue;
      ctx.fillStyle = `rgba(${rgb},${(0.08 + 0.62 * (map[k] / max)).toFixed(3)})`;
      ctx.fillRect(k % N, (k / N) | 0, 1, 1);
    }
  }
  if (an && opts.red) {
    const red = an.maps.red;
    ctx.fillStyle = 'rgba(230,60,60,0.28)';
    for (let k = 0; k < N * N; k++) if (red[k]) ctx.fillRect(k % N, (k / N) | 0, 1, 1);
    if (an.metrics.deploy.pockets.length) {
      ctx.fillStyle = 'rgba(80,255,120,0.85)';
      for (const k of an.metrics.deploy.pockets) ctx.fillRect(k % N, (k / N) | 0, 1, 1);
    }
  }

  const build = opts.build;
  const stage = (t) => (!build ? 1 : build.current === t ? 2 : build.done.has(t) ? 1 : 0); // 0 faint, 1 normal, 2 highlighted

  // Walls
  {
    const st = stage('walls');
    ctx.fillStyle = st === 2 ? '#ffe9a8' : '#b9b3a2';
    ctx.globalAlpha = st === 0 ? 0.13 : 1;
    const g = view.z >= 7 ? 0.1 : 0;
    for (const k of layout.walls) ctx.fillRect((k % N) + g, ((k / N) | 0) + g, 1 - 2 * g, 1 - 2 * g);
    ctx.globalAlpha = 1;
  }

  // Buildings and traps
  const labels = [];
  layout.items.forEach((it, i) => {
    const df = DEF[it.t];
    if (!df) return;
    const st = stage(it.t);
    const [fill, ink] = colorOf(df);
    const s = df.size, trap = df.cat === 'trap';
    const sel = opts.selected?.has(i), hl = opts.highlight?.has(i);
    const dim = opts.highlight?.size && !hl && !sel;
    ctx.globalAlpha = st === 0 ? 0.1 : dim ? 0.35 : 1;
    const inset = trap ? 0.18 : 0.06;
    ctx.fillStyle = fill;
    if (trap) {
      ctx.beginPath();
      ctx.ellipse(it.x + s / 2, it.y + s / 2, s / 2 - inset, s / 2 - inset, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.2 * px; ctx.strokeStyle = '#000'; ctx.stroke();
    } else {
      rr(ctx, it.x + inset, it.y + inset, s - 2 * inset, s - 2 * inset, 0.28);
      ctx.fill();
    }
    if (sel || hl || st === 2) {
      ctx.lineWidth = (sel ? 3 : 2.2) * px;
      ctx.strokeStyle = sel ? '#ffffff' : st === 2 ? '#fff6c9' : '#ffe14d';
      rr(ctx, it.x, it.y, s, s, 0.3);
      ctx.stroke();
    }
    // Facing wedge for directional defences
    if (df.def?.facings && st !== 0) {
      const ang = ((it.r | 0) * Math.PI) / 4, cx = it.x + s / 2, cy = it.y + s / 2;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * s * 0.46, cy + Math.sin(ang) * s * 0.46);
      ctx.lineTo(cx + Math.cos(ang + 2.5) * s * 0.3, cy + Math.sin(ang + 2.5) * s * 0.3);
      ctx.lineTo(cx + Math.cos(ang - 2.5) * s * 0.3, cy + Math.sin(ang - 2.5) * s * 0.3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (st !== 0 && !opts.plain) labels.push({ it, df, ink, s, trap, dim });
  });

  // Range rings for the selection
  if (opts.selected?.size && opts.ranges !== false) {
    for (const i of opts.selected) {
      const it = layout.items[i];
      if (!it) continue;
      const df = DEF[it.t], f = df.def || (df.trap && { max: df.trap.r, min: 0 });
      if (!f) continue;
      const cx = it.x + df.size / 2, cy = it.y + df.size / 2;
      ctx.lineWidth = 1.6 * px;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      if (f.cone) {
        const ang = ((it.r | 0) * Math.PI) / 4, hw = (f.cone * Math.PI) / 360;
        ctx.moveTo(cx, cy); ctx.arc(cx, cy, f.max, ang - hw, ang + hw); ctx.closePath();
      } else ctx.arc(cx, cy, f.max, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      if (f.min > 0) {
        ctx.setLineDash([4 * px, 4 * px]);
        ctx.beginPath(); ctx.arc(cx, cy, f.min, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // Placement ghost
  if (opts.ghost) {
    const g = opts.ghost, s = DEF[g.t].size;
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = g.ok ? '#7dff9a' : '#ff5c5c';
    rr(ctx, g.x, g.y, s, s, 0.28); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Pressure-test paths
  if (opts.paths) {
    for (const p of opts.paths) {
      if (!p?.path || p.path.length < 2) continue;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = 5 * px; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      trace(ctx, p.path); ctx.stroke();
      ctx.lineWidth = 2.6 * px; ctx.strokeStyle = p.color || '#ffffff';
      trace(ctx, p.path); ctx.stroke();
      ctx.fillStyle = p.color || '#fff';
      ctx.beginPath(); ctx.arc(p.path[0][0], p.path[0][1], 6 * px, 0, Math.PI * 2); ctx.fill();
      const e = p.path[p.path.length - 1];
      ctx.fillStyle = '#000';
      ctx.fillRect(e[0] - 4 * px, e[1] - 4 * px, 8 * px, 8 * px);
      ctx.fillStyle = p.color || '#fff';
      ctx.fillRect(e[0] - 2.5 * px, e[1] - 2.5 * px, 5 * px, 5 * px);
    }
  }

  // Labels are drawn unskewed in screen space.
  screen();
  if (opts.labels !== false) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const L of labels) {
      const boxPx = L.s * view.z * (view.iso ? 0.72 : 1);
      if (boxPx < (L.trap ? 13 : 15)) continue;
      const fs = Math.max(7, Math.min(L.trap ? 10 : 15, boxPx * (L.trap ? 0.62 : 0.42)));
      const [sx, sy] = view.toScreen(L.it.x + L.s / 2, L.it.y + L.s / 2);
      ctx.globalAlpha = L.dim ? 0.4 : 1;
      ctx.font = `700 ${fs}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = L.ink;
      ctx.fillText(L.df.ab, sx, sy + 0.5);
    }
    ctx.globalAlpha = 1;
    // Build mode: number the copies of the highlighted type.
    if (build?.current && build.current !== 'walls') {
      let n = 0;
      ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
      for (const it of layout.items) {
        if (it.t !== build.current) continue;
        n++;
        const s = DEF[it.t].size;
        const [sx, sy] = view.toScreen(it.x + s, it.y);
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(String(n), sx, sy + 0.5);
      }
    }
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}
function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
}

// Small static picture of a layout for result cards and saved lists.
export function thumbnail(canvas, layout, size = 132, iso = false) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  const v = new View();
  v.iso = iso;
  v.fit(size, size, 2);
  draw(canvas.getContext('2d'), v, layout, { dpr, w: size, h: size, plain: true, labels: false });
}

// Name a compass side for an attack angle, in whichever view is active.
export function sideName(ang, iso) {
  const k = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  const grid = ['right', 'bottom-right', 'bottom', 'bottom-left', 'left', 'top-left', 'top', 'top-right'];
  const game = ['bottom-right', 'bottom', 'bottom-left', 'left', 'top-left', 'top', 'top-right', 'right'];
  return (iso ? game : grid)[k];
}
