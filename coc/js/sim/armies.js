// The armies the simulator can play. Each is the most common real composition of one Legend
// League army "kind" (data/legend-th19.js), with the plan that plays it (plans.js).
// Real results against Town Hall 19 defenders are attached for comparison and calibration.

import { LEGEND } from '../../data/legend-th19.js';

const real = (id) => {
  const k = LEGEND.kinds.find((x) => x.id === id);
  const v = k?.vsSameOrHigher || k || {};
  return { share: k?.share || 0, legend: { stars: v.avgStars || 0, pct: v.avgDestruction || 0, three: v.threeStarRate || 0 } };
};

export const ARMIES = {
  lalo: {
    id: 'lalo', name: 'Balloon Squad LaLo', legendId: '4000199_4000188', plan: 'lalo',
    summary: '16 Balloon Squads, Ice Hound, 3 Inferno Dragons, Sky Wagon (Dragon, Ice Hound); 3 Earthquake, 3 Freeze, 2 Totem, Poison, Overgrowth, 4 Haste',
    heroes: {
      warden: { hero: 'Grand Warden', gear: ['Eternal Tome', 'Life Gem'], pet: 'Sneezy', air: true },
      duke: { hero: 'Dragon Duke', gear: ['Rocket Backpack', 'Electro Fangs'], pet: 'Phoenix' },
      queen: { hero: 'Archer Queen', gear: ['Giant Arrow', 'Action Figure'], pet: 'Frosty' },
      prince: { hero: 'Minion Prince', gear: ['Dark Crown', 'Dark Orb'], pet: 'Greedy Raven' },
    },
  },
  bowlers: {
    id: 'bowlers', name: 'Super Bowler smash', legendId: '4000080_4000135', plan: 'smash',
    summary: '5 Super Bowlers, 5 Healers, 2 Ice Golems, 3 Super Wall Breakers, Troop Launcher (Balloon, Super Valkyrie, Super Yeti); 3 Rage, 3 Invisibility, 2 Freeze, Totem, Poison',
    heroes: {
      king: { hero: 'Barbarian King', gear: ['Spiky Ball', 'Snake Bracelet'], pet: 'Frosty' },
      queen: { hero: 'Archer Queen', gear: ['Monolith Arrow', 'Action Figure'], pet: 'Angry Jelly' },
      warden: { hero: 'Grand Warden', gear: ['Eternal Tome', 'Heroic Torch'], pet: 'Poison Lizard' },
      duke: { hero: 'Dragon Duke', gear: ['Stun Blaster', 'Electro Fangs'], pet: 'Spirit Fox' },
    },
  },
};
for (const a of Object.values(ARMIES)) Object.assign(a, real(a.legendId));

export const ARMY_LIST = Object.values(ARMIES).map((a) => ({ id: a.id, name: a.name, share: a.share, legend: a.legend, summary: a.summary }));
