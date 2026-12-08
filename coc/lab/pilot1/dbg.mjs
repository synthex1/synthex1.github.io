import { buildBase } from '../../js/sim/world.js';
import { Battle } from '../../js/sim/battle.js';
import { cellOf } from '../../js/sim/nav.js';
import fs from 'fs';
const sc = JSON.parse(fs.readFileSync(new URL('./scene_walls.json', import.meta.url)));
const [SX, SY] = sc.shift; const MAP = 44;
const B = [{ t: 'mat', i: 6, j: 6 }, { t: 'mat', i: 8, j: 3 }, { t: 'tesla', i: 6, j: 4 }, { t: 'mgt', i: 12, j: 4 }];
const layout = { items: B.map((b) => ({ t: b.t, x: b.i + SX, y: b.j + SY })), walls: sc.walls.map(([x, y]) => y * MAP + x) };
const bt = new Battle(buildBase(layout, {}), { seed: 1, wallCost: 10 });
const tl = bt.B[0];
console.log('towerL', tl.cx - SX, tl.cy - SY, 'hb', tl.hb);
const f = bt.nav.fieldTo(tl, false);
const v = (i, j) => f[cellOf(i + SX, j + SY)].toFixed(2);
for (const [i, j] of [[-2.3, -0.4], [4.6, 1.5], [4.5, 5.5], [4.4, 5.6], [3.2, 4.3], [5.5, 2.5], [5.5, 6.5], [6.25, 3.25], [6.25, 6.25]]) console.log(i, j, v(i, j), 'wall?', bt.nav.wall[cellOf(i + SX, j + SY)]);
// print a coarse map of the field (per tile) for i -3..12, j -1..10
for (let j = -1; j <= 10; j++) { let s = ''; for (let i = -3; i <= 12; i++) { const c = cellOf(i + SX + 0.25, j + SY + 0.25); s += (bt.nav.wall[c] ? '#' : bt.nav.solid[c] ? 'B' : ' ') + f[c].toFixed(0).padStart(3); } console.log(String(j).padStart(3), s); }
// pure steepest descent from the drop on the half-tile grid
import { cellCx, cellCy } from '../../js/sim/nav.js';
let x = -2.3 + SX, y = -0.4 + SY; const path = [];
for (let k = 0; k < 60; k++) {
  const n = bt.nav.next(f, x, y);
  if (n < 0) break;
  if (bt.nav.wall[n]) { path.push(`WALL ${(bt.nav.wall[n]-1)%MAP - SX},${Math.floor((bt.nav.wall[n]-1)/MAP) - SY}`); break; }
  x = cellCx(n); y = cellCy(n); path.push(`(${(x-SX).toFixed(2)},${(y-SY).toFixed(2)})=${f[n].toFixed(2)}`);
}
console.log(path.join(' '));
