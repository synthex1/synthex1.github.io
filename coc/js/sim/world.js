// Turns a layout (the editor's format) plus levels and defensive settings into the static
// description of a base that Battle consumes. Built once per layout, reused for every attack.

import { DEF } from '../core.js';
import { MAP, MARGIN } from './nav.js';
import { GID, buildingSpec, trapSpec, heroDefender, guardianDefender, wallHpAt, resolveLevels, DEFAULT_CFG } from './stats.js';

const EW = MAP + 2 * MARGIN; // deploy grid, tiles, including the border outside the map

// layout: { items: [{t, x, y, r?, m?}], walls: [tileIndex] }
// opts:   { village (export object), cfg (defensive settings, see DEFAULT_CFG), league }
export function buildBase(layout, opts = {}) {
  const cfg = { ...DEFAULT_CFG, ...(layout.cfg || {}), ...(opts.cfg || {}) };
  const league = opts.league ?? cfg.league;
  const lv = resolveLevels(opts.village);
  const used = {};
  const take = (t) => {
    const list = lv.buildings[GID[t]] || lv.traps[GID[t]];
    const i = (used[t] = (used[t] || 0) + 1) - 1;
    return list ? list[Math.min(i, list.length - 1)] : null; // null = max level
  };

  const buildings = [];
  const traps = [];
  const banners = [];
  const block = new Uint8Array(EW * EW); // tiles that forbid deployment
  const mark = (x, y, s) => {
    for (let ty = y - 1; ty <= y + s; ty++) {
      for (let tx = x - 1; tx <= x + s; tx++) {
        const ex = tx + MARGIN;
        const ey = ty + MARGIN;
        if (ex >= 0 && ey >= 0 && ex < EW && ey < EW) block[ey * EW + ex] = 1;
      }
    }
  };

  for (const it of layout.items) {
    const d = DEF[it.t];
    if (!d) continue;
    if (d.cat === 'trap') {
      traps.push(trapSpec(it, d, take(it.t), cfg));
      continue;
    }
    if (it.t === 'banner') {
      banners.push({ x: it.x + 1, y: it.y + 1 });
      mark(it.x, it.y, 2);
      continue;
    }
    const nth = used[it.t] || 0;
    const b = buildingSpec(it, d, take(it.t), cfg, league, lv, nth);
    buildings.push(b);
    if (it.t !== 'tesla') mark(it.x, it.y, d.size);
  }

  const wallHp = new Float32Array(MAP * MAP);
  let wi = 0;
  for (const tile of layout.walls || []) {
    wallHp[tile] = wallHpAt(lv, wi++);
    mark(tile % MAP, Math.floor(tile / MAP), 1);
  }

  // nearest legal drop tile for every tile (breadth-first from the legal ones)
  const near = new Int16Array(EW * EW).fill(-1);
  const q = [];
  for (let i = 0; i < EW * EW; i++) {
    if (!block[i]) {
      near[i] = i;
      q.push(i);
    }
  }
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const cx = c % EW;
    const cy = (c - cx) / EW;
    for (let k = 0; k < 4; k++) {
      const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0);
      const ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= EW || ny >= EW) continue;
      const n = ny * EW + nx;
      if (near[n] < 0) {
        near[n] = near[c];
        q.push(n);
      }
    }
  }
  const lim = MAP + MARGIN - 0.51;
  const legalDrop = (x, y) => {
    const fx = Math.min(lim, Math.max(-MARGIN + 0.5, x));
    const fy = Math.min(lim, Math.max(-MARGIN + 0.5, y));
    const c = Math.floor(fy + MARGIN) * EW + Math.floor(fx + MARGIN);
    if (!block[c]) return { x: fx, y: fy };
    const n = near[c];
    return { x: (n % EW) - MARGIN + 0.5, y: Math.floor(n / EW) - MARGIN + 0.5 };
  };
  const canDrop = (x, y) => {
    if (x < -MARGIN || y < -MARGIN || x >= MAP + MARGIN || y >= MAP + MARGIN) return false;
    return !block[Math.floor(y + MARGIN) * EW + Math.floor(x + MARGIN)];
  };

  // units that stand on the base from the first second
  const defenders = [];
  const heroes = typeof cfg.heroes === 'string' ? cfg.heroes.split(',').filter(Boolean) : cfg.heroes || [];
  banners.forEach((p, i) => {
    if (heroes[i]) defenders.push({ k: heroDefender(heroes[i], lv, league), x: p.x, y: p.y });
  });
  const shrine = buildings.find((b) => b.t === 'shrine');
  if (shrine && cfg.guardian) defenders.push({ k: guardianDefender(cfg.guardian, lv, league), x: shrine.cx, y: shrine.cy + 1.6, guardian: true });

  return { buildings, traps, banners, wallHp, wallMax: wallHp.slice(), defenders, legalDrop, canDrop, block, cfg, league, levels: lv };
}
