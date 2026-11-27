// The night city: towers, windows, neon, the river, the runways and the rings.
// One clear job: build the whole world from the seed and answer "what is
// near the plane" questions. No drawing here, no DOM, no sound.

import { CITY, PALETTE, RINGS, RUNWAYS } from './config.js';
import { mulberry32, pick, range, rangeInt } from './random.js';

export function buildCity() {
  const rand = mulberry32(CITY.seed);
  const towers = [];
  // Two districts flank the corridor; each block holds one or two towers.
  for (let side = -1; side <= 1; side += 2) {
    for (let z = 700; z < 8300; z += CITY.blockStep) {
      const count = rand() < 0.45 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const w = range(rand, 70, 150);
        const d = range(rand, 70, 150);
        const h = range(rand, CITY.towerMinH, CITY.towerMaxH);
        const x = side * range(rand, CITY.blockXMin, CITY.blockXMax - w);
        const tz = z + range(rand, -40, 40);
        towers.push(makeTower(rand, x, tz, w, d, h));
      }
    }
  }
  // Two landmark spires stand guard over the river crossing.
  towers.push(makeTower(rand, -420, 3950, 130, 130, 640, true));
  towers.push(makeTower(rand, 420, 4250, 130, 130, 600, true));
  // Downtown cluster: the tallest blocks, right where ring 6 and 7 fly.
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    towers.push(makeTower(rand, side * range(rand, 380, 520), 5200 + i * 170,
      range(rand, 110, 160), range(rand, 110, 160), range(rand, 480, 620), i === 2));
  }
  towers.sort((a, b) => b.z - a.z);
  return {
    towers,
    rings: RINGS.map((r, i) => ({ ...r, index: i, passed: false, done: false, burst: 0 })),
    river: { z0: 3800, z1: 4400, x0: -780, x1: 780 },
    searchlights: [
      { x: -420, z: 3950, phase: 0.0, color: '#9be7ff' },
      { x: 420, z: 4250, phase: 2.1, color: '#ffd166' },
      { x: -480, z: 6100, phase: 4.2, color: '#ff9de2' },
    ],
  };
}

function makeTower(rand, x, z, w, d, h, beacon = false) {
  const cols = Math.max(3, Math.floor(w / 22));
  const rows = Math.max(4, Math.floor(h / 26));
  const windows = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rand() < 0.52) {
        windows.push({
          u: (c + 0.18) / cols,
          v: (r + 0.2) / rows,
          color: rand() < 0.68 ? PALETTE.windowWarm : PALETTE.windowCool,
          bright: rand() < 0.22,
        });
      }
    }
  }
  return {
    x, z, w, d, h, windows, beacon,
    neon: rand() < 0.4 ? pick(rand, PALETTE.neon) : null,
    neonSide: rand() < 0.5 ? 'front' : 'side',
    floors: rows,
    id: rangeInt(rand, 100, 999),
  };
}

export function towersNear(city, z, ahead) {
  // Towers between z and z + ahead, already sorted far-to-near by buildCity.
  return city.towers.filter((t) => t.z >= z - 120 && t.z <= z + ahead);
}

export function ringAt(city, index) {
  return city.rings[index] ?? null;
}

export function nextRing(city, passed) {
  return city.rings.find((r) => !r.done) ?? null;
}

export function overRiver(city, z) {
  return z >= city.river.z0 && z <= city.river.z1;
}

export function onRunway(z) {
  if (z >= RUNWAYS.takeoff.z0 && z <= RUNWAYS.takeoff.z1) return 'takeoff';
  if (z >= RUNWAYS.landing.z0 && z <= RUNWAYS.landing.z1) return 'landing';
  return null;
}

export function runwayCenterX(z) {
  return 0;
}
