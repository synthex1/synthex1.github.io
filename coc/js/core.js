// Shared layout model: the tile grid, the building registry and legality rules.
import { DEFS, MAP, WALL_BUDGET, RULES } from './data.js';

export const N = MAP;
export { WALL_BUDGET, RULES, DEFS };
export const DEF = Object.fromEntries(DEFS.map((d) => [d.id, d]));
export const isTrap = (t) => DEF[t].cat === 'trap';
export const isDefense = (t) => !!DEF[t].def;

export const EMPTY = -1;
export const WALL = -2;

export function emptyLayout(name = 'Untitled') {
  return { v: 1, name, items: [], walls: [] };
}

export function cloneLayout(l) {
  return { ...l, items: l.items.map((i) => ({ ...i })), walls: l.walls.slice() };
}

// Mutable occupancy view of a layout. Item slots can be null after removal;
// toLayout() compacts them.
export class Board {
  constructor(layout) {
    this.occ = new Int16Array(N * N).fill(EMPTY);
    this.items = [];
    this.wallCount = 0;
    this.name = layout?.name ?? 'Untitled';
    this.meta = layout?.meta ?? null;
    if (layout) {
      for (const w of layout.walls) this.setWall(w % N, (w / N) | 0, true);
      for (const it of layout.items) this.add(it.t, it.x, it.y, it.r | 0);
    }
  }

  inBounds(x, y, size) {
    return x >= 0 && y >= 0 && x + size <= N && y + size <= N;
  }

  // Can a footprint go here? `ignore` is an item index whose own tiles are treated as free.
  canPlace(size, x, y, ignore = -3) {
    if (!this.inBounds(x, y, size)) return false;
    for (let j = y; j < y + size; j++) {
      for (let i = x; i < x + size; i++) {
        const o = this.occ[j * N + i];
        if (o !== EMPTY && o !== ignore) return false;
      }
    }
    return true;
  }

  add(t, x, y, r = 0) {
    const d = DEF[t];
    if (!d || !this.canPlace(d.size, x, y)) return -1;
    const id = this.items.length;
    this.items.push({ t, x, y, r });
    this._fill(x, y, d.size, id);
    return id;
  }

  remove(id) {
    const it = this.items[id];
    if (!it) return;
    this._fill(it.x, it.y, DEF[it.t].size, EMPTY);
    this.items[id] = null;
  }

  move(id, x, y) {
    const it = this.items[id];
    const s = DEF[it.t].size;
    if (!this.canPlace(s, x, y, id)) return false;
    this._fill(it.x, it.y, s, EMPTY);
    it.x = x; it.y = y;
    this._fill(x, y, s, id);
    return true;
  }

  // Exchange the positions of two same-sized items.
  swap(a, b) {
    const A = this.items[a], B = this.items[b];
    const s = DEF[A.t].size;
    if (s !== DEF[B.t].size) return false;
    [A.x, B.x] = [B.x, A.x];
    [A.y, B.y] = [B.y, A.y];
    this._fill(A.x, A.y, s, a);
    this._fill(B.x, B.y, s, b);
    return true;
  }

  setWall(x, y, on) {
    if (x < 0 || y < 0 || x >= N || y >= N) return false;
    const k = y * N + x;
    if (on) {
      if (this.occ[k] !== EMPTY) return false;
      this.occ[k] = WALL; this.wallCount++;
    } else {
      if (this.occ[k] !== WALL) return false;
      this.occ[k] = EMPTY; this.wallCount--;
    }
    return true;
  }

  itemAt(x, y) {
    if (x < 0 || y < 0 || x >= N || y >= N) return -1;
    const o = this.occ[y * N + x];
    return o >= 0 ? o : -1;
  }

  _fill(x, y, size, v) {
    for (let j = y; j < y + size; j++) this.occ.fill(v, j * N + x, j * N + x + size);
  }

  counts() {
    const c = {};
    for (const it of this.items) if (it) c[it.t] = (c[it.t] || 0) + 1;
    return c;
  }

