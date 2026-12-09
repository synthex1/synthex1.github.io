import test from 'node:test';
import assert from 'node:assert/strict';
import { construct } from '../js/generate.js';
import { buildBase, attack, simulate, stress, scout, scoutCost, choosePlan, trophies, ARMY_LIST, DEFAULT_CFG } from '../js/sim/index.js';
import { Battle } from '../js/sim/battle.js';
import { castSpell } from '../js/sim/spells.js';
import { troop, heroKind, useAbility, barchSquad, SPELLS } from '../js/sim/roster.js';
import { ARMIES } from '../js/sim/armies.js';

const MAP = 44;
const wallRing = (x0, y0, x1, y1) => {
  const w = [];
  for (let x = x0; x <= x1; x++) w.push(y0 * MAP + x, y1 * MAP + x);
  for (let y = y0 + 1; y < y1; y++) w.push(y * MAP + x0, y * MAP + x1);
  return w;
};
// run a battle with a hand-written plan: actions = [[time, fn(bt)]]
function play(layout, actions, opts = {}) {
  const base = buildBase(layout, { cfg: { guardian: '', heroes: '', cc: 'empty', ...opts.cfg } });
  const bt = new Battle(base, { seed: 5, record: true, time: opts.time });
  const todo = actions.map(([t, fn]) => ({ t, fn }));
  const r = bt.run({
    tick(b) {
      for (const a of todo) if (!a.done && b.t >= a.t) {
        a.done = true;
        a.fn(b);
      }
      b.pending = todo.filter((a) => !a.done).length;
    },
  });
  return { bt, r };
}

test('trophy formula', () => {
  assert.equal(trophies(3, 100), 40);
  assert.equal(trophies(2, 50), 16);
  assert.equal(trophies(2, 99), 32);
  assert.equal(trophies(1, 1), 5);
  assert.equal(trophies(1, 95), 15);
  assert.equal(trophies(0, 49), 4);
  assert.equal(trophies(0, 0), 0);
});

test('a generated base becomes a full simulator base with the owner\'s levels', () => {
  const layout = construct(3, 'fortress');
  const base = buildBase(layout);
  assert.equal(base.buildings.length, 97);
  assert.equal(base.traps.length, 49);
  assert.equal(base.defenders.length, 5); // four heroes and the Guardian
  const hp = [...base.wallHp].filter((h) => h > 0);
  assert.equal(hp.length, layout.walls.length);
  assert.ok(hp.every((h) => h === 14000 || h === 15000));
  const inferno = base.buildings.find((b) => b.t === 'inferno');
  assert.equal(inferno.w.kind, 'multi');
  assert.ok(Math.abs(inferno.w.dps / 1.25 - 155) < 40, 'multi Inferno damage near the table value');
  const single = buildBase(layout, { cfg: { inferno: 'single' } }).buildings.find((b) => b.t === 'inferno');
  assert.equal(single.w.kind, 'beam');
  assert.ok(single.w.ramp[4] > single.w.ramp[1] * 15);
  // the league modifier scales defence damage
  const plain = buildBase(layout, { cfg: { league: 'none' } }).buildings.find((b) => b.t === 'inferno');
  assert.ok(Math.abs(inferno.w.dps / plain.w.dps - 1.25) < 1e-6);
});

test('battles are deterministic for a seed and differ between seeds', () => {
  const base = buildBase(construct(3, 'fortress'));
  const a = attack(base, { army: 'lalo', angle: 1, seed: 11 });
  const b = attack(base, { army: 'lalo', angle: 1, seed: 11 });
  assert.deepEqual([a.stars, a.pct, a.time], [b.stars, b.pct, b.time]);
  assert.ok(a.pct > 20 && a.pct <= 100);
  assert.equal(a.trophies, trophies(a.stars, a.pct));
  const seeds = new Set([1, 2, 3, 4, 5].map((s) => attack(base, { army: 'bowlers', angle: 2, seed: s }).time));
  assert.ok(seeds.size > 1);
});

