// Base Lab UI: editor canvas, generator, analysis, build-along and saved layouts.
import { N, DEF, DEFS, WALL_BUDGET, Board, emptyLayout, cloneLayout, inventoryStatus, encodeLayout, decodeLayout } from './core.js';
import { DATA_NOTES } from './data.js';
import { analyze, WEIGHTS } from './analyze.js';
import { STYLES } from './generate.js';
import { View, draw, thumbnail, colorOf, sideName, FAMILY_LABELS, familyColor } from './render.js';
import { drawReplay, replayLength, replayLegend } from './simview.js';
import { ARMY_LIST, CFG_CHOICES, DEFAULT_CFG, scoutCost } from './sim/index.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STORE = 'coc.baselab.v1';

// ------------------------------------------------------------------ state
const S = {
  board: new Board(emptyLayout('New base')),
  layout: null,
  analysis: null,
  view: new View(),
  tab: 'gen',
  tool: 'move', // move | wall | erase
  armed: null, // building id being placed
  sel: new Set(),
  highlight: new Set(),
  ov: { heat: null, rooms: false, red: false },
  pathArch: null,
  ghost: null,
  undo: [], redo: [],
  results: [], // generated candidates this session
  gen: { styles: new Set(STYLES.map((s) => s.id)), count: 6, effort: 600, corners: false, running: false, done: 0, total: 0 },
  build: { done: new Set(), current: null },
  saved: [],
  insightOn: -1,
  refining: false,
  sim: { army: ARMY_LIST[0].id, side: 'auto', cfg: { ...DEFAULT_CFG }, busy: false, result: null, t: 0, playing: false, speed: 4, stress: null, progress: 0 },
};
S.layout = S.board.toLayout();

const cv = $('#cv'), ctx = cv.getContext('2d'), stage = $('#stage');
let W = 0, Hh = 0, DPR = 1, drawQueued = false, analyzeTimer = 0, fitted = false;

// ------------------------------------------------------------------ persistence
function persist() {
  try {
    localStorage.setItem(STORE, JSON.stringify({
      current: encodeLayout(S.layout),
      saved: S.saved,
      build: { done: [...S.build.done], current: S.build.current },
      iso: S.view.iso,
      simcfg: S.sim.cfg,
    }));
  } catch { /* storage full or blocked: keep working in memory */ }
}
function restore() {
  const fromHash = location.hash.match(/[#&]l=([A-Za-z0-9_-]+)/);
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { data = null; }
  if (data) {
    S.saved = Array.isArray(data.saved) ? data.saved : [];
    S.view.iso = !!data.iso;
    if (data.simcfg) Object.assign(S.sim.cfg, data.simcfg);
    if (data.build) { S.build.done = new Set(data.build.done || []); S.build.current = data.build.current || null; }
  }
  let layout = null;
  if (fromHash) { try { layout = decodeLayout(fromHash[1]); history.replaceState(null, '', location.pathname); } catch { toast('That share link could not be read.'); } }
  if (!layout && data?.current) { try { layout = decodeLayout(data.current); } catch { layout = null; } }
  if (layout) setLayout(layout, { record: false });
}

// ------------------------------------------------------------------ layout changes
function snapshot() { return JSON.stringify(S.board.toLayout()); }
function pushUndo(prev) {
  S.undo.push(prev);
  if (S.undo.length > 80) S.undo.shift();
  S.redo.length = 0;
}
// Call after mutating S.board. `prev` is the snapshot taken before the change.
function commit(prev) {
  if (prev) pushUndo(prev);
  S.layout = S.board.toLayout();
  S.insightOn = -1; S.highlight = new Set();
  scheduleAnalyze();
  persist();
  syncTop();
  requestDraw();
  if (S.tab === 'edit' || S.tab === 'build') renderTab();
}
function setLayout(layout, { record = true, resetBuild = true } = {}) {
  const prev = record ? snapshot() : null;
  S.board = new Board(layout);
  S.sel = new Set(); S.armed = null; S.pathArch = null;
  if (resetBuild) S.build = { done: new Set(), current: null };
  commit(prev);
  $('#name').value = S.board.name;
  renderTab();
}
function undo(dir) {
  const from = dir > 0 ? S.redo : S.undo, to = dir > 0 ? S.undo : S.redo;
  if (!from.length) return;
  to.push(snapshot());
  S.board = new Board(JSON.parse(from.pop()));
  S.sel = new Set();
  S.layout = S.board.toLayout();
  $('#name').value = S.board.name;
  scheduleAnalyze(); persist(); syncTop(); requestDraw(); renderTab();
}
function scheduleAnalyze() {
  clearTimeout(analyzeTimer);
  analyzeTimer = setTimeout(() => {
    S.analysis = S.layout.items.length || S.layout.walls.length ? analyze(S.layout) : null;
    syncBadge();
    requestDraw();
    if (S.tab === 'an') renderTab();
  }, 140);
}

// ------------------------------------------------------------------ drawing
function resize() {
  const r = stage.getBoundingClientRect();
  W = Math.max(50, r.width); Hh = Math.max(50, r.height);
  DPR = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(Hh * DPR);
  if (!fitted) { S.view.fit(W, Hh, 4, topInset()); fitted = true; }
  requestDraw();
}
// Height taken by the overlay buttons, so the fitted map sits below them on narrow screens.
function topInset() {
  const c = $('#chips');
  return W < 520 && c ? c.offsetHeight + 8 : 0;
}
function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => {
    drawQueued = false;
    const an = S.analysis;
    const paths = [];
    if (an && S.pathArch && S.tab === 'an') {
      const p = an.metrics.sim.perArch.find((a) => a.id === S.pathArch);
      if (p?.replay) paths.push({ path: p.replay.path, color: p.air ? '#7fd0ff' : '#ffd166' });
    }
    draw(ctx, S.view, S.layout, {
      dpr: DPR, w: W, h: Hh, analysis: an, heat: S.ov.heat, rooms: S.ov.rooms, red: S.ov.red, paths,
      selected: S.sel, highlight: S.highlight, ghost: S.ghost,
      build: S.tab === 'build' ? S.build : null,
    });
    const R = S.sim.result;
    if (S.tab === 'sim' && R?.replay) drawReplay(ctx, S.view, R.layout, R.replay, S.sim.t, { dpr: DPR });
  });
}
const scoreClass = (v) => (v >= 68 ? 'g' : v >= 55 ? 'w' : 'b');
function syncBadge() {
  const b = $('#badge'), an = S.analysis;
  if (!an) { b.innerHTML = '<b>–</b><span>score</span>'; return; }
  b.innerHTML = `<b class="sc ${scoreClass(an.score)}">${an.score.toFixed(0)}</b><span>≈${an.metrics.sim.trophies.toFixed(0)} 🏆 lost</span>`;
}
function syncTop() {
  $('#undo').disabled = !S.undo.length;
  $('#redo').disabled = !S.redo.length;
}
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}
function hint(msg) {
  const h = $('#hint');
  h.hidden = !msg; h.textContent = msg || '';
}
function syncHint() {
  if (S.armed) hint(`Tap the map to place ${DEF[S.armed].name}`);
  else if (S.tab === 'edit' && S.tool === 'wall') hint('Drag to draw walls · two fingers to pan');
  else if (S.tab === 'edit' && S.tool === 'erase') hint('Drag to erase walls · two fingers to pan');
  else if (S.sel.size === 1) {
    const it = S.board.items[[...S.sel][0]];
    hint(it ? `${DEF[it.t].name} — drag to move` : '');
  } else hint('');
}

