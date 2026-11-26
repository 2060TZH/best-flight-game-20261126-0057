// SKYLINE COURIER flight model: no drawing, no browser here, just
// distance, altitude, heading, speed, rings, terrain and the clock.
// step() advances one fixed step and returns what happened as flags.
import { CONFIG, LANDING_BONUS, RING_POINTS, TIME_BONUS_PER_SECOND } from "./config.js";
import { clamp, makeRng, wrapAngle } from "./random.js";

export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_WIN = 4;
export const EVENT_OVER = 8;
export const EVENT_LAND = 16;

export function terrainHeightAt(dist, x, peaks) {
  if (dist < CONFIG.runwayLength && Math.abs(x) < 70) return 0;
  const riverX = -180 + 140 * Math.sin(dist * 0.0009 + 1.2);
  if (Math.abs(x - riverX) < 55) return 6;
  let h = 55 + 45 * Math.sin(dist * 0.0011 + 0.6) + 28 * Math.sin(dist * 0.0027 + 2.1);
  h += 22 * Math.sin(x * 0.004 + dist * 0.0004);
  const edge = Math.max(0, (Math.abs(x) - 560) / 340);
  h += edge * edge * 520 * (0.75 + 0.25 * Math.sin(dist * 0.0017 + x * 0.001));
  for (const peak of peaks) {
    const dd = dist - peak.dist;
    const dx = x - peak.x;
    const d2 = dd * dd + dx * dx;
    if (d2 < 90000) h += peak.height * (1 - d2 / 90000);
  }
  return Math.max(0, h);
}