test('both armies do real damage to a generated base', () => {
  const base = buildBase(construct(8, 'ring'));
  for (const army of ARMY_LIST) {
    const r = attack(base, { army: army.id, angle: 0.4, seed: 2, record: true });
    assert.ok(r.pct >= 40, `${army.id} only reached ${r.pct}%`);
    assert.ok(r.replay.frames.length > 50);
    assert.ok(r.replay.kinds.some((k) => k.hero && !k.side));
  }
});

test('an air-only defence cannot touch ground troops, and a ground-only one cannot touch air', () => {
  const layout = { items: [{ t: 'th', x: 20, y: 20 }, { t: 'ad', x: 10, y: 10 }, { t: 'mortar', x: 30, y: 30 }], walls: [] };
  const giants = play(layout, [[0, (b) => b.deploy(troop('Giant'), 8, 8, 3)]], { cfg: { hall: 'wizard' }, time: 40 });
  assert.equal(giants.bt.stats.dmgBy['Air Defense'], undefined);
  assert.ok(!giants.bt.B.find((b) => b.t === 'ad').alive);
  const loons = play(layout, [[0, (b) => b.deploy(troop('Balloon'), 34, 34, 4)]], { time: 30 });
  assert.equal(loons.bt.stats.dmgBy.Mortar, undefined);
  assert.ok(!loons.bt.B.find((b) => b.t === 'mortar').alive);
});

test('Balloons go for defences first', () => {
  const layout = { items: [{ t: 'th', x: 20, y: 20 }, { t: 'gstor', x: 8, y: 8 }, { t: 'mortar', x: 14, y: 14 }], walls: [] };
  const { bt } = play(layout, [[0, (b) => b.deploy(troop('Balloon'), 5, 5, 4)]], { time: 12, cfg: { hall: 'barb' } });
  assert.ok(!bt.B.find((b) => b.t === 'mortar').alive);
  assert.ok(bt.B.find((b) => b.t === 'gstor').alive);
});

test('ground troops break a wall to reach an enclosed building; Wall Breakers open it at once', () => {
  const items = [{ t: 'th', x: 39, y: 39 }, { t: 'gstor', x: 20, y: 20 }];
  const layout = { items, walls: wallRing(18, 18, 24, 24) };
  const slow = play(layout, [[0, (b) => b.deploy(troop('Barbarian'), 12, 22, 10)]], { time: 60 });
  const first = slow.r.replay.events.find((e) => e.type === 'wall');
  assert.ok(first, 'a wall falls');
  assert.ok(first.t > 5, 'ten Barbarians need a while for a 14,000 hp wall');
  const fast = play(layout, [[0, (b) => b.deploy(troop('Super Wall Breaker'), 12, 22, 1)]], { time: 10 });
  const hole = fast.r.replay.events.find((e) => e.type === 'wall');
  assert.ok(hole && hole.t < 4);
});

test('Earthquakes: three leave a building at 55.5 %, four level walls', () => {
  const layout = { items: [{ t: 'th', x: 20, y: 20 }, { t: 'xbow', x: 10, y: 10 }, { t: 'gstor', x: 13, y: 10 }], walls: [5 * MAP + 9, 5 * MAP + 10, 5 * MAP + 11] };
  const quakes = (n) => Array.from({ length: n }, (_, i) => [i * 0.2, (b) => castSpell(b, SPELLS.quake, 11.5, 9)]);
  const three = play(layout, quakes(3), { time: 2 });
  const xb = three.bt.B.find((b) => b.t === 'xbow');
  assert.ok(Math.abs(xb.hp / xb.max - (1 - 0.29 * (1 + 1 / 3 + 1 / 5))) < 1e-3);
  const st = three.bt.B.find((b) => b.t === 'gstor');
  assert.equal(st.hp, st.max, 'storages ignore Earthquake');
  assert.ok(three.bt.wallHp[5 * MAP + 10] > 0);
  const four = play(layout, quakes(4), { time: 2 });
  assert.equal(four.bt.wallHp[5 * MAP + 10], 0);
});