// ------------------------------------------------------------------ canvas input
const pointers = new Map();
let gesture = null; // { kind, ... }
const tileAt = (e) => {
  const r = cv.getBoundingClientRect();
  const [wx, wy] = S.view.toWorld(e.clientX - r.left, e.clientY - r.top);
  return { wx, wy, tx: Math.floor(wx), ty: Math.floor(wy), sx: e.clientX - r.left, sy: e.clientY - r.top };
};
const footprintOrigin = (t, wx, wy) => { const s = DEF[t].size; return [Math.round(wx - s / 2), Math.round(wy - s / 2)]; };

cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    // Second finger: cancel whatever the first was doing and pinch instead.
    if (gesture?.kind === 'paint' && gesture.prev) commit(gesture.changed ? gesture.prev : null);
    S.ghost = null;
    const [a, b] = [...pointers.values()];
    gesture = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    return;
  }
  const p = tileAt(e);
  const editing = S.tab === 'edit';
  if (S.armed) {
    const [x, y] = footprintOrigin(S.armed, p.wx, p.wy);
    S.ghost = { t: S.armed, x, y, ok: S.board.canPlace(DEF[S.armed].size, x, y) };
    gesture = { kind: 'place' };
  } else if (editing && (S.tool === 'wall' || S.tool === 'erase')) {
    gesture = { kind: 'paint', prev: snapshot(), changed: false, last: null };
    paint(p, gesture);
  } else {
    const hit = S.board.itemAt(p.tx, p.ty);
    if (hit >= 0 && S.sel.has(hit)) {
      const it = S.board.items[hit];
      gesture = { kind: 'drag', id: hit, dx: p.wx - it.x, dy: p.wy - it.y, moved: false, sx: p.sx, sy: p.sy };
    } else gesture = { kind: 'pan', sx: p.sx, sy: p.sy, moved: false, hit };
  }
  requestDraw();
});

cv.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const old = pointers.get(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!gesture) return;
  if (gesture.kind === 'pinch' && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const r = cv.getBoundingClientRect();
    S.view.ox += mx - gesture.mx; S.view.oy += my - gesture.my;
    if (gesture.d > 0) S.view.zoomAt(mx - r.left, my - r.top, d / gesture.d);
    gesture.d = d; gesture.mx = mx; gesture.my = my;
    requestDraw();
    return;
  }
  const p = tileAt(e);
  if (gesture.kind === 'pan') {
    if (!gesture.moved && Math.hypot(p.sx - gesture.sx, p.sy - gesture.sy) < 6) return;
    gesture.moved = true;
    S.view.ox += e.clientX - old.x; S.view.oy += e.clientY - old.y;
  } else if (gesture.kind === 'drag') {
    if (!gesture.moved && Math.hypot(p.sx - gesture.sx, p.sy - gesture.sy) < 5) return;
    gesture.moved = true;
    const it = S.board.items[gesture.id];
    const x = Math.round(p.wx - gesture.dx), y = Math.round(p.wy - gesture.dy);
    S.ghost = { t: it.t, x, y, ok: S.board.canPlace(DEF[it.t].size, x, y, gesture.id) };
  } else if (gesture.kind === 'place') {
    const [x, y] = footprintOrigin(S.armed, p.wx, p.wy);
    S.ghost = { t: S.armed, x, y, ok: S.board.canPlace(DEF[S.armed].size, x, y) };
  } else if (gesture.kind === 'paint') paint(p, gesture);
  requestDraw();
});

function paint(p, g) {
  // Fill in between samples so fast drags leave no holes.
  const from = g.last || p, steps = Math.max(1, Math.ceil(Math.hypot(p.wx - from.wx, p.wy - from.wy) * 2));
  for (let i = 0; i <= steps; i++) {
    const x = Math.floor(from.wx + ((p.wx - from.wx) * i) / steps), y = Math.floor(from.wy + ((p.wy - from.wy) * i) / steps);
    if (S.tool === 'wall') {
      if (S.board.wallCount >= WALL_BUDGET) { if (!g.warned) { toast(`All ${WALL_BUDGET} walls are used.`); g.warned = true; } break; }
      if (S.board.setWall(x, y, true)) g.changed = true;
    } else if (S.board.setWall(x, y, false)) g.changed = true;
  }
  g.last = p;
  S.layout = S.board.toLayout();
}

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  const g = gesture;
  if (!g) return;
  if (g.kind === 'pinch') { if (pointers.size < 2) gesture = pointers.size ? { kind: 'none' } : null; return; }
  gesture = null;
  if (e.type === 'pointercancel') { S.ghost = null; if (g.kind === 'paint') commit(g.changed ? g.prev : null); requestDraw(); return; }
  if (g.kind === 'place') {
    const gh = S.ghost; S.ghost = null;
    if (gh?.ok) {
      const prev = snapshot();
      const id = S.board.add(gh.t, gh.x, gh.y);
      const left = DEF[gh.t].count - (S.board.counts()[gh.t] || 0);
      if (left <= 0) S.armed = null;
      S.sel = new Set(S.armed ? [] : [id]);
      commit(prev);
    } else if (gh) toast('That spot is blocked.');
  } else if (g.kind === 'drag') {
    const gh = S.ghost; S.ghost = null;
    if (g.moved && gh?.ok) { const prev = snapshot(); S.board.move(g.id, gh.x, gh.y); commit(prev); }
    else if (g.moved && gh) toast('That spot is blocked.');
  } else if (g.kind === 'pan' && !g.moved) {
    S.sel = new Set(g.hit >= 0 ? [g.hit] : []);
    if (S.tab === 'edit') renderTab();
  } else if (g.kind === 'paint') commit(g.changed ? g.prev : null);
  syncHint();
  requestDraw();
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = cv.getBoundingClientRect();
  S.view.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
  requestDraw();
}, { passive: false });

