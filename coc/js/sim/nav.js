// Ground navigation for the battle simulator.
//
// The map is sampled at half-tile resolution with a margin outside the 44x44 buildable
// area (troops can be dropped there). A building blocks only its hitbox, which is smaller
// than its footprint for most buildings, so two touching 3x3 buildings leave a one-tile lane.
// Walls block whole tiles. Diagonal steps are always allowed, so two walls that touch only
// at a corner leak, as they do in the game.
//
// Paths are distance fields: one Dijkstra flood per target building, shared by every unit
// walking to it. Walls are passable in the flood at an extra cost (wallCost, in tiles), so the
// cheapest route decides whether a troop walks round or breaks through. A unit follows the
// field downhill; if the next cell is a wall it attacks that wall.

export const MAP = 44;
export const MARGIN = 4; // tiles outside the map that units may stand on
export const RES = 2; // cells per tile
export const GW = (MAP + 2 * MARGIN) * RES;
export const GN = GW * GW;
const STEP = 1 / RES;
const DIAG = Math.SQRT2 / RES;

export const cellX = (x) => {
  const c = Math.floor((x + MARGIN) * RES);
  return c < 0 ? 0 : c >= GW ? GW - 1 : c;
};
export const cellOf = (x, y) => cellX(y) * GW + cellX(x);
export const cellCx = (c) => ((c % GW) + 0.5) / RES - MARGIN;
export const cellCy = (c) => (Math.floor(c / GW) + 0.5) / RES - MARGIN;

const NB = [-1, 1, -GW, GW, -GW - 1, -GW + 1, GW - 1, GW + 1];
const NBC = [STEP, STEP, STEP, STEP, DIAG, DIAG, DIAG, DIAG];

// A small binary heap of (cost, cell) pairs kept in typed arrays; reused between floods.
class Heap {
  constructor(cap) {
    this.c = new Float32Array(cap);
    this.v = new Int32Array(cap);
    this.n = 0;
  }
  push(cost, val) {
    let i = this.n++;
    if (i >= this.c.length) {
      const c = new Float32Array(i * 2);
      c.set(this.c);
      this.c = c;
      const v = new Int32Array(i * 2);
      v.set(this.v);
      this.v = v;
    }
    const C = this.c;
    const V = this.v;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (C[p] <= cost) break;
      C[i] = C[p];
      V[i] = V[p];
      i = p;
    }
    C[i] = cost;
    V[i] = val;
  }
  pop() {
    const C = this.c;
    const V = this.v;
    const top = V[0];
    this.topCost = C[0];
    const n = --this.n;
    if (n > 0) {
      const cost = C[n];
      const val = V[n];
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= n) break;
        if (k + 1 < n && C[k + 1] < C[k]) k++;
        if (C[k] >= cost) break;
        C[i] = C[k];
        V[i] = V[k];
        i = k;
      }
      C[i] = cost;
      V[i] = val;
    }
    return top;
  }
}

const heap = new Heap(4096);
const pool = [];

export class Nav {
  constructor(wallCost = 10) {
    this.solid = new Uint8Array(GN); // building hitboxes
    this.wall = new Int16Array(GN); // wall tile index + 1, or 0
    this.edge = new Uint8Array(GN); // outermost ring of the grid: never entered
    for (let i = 0; i < GW; i++) {
      this.edge[i] = this.edge[GN - 1 - i] = this.edge[i * GW] = this.edge[i * GW + GW - 1] = 1;
    }
    this.ver = 0; // bumped whenever a wall falls, so cached fields are rebuilt
    this.wallCost = wallCost;
    this.fields = new Map();
    this.floods = 0;
  }

  // Mark or clear the hitbox of a building. hb is the hitbox width in tiles.
  setBuilding(b, on) {
    const h = b.hb;
    if (!h) return;
    const x0 = cellX(b.cx - h / 2 + 1e-6);
    const x1 = cellX(b.cx + h / 2 - 1e-6);
    const y0 = cellX(b.cy - h / 2 + 1e-6);
    const y1 = cellX(b.cy + h / 2 - 1e-6);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.solid[y * GW + x] = on ? 1 : 0;
  }

  setWall(tile, on) {
    const tx = tile % MAP;
    const ty = (tile - tx) / MAP;
    const c = cellOf(tx + 0.25, ty + 0.25);
    const v = on ? tile + 1 : 0;
    this.wall[c] = this.wall[c + 1] = this.wall[c + GW] = this.wall[c + GW + 1] = v;
    if (!on) this.ver++;
  }

  release() {
    for (const f of this.fields.values()) pool.push(f.d);
    this.fields.clear();
  }

  // Distance field to the ring of cells around a building's hitbox.
  // ghost = true ignores walls (Heroic Torch and similar effects).
  fieldTo(b, ghost) {
    const key = b.i * 2 + (ghost ? 1 : 0);
    let f = this.fields.get(key);
    if (f && (ghost || f.ver === this.ver)) return f.d;
    if (!f) {
      f = { d: pool.pop() || new Float32Array(GN), ver: 0 };
      this.fields.set(key, f);
    }
    f.ver = this.ver;
    const h = (b.hb || 1) / 2;
    const x0 = cellX(b.cx - h + 1e-6) - 1;
    const x1 = cellX(b.cx + h - 1e-6) + 1;
    const y0 = cellX(b.cy - h + 1e-6) - 1;
    const y1 = cellX(b.cy + h - 1e-6) + 1;
    const src = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x > x0 && x < x1 && y > y0 && y < y1) continue;
        if (x < 1 || y < 1 || x >= GW - 1 || y >= GW - 1) continue;
        src.push(y * GW + x);
      }
    }
    this.flood(f.d, src, ghost);
    return f.d;
  }

  flood(d, src, ghost) {
    this.floods++;
    d.fill(Infinity);
    const { solid, wall, edge } = this;
    const wc = ghost ? 0 : this.wallCost / RES;
    heap.n = 0;
    let open = 0;
    for (const c of src) if (!solid[c] && (ghost || !wall[c])) open++;
    for (const c of src) {
      if (solid[c]) continue;
      if (open && !ghost && wall[c]) continue;
      d[c] = 0;
      heap.push(0, c);
    }
    while (heap.n) {
      const c = heap.pop();
      const dc = heap.topCost;
      if (dc > d[c]) continue;
      for (let k = 0; k < 8; k++) {
        const n = c + NB[k];
        if (solid[n] || edge[n]) continue;
        const nd = dc + NBC[k] + (wall[n] ? wc : 0);
        if (nd < d[n]) {
          d[n] = nd;
          heap.push(nd, n);
        }
      }
    }
  }

  // Best neighbouring cell to step to from (x, y) along field d, or -1 if already at a minimum.
  next(d, x, y) {
    const c = cellOf(x, y);
    let best = -1;
    let bd = d[c];
    if (this.solid[c]) bd = Infinity; // standing inside rubble or a hitbox: take any way out
    for (let k = 0; k < 8; k++) {
      const n = c + NB[k];
      if (n < 0 || n >= GN) continue;
      const v = d[n];
      if (v < bd) {
        bd = v;
        best = n;
      }
    }
    return best;
  }
}