test('Freeze silences a defence for six seconds; Overgrowth also shields it', () => {
  const layout = { items: [{ t: 'th', x: 30, y: 30 }, { t: 'xbow', x: 10, y: 10 }], walls: [] };
  const run = (spell) => play(layout, [[0, (b) => castSpell(b, SPELLS[spell], 11.5, 11.5)], [0.1, (b) => b.deploy(troop('Giant'), 6, 11, 1)]], { time: 5 });
  const frozen = run('freeze');
  assert.equal(frozen.bt.stats.dmgBy['X-Bow'], undefined);
  assert.ok(frozen.bt.B.find((b) => b.t === 'xbow').hp < 5000, 'a frozen building can still be hit');
  const grown = run('overgrowth');
  const xb = grown.bt.B.find((b) => b.t === 'xbow');
  assert.equal(grown.bt.stats.dmgBy['X-Bow'], undefined);
  assert.equal(xb.hp, xb.max);
});

test('single Inferno ramps up; Spiky Tower hits back; Monolith scales with hitpoints', () => {
  const one = (t, cfg) => ({ items: [{ t: 'th', x: 34, y: 34 }, { t, x: 10, y: 10 }], walls: [] , cfg });
  const lone = play(one('inferno'), [[0, (b) => b.deploy(troop('Giant'), 4, 11, 1)]], { time: 9, cfg: { inferno: 'single', league: 'none' } });
  // 155 for 1.5 s, 330 until 5.25 s, then 3300: a 3200 hp Giant dies in about six seconds
  assert.ok(lone.bt.att.length === 0 && lone.r.time < 8.5 && lone.r.time > 4);
  const spiky = play(one('spiky'), [[0, (b) => b.deploy(troop('Giant'), 8, 11, 1)]], { time: 30, cfg: { league: 'none' } });
  assert.ok(spiky.bt.stats.dmgBy['Spiky Tower'] > 0);
  const mono = play(one('mono'), [[0, (b) => b.deploy(troop('Ice Golem'), 4, 11, 1)]], { time: 3, cfg: { league: 'none' } });
  const golem = mono.bt.att[0];
  const hits = mono.bt.stats.dmgBy.Monolith / (337.5 + golem.max * 0.15);
  assert.ok(hits >= 1 && Math.abs(hits - Math.round(hits)) < 1e-6, 'each Monolith hit is 337.5 plus 15 % of the target\'s hitpoints');
});

test('hero abilities: Giant Arrow kills Air Defenses on its line; a falling hero fires the ability by itself', () => {
  const layout = { items: [{ t: 'th', x: 30, y: 20 }, { t: 'gmine', x: 8, y: 20 }, { t: 'ad', x: 14, y: 20 }, { t: 'ad', x: 20, y: 20 }, { t: 'ad', x: 20, y: 30 }], walls: [] };
  const { bt } = play(layout, [[0, (b) => {
    const [q] = b.deploy(heroKind(ARMIES.lalo.heroes.queen), 3, 21.5, 1);
    q.aim = [1, 0];
    useAbility(b, q);
  }]], { time: 1 });
  const ads = bt.B.filter((b) => b.t === 'ad');
  assert.deepEqual(ads.map((b) => b.alive), [false, false, true]);
  assert.ok(bt.att.some((u) => u.k.name === 'Giant Giant'));
  const auto = play({ items: [{ t: 'th', x: 34, y: 34 }, { t: 'inferno', x: 10, y: 10 }], walls: [] }, [[0, (b) => b.deploy(heroKind(ARMIES.lalo.heroes.warden), 6, 11, 1)]], { time: 20, cfg: { inferno: 'single' } });
  assert.ok(auto.r.replay.events.some((e) => e.type === 'ability' && e.a === 'Eternal Tome'));
});

test('traps: Seeking Air Mines ignore small troops, Spring Traps throw light ones', () => {
  const layout = { items: [{ t: 'th', x: 30, y: 30 }, { t: 'sam', x: 10, y: 10 }, { t: 'spring', x: 20, y: 30 }], walls: [] };
  const minions = play(layout, [[0, (b) => b.deploy(troop('Minion'), 10, 10, 3)]], { time: 3, cfg: { hall: 'barb' } });
  assert.equal(minions.bt.stats.trapHits, 0);
  const loon = play(layout, [[0, (b) => b.deploy(troop('Dragon'), 10, 10, 1)]], { time: 3, cfg: { hall: 'barb' } });
  assert.equal(loon.bt.stats.trapHits, 1);
  const barbs = play(layout, [[0, (b) => b.deploy(troop('Barbarian'), 20.5, 30.5, 4)]], { time: 3, cfg: { hall: 'archer' } });
  assert.ok(barbs.bt.stats.killsBy['Spring Trap'] >= 1);
});

