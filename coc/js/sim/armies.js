// The armies the simulator can play. Each is the most common real composition of one Legend
// League army "kind" (data/legend-th19.js), with the plan that plays it (plans.js).
// Real results against Town Hall 19 defenders are attached for comparison and calibration.

import { LEGEND } from '../../data/legend-th19.js';

const real = (id) => {
  const k = LEGEND.kinds.find((x) => x.id === id);
  const v = k?.vsSameOrHigher || k || {};
  return { share: k?.share || 0, legend: { stars: v.avgStars || 0, pct: v.avgDestruction || 0, three: v.threeStarRate || 0 } };
};

// jitter and scout are fitted (tools/calib/fit.mjs) so that results on the calibration bases match
// the real Legend League figures; see "Calibration" in docs/SIMULATOR.md.
//   jitter 0-1  execution error: delays, misplaced drops, a less-than-best opener
//   scout 0-1   how reliably the attacker picks the best of the plans rehearsed (index.js)
//   variants, sides, grid, rounds   planning for the base in front of it: scouting also rehearses
//               `variants` random plan variations drawn from `grid` on each of the best `sides`,
//               then the leaders again (`rounds`: [how many, how many more rehearsals each])
//   edge        attackers take 1/edge of all damage. A fudge, kept at 1 for every army: it is
//               left in only so experiments can ask what a tougher or weaker attacker would do
export const ARMIES = {
  lalo: {
    id: 'lalo', name: 'Balloon Squad LaLo', legendId: '4000199_4000188', plan: 'lalo',
    jitter: 0.2, scout: 1, edge: 1,
    variants: 40, sides: 2, rounds: [[10, 1], [4, 2]],
    grid: { op: [0, 1, 2, 3], width: [6, 9, 12, 15], shift: [-5, 0, 5], waves: [1, 2], waveGap: [4, 8], tomeCore: [0, 1], coreLead: [0, 3], cleanEarly: [0, 1], totemGuard: [0, 1], hasteFrac: [0.3, 0.5], freezeScore: [1000, 1800] },
    summary: '16 Balloon Squads, Ice Hound, 3 Inferno Dragons, Sky Wagon (Dragon, Ice Hound); 3 Earthquake, 3 Freeze, 2 Totem, Poison, Overgrowth, 4 Haste',
    heroes: {
      warden: { hero: 'Grand Warden', gear: ['Eternal Tome', 'Life Gem'], pet: 'Sneezy', air: true },
      duke: { hero: 'Dragon Duke', gear: ['Rocket Backpack', 'Electro Fangs'], pet: 'Phoenix' },
      queen: { hero: 'Archer Queen', gear: ['Giant Arrow', 'Action Figure'], pet: 'Frosty' },
      prince: { hero: 'Minion Prince', gear: ['Dark Crown', 'Dark Orb'], pet: 'Greedy Raven' },
    },
  },
  bowlers: {
    id: 'bowlers', name: 'Super Bowler smash', legendId: '4000080_4000135', plan: 'qc',
    jitter: 0.2, scout: 1, edge: 1,
    variants: 40, sides: 2, rounds: [[10, 1], [4, 2]],
    grid: { qcTime: [5, 25, 40, 55], qGap: [6, 9, 12], laneOff: [-5, 0, 5], flank: [6, 10], funnel: [5, 12], coreLead: [0, 3], qHide: [0.5, 0.75], cleanAt: [25, 45] },
    summary: '5 Super Bowlers, 5 Healers, 2 Ice Golems, 3 Super Wall Breakers, Troop Launcher (Balloon, Super Valkyrie, Super Yeti); 3 Rage, 3 Invisibility, 2 Freeze, Totem, Poison',
    heroes: {
      king: { hero: 'Barbarian King', gear: ['Spiky Ball', 'Snake Bracelet'], pet: 'Frosty' },
      queen: { hero: 'Archer Queen', gear: ['Monolith Arrow', 'Action Figure'], pet: 'Angry Jelly' },
      warden: { hero: 'Grand Warden', gear: ['Eternal Tome', 'Heroic Torch'], pet: 'Poison Lizard' },
      duke: { hero: 'Dragon Duke', gear: ['Stun Blaster', 'Electro Fangs'], pet: 'Spirit Fox' },
    },
  },
  dragons: {
    id: 'dragons', name: 'Dragons and Dragon Riders', legendId: '4000008-4000065_4000188', plan: 'dragons',
    jitter: 0.6, scout: 0.2, edge: 1,
    summary: '8 Dragons, 5 Dragon Riders, Ice Hound, 3 Rocket Balloons, Sky Wagon (Inferno Dragon, Ice Hound, 2 Balloons); 3 Earthquake, 2 Freeze, 4 Totem, Rage, Overgrowth',
    heroes: {
      queen: { hero: 'Archer Queen', gear: ['Giant Arrow', 'Action Figure'], pet: 'Frosty' },
      warden: { hero: 'Grand Warden', gear: ['Eternal Tome', 'Healing Tome'], pet: 'Sneezy', air: true },
      prince: { hero: 'Minion Prince', gear: ['Dark Orb', 'Meteor Staff'], pet: 'Greedy Raven' },
      duke: { hero: 'Dragon Duke', gear: ['Rocket Backpack', 'Revenge Deck'], pet: 'Phoenix' },
    },
  },
  bowlwagon: {
    id: 'bowlwagon', name: 'Super Bowlers with Sky Wagon', legendId: '4000080_4000188', plan: 'bowlwagon',
    jitter: 0.35, scout: 0.4, edge: 1,
    summary: '7 Super Bowlers, 5 Healers, Ice Golem, Super Wall Breaker, Ruin Witch, Apprentice Warden, Sky Wagon (Super Valkyrie, Super Yeti, Balloon); 3 Rage, 3 Totem, Revive',
    heroes: {
      warden: { hero: 'Grand Warden', gear: ['Eternal Tome', 'Heroic Torch'], pet: 'Poison Lizard' },
      queen: { hero: 'Archer Queen', gear: ['Giant Arrow', 'Action Figure'], pet: 'Sneezy' },
      duke: { hero: 'Dragon Duke', gear: ['Fire Heart', 'Electro Fangs'], pet: 'Phoenix' },
      king: { hero: 'Barbarian King', gear: ['Spiky Ball', 'Snake Bracelet'], pet: 'Frosty' },
    },
  },
  barch: {
    id: 'barch', name: 'Barch Squad spam', legendId: '4000195', plan: 'spam',
    jitter: 0.45, scout: 0.4, edge: 1,
    variants: 12, sides: 2,
    grid: { op: [0, 1, 2, 3], arc: [0.45, 0.6, 0.72, 0.9], gap: [3, 6, 10], kingNear: [5, 9], wardenNear: [3, 6] },
    summary: '23 Barch Squads (15 Barbarians and 15 Archers each), 11 Earthquakes; no siege machine or Clan Castle',
    heroes: {
      queen: { hero: 'Archer Queen', gear: ['Giant Arrow', 'Action Figure'], pet: 'Frosty' },
      duke: { hero: 'Dragon Duke', gear: ['Rocket Backpack', 'Flame Blower'], pet: 'Phoenix' },
      warden: { hero: 'Grand Warden', gear: ['Fireball', 'Rage Gem'], pet: 'Sneezy' },
      king: { hero: 'Barbarian King', gear: ['Earthquake Boots', 'Spiky Ball'], pet: 'Spirit Fox' },
    },
  },
  throwers: {
    id: 'throwers', name: 'Throwers with Troop Launcher', legendId: '4000132_4000135', plan: 'throwers',
    jitter: 0.2, scout: 0.4, edge: 1,
    variants: 40, sides: 2, rounds: [[10, 1], [4, 2]],
    grid: { op: [0, 1, 2, 3], shift: [-5, 0, 5], lead: [3, 8, 14], flank: [4, 8], witchAt: [2, 8], totemFire: [400, 800, 1500], freezeFire: [700, 1800], invisLoss: [0.04, 0.08] },
    summary: '8 Throwers, 5 Healers, 3 Ruin Witches, Ice Golem, 2 Super Wall Breakers, 2 Balloons, 2 Super Barbarians, Headhunter, Troop Launcher (2 Ice Golems, 2 Rocket Balloons); 3 Earthquake, 4 Totem, Freeze, Invisibility, Poison',
    heroes: {
      // the three-Earthquake lists in the Legend data carry the Giant Arrow and Rocket Backpack snipe
      queen: { hero: 'Archer Queen', gear: ['Giant Arrow', 'Action Figure'], pet: 'Unicorn' },
      warden: { hero: 'Grand Warden', gear: ['Life Gem', 'Rage Gem'], pet: 'Sneezy' },
      duke: { hero: 'Dragon Duke', gear: ['Rocket Backpack', 'Revenge Deck'], pet: 'Phoenix' },
      king: { hero: 'Barbarian King', gear: ['Spiky Ball', 'Snake Bracelet'], pet: 'Spirit Fox' },
    },
  },
};
for (const a of Object.values(ARMIES)) Object.assign(a, real(a.legendId));

export const ARMY_LIST = Object.values(ARMIES).map((a) => ({ id: a.id, name: a.name, share: a.share, legend: a.legend, summary: a.summary }));
