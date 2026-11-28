// stages.js — the six stages of Turkey Trot 4.
// Each stage is data: palette, weather, walls, hide spots, hazards,
// hunters, cages and the corn goal. Layouts are hand-placed (level-design:
// critical path first, then branches); corn is scattered by seeded RNG.
import { randRange } from './seed.js';

export const WORLD_W = 960;
export const WORLD_H = 600;

export const STAGE_DEFS = [
  {
    name: 'Farmyard Dawn', sub: 'Stage 1 — collect 8 corn, reach the gate',
    sky: '#E8A34C', ground: '#B4762F', groundAlt: '#A86A28', accent: '#7A8B5A',
    weather: 'leaves', cornNeeded: 8, knifeRain: 0, hunters: ['hank'],
    intro: 'Dawn on the farm. Farmer Hank is already up — and you are dinner.',
  },
  {
    name: 'Barn Night', sub: 'Stage 2 — lantern light, Biscuit is listening',
    sky: '#2A2140', ground: '#4A3626', groundAlt: '#41301F', accent: '#FFB84D',
    weather: 'fireflies', cornNeeded: 9, knifeRain: 0, hunters: ['hank', 'biscuit'],
    intro: 'The barn at night. Biscuit hears every dash. Sneak, don\'t sprint.',
  },
  {
    name: 'The Kitchen', sub: 'Stage 3 — ovens are hot, Marge throws cleavers',
    sky: '#3A2417', ground: '#8A6B4A', groundAlt: '#7D6042', accent: '#D94F2B',
    weather: 'steam', cornNeeded: 10, knifeRain: 0, hunters: ['hank', 'marge'],
    intro: 'Chef Marge is sharpening cleavers. The ovens are already hot.',
  },
  {
    name: 'The Dining Room', sub: 'Stage 4 — the table is set. For you.',
    sky: '#6E1F2A', ground: '#7A4A30', groundAlt: '#6E4229', accent: '#E8C15A',
    weather: 'motes', cornNeeded: 11, knifeRain: 0.55, hunters: ['hank', 'marge', 'rose'],
    intro: 'Grandma Rose guards the table. Knives fall from the chandelier.',
  },
  {
    name: 'Snowy Woods', sub: 'Stage 5 — traps in the snow, Jake is aiming',
    sky: '#7E9BB5', ground: '#CFE3EE', groundAlt: '#BFD6E6', accent: '#2E6E6A',
    weather: 'snow', cornNeeded: 10, knifeRain: 0.4, hunters: ['hank', 'biscuit', 'rose', 'jake'],
    intro: 'Snow hides the bear traps. Hunter Jake never misses twice.',
  },
  {
    name: 'River Crossing', sub: 'Finale — all five hunters. Cross the river!',
    sky: '#2E6E6A', ground: '#5E7A52', groundAlt: '#54704A', accent: '#E8C15A',
    weather: 'rain', cornNeeded: 10, knifeRain: 0.5, hunters: ['hank', 'biscuit', 'marge', 'rose', 'jake'],
    intro: 'The river is the last line. Cross the logs — and run for the woods!',
  },
];

const WALL_SETS = [
  // Stage 1: barn + fences + haystacks
  [
    { x: 60, y: 60, w: 150, h: 90 }, { x: 700, y: 70, w: 180, h: 60 },
    { x: 380, y: 250, w: 200, h: 40 }, { x: 120, y: 420, w: 160, h: 50 },
    { x: 640, y: 400, w: 200, h: 50 },
  ],
  // Stage 2: stalls + feed sacks
  [
    { x: 80, y: 90, w: 120, h: 170 }, { x: 760, y: 90, w: 120, h: 170 },
    { x: 340, y: 180, w: 280, h: 36 }, { x: 200, y: 380, w: 180, h: 40 },
    { x: 580, y: 380, w: 180, h: 40 }, { x: 430, y: 480, w: 100, h: 60 },
  ],
  // Stage 3: counters + stove island
  [
    { x: 60, y: 80, w: 220, h: 60 }, { x: 680, y: 80, w: 220, h: 60 },
    { x: 380, y: 220, w: 200, h: 60 }, { x: 100, y: 400, w: 180, h: 60 },
    { x: 660, y: 400, w: 180, h: 60 }, { x: 430, y: 480, w: 100, h: 50 },
  ],
  // Stage 4: the long table + sideboards
  [
    { x: 280, y: 230, w: 400, h: 70 }, { x: 80, y: 90, w: 130, h: 120 },
    { x: 750, y: 90, w: 130, h: 120 }, { x: 120, y: 440, w: 150, h: 50 },
    { x: 690, y: 440, w: 150, h: 50 },
  ],
  // Stage 5: pines + rocks
  [
    { x: 90, y: 80, w: 90, h: 90 }, { x: 780, y: 80, w: 90, h: 90 },
    { x: 400, y: 150, w: 160, h: 60 }, { x: 150, y: 380, w: 130, h: 70 },
    { x: 680, y: 380, w: 130, h: 70 }, { x: 440, y: 460, w: 80, h: 60 },
  ],
  // Stage 6: river banks + logs (river is a hazard band, not a wall)
  [
    { x: 80, y: 70, w: 110, h: 80 }, { x: 770, y: 70, w: 110, h: 80 },
    { x: 380, y: 120, w: 200, h: 44 }, { x: 120, y: 460, w: 140, h: 50 },
    { x: 700, y: 460, w: 140, h: 50 },
  ],
];