test('Barch Squad: thirty troops, and one blast harms only five of a squad', () => {
  const layout = { items: [{ t: 'th', x: 38, y: 38 }, { t: 'gmine', x: 34, y: 4 }], walls: [] };
  const { bt } = play(layout, [
    [0, (b) => barchSquad(b, 3, 10)],
    [0, (b) => b.deploy(troop('Barbarian'), 3, 20, 10)],
    [1, (b) => {
      assert.equal(b.att.length, 40);
      b.splash(3, 12, 20, 1e6, 0, true, true, null);
    }],
  ], { time: 1.5, cfg: { hall: 'barb' } });
  // five of the squad and all ten loose Barbarians are gone
  assert.equal(bt.att.length, 25);
  assert.ok(bt.att.every((u) => u.squad));
});

test('Ruin Witch raises a Ruin Knight from rubble she can walk to, not from rubble behind walls', () => {
  const open = { items: [{ t: 'th', x: 38, y: 38 }, { t: 'gmine', x: 10, y: 10 }], walls: [] };
  const a = play(open, [[0, (b) => {
    b.deploy(troop('Archer'), 6, 11, 12);
    b.deploy(troop('Ruin Witch'), 5, 11, 1);
  }]], { time: 30, cfg: { hall: 'barb' } });
  assert.equal(a.bt.B.find((b) => b.t === 'gmine').alive, false);
  assert.equal(a.bt.att.filter((u) => u.k.name === 'Ruin Knight').length, 1);
  const shut = { items: open.items, walls: wallRing(8, 8, 14, 14) };
  const c = play(shut, [[0, (b) => {
    b.deploy(troop('Archer'), 5, 11, 12);
    b.deploy(troop('Ruin Witch'), 4, 11, 1);
  }]], { time: 12, cfg: { hall: 'barb' } });
  assert.equal(c.bt.B.find((b) => b.t === 'gmine').alive, false);
  assert.equal(c.bt.att.filter((u) => u.k.name === 'Ruin Knight').length, 0);
});

test('Revive brings a fallen hero back with 80 % hitpoints; Fire Heart burns what stands near', () => {
  const layout = { items: [{ t: 'th', x: 38, y: 38 }, { t: 'gmine', x: 10, y: 10 }], walls: [] };
  let duke;
  const { bt } = play(layout, [
    [0, (b) => {
      [duke] = b.deploy(heroKind({ hero: 'Dragon Duke', gear: ['Fire Heart', 'Revenge Deck'], pet: 'Frosty' }), 8, 11, 1);
      useAbility(b, duke);
    }],
    [0.5, (b) => {
      b.hurt(duke, 1e9, null);
      assert.equal(duke.alive, false);
      assert.equal(b.downed.length, 1);
    }],
    [1, (b) => castSpell(b, SPELLS.revive, 9, 12)],
  ], { time: 1.5, cfg: { hall: 'barb' } });
  assert.equal(duke.alive, true);
  assert.ok(duke.hp > duke.max * 0.75 && duke.hp <= duke.max);
  assert.equal(bt.downed.length, 0);
  const mine = bt.B.find((b) => b.t === 'gmine');
  assert.ok(!mine.alive || mine.max - mine.hp >= 3000);
});