  toLayout() {
    const walls = [];
    for (let k = 0; k < N * N; k++) if (this.occ[k] === WALL) walls.push(k);
    const items = this.items.filter(Boolean).map((i) => (i.r ? { t: i.t, x: i.x, y: i.y, r: i.r } : { t: i.t, x: i.x, y: i.y }));
    const out = { v: 1, name: this.name, items, walls };
    if (this.meta) out.meta = this.meta;
    return out;
  }
}

// What is still missing from (or over) the TH19 inventory.
export function inventoryStatus(layout) {
  const have = {};
  for (const it of layout.items) have[it.t] = (have[it.t] || 0) + 1;
  const missing = [], over = [];
  for (const d of DEFS) {
    const n = have[d.id] || 0;
    if (n < d.count) missing.push({ id: d.id, n: d.count - n });
    if (n > d.count) over.push({ id: d.id, n: n - d.count });
  }
  return { have, missing, over, walls: layout.walls.length, wallsLeft: WALL_BUDGET - layout.walls.length };
}

// Structural validity: everything in bounds, nothing overlapping, nothing over the inventory.
export function validate(layout) {
  const errors = [];
  const occ = new Uint8Array(N * N);
  for (const w of layout.walls) {
    if (w < 0 || w >= N * N) errors.push(`wall out of bounds: ${w}`);
    else if (occ[w]) errors.push(`duplicate wall at ${w % N},${(w / N) | 0}`);
    else occ[w] = 1;
  }
  for (const it of layout.items) {
    const d = DEF[it.t];
    if (!d) { errors.push(`unknown building ${it.t}`); continue; }
    if (it.x < 0 || it.y < 0 || it.x + d.size > N || it.y + d.size > N) { errors.push(`${d.name} out of bounds`); continue; }
    for (let j = it.y; j < it.y + d.size; j++) for (let i = it.x; i < it.x + d.size; i++) {
      if (occ[j * N + i]) errors.push(`${d.name} overlaps at ${i},${j}`);
      occ[j * N + i] = 1;
    }
  }
  const inv = inventoryStatus(layout);
  for (const o of inv.over) errors.push(`${o.n} too many ${DEF[o.id].name}`);
  if (inv.wallsLeft < 0) errors.push(`${-inv.wallsLeft} walls over budget`);
  return { ok: errors.length === 0, errors, inv };
}

// Compact share string: base64url of a small JSON form.
export function encodeLayout(layout) {
  const types = [...new Set(layout.items.map((i) => i.t))];
  const flat = [];
  for (const it of layout.items) flat.push(types.indexOf(it.t), it.x, it.y, it.r | 0);
  // Walls as run-lengths over the row-major bitmap.
  const bm = new Uint8Array(N * N);
  for (const w of layout.walls) bm[w] = 1;
  const runs = [];
  let cur = 0, len = 0;
  for (let k = 0; k < N * N; k++) {
    if (bm[k] === cur) len++;
    else { runs.push(len); cur = bm[k]; len = 1; }
  }
  runs.push(len);
  const json = JSON.stringify({ n: layout.name, t: types, i: flat, w: runs });
  const b64 = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeLayout(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const json = typeof atob === 'function' ? decodeURIComponent(escape(atob(b64))) : Buffer.from(b64, 'base64').toString('utf8');
  const o = JSON.parse(json);
  const items = [];
  for (let k = 0; k + 3 < o.i.length; k += 4) {
    const t = o.t[o.i[k]];
    if (!DEF[t]) continue;
    const it = { t, x: o.i[k + 1], y: o.i[k + 2] };
    if (o.i[k + 3]) it.r = o.i[k + 3];
    items.push(it);
  }
  const walls = [];
  let pos = 0, cur = 0;
  for (const len of o.w) {
    if (cur) for (let k = 0; k < len; k++) walls.push(pos + k);
    pos += len; cur ^= 1;
  }
  return { v: 1, name: String(o.n || 'Imported'), items, walls };
}
