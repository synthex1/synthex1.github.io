// Base generator: plan compartments, fill them by role, ring the rest outside,
// seed traps, then hill-climb against the scoring engine.
import { N, DEF, DEFS, WALL_BUDGET, Board, EMPTY } from './core.js';
import { analyze, deployPockets, enclosed } from './analyze.js';
import { makeRng } from './rng.js';

export const STYLES = [
  { id: 'fortress', name: 'Fortress', desc: 'Central Town Hall inside a tight pinwheel of small compartments.' },
  { id: 'ring', name: 'Ring', desc: 'Core island cut off from an outer ring of rooms by a walled dead zone.' },
  { id: 'offset', name: 'Offset', desc: 'Town Hall pushed toward one side with the bulk of the base stacked in front of it.' },
];

const W = (r) => r.x1 - r.x0 + 1;
const H = (r) => r.y1 - r.y0 + 1;
const area = (r) => W(r) * H(r);
const grow = (r, k) => ({ x0: r.x0 - k, y0: r.y0 - k, x1: r.x1 + k, y1: r.y1 + k });

// Four rectangles spiralling around `inner`, filling `outer`, separated by 1-tile walls.
function pinwheel(inner, outer, cw) {
  const t = inner, o = outer;
  const rects = cw
    ? [
        { x0: o.x0, y0: o.y0, x1: t.x1, y1: t.y0 - 2 },
        { x0: t.x1 + 2, y0: o.y0, x1: o.x1, y1: t.y1 },
        { x0: t.x0, y0: t.y1 + 2, x1: o.x1, y1: o.y1 },
        { x0: o.x0, y0: t.y0, x1: t.x0 - 2, y1: o.y1 },
      ]
    : [
        { x0: t.x0, y0: o.y0, x1: o.x1, y1: t.y0 - 2 },
        { x0: t.x1 + 2, y0: t.y0, x1: o.x1, y1: o.y1 },
        { x0: o.x0, y0: t.y1 + 2, x1: t.x1, y1: o.y1 },
        { x0: o.x0, y0: o.y0, x1: t.x0 - 2, y1: t.y1 },
      ];
  return rects.every((r) => W(r) >= 2 && H(r) >= 2) ? rects : null;
}

// How good is a room dimension for packing 3x3 and 2x2 buildings?
const DIM_W = { 3: 1, 4: 0.55, 5: 0.8, 6: 1, 7: 0.9, 8: 0.7, 9: 0.6 };
const dimWeight = (d) => (d < 3 ? 0 : DIM_W[d] ?? 0.5);

// Split rooms with wall lines, largest first, until the wall budget or minimum area is hit.
function bsp(rooms, budget, minArea, rng) {
  let spent = 0;
  for (let guard = 0; guard < 400; guard++) {
    const cands = rooms.filter((r) => !r.fixed && area(r) > minArea && Math.max(W(r), H(r)) >= 7);
    if (!cands.length) break;
    cands.sort((a, b) => area(b) - area(a));
    const r = cands[Math.min(cands.length - 1, Math.floor(rng.next() * rng.next() * 3))];
    const w = W(r), h = H(r);
    let vertical = w >= 7 && (h < 7 || (w === h ? rng.chance(0.5) : w > h ? rng.chance(0.85) : rng.chance(0.15)));
    if (r.axis) {
      vertical = r.axis === 'v';
      if ((vertical ? w : h) < 7) { r.fixed = true; continue; }
    }
    const len = vertical ? w : h;
    const cost = vertical ? h : w;
    if (spent + cost > budget) { r.fixed = true; continue; }
    const opts = [];
    for (let c = 3; c <= len - 4; c++) opts.push(c); // c = offset of the wall line
    const c = rng.weighted(opts, (o) => dimWeight(o) * dimWeight(len - o - 1));
    const a = { ...r }, b = { ...r };
    if (vertical) { a.x1 = r.x0 + c - 1; b.x0 = r.x0 + c + 1; } else { a.y1 = r.y0 + c - 1; b.y0 = r.y0 + c + 1; }
    rooms.splice(rooms.indexOf(r), 1, a, b);
    spent += cost;
  }
  return spent;
}

