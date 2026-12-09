import { buildBase } from '../../js/sim/world.js';
import { Battle } from '../../js/sim/battle.js';
import { troop } from '../../js/sim/roster.js';
import fs from 'fs';
const sc = JSON.parse(fs.readFileSync(new URL('../pilot1/scene_walls.json', import.meta.url)));
const [SX, SY] = sc.shift;
const MAP = 44;
const B = [
  { t: 'mat', i: 6, j: 6, name: 'L' },
  { t: 'mat', i: 8, j: 3, name: 'R' },
  { t: 'tesla', i: 6, j: 4, name: 'T' },
];
const layout = { items: B.map((b) => ({ t: b.t, x: b.i + SX, y: b.j + SY })), walls: sc.walls.map(([x, y]) => y * MAP + x) };
const cases = [
  ['pilot P.E.K.K.A', 'P.E.K.K.A', 13, -2.3, -0.4, 'L', '5,5'],
  ['Test B P.E.K.K.A', 'P.E.K.K.A', 13, 3.30, -0.62, 'R', '6,2'],
  ['run 1 Barbarian 1', 'Barbarian', 13, -2.5, 0.9, 'L', '5,6'],
  ['run 2 Barbarian 1', 'Barbarian', 13, 0.72, 2.57, 'L', '5,5'],
  ['run 3 Barbarian 1', 'Barbarian', 13, 2.32, -0.40, 'R?', '5,2'],
];
for (const [label, name, lvl, dx, dy, gameT, gameW] of cases) {
  const res = {};
  for (let seed = 1; seed <= 20; seed++) {
    const bt = new Battle(buildBase(layout, {}), { seed });
    const names = new Map(bt.B.map((b, k) => [b, B[k]?.name || '?'])); for (const b of bt.B) b.offUntil = 1e9;
    const u = bt.spawn(troop(name, lvl), dx + SX, dy + SY, 0); if (process.env.NOOFF) { u.ox = 0; u.oy = 0; u.x = dx + SX; u.y = dy + SY; }
    bt.plan = { init() {}, tick() {} };
    let first = null, wall = null;
    while (!bt.over && bt.t < 15 && u.alive && !wall) {
      bt.step();
      if (!first && u.tt === 1 && u.tgt) first = names.get(u.tgt);
      if (u.wallT >= 0) wall = `${(u.wallT % MAP) - SX},${Math.floor(u.wallT / MAP) - SY}`;
    }
    const k = `${first} ${wall}`; res[k] = (res[k] || 0) + 1;
  }
  console.log(`${label}: game ${gameT} wall ${gameW} | sim`, Object.entries(res).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} x${v}`).join(', '));
}