const HIDE_SETS = [
  [{ x: 300, y: 130, kind: 'hay' }, { x: 660, y: 300, kind: 'barrel' }, { x: 480, y: 500, kind: 'pumpkin' }],
  [{ x: 300, y: 300, kind: 'hay' }, { x: 650, y: 300, kind: 'barrel' }, { x: 480, y: 120, kind: 'barrel' }],
  [{ x: 300, y: 150, kind: 'barrel' }, { x: 660, y: 320, kind: 'pot' }, { x: 480, y: 520, kind: 'barrel' }],
  [{ x: 200, y: 300, kind: 'pot' }, { x: 760, y: 300, kind: 'pot' }, { x: 480, y: 120, kind: 'pie' }],
  [{ x: 280, y: 300, kind: 'bush' }, { x: 680, y: 300, kind: 'bush' }, { x: 480, y: 100, kind: 'bush' }],
  [{ x: 280, y: 300, kind: 'bush' }, { x: 680, y: 300, kind: 'bush' }, { x: 480, y: 520, kind: 'log' }],
];

const CAGE_SETS = [
  [{ x: 880, y: 520 }, { x: 80, y: 520 }],
  [{ x: 880, y: 520 }, { x: 480, y: 60 }],
  [{ x: 880, y: 520 }, { x: 80, y: 520 }],
  [{ x: 880, y: 520 }, { x: 480, y: 60 }],
  [{ x: 880, y: 520 }, { x: 80, y: 520 }],
  [{ x: 880, y: 520 }, { x: 480, y: 60 }],
];

const HUNTER_SPAWNS = {
  hank: { x: 480, y: 120 },
  biscuit: { x: 820, y: 300 },
  marge: { x: 480, y: 100 },
  rose: { x: 120, y: 300 },
  jake: { x: 850, y: 120 },
};

function farFromWalls(x, y, walls, pad = 26) {
  for (const w of walls) {
    if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) return false;
  }
  return true;
}

export function buildStage(index, rng) {
  const def = STAGE_DEFS[index];
  const walls = WALL_SETS[index].map((w) => ({ ...w }));
  const hides = HIDE_SETS[index].map((h) => ({ ...h, r: 24 }));
  const cages = CAGE_SETS[index].map((c) => ({ ...c, freed: false, progress: 0 }));
  // Scatter corn: at least 14 pieces so the goal is reachable with spares.
  const corn = [];
  let guard = 0;
  while (corn.length < 14 && guard++ < 400) {
    const x = randRange(rng, 50, WORLD_W - 50);
    const y = randRange(rng, 60, WORLD_H - 40);
    if (!farFromWalls(x, y, walls)) continue;
    if (corn.some((c) => Math.hypot(c.x - x, c.y - y) < 52)) continue;
    if (Math.hypot(x - 60, y - 520) < 60) continue; // keep the spawn clearing clear
    corn.push({ x, y, taken: false, golden: corn.length === 5 });
  }
  // Power-ups: one fixed-ish slot per stage, kind rotates by stage.
  const powerKinds = ['feather', 'shield', 'cornucopia', 'cloak', 'bomb', 'feather'];
  const powerups = [{
    x: 480, y: 300, kind: powerKinds[index], taken: false,
  }];
  // Hazards per stage.
  const ovens = index === 2 ? [{ x: 60, y: 200, w: 90, h: 70 }, { x: 810, y: 200, w: 90, h: 70 }] : [];
  const gravy = index === 2 ? [{ x: 400, y: 330, w: 160, h: 60 }]
    : index === 3 ? [{ x: 180, y: 330, w: 150, h: 55 }, { x: 630, y: 330, w: 150, h: 55 }] : [];
  const traps = index >= 4 ? [
    { x: 300, y: 200, armed: true, triggered: false },
    { x: 660, y: 200, armed: true, triggered: false },
    { x: 300, y: 450, armed: true, triggered: false },
    { x: 660, y: 450, armed: true, triggered: false },
  ] : [];
  // Stage 6: a river band across the middle; only two log bridges cross it.
  const river = index === 5 ? { y: 280, h: 70, bridges: [{ x: 300, w: 90 }, { x: 620, w: 90 }] } : null;
  const hunters = def.hunters.map((type) => {
    const s = HUNTER_SPAWNS[type];
    return { type, x: s.x, y: s.y };
  });
  return {
    index, def, walls, hides, cages, corn, powerups, ovens, gravy, traps, river,
    hunters, knifeRain: def.knifeRain, gate: { x: WORLD_W - 70, y: 40, w: 46, h: 70 },
    exitOpen: false,
  };
}