function planRooms(rng, style) {
  const ringStyle = style === 'ring';
  const tw = ringStyle ? 6 : rng.pick([6, 6, 7]), th = ringStyle ? 6 : rng.pick([6, 6, 7]);
  const pad = 3, moatW = 2, band = rng.pick([5, 5, 6]);
  // Ring: TH room, a core block around it, then arms that are `band` deep plus a dead zone.
  const S = ringStyle ? tw + 2 * (pad + 1) + 2 + 2 * (band + moatW) : rng.int(25, 28);
  const Sx = style === 'offset' ? S + rng.int(0, 2) : S;
  const Sy = style === 'offset' ? S - rng.int(0, 2) : S;
  const ox0 = Math.floor((N - Sx) / 2), oy0 = Math.floor((N - Sy) / 2);
  const outer = { x0: ox0, y0: oy0, x1: ox0 + Sx - 1, y1: oy0 + Sy - 1 };
  let tcx = (outer.x0 + outer.x1) / 2, tcy = (outer.y0 + outer.y1) / 2;
  if (style === 'offset') {
    const side = rng.int(0, 3), d = rng.int(4, 6);
    tcx += [d, -d, 0, 0][side]; tcy += [0, 0, d, -d][side];
  }
  const tx0 = Math.round(tcx - tw / 2 + 0.5), ty0 = Math.round(tcy - th / 2 + 0.5);
  const thRoom = { x0: tx0, y0: ty0, x1: tx0 + tw - 1, y1: ty0 + th - 1, th: true, fixed: true };
  const cw = rng.chance(0.5);
  let rooms = [thRoom];
  if (ringStyle) {
    const core = grow(thRoom, pad + 1);
    const inner = pinwheel(thRoom, core, cw);
    const arms = pinwheel(core, outer, !cw);
    if (!inner || !arms) return null;
    // Arms only get radial walls; the strip next to the core stays empty (the dead zone).
    const trims = !cw ? ['b', 'l', 't', 'r'] : ['b', 'l', 't', 'r'];
    arms.forEach((a, i) => { a.axis = i % 2 === 0 ? 'v' : 'h'; a.trim = trims[i]; a.trimBy = moatW; });
    rooms = rooms.concat(inner, arms);
  } else {
    const arms = pinwheel(thRoom, outer, cw);
    if (!arms) return null;
    rooms = rooms.concat(arms);
  }
  if (rooms.some((r) => W(r) < 3 || H(r) < 3)) return null;
  const bboxArea = (Sx + 2) * (Sy + 2);
  const base = bboxArea - rooms.reduce((s, r) => s + area(r), 0);
  if (base > WALL_BUDGET) return null;
  const minArea = rng.int(15, 30);
  const spent = bsp(rooms, WALL_BUDGET - base, minArea, rng);
  return { outer, rooms, walls: base + spent, thRoom: rooms.find((r) => r.th) };
}

function wallBitmap(plan) {
  const o = grow(plan.outer, 1);
  const bm = new Uint8Array(N * N);
  for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) bm[y * N + x] = 1;
  for (const r of plan.rooms) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) bm[y * N + x] = 0;
  return bm;
}

// Break a room dimension into 3-wide building columns, 2-wide columns and 1-wide lanes.
function segments(len, rng) {
  let parts;
  if (len < 3) parts = [len];
  else if (len === 4) parts = rng.chance(0.4) ? [2, 2] : rng.chance(0.5) ? [3, 1] : [1, 3];
  else {
    const n3 = Math.floor(len / 3), rem = len - 3 * n3;
    parts = Array(n3).fill(3);
    if (rem) parts.splice(rng.int(0, n3), 0, rem);
  }
  const out = [];
  let off = 0;
  for (const p of parts) { out.push({ off, len: p }); off += p; }
  return out;
}

function roomSlots(full, rng, slots) {
  const room = { ...full };
  if (full.trim === 'b') room.y1 -= full.trimBy;
  if (full.trim === 't') room.y0 += full.trimBy;
  if (full.trim === 'l') room.x0 += full.trimBy;
  if (full.trim === 'r') room.x1 -= full.trimBy;
  if (W(room) < 2 || H(room) < 2) return;
  for (const sx of segments(W(room), rng)) for (const sy of segments(H(room), rng)) {
    const m = Math.min(sx.len, sy.len);
    if (m < 2) continue;
    const size = m >= 3 ? 3 : 2;
    const x = room.x0 + sx.off + (sx.len > size && rng.chance(0.5) ? sx.len - size : 0);
    const y = room.y0 + sy.off + (sy.len > size && rng.chance(0.5) ? sy.len - size : 0);
    slots.push({ x, y, size, room: full });
  }
}