test('Revenge Deck hits back; Earthquake Boots level walls and take 40 % off buildings; Fireball lands on the nearest defence', () => {
  const layout = { items: [{ t: 'th', x: 38, y: 38 }, { t: 'ad', x: 10, y: 10 }, { t: 'ad', x: 14, y: 10 }, { t: 'gstor', x: 30, y: 6 }], walls: wallRing(29, 5, 33, 9) };
  const { bt } = play(layout, [[0, (b) => {
    const ad = b.B.find((x) => x.t === 'ad');
    const [duke] = b.deploy(heroKind({ hero: 'Dragon Duke', gear: ['Fire Heart', 'Revenge Deck'], pet: 'Frosty' }), 2, 40, 1);
    b.hurt(duke, 500, ad);
    assert.equal(ad.max - ad.hp, 225);
    assert.equal(duke.max - duke.hp, 500 - 60);
    const [king] = b.deploy(heroKind(ARMIES.barch.heroes.king), 31.5, 3, 1);
    useAbility(b, king);
    const [warden] = b.deploy(heroKind(ARMIES.barch.heroes.warden), 2, 11, 1);
    useAbility(b, warden);
  }]], { time: 2.5, cfg: { hall: 'barb' } });
  assert.equal([...bt.wallHp].filter((h) => h > 0).length, 0);
  const stor = bt.B.find((b) => b.t === 'gstor');
  // 40 % from the boots, then eight bounces of the Spiky Ball have nowhere else to go
  assert.ok(stor.hp <= stor.max * 0.6 + 1);
  for (const ad of bt.B.filter((b) => b.t === 'ad')) assert.ok(!ad.alive || ad.max - ad.hp >= 4100);
});

test('Rage Gem: friends near the Warden hit half again as hard, and Rage does not stack on top', () => {
  const layout = { items: [{ t: 'th', x: 38, y: 38 }, { t: 'gstor', x: 20, y: 20 }], walls: [] };
  let giant;
  let far;
  const seen = [];
  play(layout, [
    [0, (b) => {
      b.deploy(heroKind(ARMIES.throwers.heroes.warden), 4, 21, 1);
      [giant] = b.deploy(troop('Giant'), 5, 21, 1);
      [far] = b.deploy(troop('Giant'), 5, 40, 1);
    }],
    [1, (b) => {
      seen.push(b.damageOf(giant), b.damageOf(far));
      castSpell(b, SPELLS.rage, giant.x, giant.y);
    }],
    [1.5, (b) => seen.push(b.damageOf(giant))],
  ], { time: 2, cfg: { hall: 'barb' } });
  assert.deepEqual(seen, [1.5, 1, 2.9]);
});

test('the league setting scales both sides: defences up, attacking heroes down', () => {
  const layout = construct(3, 'fortress');
  const hp = (league) => heroKind(ARMIES.lalo.heroes.queen, league).hp;
  assert.ok(Math.abs(hp('legend1') / hp('none') - 0.8) < 1e-9);
  assert.ok(Math.abs(hp('legend3') / hp('none') - 0.9) < 1e-9);
  // a whole attack does better against the same base with no modifier than in Legend I
  const base1 = buildBase(layout, { cfg: { league: 'legend1' } });
  const base0 = buildBase(layout, { cfg: { league: 'none' } });
  let a = 0;
  let b = 0;
  for (let i = 0; i < 6; i++) {
    a += attack(base1, { army: 'dragons', angle: i, seed: 20 + i }).pct;
    b += attack(base0, { army: 'dragons', angle: i, seed: 20 + i }).pct;
  }
  assert.ok(b > a);
});

test('stress test reports each army asked for with sane numbers', () => {
  // two armies keep this quick: one that only rehearses the sides, one that also tries plan variations
  const ids = ['dragons', 'barch'];
  const r = stress(construct(4, 'offset'), { perArmy: 4, armies: ids });
  assert.equal(r.rows.length, ids.length);
  assert.equal(r.n, ids.reduce((t, id) => t + scoutCost(ARMIES[id]) + 4, 0));
  assert.equal(scoutCost(ARMIES.dragons), 8);
  assert.ok(ARMY_LIST.length === Object.keys(ARMIES).length);
  for (const row of r.rows) {
    assert.ok(row.stars >= 0 && row.stars <= 3 && row.pct > 0 && row.pct <= 100);
    assert.ok(row.legend.stars > 1.5 && row.share > 0.04);
    assert.ok(row.worst && row.scouted && row.scouted.trophies >= 0);
  }
  assert.ok(r.overall.trophies > 0 && r.overall.trophies <= 40);
  assert.ok(DEFAULT_CFG.league === 'legend1');
  let steps = 0;
  const one = simulate(construct(4, 'offset'), { army: 'dragons', seed: 9 }, () => steps++);
  assert.ok(one.trophies >= 0 && steps === 4); // progress on every second rehearsal
});

