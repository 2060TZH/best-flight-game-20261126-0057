// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// world.js — the course, the projection math and the flight rules.
// Pure logic: no DOM, no canvas, so Node can load it for tests.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});
  var C = SKY.CONFIG;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Smooth hump: 0 at the edges, 1 in the middle of [a, b].
  function hump(t, a, b) {
    if (t <= a || t >= b) return 0;
    var u = (t - a) / (b - a);
    return Math.sin(u * Math.PI);
  }

  // Build the whole course from one seed.
  function createWorld(seed) {
    var rng = SKY.rng.makeRng(seed);
    var segs = [];
    var cx = 0;
    var i, elev, ground, riverX, trees, j;

    for (i = 0; i < C.SEG_COUNT; i += 1) {
      // Gentle S-curves: the valley winds left and right.
      var curve = 0.55 * Math.sin(i * 0.16) + 0.35 * Math.sin(i * 0.07 + 2.0);
      cx += curve * C.SEG_LEN * 0.045;

      // Rolling hills plus one real mountain pass in the middle.
      elev = 90 * Math.sin(i * 0.35) + 60 * Math.sin(i * 0.13 + 1.3)
        + 430 * hump(i, 37, 53);
      // Both runways are flat.
      if (i < C.TAKEOFF_END) elev = 0;
      if (i >= C.LAND_START) elev = 40;

      ground = (i % 2 === 0) ? 'fieldA' : 'fieldB';
      if ((i >= 14 && i <= 17) || (i >= 30 && i <= 33) || (i >= 46 && i <= 49)) ground = 'forest';
      if (i < C.TAKEOFF_END || i >= C.LAND_START) ground = 'runway';

      // The river winds across the valley in two stretches.
      riverX = null;
      if (i >= 20 && i <= 23) riverX = 500 * Math.sin(i * 0.9) - 200;
      if (i >= 54 && i <= 55) riverX = 300 * Math.sin(i * 0.7) + 600;

      trees = [];
      if (ground === 'forest') {
        for (j = 0; j < 7; j += 1) {
          trees.push({ x: (rng() * 2 - 1) * 3600, s: 26 + rng() * 42 });
        }
      } else if (ground === 'fieldA' || ground === 'fieldB') {
        for (j = 0; j < 2; j += 1) {
          if (rng() < 0.5) trees.push({ x: (rng() * 2 - 1) * 3400, s: 20 + rng() * 26 });
        }
      }

      segs.push({ i: i, z: i * C.SEG_LEN, cx: cx, curve: curve, elev: elev, ground: ground, riverX: riverX, trees: trees });
    }

    // Smooth the runway joins so the ground does not jump.
    for (i = C.TAKEOFF_END; i < C.TAKEOFF_END + 3 && i < segs.length; i += 1) {
      segs[i].elev = segs[C.TAKEOFF_END - 1].elev * (1 - (i - C.TAKEOFF_END + 1) / 3) + segs[i].elev * ((i - C.TAKEOFF_END + 1) / 3);
    }

    var rings = [];
    for (i = 0; i < C.RING_DEFS.length; i += 1) {
      var d = C.RING_DEFS[i];
      // x is the offset from the valley centreline; wx is the world x used
      // for drawing, so the ring stays over the valley as it winds.
      rings.push({ seg: d[0], z: d[0] * C.SEG_LEN, x: d[1], wx: segs[d[0]].cx + d[1], alt: d[2], r: d[3], passed: false, hit: false });
    }

    // Dusk clouds: three parallax layers.
    var clouds = [];
    for (i = 0; i < 26; i += 1) {
      clouds.push({
        x: rng() * 1.4 - 0.2, y: 0.06 + rng() * 0.24,
        w: 90 + rng() * 190, h: 14 + rng() * 22,
        layer: i % 3, speed: 0.004 + rng() * 0.01
      });
    }

    return { seed: seed, segs: segs, rings: rings, clouds: clouds, length: C.SEG_COUNT * C.SEG_LEN };
  }

  function segIndexAt(world, z) {
    var i = Math.floor(z / C.SEG_LEN);
    if (i < 0) i = 0;
    if (i > world.segs.length - 1) i = world.segs.length - 1;
    return i;
  }

  // Ground elevation (feet) at distance z, linearly interpolated.
  function groundElevAt(world, z) {
    var i = segIndexAt(world, z);
    var s0 = world.segs[i];
    var s1 = world.segs[Math.min(i + 1, world.segs.length - 1)];
    var t = (z - s0.z) / C.SEG_LEN;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return s0.elev + (s1.elev - s0.elev) * t;
  }

  // Valley centreline lateral offset (feet) at distance z.
  function courseXAt(world, z) {
    var i = segIndexAt(world, z);
    var s0 = world.segs[i];
    var s1 = world.segs[Math.min(i + 1, world.segs.length - 1)];
    var t = (z - s0.z) / C.SEG_LEN;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return s0.cx + (s1.cx - s0.cx) * t;
  }

  // Course heading (degrees) at distance z, from the centreline slope.
  function headingAt(world, z) {
    var a = courseXAt(world, z);
    var b = courseXAt(world, z + C.SEG_LEN);
    return Math.atan2(b - a, C.SEG_LEN) * 180 / Math.PI;
  }

  // Perspective projection. Returns {x, y, scale} in screen pixels, or null
  // when the point is behind the camera.
  function project(camX, camY, camZ, wx, wy, wz, viewW, viewH) {
    var dz = wz - camZ;
    if (dz < 12) return null;
    var scale = C.CAM_DEPTH / dz;
    return {
      x: viewW / 2 + scale * (wx - camX) * (viewW / 2),
      y: viewH * 0.42 - scale * (wy - camY) * (viewH / 2),
      scale: scale,
      w: scale * (viewW / 2)
    };
  }

  function newGame(world) {
    return {
      z: 0, x: 0, alt: 0, speed: 0, throttle: 0.55,
      airborne: false, bank: 0, heading: 0,
      score: 0, lives: C.LIVES, nextRing: 0,
      timeLeft: C.TIME_LIMIT, over: false, won: false,
      message: '', messageT: 0, invuln: 0,
      ringsHit: 0, ringsNear: 0, takeoffDone: false,
      flash: 0, landed: false
    };
  }

  function setMessage(state, text, seconds) {
    state.message = text;
    state.messageT = seconds || 2.2;
  }

  function respawn(state, world) {
    var idx = Math.max(0, state.nextRing - 1);
    var ring = world.rings[idx];
    var back = ring ? ring.z - 700 : 0;
    state.z = Math.max(0, back);
    state.x = ring ? ring.x : 0;
    state.alt = ring ? ring.alt : 420;
    state.speed = 130;
    state.throttle = 0.8;
    state.airborne = true;
    state.invuln = 2.5;
    state.bank = 0;
    setMessage(state, 'BACK IN THE AIR — RING ' + (state.nextRing + 1) + ' OF ' + C.RINGS, 2.2);
  }

  function crash(state, world, reason) {
    state.lives -= 1;
    state.flash = 0.55;
    state.airborne = false;
    if (state.lives <= 0) {
      state.over = true;
      state.won = false;
      setMessage(state, 'OUT OF LIVES — ' + reason, 4);
      return { type: 'lose', reason: reason };
    }
    setMessage(state, 'CRASHED — ' + reason + '  ·  ' + state.lives + (state.lives === 1 ? ' LIFE' : ' LIVES') + ' LEFT', 2.5);
    respawn(state, world);
    return { type: 'crash', reason: reason };
  }

  // One physics step. input: {pitch -1..1 (up positive), turn -1..1,
  // throttleUp, throttleDown, boost}. Returns an array of events.
  function stepGame(world, state, input, dt) {
    var events = [];
    if (state.over || state.won) return events;
    if (dt > 0.05) dt = 0.05;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.won = false;
      setMessage(state, 'TIME UP — OUT OF TIME', 4);
      events.push({ type: 'lose', reason: 'timeout' });
      return events;
    }
    if (state.messageT > 0) state.messageT -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (state.invuln > 0) state.invuln -= dt;

    // Throttle.
    if (input.throttleUp) state.throttle += C.THROTTLE_RATE * dt;
    if (input.throttleDown) state.throttle -= C.THROTTLE_RATE * dt;
    if (input.boost) state.throttle = 1;
    state.throttle = clamp(state.throttle, 0, 1);

    // Speed chases the throttle setting.
    var targetSpeed = C.MIN_SPEED + state.throttle * (C.MAX_SPEED - C.MIN_SPEED);
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.55);
    if (!state.airborne) state.speed += state.throttle * 26 * dt; // runway roll push

    // Bank follows the turn input, smoothed.
    var turn = clamp(input.turn || 0, -1, 1);
    var pitch = clamp(input.pitch || 0, -1, 1);
    state.bank += (turn - state.bank) * Math.min(1, dt * 4.5);

    // Lateral movement.
    var speedFactor = 0.35 + 0.65 * (state.speed / C.MAX_SPEED);
    state.x += turn * C.TURN_RATE * speedFactor * dt;

    // Altitude.
    if (state.airborne) {
      var climb = pitch * C.CLIMB_RATE * (0.5 + 0.5 * (state.speed / C.MAX_SPEED));
      state.alt += climb * dt;
      if (state.speed < C.MIN_SPEED) state.alt -= (C.MIN_SPEED - state.speed) * 0.55 * dt;
      if (state.alt > C.MAX_ALT) state.alt = C.MAX_ALT;
    }

    // Forward motion (knots -> feet per second).
    state.z += state.speed * 1.68781 * dt;
    state.heading = headingAt(world, state.z) + state.bank * 16;

    var ground = groundElevAt(world, state.z);

    // Takeoff: wheels leave the runway once fast enough and pulling up.
    if (!state.airborne && state.speed >= C.LIFTOFF_SPEED && pitch > 0.15) {
      state.airborne = true;
      state.alt = 6;
      setMessage(state, 'AIRBORNE — GEAR UP', 1.8);
      events.push({ type: 'takeoff' });
    }

    // Ran off the end of the takeoff runway without lifting off.
    if (!state.airborne && state.z > (C.TAKEOFF_END + 2) * C.SEG_LEN) {
      events.push(crash(state, world, 'RAN OFF THE RUNWAY'));
      return events;
    }

    // Valley walls.
    if (Math.abs(state.x) > 980 && state.invuln <= 0) {
      events.push(crash(state, world, 'HIT THE VALLEY WALL'));
      return events;
    }

    // Rings: check crossing the ring's z plane.
    if (state.nextRing < world.rings.length) {
      var ring = world.rings[state.nextRing];
      if (state.z >= ring.z) {
        var dx = Math.abs(state.x - ring.x);
        var dy = Math.abs(state.alt - ring.alt);
        if (dx < ring.r * 0.85 && dy < ring.r * 0.85) {
          ring.passed = true;
          ring.hit = true;
          state.ringsHit += 1;
          state.score += C.RING_SCORE;
          setMessage(state, 'RING ' + (state.nextRing + 1) + ' OF ' + C.RINGS + '  —  +' + C.RING_SCORE, 1.8);
          events.push({ type: 'ring', index: state.nextRing, score: C.RING_SCORE });
        } else if (dx < ring.r * 2.1 && dy < ring.r * 2.1) {
          ring.passed = true;
          state.ringsNear += 1;
          state.score += C.NEAR_SCORE;
          setMessage(state, 'NEAR MISS  —  +' + C.NEAR_SCORE, 1.6);
          events.push({ type: 'near', index: state.nextRing, score: C.NEAR_SCORE });
        } else {
          ring.passed = true;
          setMessage(state, 'MISSED RING ' + (state.nextRing + 1), 1.6);
          events.push({ type: 'miss', index: state.nextRing });
        }
        state.nextRing += 1;
      }
    }

    // Landing: all rings done, low and slow over the landing strip.
    var inLandingZone = state.nextRing >= world.rings.length
      && state.z >= C.LAND_START * C.SEG_LEN
      && state.z <= world.length;
    if (state.airborne && inLandingZone && state.alt < 45) {
      if (Math.abs(state.x) < C.RUNWAY_HALF && state.speed < C.LAND_SPEED) {
        var bonus = C.LAND_SCORE + Math.round(state.timeLeft) * 5;
        state.score += bonus;
        state.won = true;
        state.landed = true;
        state.airborne = false;
        state.alt = 0;
        setMessage(state, 'TOUCHDOWN — PERFECT LANDING  +' + bonus, 4);
        events.push({ type: 'win', bonus: bonus });
        return events;
      }
      if (state.alt <= 2 && state.invuln <= 0) {
        events.push(crash(state, world, 'HARD LANDING'));
        return events;
      }
    }

    // Terrain collision.
    if (state.airborne && state.alt <= 2 && state.invuln <= 0) {
      events.push(crash(state, world, 'HIT THE TERRAIN'));
      return events;
    }
    if (state.airborne && state.alt < 0) state.alt = 0;

    return events;
  }

  // Autopilot used by the screenshot poses and the Node test: steer at the
  // next ring, keep the throttle high, flare for the landing.
  function autopilotInput(world, state) {
    var input = { pitch: 0, turn: 0, throttleUp: false, throttleDown: false, boost: false };
    var target = null;
    if (state.nextRing < world.rings.length) {
      target = world.rings[state.nextRing];
    } else {
      target = { x: 0, alt: 60 };
    }
    var dx = target.x - state.x;
    input.turn = clamp(dx / 120, -1, 1);
    var dy = target.alt - state.alt;
    input.pitch = clamp(dy / 200, -1, 1);
    if (!state.airborne) {
      input.throttleUp = true;
      input.pitch = 1;
    } else if (state.nextRing >= world.rings.length && state.z >= C.LAND_START * C.SEG_LEN) {
      // Final approach: pull the throttle back and sink onto the strip.
      input.throttleDown = state.speed > 150;
      input.pitch = clamp((30 - state.alt) / 120, -1, 1);
    } else if (Math.abs(dx) > 160) {
      // Lined up badly: slow down to buy time to get across the valley.
      input.throttleDown = state.speed > 180;
      input.throttleUp = state.speed < 175;
    } else if (state.speed < 200) {
      input.throttleUp = true;
    }
    return input;
  }

  SKY.world = {
    clamp: clamp, createWorld: createWorld, segIndexAt: segIndexAt,
    groundElevAt: groundElevAt, courseXAt: courseXAt, headingAt: headingAt,
    project: project, newGame: newGame, stepGame: stepGame,
    autopilotInput: autopilotInput, setMessage: setMessage
  };
})();
