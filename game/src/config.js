// SKYLINE COURIER — tuning for a readable, fair flight game.
// All numbers here are mine: speeds in knots, heights in feet, times in seconds.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  focalLength: 520,
  horizonY: 300,
  startSpeed: 95,
  minSpeed: 55,
  maxSpeed: 185,
  cruiseAltitude: 420,
  groundClearance: 40,
  ringCount: 8,
  ringRadius: 58,
  timeLimit: 150,
  lives: 3,
  terrainSeed: 20261126,
  valleyHalfWidth: 900,
  runwayLength: 900,
  runwayWidth: 90,
  colors: {
    skyTop: "#1b3a6b",
    skyMid: "#5b8fc9",
    skyLow: "#f2c98a",
    sun: "#ffd97a",
    sea: "#2f6fb2",
    fieldA: "#7da05a",
    fieldB: "#a8b45e",
    forest: "#3f7a44",
    rock: "#8a7f74",
    snow: "#eef3f6",
    road: "#5c564e",
    runway: "#3a3f46",
    runwayLine: "#f5f0dc",
    ring: "#ffcf3d",
    ringGlow: "#ff9d2e",
    hud: "#e8f6ff",
    hudDim: "#9fc4de",
    panel: "#101c2b",
    panelEdge: "#2c4a63",
    gaugeGreen: "#4be38a",
    gaugeAmber: "#ffc44d",
    gaugeRed: "#ff5d5d",
  },
};

export const RING_POINTS = 250;
export const LANDING_BONUS = 500;
export const TIME_BONUS_PER_SECOND = 10;
