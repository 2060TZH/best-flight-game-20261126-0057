// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// config.js — every tunable number for the game lives here.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});

  SKY.CONFIG = {
    // Canvas (fixed internal resolution; CSS scales it to the window).
    VIEW_W: 1280,
    VIEW_H: 720,

    // Course: pseudo-3D segments, OutRun style.
    SEG_LEN: 200,          // world units per segment
    SEG_COUNT: 72,         // 72 * 200 = 14400 units of course
    DRAW_DIST: 80,         // segments drawn ahead of the camera
    GROUND_HALF: 4200,     // half-width of the drawable ground, feet
    RUNWAY_HALF: 130,      // half-width of the runway strip, feet
    CAM_DEPTH: 0.84,       // camera depth factor for the perspective projection
    CAM_HEIGHT: 95,        // camera height above the plane, feet
    CAM_BACK: 520,         // camera distance behind the plane, feet
    FOG_START: 55,         // segments out where the haze starts eating the ground

    // Flight model.
    MAX_SPEED: 235,        // knots, full throttle level flight
    MIN_SPEED: 55,         // knots, below this the plane sinks
    LIFTOFF_SPEED: 95,     // knots, wheels leave the runway
    LAND_SPEED: 175,       // knots, fastest touchdown that still counts
    CLIMB_RATE: 150,       // feet per second at full climb
    SINK_RATE: 120,        // feet per second at full descent
    TURN_RATE: 190,        // feet per second of lateral movement at full bank
    MAX_ALT: 2400,         // feet, service ceiling
    DRAG: 0.12,            // speed lost per second with throttle closed
    THROTTLE_RATE: 0.55,   // throttle change per second

    // Game rules.
    RINGS: 8,
    RING_SCORE: 250,
    NEAR_SCORE: 50,
    LAND_SCORE: 500,
    TIME_LIMIT: 180,       // seconds
    LIVES: 3,
    CRASH_PENALTY: 0,      // score is kept; a life is lost instead

    // Ring course: [segment index, lateral offset in feet, height above ground in feet, radius in feet]
    RING_DEFS: [
      [10, -260, 420, 95],
      [18, 240, 520, 95],
      [26, -420, 640, 100],
      [34, 380, 560, 100],
      [42, -180, 760, 105],
      [50, 420, 700, 105],
      [56, -230, 620, 100],
      [60, 0, 480, 110]
    ],

    // Takeoff runway: segments 0..2. Landing runway: segments 62..71.
    TAKEOFF_END: 3,
    LAND_START: 62,

    // Dusk palette.
    SKY_TOP: '#171d3d',
    SKY_MID: '#6e4368',
    SKY_LOW: '#ff8f4d',
    SUN_X: 0.70,           // sun position as a fraction of the width
    SUN_Y: 0.40,           // sun position as a fraction of the height
    MOUNTAIN_FAR: '#5a3f6e',
    MOUNTAIN_NEAR: '#332847',
    FIELD_A: '#5c7a35',
    FIELD_B: '#4e6d2c',
    FOREST: '#2e4a26',
    WATER: '#2e5f8a',
    WATER_GLINT: '#ffb36b',
    RUNWAY: '#33373f',
    RUNWAY_LINE: '#ffd34d',
    RING_COLOR: '#ffc233',
    RING_GLOW: '#ff8a2a'
  };
})();