// ------------------------------------------------------------------ chips and top bar
$('#chips').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.view) {
    S.view.iso = b.dataset.view === 'iso';
    S.view.fit(W, Hh, 4, topInset());
    persist();
    if (S.tab === 'an') renderTab();
  } else if (b.dataset.ov) {
    const k = b.dataset.ov;
    if (k === 'g' || k === 'a') S.ov.heat = S.ov.heat === k ? null : k;
    else S.ov[k] = !S.ov[k];
  } else if (b.id === 'fit') S.view.fit(W, Hh, 4, topInset());
  syncChips();
  requestDraw();
});
function syncChips() {
  for (const b of $('#chips').querySelectorAll('button')) {
    if (b.dataset.view) b.classList.toggle('on', (b.dataset.view === 'iso') === S.view.iso);
    if (b.dataset.ov) b.classList.toggle('on', b.dataset.ov === 'g' || b.dataset.ov === 'a' ? S.ov.heat === b.dataset.ov : !!S.ov[b.dataset.ov]);
  }
}
$('#undo').onclick = () => undo(-1);
$('#redo').onclick = () => undo(1);
$('#name').addEventListener('change', (e) => { S.board.name = e.target.value.trim() || 'Untitled'; S.layout = S.board.toLayout(); persist(); });
$('#save').onclick = () => saveCurrent();
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  S.tab = b.dataset.tab;
  if (S.tab !== 'edit') { S.armed = null; S.ghost = null; }
  for (const x of $('#tabs').children) x.classList.toggle('on', x === b);
  renderTab(); syncHint(); requestDraw();
});

// ------------------------------------------------------------------ generation (worker pool)
let workers = [], jobSeq = 0;
const jobs = new Map(); // id -> { resolve, onProgress }
function pool() {
  if (workers.length) return workers;
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  for (let i = 0; i < n; i++) {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    w.busy = false;
    w.onmessage = (e) => {
      const m = e.data, j = jobs.get(m.id);
      if (!j) return;
      if (m.type === 'progress') { j.onProgress?.(m.p, m.score); return; }
      jobs.delete(m.id); w.busy = false;
      j.resolve(m.type === 'done' ? m : null);
      pump();
    };
    w.onerror = () => { w.busy = false; pump(); };
    workers.push(w);
  }
  return workers;
}
const queue = [];
function pump() {
  for (const w of pool()) {
    if (w.busy || !queue.length) continue;
    const job = queue.shift();
    w.busy = true;
    w.postMessage(job);
  }
}
function runJob(msg, onProgress) {
  return new Promise((resolve) => {
    const id = ++jobSeq;
    jobs.set(id, { resolve, onProgress });
    queue.push({ ...msg, id });
    pump();
  });
}

async function generate() {
  const G = S.gen;
  if (G.running || !G.styles.size) return;
  G.running = true; G.done = 0; G.total = G.count;
  const styles = [...G.styles];
  const base = (Math.random() * 1e9) | 0;
  const batch = [];
  for (let i = 0; i < G.count; i++) {
    const slot = { pending: true, p: 0, style: styles[i % styles.length] };
    batch.push(slot);
    runJob({ type: 'gen', seed: base + i * 7919, style: slot.style, opts: { iters: G.effort, corners: G.corners ? 4 : 0 } }, (p) => { slot.p = p; tickGen(); })
      .then((res) => {
        G.done++;
        if (res) Object.assign(slot, { pending: false, layout: res.layout, sum: res.summary });
        else slot.failed = true;
        if (G.done === G.total) {
          G.running = false;
          const ok = batch.filter((s) => !s.pending && !s.failed);
          S.results = ok.concat(S.results.filter((r) => !batch.includes(r))).sort((a, b) => b.sum.score - a.sum.score).slice(0, 24);
        }
        if (S.tab === 'gen') renderTab();
      });
  }
  S.results = batch.concat(S.results);
  renderTab();
}
let genTick = 0;
function tickGen() {
  if (genTick || S.tab !== 'gen') return;
  genTick = setTimeout(() => {
    genTick = 0;
    for (const el of document.querySelectorAll('[data-pend]')) {
      const s = S.results[+el.dataset.pend];
      if (s?.pending) el.style.width = `${Math.round(s.p * 100)}%`;
    }
  }, 200);
}

async function refineCurrent(iters) {
  if (S.refining || !S.layout.items.length) return;
  S.refining = true; renderTab();
  const before = S.analysis?.score ?? 0;
  const res = await runJob({ type: 'refine', layout: S.layout, seed: (Math.random() * 1e9) | 0, iters }, (p) => {
    const el = $('#refbar'); if (el) el.style.width = `${Math.round(p * 100)}%`;
  });
  S.refining = false;
  if (res && res.summary.score > before + 0.05) {
    res.layout.name = S.board.name;
    setLayout(res.layout, { resetBuild: false });
    toast(`Improved by ${(res.summary.score - before).toFixed(1)} points. Undo restores the old version.`);
  } else { toast('No better arrangement found this time.'); renderTab(); }
}

// ------------------------------------------------------------------ tabs
function renderTab() {
  const el = $('#body');
  const keep = el.scrollTop;
  ({ gen: tabGen, edit: tabEdit, an: tabAnalyze, sim: tabSim, build: tabBuild, saved: tabSaved })[S.tab](el);
  el.scrollTop = keep;
}