// Greedy scan for free footprints inside a rectangle (used around the Town Hall).
function greedySlots(board, room, size, slots) {
  const used = new Set();
  for (let y = room.y0; y + size - 1 <= room.y1; y++) for (let x = room.x0; x + size - 1 <= room.x1; x++) {
    let ok = board.canPlace(size, x, y);
    for (let j = 0; ok && j < size; j++) for (let i = 0; i < size; i++) if (used.has((y + j) * N + x + i)) ok = false;
    if (!ok) continue;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) used.add((y + j) * N + x + i);
    slots.push({ x, y, size, room });
  }
}

// ---------------------------------------------------------------- construction
export function construct(seed, style = 'fortress', opts = {}) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = makeRng((seed * 7919 + attempt * 104729) >>> 0);
    const layout = tryConstruct(rng, style, opts);
    if (layout) {
      layout.meta = { seed, style, attempt };
      return layout;
    }
  }
  return null;
}

function tryConstruct(rng, style, opts) {
  // Pick the best of several wall plans: closest to the wall budget.
  let plan = null;
  for (let k = 0; k < 14; k++) {
    const p = planRooms(rng, style);
    if (p && (!plan || p.walls > plan.walls)) plan = p;
  }
  if (!plan) return null;
  const board = new Board();
  const bm = wallBitmap(plan);
  for (let k = 0; k < N * N; k++) if (bm[k]) board.setWall(k % N, (k / N) | 0, true);
  if (board.wallCount > WALL_BUDGET) return null;

  // Town Hall
  const tr = plan.thRoom;
  const thx = tr.x0 + rng.pick(W(tr) === 6 ? [0, 1, 2] : [0, 1, 2, 3]);
  const thy = tr.y0 + rng.pick(H(tr) === 6 ? [0, 1, 2] : [0, 1, 2, 3]);
  if (board.add('th', thx, thy) < 0) return null;
  const thc = { x: thx + 2, y: thy + 2 };

  // Interior slots
  const slots = [];
  greedySlots(board, tr, 3, slots);
  {
    // 2x2 slots around the TH: mark 3x3 slots as taken first.
    const tmp = new Board(board.toLayout());
    for (const s of slots) tmp._fill(s.x, s.y, 3, 0);
    greedySlots(tmp, tr, 2, slots);
  }
  for (const r of plan.rooms) if (!r.th) roomSlots(r, rng, slots);
  let maxD = 1;
  for (const s of slots) {
    s.cx = s.x + s.size / 2; s.cy = s.y + s.size / 2;
    s.d = Math.hypot(s.cx - thc.x, s.cy - thc.y);
    if (s.d > maxD) maxD = s.d;
    s.used = false;
  }
  for (const s of slots) s.dn = s.d / maxD;

  // Queue of buildings, most valuable first.
  const queue = [];
  for (const d of DEFS) {
    if (d.cat === 'trap' || d.id === 'th') continue;
    for (let k = 0; k < d.count; k++) queue.push(d);
  }
  const prio = (d) => (d.def ? 100 + (d.val || 0) * 10 : d.inside ? 50 + (d.hp || 0) / 1000 : 0) + rng.float(0, 6);
  const keyed = queue.map((d) => ({ d, p: prio(d) })).sort((a, b) => b.p - a.p);
  const placed = []; // {d, cx, cy}
  const outside = [];
  for (const { d } of keyed) {
    const wantsIn = !!d.def || !!d.inside;
    let best = null, bestCost = 1e9;
    if (wantsIn && (d.size === 2 || d.size === 3)) {
      for (const s of slots) {
        if (s.used || s.size < d.size) continue;
        let c = 2.2 * Math.abs(s.dn - (d.ring ?? 0.6)) + rng.float(0, 0.18);
        if (s.size > d.size) c += 0.35; // prefer not to waste a 3x3 slot on a 2x2 building
        if (!d.def) c += 0.5 * (1 - s.dn); // storages take the outer rooms
        const sep = d.sep || 9;
        for (const p of placed) {
          const dist = Math.hypot(p.cx - s.cx, p.cy - s.cy);
          if (p.d.id === d.id && dist < sep) c += 1.4 * (1 - dist / sep);
          if (d.def && p.d.def && dist < 4.5) c += (0.5 * (p.d.val || 0) * (d.val || 0)) / 100;
        }
        if (c < bestCost) { bestCost = c; best = s; }
      }
    }
    if (best) {
      // A 2x2 building in a 3x3 slot hugs a random corner, leaving trap tiles.
      const ox = best.size > d.size ? rng.int(0, best.size - d.size) : 0;
      const oy = best.size > d.size ? rng.int(0, best.size - d.size) : 0;
      if (board.add(d.id, best.x + ox, best.y + oy) < 0) return null;
      best.used = true;
      placed.push({ d, cx: best.cx, cy: best.cy });
    } else outside.push(d);
  }
  // Spare interior slots take whatever outside building fits, biggest hitpoints first.
  const spare = slots.filter((s) => !s.used).sort((a, b) => b.dn - a.dn);
  outside.sort((a, b) => (b.hp || 0) - (a.hp || 0));
  for (const s of spare) {
    const k = outside.findIndex((d) => d.size === s.size && !d.def && !d.keepOut);
    if (k < 0) continue;
    const d = outside.splice(k, 1)[0];
    if (board.add(d.id, s.x, s.y) >= 0) s.used = true;
  }

  // Outside ring: march outward along evenly spaced rays until the footprint fits.
  const o = grow(plan.outer, 1);
  const cx = (o.x0 + o.x1 + 1) / 2, cy = (o.y0 + o.y1 + 1) / 2;
  const defsOut = rng.shuffle(outside.filter((d) => d.def));
  const trash = rng.shuffle(outside.filter((d) => !d.def));
  const corner = [];
  if (opts.corners) {
    // Cheap buildings parked in the map corners to burn attacker time.
    const pool = trash.filter((d) => d.size <= 3).sort((a, b) => (a.hp || 0) - (b.hp || 0));
    for (let k = 0; k < Math.min(opts.corners, pool.length); k++) corner.push(trash.splice(trash.indexOf(pool[k]), 1)[0]);
  }
  const ringList = [];
  const step = defsOut.length ? (trash.length + defsOut.length) / defsOut.length : 0;
  let di = 0;
  const total = trash.length + defsOut.length;
  for (let k = 0, ti = 0; k < total; k++) {
    if (di < defsOut.length && k >= Math.floor(di * step)) ringList.push(defsOut[di++]);
    else if (ti < trash.length) ringList.push(trash[ti++]);
    else ringList.push(defsOut[di++]);
  }
  const hasGap = (size, x, y) => {
    // Keep one free tile between the ring and the outer wall for traps.
    for (let j = y - 1; j <= y + size; j++) for (let i = x - 1; i <= x + size; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (bm[j * N + i]) return false;
    }
    return true;
  };
  const theta0 = rng.float(0, Math.PI * 2);
  const filler = []; // outside 3x3 buildings that can be pulled inside to plug gaps
  for (let k = 0; k < ringList.length; k++) {
    const d = ringList[k];
    const ang = theta0 + (k / ringList.length) * Math.PI * 2;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    let done = false;
    for (let r = 8; r < 40 && !done; r += 0.5) {
      const x = Math.round(cx + ux * r - d.size / 2), y = Math.round(cy + uy * r - d.size / 2);
      if (x >= o.x0 && x + d.size - 1 <= o.x1 && y >= o.y0 && y + d.size - 1 <= o.y1) continue;
      if (!board.canPlace(d.size, x, y) || !hasGap(d.size, x, y)) continue;
      const id = board.add(d.id, x, y); done = true;
      if (!d.def && d.size === 3) filler.push(id);
    }
    if (!done) {
      // Fall back to any legal tile closest to the base.
      let bx = -1, by = -1, bd = 1e9;
      for (let y = 0; y + d.size <= N; y++) for (let x = 0; x + d.size <= N; x++) {
        if (!board.canPlace(d.size, x, y) || !hasGap(d.size, x, y)) continue;
        if (x >= o.x0 && x + d.size - 1 <= o.x1 && y >= o.y0 && y + d.size - 1 <= o.y1) continue;
        const dd = Math.hypot(x + d.size / 2 - cx, y + d.size / 2 - cy);
        if (dd < bd) { bd = dd; bx = x; by = y; }
      }
      if (bx < 0) return null;
      board.add(d.id, bx, by);
    }
  }
  const cornerSpots = rng.shuffle([[1, 1], [N - 4, 1], [1, N - 4], [N - 4, N - 4]]);
  corner.forEach((d, k) => { const [x, y] = cornerSpots[k % 4]; if (board.add(d.id, x, y) < 0) outside.push(d); });

  // Plug any interior gap big enough to drop troops into with a spare outside building.
  filler.sort((a, b) => (DEF[board.items[a].t].hp || 0) - (DEF[board.items[b].t].hp || 0));
  for (let guard = 0; guard < 16 && filler.length; guard++) {
    const pockets = deployPockets(board.toLayout());
    if (!pockets.length) break;
    const id = filler.pop();
    let moved = false;
    for (const k of rng.shuffle(pockets.slice())) {
      const x = k % N, y = (k / N) | 0;
      // Any 3x3 position covering the pocket tile will do.
      for (let oy = -1; oy >= -1 && !moved; oy--) for (const [dx, dy] of [[-1, -1], [0, -1], [-2, -1], [-1, 0], [-1, -2], [0, 0], [-2, -2], [0, -2], [-2, 0]]) {
        if (board.move(id, x + dx, y + dy)) { moved = true; break; }
      }
      if (moved) break;
    }
    if (!moved) break;
  }

  // Directional defences start facing away from the Town Hall.
  for (const it of board.items) {
    const f = it && DEF[it.t].def;
    if (!f?.facings) continue;
    const stepA = (Math.PI * 2) / f.facings, half = DEF[it.t].size / 2;
    const a = Math.atan2(it.y + half - thc.y, it.x + half - thc.x);
    it.r = ((((Math.round(a / stepA) % f.facings) + f.facings) % f.facings) * 8) / f.facings;
  }

  seedTraps(board, rng, o, thc);
  const layout = board.toLayout();
  layout.name = `${STYLES.find((s) => s.id === style)?.name || style} #${String(rng.int(100, 999))}`;
  return layout;
}

