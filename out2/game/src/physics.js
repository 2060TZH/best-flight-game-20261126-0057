// The flight model: throttle, pitch, bank, fuel, rings, crashes and landings.
// One clear job: pure rules. No drawing, no sound, no DOM — Node can import
// this file and fly it, which is how the physics test works.

import { GAME, RINGS, RUNWAYS } from './config.js';
import { onRunway } from './city.js';

export function newFlight() {
  return {
    x: 0,
    y: 4,
    z: 40,
    speed: 0,
    throttle: 0,
    pitch: 0,
    roll: 0,
    heading: 0,
    fuel: 100,
    lives: GAME.lives,
    ringsPassed: 0,
    ringsDone: 0,
    score: 0,
    timeLeft: GAME.timeLimit,
    state: 'title', // title | flying | crashed | landed | won | lost
    paused: false,
    help: false,
    message: '',
    messageAt: 0,
    crashReason: '',
    landedAt: null,
    groundSpeedAtTouch: 0,
  };
}

export function resetFlight(f) {
  const fresh = newFlight();
  Object.assign(f, fresh);
  return f;
}

// steer: { pitch: -1..1 (up positive), bank: -1..1 (right positive),
//          throttleUp, throttleDown } — all from input.js or the autopilot.
export function stepFlight(f, city, steer, dt) {
  if (f.state !== 'flying') return;
  f.timeLeft -= dt;
  if (f.timeLeft <= 0) {
    f.timeLeft = 0;
    return endFlight(f, 'lost', 'OUT OF TIME — THE CITY WENT DARK');
  }

  // Throttle: shift up, ctrl down, eased toward its target.
  if (steer.throttleUp) f.throttle = Math.min(1, f.throttle + dt * 0.9);
  if (steer.throttleDown) f.throttle = Math.max(0, f.throttle - dt * 1.4);
  const targetSpeed = GAME.minSpeed + f.throttle * (GAME.maxSpeed - GAME.minSpeed);
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.9);

  // Pitch and bank ease toward the stick; bank turns the heading.
  f.pitch += (steer.pitch * 0.62 - f.pitch) * Math.min(1, dt * 7);
  f.roll += (steer.bank * 1.05 - f.roll) * Math.min(1, dt * 7);
  f.heading += f.roll * dt * 0.85;
  // The courier flies the course, never back to the start: cap the heading
  // so the plane always keeps moving down the city.
  f.heading = Math.max(-1.1, Math.min(1.1, f.heading));

  // Forward motion: heading steers across the corridor, pitch climbs/dives.
  const forward = f.speed * dt * 2.2;
  f.z += Math.cos(f.heading) * forward;
  f.x += Math.sin(f.heading) * forward;
  f.x = Math.max(-760, Math.min(760, f.x));
  f.y += f.pitch * f.speed * dt * 1.1;
  f.y = Math.max(0, Math.min(640, f.y));

  // Fuel: the faster you fly, the faster it burns. Rings top it up.
  f.fuel -= dt * GAME.fuelDrain * (0.35 + f.throttle);
  if (f.fuel <= 0) {
    f.fuel = 0;
    f.throttle = Math.max(0, f.throttle - dt * 0.5);
    if (f.speed < 95 && f.y <= 2) return crash(f, 'OUT OF FUEL — GLIDED INTO THE DARK');
  }

  // Rings: crossing the ring plane close to its centre scores. A ring you
  // fly past is done either way — the courier does not turn back — but only
  // threaded rings count toward the eight you need to land.
  const ring = city.rings[f.ringsDone];
  if (ring && f.z - forward <= ring.z && f.z >= ring.z) {
    const dx = f.x - ring.x;
    const dy = f.y - ring.y;
    const dist = Math.hypot(dx, dy);
    ring.done = true;
    f.ringsDone += 1;
    if (dist <= GAME.ringRadius) {
      ring.passed = true;
      ring.burst = 1;
      f.ringsPassed += 1;
      f.score += 100;
      f.fuel = Math.min(100, f.fuel + GAME.fuelPerRing);
      f.message = `RING ${f.ringsPassed} / ${GAME.ringCount}  +100`;
      f.messageAt = 0;
    } else if (dist <= GAME.ringRadius + 60) {
      f.message = 'CLOSE — THREAD THE GLOW NEXT TIME';
      f.messageAt = 0;
    } else {
      f.message = `MISSED RING ${f.ringsDone} — KEEP FLYING`;
      f.messageAt = 0;
    }
  }
  for (const r of city.rings) if (r.burst > 0) r.burst = Math.max(0, r.burst - dt * 1.6);

  // Buildings: a tower is a box; flying into one is a crash.
  for (const t of city.towers) {
    if (Math.abs(f.z - t.z) > t.d / 2 + 6) continue;
    if (Math.abs(f.x - t.x) > t.w / 2 + 8) continue;
    if (f.y < t.h) return crash(f, 'CLIPPED A TOWER — SPARKS OVER THE CITY');
  }

  // Ground: only a gentle touchdown on a runway counts as a landing.
  if (f.y <= 0) {
    f.y = 0;
    const strip = onRunway(f.z);
    if (strip === 'landing' && f.ringsDone >= GAME.ringCount) {
      if (f.speed <= GAME.landMaxSpeed && f.ringsPassed >= 8) return land(f);
      if (f.speed > GAME.landMaxSpeed) return crash(f, 'TOO FAST TO LAND — THE STRIP RAN OUT');
      return endFlight(f, 'lost', `ONLY ${f.ringsPassed} / 10 RINGS — THE COURIER NEEDS 8`);
    }
    if (strip === 'takeoff' && f.speed < GAME.takeoffSpeed && f.pitch <= 0.05) {
      // Rolling along the departure strip is fine — keep going.
      return;
    }
    return crash(f, 'INTO THE GROUND — THE RUNWAY WAS THE OTHER WAY');
  }

  // The course ends past the landing strip.
  if (f.z >= GAME.courseEnd) {
    if (f.ringsDone >= GAME.ringCount && f.ringsPassed >= 8) return land(f);
    return crash(f, 'OVERSHOT THE CITY — NO STRIP LEFT');
  }
}