function tabGen(el) {
  const G = S.gen;
  el.innerHTML = `
    <div class="row"><span class="lbl">Styles</span>${STYLES.map((s) => `<button class="tog ${G.styles.has(s.id) ? 'on' : ''}" data-style="${s.id}" title="${esc(s.desc)}">${esc(s.name)}</button>`).join('')}</div>
    <div class="row"><span class="lbl">Bases</span><span class="seg">${[3, 6, 9].map((n) => `<button data-count="${n}" class="${G.count === n ? 'on' : ''}">${n}</button>`).join('')}</span>
      <span class="lbl" style="min-width:0;margin-left:6px">Effort</span><span class="seg">${[[250, 'Quick'], [600, 'Standard'], [1500, 'Deep']].map(([n, l]) => `<button data-effort="${n}" class="${G.effort === n ? 'on' : ''}">${l}</button>`).join('')}</span></div>
    <div class="row"><button class="tog ${G.corners ? 'on' : ''}" data-corners="1">Corner buildings</button>
      <button class="btn pri" id="go" ${G.running || !G.styles.size ? 'disabled' : ''}>${G.running ? `Generating ${G.done}/${G.total}…` : 'Generate'}</button></div>
    <p class="note">Each base uses the full TH19 inventory and all ${WALL_BUDGET} walls, then is tuned against the pressure test. Tap a result to open it; Undo brings the previous base back.</p>
    <div class="cards" id="cards"></div>
    ${S.results.length ? '' : `<p class="note">${STYLES.map((s) => `<b>${esc(s.name)}</b> — ${esc(s.desc)}`).join('<br>')}</p>`}`;
  const cards = $('#cards', el);
  S.results.forEach((r, i) => {
    const c = document.createElement('button');
    if (r.pending) {
      c.className = 'card pending';
      c.innerHTML = `<span>${esc(STYLES.find((s) => s.id === r.style)?.name || '')}…</span><div class="bar"><i data-pend="${i}" style="width:${Math.round(r.p * 100)}%"></i></div>`;
    } else if (r.failed) { return; } else {
      c.className = 'card' + (r.layout.name === S.board.name ? ' cur' : '');
      const cvs = document.createElement('canvas');
      c.appendChild(cvs);
      thumbnail(cvs, r.layout, 150, S.view.iso);
      c.insertAdjacentHTML('beforeend', `<div class="t"><span>${esc(r.layout.name)}</span><b class="sc ${scoreClass(r.sum.score)}">${r.sum.score.toFixed(0)}</b></div>
        <div class="s">≈${r.sum.trophies.toFixed(0)} of 40 trophies lost</div>
        <div class="s">${r.sum.arch.map((a) => `${a.short} ${a.tr.toFixed(0)}`).join(' · ')}</div>`);
      c.onclick = () => { setLayout(cloneLayout(r.layout)); toast(`Opened ${r.layout.name}`); };
    }
    cards.appendChild(c);
  });
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.style) { G.styles.has(b.dataset.style) ? G.styles.delete(b.dataset.style) : G.styles.add(b.dataset.style); renderTab(); }
    else if (b.dataset.count) { G.count = +b.dataset.count; renderTab(); }
    else if (b.dataset.effort) { G.effort = +b.dataset.effort; renderTab(); }
    else if (b.dataset.corners) { G.corners = !G.corners; renderTab(); }
    else if (b.id === 'go') generate();
  };
}

function swatch(d) {
  const [fill] = colorOf(d);
  return `<i style="background:${fill}">${esc(d.ab)}</i>`;
}

function tabEdit(el) {
  const inv = inventoryStatus(S.layout);
  const selId = S.sel.size === 1 ? [...S.sel][0] : -1;
  const it = selId >= 0 ? S.board.items[selId] : null;
  const d = it && DEF[it.t];
  const f = d?.def || null;
  el.innerHTML = `
    <div class="row"><span class="seg">${[['move', 'Move'], ['wall', 'Draw walls'], ['erase', 'Erase walls']].map(([k, l]) => `<button data-tool="${k}" class="${S.tool === k && !S.armed ? 'on' : ''}">${l}</button>`).join('')}</span>
      <span class="note" style="margin:0">Walls ${inv.walls}/${WALL_BUDGET}</span></div>
    <div class="row">${d
      ? `<span class="pc">${swatch(d)}${esc(d.name)}</span>
         ${f ? `<span class="note" style="margin:0">${f.tg === 'ga' ? 'air + ground' : f.tg === 'a' ? 'air' : 'ground'} · range ${f.min ? f.min + '–' : ''}${f.max}</span>` : d.trap ? `<span class="note" style="margin:0">trigger ${d.trap.r}</span>` : ''}
         ${f?.facings ? '<button class="btn sm" data-act="rot">Turn</button>' : ''}
         <button class="btn sm danger" data-act="del">Remove</button>`
      : '<span class="note" style="margin:0">Tap a building to select it, then drag it to move.</span>'}</div>
    <div class="h">Not placed (${inv.missing.reduce((s, m) => s + m.n, 0)})</div>
    <div class="pal">${inv.missing.length ? inv.missing.map((m) => { const dd = DEF[m.id]; return `<button class="pc ${S.armed === m.id ? 'on' : ''}" data-arm="${m.id}">${swatch(dd)}${esc(dd.name)} <b>×${m.n}</b></button>`; }).join('') : '<span class="note" style="margin:0">Everything is on the map. Remove a building to place it somewhere else.</span>'}</div>
    <div class="h">Whole base</div>
    <div class="row"><button class="btn sm" data-act="rot90">Rotate 90°</button><button class="btn sm" data-act="mirror">Mirror</button>
      <button class="btn sm danger" data-act="clrwalls">Clear walls</button><button class="btn sm danger" data-act="clrall">Clear all</button></div>
    <div class="legend">${FAMILY_LABELS.map(([k, l]) => `<span><i style="background:${familyColor(k)}"></i>${l}</span>`).join('')}</div>`;
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tool) { S.tool = b.dataset.tool; S.armed = null; renderTab(); syncHint(); }
    else if (b.dataset.arm) { S.armed = S.armed === b.dataset.arm ? null : b.dataset.arm; S.sel = new Set(); renderTab(); syncHint(); requestDraw(); }
    else if (b.dataset.act) editAction(b.dataset.act, selId);
  };
}