// Initial trap positions: close to the buildings each trap works best with.
function seedTraps(board, rng, bbox, thc) {
  const hull = grow(bbox, 4);
  const byId = {};
  board.items.forEach((it) => { if (it) (byId[it.t] ||= []).push(it); });
  const anchorsFor = (d) => {
    let list = [];
    for (const key of d.near || []) {
      if (byId[key]) list = list.concat(byId[key]);
      else for (const it of board.items) if (it && DEF[it.t].tags?.includes(key)) list.push(it);
    }
    return list;
  };
  const trapsPlaced = [];
  const traps = DEFS.filter((d) => d.cat === 'trap').sort((a, b) => b.size - a.size || (b.val || 0) - (a.val || 0));
  for (const d of traps) {
    const anchors = rng.shuffle(anchorsFor(d));
    for (let k = 0; k < d.count; k++) {
      const an = anchors.length ? anchors[k % anchors.length] : null;
      const ax = an ? an.x + DEF[an.t].size / 2 : thc.x, ay = an ? an.y + DEF[an.t].size / 2 : thc.y;
      const want = an ? DEF[an.t].size / 2 + (d.dist ?? 1.5) : (d.ring ?? 0.6) * 14;
      let best = null, bc = 1e9;
      for (let y = Math.max(0, hull.y0); y <= Math.min(N - d.size, hull.y1); y++) for (let x = Math.max(0, hull.x0); x <= Math.min(N - d.size, hull.x1); x++) {
        if (!board.canPlace(d.size, x, y)) continue;
        const px = x + d.size / 2, py = y + d.size / 2;
        let c = Math.abs(Math.hypot(px - ax, py - ay) - want) + rng.float(0, 1.5);
        for (const t of trapsPlaced) {
          const dd = Math.hypot(t.x - px, t.y - py);
          if (dd < 3) c += (t.id === d.id ? 2.5 : 0.8) * (1 - dd / 3);
        }
        if (c < bc) { bc = c; best = { x, y, px, py }; }
      }
      if (!best) continue;
      board.add(d.id, best.x, best.y);
      trapsPlaced.push({ id: d.id, x: best.px, y: best.py });
    }
  }
}