function crash(f, reason) {
  f.lives -= 1;
  f.crashReason = reason;
  f.state = 'crashed';
  f.score = Math.max(0, f.score - 50);
  if (f.lives <= 0) {
    f.state = 'lost';
    f.message = 'NO LIVES LEFT';
  }
}

function land(f) {
  f.groundSpeedAtTouch = Math.round(f.speed);
  const timeBonus = Math.round(f.timeLeft) * 5;
  f.score += 500 + timeBonus;
  f.state = 'won';
  f.landedAt = Date.now();
  f.message = `TOUCHDOWN +500  TIME +${timeBonus}`;
}

function endFlight(f, state, message) {
  f.state = state;
  f.message = message;
}

export function respawn(f, city) {
  // Back to the last ring attempted (or the departure strip), one life down.
  const last = f.ringsDone > 0 ? city.rings[f.ringsDone - 1] : null;
  f.x = last ? last.x : 0;
  f.y = last ? last.y : 4;
  f.z = last ? Math.max(40, last.z - 260) : 40;
  f.speed = 130;
  f.throttle = 0.55;
  f.pitch = 0;
  f.roll = 0;
  f.heading = 0;
  f.fuel = Math.max(f.fuel, 55);
  f.state = 'flying';
  f.message = f.lives > 0 ? 'BACK IN THE AIR — WATCH THE TOWERS' : '';
  f.messageAt = 0;
}

export function headingDegrees(f) {
  let deg = (f.heading * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  return Math.round(deg);
}

export function speedKnots(f) {
  return Math.round(f.speed);
}

export function altitudeFeet(f) {
  return Math.round(f.y * 3.2);
}