test('scouting ranks plans and skill decides which is taken', () => {
  const base = buildBase(construct(4, 'offset'), {});
  const plans = scout(base, ARMIES.dragons, { seed: 2 });
  assert.equal(plans.length, 8);
  for (let i = 1; i < plans.length; i++) assert.ok(plans[i - 1].trophies >= plans[i].trophies);
  assert.equal(scout(base, ARMIES.dragons, { seed: 2 }), plans); // cached on the base
  for (const u of [0.01, 0.5, 0.99]) assert.equal(choosePlan(plans, 1, u), plans[0]);
  assert.equal(choosePlan(plans, 0, 0.99), plans[7]);
  assert.equal(choosePlan(plans, 0, 0.01), plans[0]);
  assert.equal(choosePlan(plans, 0.5, 0.6), plans[1]); // weights 1, 1/2, 1/4, ...
});

test('the calibration edge scales damage taken by attackers only', () => {
  const base = buildBase({ items: [{ t: 'th', x: 20, y: 20 }], walls: [] }, { cfg: { guardian: '', heroes: '', cc: 'empty' } });
  const hurt = (edge) => {
    const bt = new Battle(base, { seed: 1, edge });
    const u = bt.spawn(troop('Balloon'), 5, 5, 0);
    const hp = u.hp;
    bt.hurt(u, 100, null);
    return hp - u.hp;
  };
  assert.equal(hurt(1), 100);
  assert.ok(Math.abs(hurt(1.25) - 80) < 1e-6);
  // the edge is kept for experiments only: no shipped army may lean on it
  for (const a of Object.values(ARMIES)) assert.ok(a.jitter >= 0 && a.jitter <= 1 && a.scout >= 0 && a.scout <= 1 && a.edge === 1);
});

test('Recall lifts the hero and the biggest troops off the field; redeploy puts them back', () => {
  const layout = { items: [{ t: 'th', x: 34, y: 34 }], walls: [] };
  let taken;
  const { bt } = play(layout, [
    [0, (b) => {
      b.deploy(heroKind(ARMIES.bowlers.heroes.queen), 5, 5, 1);
      b.deploy(troop('Healer'), 4, 4, 2);
      b.deploy(troop('Archer'), 6, 6, 3);
      b.deploy(troop('Balloon'), 20, 5, 1);
    }],
    [1, (b) => {
      const before = b.deployedHousing;
      taken = b.recall(5, 5, 5, 60); // room for the Queen with her pet (45) and one Healer (14), then one Archer
      assert.ok(taken.some((u) => u.k.hero) && taken.some((u) => u.k.pet));
      assert.equal(taken.filter((u) => u.k.name === 'Healer').length, 1);
      assert.equal(taken.filter((u) => u.k.name === 'Archer').length, 1);
      assert.ok(taken.every((u) => u.benched && !b.att.includes(u)));
      assert.ok(b.att.some((u) => u.k.name === 'Balloon')); // out of the spell's radius
      assert.equal(before - b.deployedHousing, 25 + 14 + 1);
    }],
    [3, (b) => {
      b.redeploy(taken, 30, 8);
      assert.ok(taken.every((u) => !u.benched && b.att.includes(u) && Math.hypot(u.x - 30, u.y - 8) < 4));
    }],
  ], { time: 4 });
  assert.ok(bt.att.filter((u) => u.alive).length >= taken.length);
});

test('Monolith Arrow takes a share of a defending unit\'s hitpoints with every shot', () => {
  const layout = { items: [{ t: 'th', x: 34, y: 34 }], walls: [] };
  const lost = (gear) => {
    let foe;
    play(layout, [[0, (b) => {
      b.deploy(heroKind({ hero: 'Archer Queen', gear }), 5, 5, 1);
      foe = b.spawn(troop('Golem'), 7, 5, 1);
    }]], { time: 3 });
    return foe.max - foe.hp;
  };
  const plain = lost(['Giant Arrow', 'Action Figure']);
  const mono = lost(['Monolith Arrow', 'Action Figure']);
  assert.ok(plain > 0);
  assert.ok(mono > plain * 1.5, `${mono} against ${plain}`);
});

