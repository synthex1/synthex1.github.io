globalThis.REVEAL_RETARGET = process.env.RR === '1'; globalThis.REVEAL_R = process.env.R ? +process.env.R : undefined;
import { buildBase } from '../../js/sim/world.js';
import { Battle } from '../../js/sim/battle.js';
import { troop } from '../../js/sim/roster.js';
import fs from 'fs';
const sc = JSON.parse(fs.readFileSync(new URL('../pilot1/scene_walls.json', import.meta.url)));
const [SX, SY] = sc.shift;
const MAP = 44;
const B = [
  { t: 'mat', i: 6, j: 6, name: 'towerL' },
  { t: 'mat', i: 8, j: 3, name: 'towerR' },
  { t: 'tesla', i: 6, j: 4, name: 'tesla' },
];
const layout = { items: B.map((b) => ({ t: b.t, x: b.i + SX, y: b.j + SY })), walls: sc.walls.map(([x, y]) => y * MAP + x) };
const [dx, dy] = (process.argv[2] || '3.30,-0.62').split(',').map(Number);
const res = {};
for (let seed = 1; seed <= 20; seed++) {
  const base = buildBase(layout, {});
  const bt = new Battle(base, { seed });
  const names = new Map(bt.B.map((b, k) => [b, B[k]?.name || 'other']));
  const u = bt.spawn(troop('P.E.K.K.A', 13), dx + SX, dy + SY, 0);
  bt.plan = { init() {}, tick() {} };
  let first = null, wall = null, firstHit = null, reveal = null; const order = [];
  const tesla = bt.B.find((b) => names.get(b) === 'tesla');
  while (!bt.over && bt.t < 30 && u.alive) {
    bt.step();
    if (!first && u.tt === 1 && u.tgt) first = names.get(u.tgt);
    if (u.wallT >= 0 && !wall) wall = `${(u.wallT % MAP) - SX},${Math.floor(u.wallT / MAP) - SY}`;
    if (reveal === null && tesla && !tesla.hidden) reveal = `${bt.t.toFixed(2)}s at (${(u.x - SX).toFixed(2)},${(u.y - SY).toFixed(2)})`;
    if (u.atk && u.tt === 1) { const n = names.get(u.tgt); if (!firstHit) firstHit = n; if (order[order.length - 1] !== n) order.push(n); }
  }
  const key = `first ${first}, wall ${wall}, hits ${order.slice(0, 3).join(' > ')}`;
  (res[key] ||= []).push(seed);
  if (seed === 1) console.log('seed 1 reveal', reveal);
}
for (const [k, v] of Object.entries(res)) console.log(v.length, 'seeds:', k);