function editAction(act, selId) {
  const prev = snapshot();
  if (act === 'del' && selId >= 0) { S.board.remove(selId); S.sel = new Set(); S.board = new Board(S.board.toLayout()); }
  else if (act === 'rot' && selId >= 0) { const it = S.board.items[selId]; const q = 8 / DEF[it.t].def.facings; it.r = ((it.r | 0) + q) % 8; }
  else if (act === 'clrwalls') { const l = S.board.toLayout(); l.walls = []; S.board = new Board(l); }
  else if (act === 'clrall') { S.board = new Board(emptyLayout(S.board.name)); S.sel = new Set(); }
  else if (act === 'rot90' || act === 'mirror') { S.board = new Board(transformLayout(S.board.toLayout(), act)); S.sel = new Set(); }
  else return;
  commit(prev);
  syncHint();
}

// Rotate a quarter turn clockwise or mirror left-right, keeping facings consistent.
function transformLayout(l, kind) {
  const out = { ...l, items: [], walls: [] };
  for (const it of l.items) {
    const s = DEF[it.t].size, r = it.r | 0;
    const n = kind === 'rot90' ? { t: it.t, x: N - it.y - s, y: it.x, r: (r + 2) % 8 } : { t: it.t, x: N - it.x - s, y: it.y, r: (12 - r) % 8 };
    if (!DEF[it.t].def?.facings) delete n.r;
    out.items.push(n);
  }
  for (const k of l.walls) {
    const x = k % N, y = (k / N) | 0;
    out.walls.push(kind === 'rot90' ? x * N + (N - 1 - y) : y * N + (N - 1 - x));
  }
  return out;
}

const METRICS = [
  ['sim', 'Pressure test', 'How few trophies simulated attacks take'],
  ['depth', 'Depth', 'Key defences far from drop points and out of Thrower reach'],
  ['spell', 'Spacing', 'Little value under one Freeze, same defences apart, no Giant Arrow line'],
  ['th', 'Town Hall', 'Distance from a drop point, wall layers and cover'],
  ['comp', 'Compartments', 'Defences walled in, small rooms, walls doing work'],
  ['coverG', 'Ground cover', 'Ground damage over the least-protected buildings'],
  ['coverA', 'Air cover', 'Air damage over the least-protected buildings'],
  ['traps', 'Traps', 'How often traps sit on simulated attack paths'],
  ['deploy', 'No drop gaps', 'No open 3×3 pockets inside the base'],
];

function tabAnalyze(el) {
  const an = S.analysis;
  if (!an) { el.innerHTML = '<p class="note">Generate or build a base to see its analysis.</p>'; el.onclick = null; return; }
  const sim = an.metrics.sim;
  const fmtText = (t) => esc(t).replace(/\{side:([\d.]+)\}/g, (_, a) => sideName(+a, S.view.iso));
  el.innerHTML = `
    <div class="big"><b class="sc ${scoreClass(an.score)}">${an.score.toFixed(1)}</b><span class="note" style="margin:0">Pressure test gives up about <b>${sim.trophies.toFixed(0)} of 40</b> trophies per defence, with ${Math.round(sim.triples * 100)}% three-stars.</span></div>
    ${METRICS.map(([k, l, tip]) => `<div class="metric" title="${esc(tip)}"><span>${l}</span><div class="bar"><i style="width:${an.parts[k].toFixed(0)}%"></i></div><span>${an.parts[k].toFixed(0)}</span></div>`).join('')}
    <div class="row" style="margin-top:8px"><button class="btn pri" data-ref="800" ${S.refining ? 'disabled' : ''}>${S.refining ? 'Improving…' : 'Improve this base'}</button>
      <button class="btn" data-ref="2500" ${S.refining ? 'disabled' : ''}>Deep</button>
      <div class="bar" style="flex:1;min-width:60px"><i id="refbar"></i></div></div>
    <div class="h">Pressure test — tap a row to draw its strongest attack path</div>
    <table class="pt"><tr><th>Army</th><th>Avg</th><th>Trophies</th><th>Best side for attacker</th></tr>
    ${sim.perArch.map((p) => `<tr data-arch="${p.id}" class="${S.pathArch === p.id ? 'on' : ''}"><td>${esc(p.name)} <small>${esc(p.eg)} · ${Math.round(p.share * 100)}% of attacks</small></td>
      <td>${p.avgStars.toFixed(1)}★ ${p.avgPct.toFixed(0)}%</td><td>${p.avgTr.toFixed(0)}</td><td>${sideName(p.worst.ang, S.view.iso)}<small>${p.worst.stars}★ ${p.worst.pct.toFixed(0)}% · ${p.worst.tr.toFixed(0)}</small></td></tr>`).join('')}</table>
    <div class="h">Findings — tap to highlight</div>
    ${an.insights.map((x, i) => `<button class="ins ${S.insightOn === i ? 'on' : ''}" data-ins="${i}"><span class="dot ${x.sev}"></span><span>${fmtText(x.text)}</span></button>`).join('')}
    <details><summary>How to read this</summary><ul>
      <li>The pressure test is a simplified model, not the game. One abstract army enters from 24 directions for each of four army types and fights towards the nearest targets. Use it to compare bases with each other; real results will differ.</li>
      <li>Trophies follow Ranked Battles rules: 40 for three stars, 16 plus 1 per 3% for two stars, at most 15 while the Town Hall stands.</li>
      <li>The overall score is a weighted mix: ${METRICS.map(([k, l]) => `${l} ${Math.round(WEIGHTS[k] * 100)}%`).join(', ')}.</li>
    </ul></details>
    <details><summary>About the TH19 data</summary><ul>${DATA_NOTES.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></details>`;
  el.onclick = (e) => {
    const row = e.target.closest('[data-arch]');
    if (row) { S.pathArch = S.pathArch === row.dataset.arch ? null : row.dataset.arch; renderTab(); requestDraw(); return; }
    const ins = e.target.closest('[data-ins]');
    if (ins) {
      const i = +ins.dataset.ins;
      S.insightOn = S.insightOn === i ? -1 : i;
      S.highlight = new Set(S.insightOn >= 0 ? an.insights[i].items : []);
      renderTab(); requestDraw(); return;
    }
    const ref = e.target.closest('[data-ref]');
    if (ref) refineCurrent(+ref.dataset.ref);
  };
}