// ---------------------------------------------------------------- local search
// Hill-climb with a little early randomness. Moves: swap two same-size buildings,
// relocate a trap, turn an air sweeper.
export function refine(layout, seed, iters, onProgress) {
  const rng = makeRng((seed ^ 0x5bd1e995) >>> 0);
  const board = new Board(layout);
  let cur = analyze(board.toLayout(), { fast: true }).score;
  const start = cur;
  let best = cur, bestLayout = board.toLayout();
  const ids = board.items.map((_, i) => i);
  const builds = ids.filter((i) => DEF[board.items[i].t].cat !== 'trap' && board.items[i].t !== 'th');
  const defs = builds.filter((i) => DEF[board.items[i].t].def);
  const traps = ids.filter((i) => DEF[board.items[i].t].cat === 'trap');
  const sweeps = defs.filter((i) => DEF[board.items[i].t].def.facings);
  // Walls never move here, so "inside the walls" is a fixed property of each position.
  // Swaps stay on one side of that line: defences are not traded out for collectors.
  const inWalls = enclosed(layout);
  const side = (i) => { const it = board.items[i]; return inWalls[(it.y + 1) * N + it.x + 1]; };
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  for (const it of board.items) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + 3); y1 = Math.max(y1, it.y + 3); }
  let accepted = 0;
  for (let n = 0; n < iters; n++) {
    const roll = rng.next();
    let undo = null;
    if (roll < 0.5 && defs.length > 1) {
      // Swap a defence with a same-size building, usually a nearby one.
      const a = rng.pick(defs), A = board.items[a], size = DEF[A.t].size;
      const sa = side(a);
      const pool = builds.filter((b) => b !== a && DEF[board.items[b].t].size === size && board.items[b].t !== A.t && side(b) === sa);
      if (!pool.length) continue;
      const near = rng.chance(0.6);
      const b = near
        ? rng.weighted(pool, (p) => 1 / (1 + Math.hypot(board.items[p].x - A.x, board.items[p].y - A.y) ** 2))
        : rng.pick(pool);
      const ra = A.r, rb = board.items[b].r;
      board.swap(a, b);
      undo = () => { board.swap(a, b); A.r = ra; board.items[b].r = rb; };
    } else if (roll < 0.92 && traps.length) {
      const t = rng.pick(traps), T = board.items[t], size = DEF[T.t].size;
      const ox = T.x, oy = T.y;
      let nx, ny;
      if (rng.chance(0.6)) { nx = ox + rng.int(-4, 4); ny = oy + rng.int(-4, 4); } else { nx = rng.int(x0, x1); ny = rng.int(y0, y1); }
      if (!board.move(t, nx, ny)) continue;
      undo = () => board.move(t, ox, oy);
    } else if (sweeps.length) {
      const s = rng.pick(sweeps), S = board.items[s], old = S.r;
      const q = 8 / DEF[S.t].def.facings;
      S.r = (old + q * rng.int(1, DEF[S.t].def.facings - 1)) % 8;
      undo = () => { S.r = old; };
    } else continue;
    const sc = analyze(board.toLayout(), { fast: true }).score;
    const temp = 0.25 * (1 - n / iters) ** 2;
    if (sc > cur || (temp > 0 && rng.next() < Math.exp((sc - cur) / temp) * 0.15)) {
      cur = sc; accepted++;
      if (cur > best) { best = cur; bestLayout = board.toLayout(); }
    } else undo();
    if (onProgress && n % 25 === 0) onProgress(n / iters, cur);
  }
  const out = bestLayout;
  out.name = layout.name;
  out.meta = { ...(layout.meta || {}), refined: iters, gain: +(best - start).toFixed(2), accepted };
  return out;
}

export function generateOne(seed, style, opts = {}, onProgress) {
  const base = construct(seed, style, opts);
  if (!base) return null;
  const iters = opts.iters ?? 600;
  return iters > 0 ? refine(base, seed, iters, onProgress) : base;
}
