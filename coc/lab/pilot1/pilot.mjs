import { buildBase } from '../../js/sim/world.js';
import { Battle } from '../../js/sim/battle.js';
import { troop } from '../../js/sim/roster.js';
import fs from 'fs';
const sc = JSON.parse(fs.readFileSync(new URL('./scene_walls.json', import.meta.url)));
const [SX, SY] = sc.shift;
const MAP = 44;
// buildings in my tile coords (top-left tile), shifted to sim coords
const B = [
  { t: 'mat', i: 6, j: 6, name: 'towerL' },
  { t: 'mat', i: 8, j: 3, name: 'towerR' },
  { t: 'tesla', i: 6, j: 4, name: 'tesla' },
  { t: 'mgt', i: 12, j: 4, name: 'cylinder1' },
];
const layout = { items: B.map((b) => ({ t: b.t, x: b.i + SX, y: b.j + SY })), walls: sc.walls.map(([x, y]) => y * MAP + x) };
const wallCost = +(process.argv[2] || 10);
const base = buildBase(layout, {});
const bt = new Battle(base, { seed: +(process.argv[3] || 1), wallCost });
const pk = troop('P.E.K.K.A', 13);
const drop = { x: -2.3 + SX, y: -0.4 + SY };
const names = new Map(bt.B.map((b, k) => [b, B[k].name]));
let u;
let last = '';
const plan = { init(bt) { u = bt.spawn(pk, drop.x, drop.y, 0); }, tick() {} };
bt.plan = plan; plan.init(bt);
const log = [];
while (!bt.over && bt.t < 40) {
  bt.step();
  if (!u.alive) { log.push(`${bt.t.toFixed(1)} P.E.K.K.A dead`); break; }
  const tg = u.tt === 1 ? names.get(u.tgt) : u.tt === 2 ? 'unit' : 'none';
  const w = u.wallT >= 0 ? `wall ${(u.wallT % MAP) - SX},${Math.floor(u.wallT / MAP) - SY}` : '';
  const s = `target ${tg} ${w} ${u.atk ? 'ATTACKING' : ''}`;
  if (s !== last) { log.push(`${bt.t.toFixed(1)} at (${(u.x - SX).toFixed(2)},${(u.y - SY).toFixed(2)}) ${s}`); last = s; }
  if (Math.abs(bt.t * 10 % 5) < 1e-6 && bt.t <= 8) log.push(`   t=${bt.t.toFixed(1)} pos (${(u.x - SX).toFixed(2)},${(u.y - SY).toFixed(2)})`);
}
for (const b of bt.B) if (!b.alive) log.push(`destroyed ${names.get(b)}`);
console.log(`wallCost=${wallCost}`);
console.log(log.join('\n'));
