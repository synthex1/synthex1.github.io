import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFS, WALL_BUDGET } from '../js/data.js';
import { validate, encodeLayout, decodeLayout } from '../js/core.js';
import { analyze, trophies } from '../js/analyze.js';
import { construct, refine, STYLES } from '../js/generate.js';

test('TH19 inventory totals match the researched counts', () => {
  const count = (f) => DEFS.filter(f).reduce((s, d) => s + d.count, 0);
  assert.equal(count((d) => d.cat !== 'trap' && !d.nocount), 97);
  assert.equal(count((d) => d.cat === 'trap'), 49);
  assert.equal(count((d) => d.id === 'banner'), 4);
  assert.equal(WALL_BUDGET, 350);
  assert.equal(new Set(DEFS.map((d) => d.id)).size, DEFS.length);
});

test('ranked trophy formula', () => {
  assert.equal(trophies(3, 100), 40);
  assert.equal(trophies(2, 50), 16);
  assert.equal(trophies(2, 86), 28);
  assert.equal(trophies(1, 91), 15);
  assert.equal(trophies(1, 1), 5);
  assert.equal(trophies(0, 40), 4);
  assert.ok(trophies(1, 99) <= 15, 'Town Hall alive caps the attacker at 15');
});

for (const style of STYLES) {
  test(`${style.id}: every seed gives a legal, complete base`, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const l = construct(seed, style.id);
      assert.ok(l, `seed ${seed} produced a base`);
      const v = validate(l);
      assert.deepEqual(v.errors, [], `seed ${seed}`);
      assert.deepEqual(v.inv.missing, [], `seed ${seed} places the whole inventory`);
      assert.ok(l.walls.length <= WALL_BUDGET && l.walls.length >= WALL_BUDGET * 0.9, `seed ${seed} uses ${l.walls.length} walls`);
    }
  });
}

test('generation is reproducible from its seed', () => {
  assert.deepEqual(construct(42, 'fortress'), construct(42, 'fortress'));
  assert.notDeepEqual(construct(42, 'fortress').items, construct(43, 'fortress').items);
});

test('corner option parks buildings in the map corners', () => {
  const l = construct(7, 'fortress', { corners: 4 });
  assert.deepEqual(validate(l).errors, []);
  assert.equal(l.items.filter((i) => (i.x <= 1 || i.x >= 40) && (i.y <= 1 || i.y >= 40)).length, 4);
});

test('share code round-trips', () => {
  const l = construct(5, 'ring');
  const back = decodeLayout(encodeLayout(l));
  assert.deepEqual(back.items, l.items);
  assert.deepEqual(back.walls, l.walls);
  assert.equal(back.name, l.name);
});

test('scoring: bounded, deterministic, and walls matter', () => {
  const l = construct(3, 'fortress');
  const a = analyze(l), b = analyze(l);
  assert.equal(a.score, b.score);
  assert.ok(a.score > 0 && a.score <= 100);
  for (const k in a.parts) assert.ok(a.parts[k] >= 0 && a.parts[k] <= 100.0001, `${k} = ${a.parts[k]}`);
  assert.ok(analyze({ ...l, walls: [] }).score < a.score - 10);
  const half = { ...l, items: l.items.slice(0, 60) };
  assert.ok(analyze(half).score < a.score, 'a half-built base scores lower');
  assert.equal(analyze({ v: 1, name: 'x', items: [], walls: [] }).insights.length > 0, true);
});

test('refinement never makes a base worse and keeps it legal', () => {
  const l = construct(9, 'offset');
  const r = refine(l, 9, 150);
  assert.deepEqual(validate(r).errors, []);
  assert.deepEqual(validate(r).inv.missing, []);
  assert.deepEqual(r.walls, l.walls);
  assert.ok(analyze(r, { fast: true }).score >= analyze(l, { fast: true }).score);
});
