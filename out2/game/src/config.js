// SKYLINE COURIER — Night City Run: every tunable number lives here.
// One clear job: constants, palette and the course layout. Nothing else.

export const GAME = {
  name: 'SKYLINE COURIER',
  subtitle: 'NIGHT CITY RUN',
  canvasW: 1280,
  canvasH: 720,
  horizonY: 300,
  focal: 620,
  timeLimit: 180,
  lives: 3,
  maxSpeed: 260,
  minSpeed: 80,
  takeoffSpeed: 120,
  landMaxSpeed: 175,
  ringCount: 10,
  ringRadius: 46,
  fuelDrain: 0.45,
  fuelPerRing: 7,
  courseEnd: 9200,
};

export const PALETTE = {
  skyTop: '#050818',
  skyMid: '#0d1030',
  skyLow: '#2a1445',
  horizonGlow: '#ff7a3c',
  horizonBand: '#c94b7a',
  moon: '#f5ecd7',
  star: '#dfe8ff',
  groundFar: '#0a0f24',
  groundNear: '#111831',
  road: '#1d2440',
  roadLine: '#ffd166',
  river: '#0e3a5c',
  riverShine: '#37b6ff',
  runway: '#303752',
  runwayLine: '#ffe9a8',
  runwayLight: '#5cff9d',
  buildingSide: '#141a33',
  buildingFront: '#1b2242',
  buildingTop: '#232c52',
  windowWarm: '#ffc46b',
  windowCool: '#7fd4ff',
  windowDim: '#3a4a7a',
  neon: ['#ff2e88', '#00e5ff', '#ffe14d', '#7CFC00', '#ff6b35', '#b967ff'],
  ring: '#00f0ff',
  ringCore: '#e8feff',
  planeBody: '#e8ecf4',
  planeBelly: '#8b93a8',
  planeStripe: '#ff2e63',
  planeCanopy: '#59d6ff',
  engineGlow: '#ffb347',
  hudText: '#ffffff',
  hudDim: '#9aa7c7',
  hudAccent: '#ffd166',
  hudDanger: '#ff4d6d',
  hudGood: '#39ff88',
};

// Ring course: x across the city corridor, y altitude, z distance down the course.
// The corridor weaves between tower blocks, over the river, then home to the strip.
export const RINGS = [
  { x: 0, y: 150, z: 900 },
  { x: -160, y: 210, z: 1700 },
  { x: 180, y: 280, z: 2500 },
  { x: -90, y: 330, z: 3300 },
  { x: 190, y: 240, z: 4100 },
  { x: -190, y: 360, z: 4900 },
  { x: 60, y: 300, z: 5700 },
  { x: -160, y: 420, z: 6500 },
  { x: 170, y: 270, z: 7300 },
  { x: 0, y: 180, z: 8000 },
];

export const RUNWAYS = {
  takeoff: { x: 0, z0: 0, z1: 620, width: 90 },
  landing: { x: 0, z0: 8300, z1: 9200, width: 110 },
};

// City blocks: two districts flank the flight corridor. Each block holds towers.
export const CITY = {
  corridorHalf: 150,
  blockXMin: 380,
  blockXMax: 780,
  blockStep: 210,
  towerMinH: 90,
  towerMaxH: 560,
  seed: 20261127,
};
