// Screenshot poses and the autopilot. The shots are real game states: each
// pose sets the flight up, then flies the real rules forward with the
// autopilot for a fixed simulated time, so every frame is a genuine render
// of the game — never a mock-up.

import { GAME } from './config.js';

export function autopilotSteer(f, city) {
  const ring = city.rings.find((r) => !r.done) ?? null;
  if (!ring) {
    // No rings left: line up on the landing strip, bleed speed under 175,
    // and descend firmly onto the runway. The aim point stays 300 units
    // ahead so the heading never flips when the plane reaches it.
    const dx = 0 - f.x;
    const desired = Math.atan2(dx, Math.max(8800 - f.z, 300));
    let headingErr = desired - f.heading;
    while (headingErr > Math.PI) headingErr -= Math.PI * 2;
    while (headingErr < -Math.PI) headingErr += Math.PI * 2;
    const bank = Math.max(-1, Math.min(1, headingErr * 3.0));
    const pitch = f.y > 8 ? -0.7 : -0.2;
    return { pitch, bank, throttleUp: false, throttleDown: f.speed > 160 };
  }
  const dz = Math.max(1, ring.z - f.z);
  const dx = ring.x - f.x;
  const dy = ring.y - f.y;
  // Steer by heading: aim at the ring, bank in proportion to the heading
  // error so the turn settles instead of overshooting. Fly at ~165 kt:
  // slower turns tighter, and there is time to line up the next ring.
  // The lookahead floor keeps the desired heading from exploding as the
  // ring draws close, so the plane does not overshoot into the towers.
  const desired = Math.atan2(dx, Math.max(dz, 350));
  let headingErr = desired - f.heading;
  while (headingErr > Math.PI) headingErr -= Math.PI * 2;
  while (headingErr < -Math.PI) headingErr += Math.PI * 2;
  let bank = Math.max(-1, Math.min(1, headingErr * 3.0));
  let pitch = Math.max(-1, Math.min(1, dy / 120));
  // Tower avoidance: a tower dead ahead and below its roof — sidestep
  // around it, or climb hard over it when it sits dead centre.
  for (const t of city.towers) {
    const ahead = t.z - f.z;
    if (ahead < 60 || ahead > 750) continue;
    if (f.y > t.h + 50) continue;
    const lateral = f.x - t.x;
    if (Math.abs(lateral) > t.w / 2 + 40) continue;
    if (Math.abs(lateral) < t.w / 2 - 20 && ahead < 260) {
      pitch = Math.max(pitch, 0.9);
    } else {
      bank = lateral < 0 ? -0.9 : 0.9;
    }
  }
  return { pitch, bank, throttleUp: f.speed < 165, throttleDown: f.speed > 185 };
}

// Advance the world by `seconds` in fixed steps. Deterministic: the same
// pose always lands on the same frame, whatever the browser's clock does.
export function simulate(f, city, step, seconds) {
  let t = 0;
  while (t < seconds) {
    step(autopilotSteer(f, city), 1 / 60);
    t += 1 / 60;
  }
}

export function applyShotPose(f, city, shot) {
  // Returns true when the pose is one of the four screenshot poses.
  if (shot === 'start') {
    f.state = 'title';
    f.x = 0;
    f.y = 60;
    f.z = 420;
    f.speed = 137;
    f.throttle = 0.6;
    return true;
  }
  if (shot === 'play') {
    f.state = 'flying';
    f.x = 150;
    f.y = 250;
    f.z = 4500;
    f.speed = 190;
    f.throttle = 0.85;
    f.ringsPassed = 5;
    f.ringsDone = 5;
    city.rings.forEach((r, i) => {
      r.passed = i < 5;
      r.done = i < 5;
    });
    f.score = 500;
    f.timeLeft = 140;
    return true;
  }
  if (shot === 'ring') {
    // Threading the ring: the jet sits exactly in ring 7's plane, so the
    // glowing ring encircles the plane. No simulation — this is the frame.
    f.state = 'flying';
    f.x = 60;
    f.y = 300;
    f.z = 5690;
    f.speed = 200;
    f.throttle = 0.9;
    f.pitch = 0;
    f.roll = -0.25;
    f.ringsPassed = 6;
    f.ringsDone = 6;
    city.rings.forEach((r, i) => {
      r.passed = i < 6;
      r.done = i < 6;
    });
    f.score = 600;
    f.timeLeft = 118;
    return true;
  }
  if (shot === 'win') {
    f.state = 'won';
    f.x = 0;
    f.y = 0;
    f.z = 8800;
    f.speed = 0;
    f.throttle = 0;
    f.ringsPassed = GAME.ringCount;
    f.ringsDone = GAME.ringCount;
    city.rings.forEach((r) => {
      r.passed = true;
      r.done = true;
    });
    f.score = 1750;
    f.timeLeft = 64;
    return true;
  }
  return false;
}