// ------------------------------------------------------------------ simulator tab
const SIDES = [['auto', 'Strongest side'], ['0', 'Right'], ['1.5708', 'Bottom'], ['3.1416', 'Left'], ['4.7124', 'Top'],
  ['0.7854', 'Bottom right'], ['2.3562', 'Bottom left'], ['3.927', 'Top left'], ['5.4978', 'Top right']];
const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let simRaf = 0, simLast = 0;
function simLoop(now) {
  simRaf = 0;
  const M = S.sim, R = M.result;
  if (!M.playing || !R?.replay || S.tab !== 'sim') { M.playing = false; return; }
  const len = replayLength(R.replay);
  M.t = Math.min(len, M.t + ((now - simLast) / 1000) * M.speed);
  simLast = now;
  if (M.t >= len) M.playing = false;
  syncSimClock();
  requestDraw();
  if (M.playing) simRaf = requestAnimationFrame(simLoop);
  else renderTab();
}
function simPlay(on) {
  const M = S.sim;
  M.playing = on;
  if (on) {
    if (M.result?.replay && M.t >= replayLength(M.result.replay) - 0.05) M.t = 0;
    simLast = performance.now();
    if (!simRaf) simRaf = requestAnimationFrame(simLoop);
  }
}
function syncSimClock() {
  const M = S.sim, R = M.result;
  const sl = $('#simt'), lab = $('#simclock');
  if (!R?.replay || !sl) return;
  sl.value = M.t;
  const fr = R.replay.frames[Math.min(R.replay.frames.length - 1, Math.round(M.t / 0.2))];
  if (lab && fr) lab.textContent = `${fmtTime(M.t)}  ${'★'.repeat(fr.stars)}${'☆'.repeat(3 - fr.stars)}  ${fr.pct}%`;
}
async function runSim() {
  const M = S.sim;
  if (M.busy) return;
  M.busy = true; M.playing = false; M.progress = 0; renderTab();
  const layout = S.board.toLayout();
  // with the side on Auto the attacker plans for the base first, which is most of the wait
  const res = await runJob({ type: 'sim', layout, o: { army: M.army, angle: M.side === 'auto' ? undefined : +M.side, cfg: M.cfg, record: true, seed: 1 + Math.floor(Math.random() * 1e6) } }, (p) => { M.progress = p; const b = $('#simbar'); if (b) b.style.width = `${Math.round(p * 100)}%`; });
  M.busy = false;
  if (!res) { toast('The simulation failed'); renderTab(); return; }
  M.result = { ...res.result, layout };
  M.t = 0;
  renderTab(); requestDraw();
  simPlay(true);
}
async function runStress(n) {
  const M = S.sim;
  if (M.busy) return;
  M.busy = true; M.progress = 0; renderTab();
  const layout = S.board.toLayout();
  const t0 = performance.now();
  // one job per army, the heaviest first, so the planning of several armies runs side by side
  const cost = (a) => scoutCost(a) + n;
  const order = [...ARMY_LIST].sort((x, y) => cost(y) - cost(x));
  const total = order.reduce((t, a) => t + cost(a), 0);
  const done = new Map();
  const bar = () => {
    let d = 0;
    for (const a of order) d += (done.get(a.id) || 0) * cost(a);
    M.progress = d / total;
    const b = $('#simbar');
    if (b) b.style.width = `${Math.round(M.progress * 100)}%`;
  };
  const parts = await Promise.all(order.map((a) => runJob({ type: 'stress', layout, o: { cfg: M.cfg, perArmy: n, armies: [a.id] } }, (p) => { done.set(a.id, p); bar(); })
    .then((res) => { done.set(a.id, 1); bar(); return res; })));
  M.busy = false;
  if (parts.some((p) => !p)) { toast('The stress test failed'); renderTab(); return; }
  const rows = ARMY_LIST.map((a) => parts[order.indexOf(a)].result.rows[0]);
  const w = rows.reduce((t, r) => t + r.share, 0) || 1;
  M.stress = { n: parts.reduce((t, p) => t + p.result.n, 0), ms: performance.now() - t0, overall: { trophies: rows.reduce((t, r) => t + r.trophies * r.share, 0) / w }, rows };
  renderTab();
}
async function replayWorst(row) {
  const M = S.sim;
  if (M.busy || !row.worst) return;
  M.busy = true; renderTab();
  const layout = S.board.toLayout();
  const res = await runJob({ type: 'sim', layout, o: { army: row.id, angle: row.worst.angle, v: row.worst.v, seed: row.worst.seed, cfg: M.cfg, record: true } });
  M.busy = false;
  if (!res) { renderTab(); return; }
  M.army = row.id;
  M.result = { ...res.result, layout };
  M.t = 0;
  renderTab(); requestDraw();
  simPlay(true);
}
function tabSim(el) {
  const M = S.sim, R = M.result, T = M.stress;
  const inv = inventoryStatus(S.layout);
  if (!S.layout.items.some((it) => it.t === 'th')) { el.innerHTML = '<p class="note">Generate or build a base first. The simulator needs at least a Town Hall.</p>'; el.onclick = el.onchange = el.oninput = null; return; }
  const sel = (key, opts, cur) => `<select data-cfg="${key}">${opts.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const len = R?.replay ? replayLength(R.replay) : 0;
  el.innerHTML = `
    <div class="row"><span class="lbl">Army</span><select id="simarmy">${ARMY_LIST.map((a) => `<option value="${a.id}" ${M.army === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
      <select id="simside">${SIDES.map(([v, l]) => `<option value="${v}" ${M.side === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="row"><button class="btn pri" id="simrun" ${M.busy ? 'disabled' : ''}>${M.busy ? 'Running…' : 'Run one attack'}</button>
      <button class="btn" data-stress="8" ${M.busy ? 'disabled' : ''}>Stress test</button><button class="btn" data-stress="24" ${M.busy ? 'disabled' : ''}>Long</button>
      <div class="bar" style="flex:1;min-width:50px"><i id="simbar" style="width:${Math.round(M.progress * 100)}%"></i></div></div>
    ${inv.missing?.length ? `<p class="note">This base is missing ${inv.missing.length} building types; results are for the base as drawn.</p>` : ''}
    ${R ? `<div class="h">Replay — ${esc(ARMY_LIST.find((a) => a.id === R.army)?.name || R.army)} from the ${sideName(R.angle, S.view.iso)}</div>
      <div class="big"><b>${'★'.repeat(R.stars)}${'☆'.repeat(3 - R.stars)}</b><span class="note" style="margin:0"><b>${R.pct}%</b> in ${fmtTime(R.time)} · costs you <b>${R.trophies}</b> of 40 trophies · ${R.end}</span></div>
      <div class="row"><button class="btn sm" id="simplay">${M.playing ? 'Pause' : 'Play'}</button>
        ${[1, 4, 12].map((v) => `<button class="tog ${M.speed === v ? 'on' : ''}" data-speed="${v}">${v}×</button>`).join('')}
        <span id="simclock" class="note" style="margin:0;min-width:104px"></span></div>
      <input id="simt" type="range" min="0" max="${len}" step="0.2" value="${M.t}" style="width:100%">
      <div class="legend">${replayLegend(R.replay).filter((k) => !k.side).map((k) => `<span><i style="background:${k.color}"></i>${esc(k.name)}</span>`).join('')}<span><i style="background:#ff5a4d"></i>Defenders</span></div>` : ''}
    ${T ? `<div class="h">Stress test — ${T.n} battles, planning included, ${(T.ms / 1000).toFixed(1)} s</div>
      <div class="big"><b class="sc ${T.overall.trophies <= 22 ? 'g' : T.overall.trophies <= 28 ? 'w' : 'b'}">${T.overall.trophies.toFixed(1)}</b><span class="note" style="margin:0">trophies lost per defence, weighted by how often each army is used. Legend average is about 28.</span></div>
      <table class="pt"><tr><th>Army</th><th>Avg</th><th>3★</th><th>Trophies</th><th>Legend real</th></tr>
      ${T.rows.map((r, i) => `<tr data-worst="${i}"><td>${esc(r.name)}<small>${Math.round(r.share * 100)}% of attacks · tap for the worst hit</small></td>
        <td>${r.stars.toFixed(2)}★ ${r.pct.toFixed(0)}%</td><td>${Math.round(r.three * 100)}%</td><td>${r.trophies.toFixed(1)}</td>
        <td>${r.legend.stars.toFixed(2)}★ ${r.legend.pct.toFixed(0)}%<small>${Math.round(r.legend.three * 100)}% 3★</small></td></tr>`).join('')}</table>` : ''}
    <div class="h">Your defensive settings</div>
    <div class="cfg">${CFG_CHOICES.map((c) => `<label><span>${esc(c.label)}</span>${sel(c.key, c.options, M.cfg[c.key])}</label>`).join('')}</div>
    <details><summary>How to read this</summary><ul>
      <li>Every troop, hero, defence, trap and spell is simulated individually in tenth-of-a-second steps using the game's own stat tables and your exported levels.</li>
      <li>The six armies are the most used in Legend League and make up about ${Math.round(ARMY_LIST.reduce((t, a) => t + a.share, 0) * 100)}% of attacks there. In a stress test each army first plans for your base as a player scouting it would: it rehearses all eight sides, then for most armies dozens of variations of the plan on the two best sides (where the Queen goes in, how wide the troops are placed, when the heroes and spells follow), and the leaders several times more. Then it attacks 8 times (24 on Long) with the plans that rehearsed best.</li>
      <li>The attacker follows a scripted plan for that army. Each army follows the order real Legend attackers use: value first, funnel second, main army third. Two numbers per army, how reliably it picks its best plan and how precisely it carries it out, are fitted so that results on test bases match Legend League averages. Nothing else is adjusted: troops and defences use the game's numbers. Read differences between bases, not single results.</li>
      <li>Still approximate: defending troops walk in straight lines, and several newer abilities use the wiki's description where the game data is silent. See the README for the list.</li>
    </ul></details>`;
  syncSimClock();
  el.onclick = (e) => {
    if (e.target.closest('#simrun')) { runSim(); return; }
    const st = e.target.closest('[data-stress]');
    if (st) { runStress(+st.dataset.stress); return; }
    if (e.target.closest('#simplay')) { simPlay(!M.playing); renderTab(); return; }
    const sp = e.target.closest('[data-speed]');
    if (sp) { M.speed = +sp.dataset.speed; renderTab(); return; }
    const w = e.target.closest('[data-worst]');
    if (w && T) replayWorst(T.rows[+w.dataset.worst]);
  };
  el.onchange = (e) => {
    if (e.target.id === 'simarmy') M.army = e.target.value;
    else if (e.target.id === 'simside') M.side = e.target.value;
    else if (e.target.dataset.cfg) { M.cfg[e.target.dataset.cfg] = e.target.value; persist(); }
  };
  el.oninput = (e) => {
    if (e.target.id === 'simt') { M.playing = false; M.t = +e.target.value; syncSimClock(); requestDraw(); }
  };
}

// Order that suits rebuilding by hand: walls and Town Hall first, then inside-out.
function buildSteps() {
  const have = inventoryStatus(S.layout).have;
  const order = { core: 0, hero: 2, defense: 1, resource: 3, army: 4, trap: 5 };
  const steps = [{ key: 'walls', name: 'Walls', n: S.layout.walls.length }];
  DEFS.filter((d) => have[d.id]).sort((a, b) => (a.id === 'th' ? -1 : b.id === 'th' ? 1 : order[a.cat] - order[b.cat] || (a.ring ?? 1) - (b.ring ?? 1)))
    .forEach((d) => steps.push({ key: d.id, name: d.name, n: have[d.id], d }));
  return steps.filter((s) => s.n > 0);
}
function tabBuild(el) {
  const steps = buildSteps(), B = S.build;
  if (!steps.length) { el.innerHTML = '<p class="note">Nothing to build yet.</p>'; el.onclick = null; return; }
  const done = steps.filter((s) => B.done.has(s.key)).length;
  el.innerHTML = `
    <p class="note">Copy the base into the game one building type at a time. The current step is lit, finished steps stay solid and the rest are faded. Switch to <b>Game</b> view to match the in-game angle.</p>
    <div class="row"><button class="btn pri" data-b="next">${B.current ? 'Done, next' : 'Start'}</button><button class="btn" data-b="reset">Reset</button>
      <span class="note" style="margin:0">${done}/${steps.length} steps</span><div class="bar" style="flex:1;min-width:50px"><i style="width:${(100 * done) / steps.length}%"></i></div></div>
    ${steps.map((s) => `<button class="step ${B.current === s.key ? 'on' : ''} ${B.done.has(s.key) ? 'done' : ''}" data-step="${s.key}">
      ${s.d ? `<span class="pc" style="border:0;padding:0;background:none">${swatch(s.d)}</span>` : '<span class="sw" style="background:#b9b3a2"></span>'}
      <span class="nm">${esc(s.name)}</span><span class="note" style="margin:0">×${s.n}</span><span class="ck" data-ck="${s.key}">${B.done.has(s.key) ? '✓' : ''}</span></button>`).join('')}`;
  el.onclick = (e) => {
    const ck = e.target.closest('[data-ck]');
    if (ck) { B.done.has(ck.dataset.ck) ? B.done.delete(ck.dataset.ck) : B.done.add(ck.dataset.ck); }
    else {
      const st = e.target.closest('[data-step]'), b = e.target.closest('[data-b]');
      if (st) B.current = B.current === st.dataset.step ? null : st.dataset.step;
      else if (b?.dataset.b === 'reset') { B.done = new Set(); B.current = null; }
      else if (b?.dataset.b === 'next') {
        if (B.current) B.done.add(B.current);
        B.current = steps.find((s) => !B.done.has(s.key))?.key || null;
        if (!B.current) toast('All steps done.');
      } else return;
    }
    persist(); renderTab(); requestDraw();
  };
}

function saveCurrent() {
  if (!S.layout.items.length && !S.layout.walls.length) { toast('Nothing to save yet.'); return; }
  const name = S.board.name;
  const entry = { id: Date.now().toString(36), name, code: encodeLayout(S.layout), score: S.analysis?.score ?? null, ts: Date.now() };
  const i = S.saved.findIndex((s) => s.name === name);
  if (i >= 0) S.saved[i] = entry; else S.saved.unshift(entry);
  persist();
  toast(i >= 0 ? `Updated “${name}”` : `Saved “${name}”`);
  if (S.tab === 'saved') renderTab();
}
function tabSaved(el) {
  el.innerHTML = `
    <div class="row"><button class="btn pri" data-s="save">Save current</button><button class="btn" data-s="link">Copy code</button>
      <button class="btn" data-s="png">Picture</button><button class="btn" data-s="json">Copy JSON</button></div>
    <div id="list"></div>
    ${S.saved.length ? '' : '<p class="note">Saved bases are kept on this device only. Copy the code of a base to keep it somewhere safe or move it to another device.</p>'}
    <div class="h">Import</div>
    <textarea class="io" id="io" placeholder="Paste a share link, code or JSON"></textarea>
    <div class="row" style="margin-top:6px"><button class="btn" data-s="import">Import</button></div>`;
  const list = $('#list', el);
  S.saved.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'saved';
    const c = document.createElement('canvas');
    row.appendChild(c);
    try { thumbnail(c, decodeLayout(s.code), 54, S.view.iso); } catch { /* unreadable entry: leave blank */ }
    row.insertAdjacentHTML('beforeend', `<div class="m"><b>${esc(s.name)}</b><span>${s.score != null ? `Score ${s.score.toFixed(0)} · ` : ''}${new Date(s.ts).toLocaleDateString()}</span></div>
      <button class="btn sm" data-load="${i}">Open</button><button class="btn sm danger" data-del="${i}">Delete</button>`);
    list.appendChild(row);
  });
  el.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.load) { try { setLayout(decodeLayout(S.saved[+b.dataset.load].code)); toast('Opened.'); } catch { toast('That saved base could not be read.'); } }
    else if (b.dataset.del) {
      if (b.dataset.armed) { S.saved.splice(+b.dataset.del, 1); persist(); renderTab(); }
      else { b.dataset.armed = '1'; b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete'; } }, 2500); }
    } else if (b.dataset.s === 'save') saveCurrent();
    else if (b.dataset.s === 'link') {
      copyOut(encodeLayout(S.layout), 'Base code copied.');
    } else if (b.dataset.s === 'json') copyOut(JSON.stringify(S.layout), 'JSON copied.');
    else if (b.dataset.s === 'png') exportPng();
    else if (b.dataset.s === 'import') {
      const raw = $('#io').value.trim();
      if (!raw) return;
      try {
        const m = raw.match(/[#&]l=([A-Za-z0-9_-]+)/);
        const layout = raw.startsWith('{') ? normalise(JSON.parse(raw)) : decodeLayout(m ? m[1] : raw);
        setLayout(layout);
        toast('Imported.');
      } catch { toast('That text is not a base this tool can read.'); }
    }
  };
}
// Accept only known buildings and in-range walls from pasted JSON.
function normalise(o) {
  const b = new Board(emptyLayout(String(o.name || 'Imported').slice(0, 40)));
  for (const w of o.walls || []) if (Number.isInteger(w) && w >= 0 && w < N * N) b.setWall(w % N, (w / N) | 0, true);
  for (const it of o.items || []) if (DEF[it?.t] && Number.isInteger(it.x) && Number.isInteger(it.y)) b.add(it.t, it.x, it.y, (it.r | 0) % 8);
  return b.toLayout();
}
// Clipboard first; if the browser refuses, put the text in the import box to copy by hand.
async function copyOut(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); }
  catch { const io = $('#io'); if (io) { io.value = text; io.select(); } toast('Copy it from the box below.'); }
}
function exportPng() {
  const size = 1400, c = document.createElement('canvas');
  const v = new View();
  v.iso = S.view.iso;
  const h = v.iso ? Math.round(size * 0.78) : size;
  c.width = size; c.height = h;
  v.fit(size, h, 16);
  draw(c.getContext('2d'), v, S.layout, { dpr: 1, w: size, h });
  // Shown in the page rather than downloaded, so it also works where downloads are blocked.
  c.toBlob((blob) => {
    if (!blob) return;
    const box = $('#shot'), img = $('img', box);
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(blob);
    box.hidden = false;
  }, 'image/png');
}

// ------------------------------------------------------------------ boot
$('#shotx').onclick = () => { $('#shot').hidden = true; };
new ResizeObserver(resize).observe(stage);
restore();
$('#name').value = S.board.name;
syncChips(); syncBadge(); syncTop(); renderTab(); resize();
// Test hook: lets automated checks read state without poking at internals.
window.__baselab = { state: S, setLayout, generate };