export function createFlight(seed) {
  const rng = makeRng(seed || CONFIG.terrainSeed);
  const peaks = [];
  for (let i = 0; i < 26; i += 1) {
    peaks.push({
      dist: 1200 + i * 620 + rng.range(-180, 180),
      x: rng.pick([-1, 1]) * rng.range(660, 880),
      height: rng.range(140, 320),
    });
  }
  const clouds = [];
  for (let i = 0; i < 22; i += 1) {
    clouds.push({
      dist: 600 + i * 750 + rng.range(-200, 200),
      x: rng.range(-850, 850),
      y: rng.range(520, 900),
      size: rng.range(90, 240),
    });
  }
  const rings = [];
  let ringDist = 1500;
  for (let i = 0; i < CONFIG.ringCount; i += 1) {
    ringDist += rng.range(900, 1250);
    rings.push({
      dist: ringDist,
      x: rng.range(-420, 420),
      y: rng.range(240, 560),
      radius: CONFIG.ringRadius,
      passed: false,
      missed: false,
    });
  }
  const finalDist = ringDist + 1600;

  const state = {
    dist: 0,
    x: 0,
    altitude: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0.35,
    score: 0,
    lives: CONFIG.lives,
    timeLeft: CONFIG.timeLimit,
    ringsCleared: 0,
    nextRing: 0,
    status: "title",
    message: "",
    flash: 0,
    peaks,
    clouds,
    rings,
    finalDist,
    best: 0,
  };

  function reset() {
    state.dist = 0;
    state.x = 0;
    state.altitude = 0;
    state.heading = 0;
    state.pitch = 0;
    state.roll = 0;
    state.speed = 0;
    state.throttle = 0.35;
    state.score = 0;
    state.lives = CONFIG.lives;
    state.timeLeft = CONFIG.timeLimit;
    state.ringsCleared = 0;
    state.nextRing = 0;
    state.status = "play";
    state.message = "";
    state.flash = 0;
    for (const ring of rings) {
      ring.passed = false;
      ring.missed = false;
    }
  }

  function groundHere() {
    return terrainHeightAt(state.dist, state.x, peaks);
  }

  function step(dt, input) {
    let events = 0;
    if (state.status !== "play") return events;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.status = "over";
      state.message = "Out of time — the courier run ended.";
      return EVENT_OVER;
    }
    if (input.throttleUp) state.throttle = clamp(state.throttle + dt * 0.45, 0, 1);
    if (input.throttleDown) state.throttle = clamp(state.throttle - dt * 0.6, 0, 1);
    const targetSpeed = CONFIG.minSpeed + state.throttle * (CONFIG.maxSpeed - CONFIG.minSpeed);
    state.speed += clamp(targetSpeed - state.speed, -55 * dt, 38 * dt);
    if (input.mouseActive && Math.abs(input.mouseX) > 0.08) {
      state.roll = clamp(input.mouseX * 55, -48, 48);
    } else {
      const rollTarget = (input.right ? 32 : 0) - (input.left ? 32 : 0);
      state.roll += clamp(rollTarget - state.roll, -160 * dt, 160 * dt);
    }
    state.heading = wrapAngle(state.heading + state.roll * 0.42 * dt);
    // Self-levelling: with the wings level the nose eases back to
    // straight ahead, so a player does not have to counter-steer
    // perfectly after every turn.
    if (Math.abs(state.roll) < 5) {
      state.heading = wrapAngle(state.heading * (1 - 0.7 * dt));
    }
    const pitchTarget = (input.up ? 9 : 0) - (input.down ? 11 : 0);
    state.pitch += clamp(pitchTarget - state.pitch, -70 * dt, 70 * dt);
    const lift = state.speed >= 72 ? 1 : state.speed / 72;
    state.altitude += (Math.sin((state.pitch * Math.PI) / 180) * state.speed * 1.35 * lift - (1 - lift) * 55) * dt;
    state.altitude = clamp(state.altitude, 0, 1250);
    const forward = state.speed * 1.45 * dt;
    state.dist += forward;
    state.x += Math.sin((state.heading * Math.PI) / 180) * forward + Math.sin((state.roll * Math.PI) / 180) * forward * 0.35;
    state.x = clamp(state.x, -CONFIG.valleyHalfWidth, CONFIG.valleyHalfWidth);
    if (state.flash > 0) state.flash -= dt;

    const ring = rings[state.nextRing];
    if (ring && state.dist >= ring.dist) {
      const dx = state.x - ring.x;
      const dy = state.altitude - ring.y;
      const gap = Math.sqrt(dx * dx + dy * dy);
      if (gap < ring.radius + 34) {
        ring.passed = true;
        state.ringsCleared += 1;
        state.score += RING_POINTS;
        state.timeLeft = Math.min(CONFIG.timeLimit, state.timeLeft + 6);
        state.flash = 0.6;
        state.message = `Ring ${state.ringsCleared} of ${CONFIG.ringCount} — +${RING_POINTS}`;
        events |= EVENT_RING;
      } else {
        ring.missed = true;
        state.message = "Ring missed — keep flying, the next one is ahead.";
      }
      state.nextRing += 1;
    }

    if (state.nextRing >= rings.length && state.dist >= finalDist) {
      if (state.ringsCleared < 6) {
        state.status = "over";
        state.message = `Run ended at the strip — only ${state.ringsCleared} of ${CONFIG.ringCount} rings. Fly more rings to win.`;
        events |= EVENT_OVER;
        return events;
      }
      if (state.altitude < 90 && Math.abs(state.x) < 120 && state.speed < 120) {
        state.score += LANDING_BONUS + Math.floor(state.timeLeft) * TIME_BONUS_PER_SECOND;
        state.status = "win";
        state.message = `Landed clean on the strip — +${LANDING_BONUS} landing bonus.`;
        events |= EVENT_LAND | EVENT_WIN;
      } else {
        state.status = "win";
        state.message = "All rings flown — courier run complete.";
        events |= EVENT_WIN;
      }
      return events;
    }

    const ground = groundHere();
    if (state.altitude <= ground + CONFIG.groundClearance && state.dist > CONFIG.runwayLength) {
      state.lives -= 1;
      state.flash = 1;
      if (state.lives <= 0) {
        state.status = "over";
        state.message = "Crashed into the terrain — run over.";
        events |= EVENT_CRASH | EVENT_OVER;
      } else {
        state.altitude = ground + 260;
        state.speed = Math.max(80, state.speed * 0.6);
        state.x = clamp(state.x * 0.4, -500, 500);
        state.heading = 0;
        state.roll = 0;
        state.pitch = 4;
        state.message = `Terrain strike — ${state.lives} ${state.lives === 1 ? "life" : "lives"} left. Climb!`;
        events |= EVENT_CRASH;
      }
    }
    return events;
  }

  return { state, reset, step, groundHere, rings, peaks, clouds, finalDist };
}
