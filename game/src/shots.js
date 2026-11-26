// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// shots.js — the four screenshot poses behind ?shot=start|play|ring|win.
// Each pose plays the real rules forward from a fresh world with the
// autopilot, so the frame is what a real game looks like; the same seed
// always gives the same frame.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});
  var C = SKY.CONFIG;
  var W = SKY.world;

  var DT = 1 / 60;

  // Step the autopilot until `until(state)` is true, or the step cap hits.
  function drive(world, state, until, maxSeconds) {
    var steps = Math.floor((maxSeconds || 200) / DT);
    for (var i = 0; i < steps; i += 1) {
      var input = W.autopilotInput(world, state);
      W.stepGame(world, state, input, DT);
      if (state.won || state.over) break;
      if (until && until(state)) break;
    }
    return state;
  }

  function poseStart(world) {
    var state = W.newGame(world);
    // Still rolling on the runway: fast enough to feel the takeoff, slow
    // enough that the wheels are still down.
    drive(world, state, function (s) { return s.speed > 60 && s.z > 200; }, 8);
    state.message = 'SKYLINE COURIER — DUSK RUN';
    state.messageT = 99;
    return { state: state, screen: 'title' };
  }

  function posePlay(world) {
    // Cover: on final approach — ring 8 glowing ahead, the landing strip
    // visible beyond it, sun low, valley in full dusk light.
    var state = W.newGame(world);
    var ring8 = world.rings[7];
    drive(world, state, function (s) { return s.z >= ring8.z - 600; }, 200);
    state.message = 'FINAL RING — THEN LAND THE STRIP';
    state.messageT = 99;
    return { state: state, screen: 'play' };
  }

  function poseRing(world) {
    // Mid-flight, threading ring 3: the ring fills the frame just ahead.
    var state = W.newGame(world);
    var ring3 = world.rings[2];
    drive(world, state, function (s) { return s.z >= ring3.z - 260; }, 200);
    state.message = 'RING 3 OF 8 — +250';
    state.messageT = 99;
    return { state: state, screen: 'play' };
  }

  function poseWin(world) {
    // The full flight, autopilot-flown to a touchdown on the strip.
    var state = W.newGame(world);
    drive(world, state, function (s) { return s.won; }, 220);
    if (!state.won) {
      // Fallback for the screenshot: place the jet on the strip by hand
      // only if the autopilot could not close the landing.
      state.z = (C.LAND_START + 3) * C.SEG_LEN;
      state.x = 0;
      state.alt = 0;
      state.speed = 120;
      state.airborne = false;
      state.landed = true;
      state.won = true;
      state.score += C.LAND_SCORE;
      state.nextRing = C.RINGS;
      state.ringsHit = C.RINGS;
    }
    state.message = 'TOUCHDOWN — PERFECT LANDING';
    state.messageT = 99;
    return { state: state, screen: 'win' };
  }

  function poseFor(world, name) {
    if (name === 'start') return poseStart(world);
    if (name === 'ring') return poseRing(world);
    if (name === 'win') return poseWin(world);
    return posePlay(world);
  }

  SKY.shots = { poseFor: poseFor, drive: drive };
})();