test('scouting an army with a grid also rehearses plan variations and ranks them with the sides', () => {
  const base = buildBase(construct(4, 'offset'), {});
  const army = { ...ARMIES.bowlers, variants: 3, rounds: [[3, 1], [2, 2]] }; // the shipped search is far longer
  let steps = 0;
  const plans = scout(base, army, { seed: 2 }, () => steps++);
  assert.equal(steps, scoutCost(army));
  assert.equal(plans.length, 8 + army.sides * army.variants);
  assert.equal(plans.filter((p) => p.v).length, army.sides * army.variants);
  for (const p of plans) if (p.v) for (const [k, val] of Object.entries(p.v)) assert.ok(army.grid[k].includes(val));
  assert.equal(scoutCost(army), 8 + 6 + 3 + 4);
  assert.deepEqual(plans.slice(0, 3).map((p) => p.n), [4, 4, 2]); // those that reached the last round rank first
  assert.ok(plans[0].trophies >= plans[1].trophies && plans[3].trophies >= plans[4].trophies);
  const again = attack(base, { army: 'bowlers', angle: plans[0].angle, v: plans[0].v, seed: 4 });
  assert.ok(again.pct > 0 && again.end);
});

test('pets: Frosty sends Frostmites that frost defences, Poison Lizard poisons and slows defenders', () => {
  const layout = { items: [{ t: 'th', x: 34, y: 34 }, { t: 'cannon', x: 12, y: 5 }], walls: [] };
  const frosty = play(layout, [[0, (b) => b.deploy(heroKind({ hero: 'Barbarian King', gear: ['Spiky Ball', 'Snake Bracelet'], pet: 'Frosty' }), 3, 5, 1)]], { time: 60 });
  const pet = frosty.bt.att.find((u) => u.k.name === 'Frosty');
  assert.equal(pet.mites, 12); // three every 8 s, twelve at most

  const open = { items: [{ t: 'th', x: 34, y: 34 }], walls: [] };
  const duel = (petName) => {
    let foe;
    play(open, [[0, (b) => {
      b.deploy(heroKind({ hero: 'Grand Warden', gear: ['Eternal Tome', 'Heroic Torch'], pet: petName }), 5, 5, 1);
      foe = b.spawn(troop('Golem'), 8, 5, 1);
    }]], { time: 6 });
    return foe;
  };
  const poisoned = duel('Poison Lizard');
  const plain = duel('Unicorn');
  assert.equal(poisoned.slowAtk, 0.45);
  assert.equal(poisoned.slowF, 0.58);
  assert.ok(poisoned.max - poisoned.hp > (plain.max - plain.hp) + 300);
});

test('Rocket Backpack burns what its strip touches: footprints within about two tiles of the flight line', () => {
  // the Duke flies the x = y diagonal; distances are from that line to each building's centre
  const layout = {
    items: [
      { t: 'th', x: 36, y: 4 },
      { t: 'bh', x: 15, y: 10 }, // 2x2, centre 3.5 tiles off the line: its corner is inside the strip
      { t: 'gmine', x: 30, y: 25 }, // 3x3, centre 3.5 tiles off
      { t: 'gmine', x: 25, y: 18 }, // 3x3, centre 4.9 tiles off: out of reach
    ],
    walls: [],
  };
  const { bt } = play(layout, [[0, (b) => {
    const [d] = b.deploy(heroKind(ARMIES.lalo.heroes.duke), 2, 2, 1);
    useAbility(b, d);
  }]], { time: 4 });
  const [hut, near, far] = ['bh', 'gmine', 'gmine'].map((t, i) => bt.B.filter((b) => b.t === t)[i === 2 ? 1 : 0]);
  assert.ok(hut.hp < hut.max);
  assert.ok(near.hp < near.max);
  assert.equal(far.hp, far.max);
});
