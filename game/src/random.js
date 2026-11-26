// A tiny seeded generator, written for this game so every run with the
// same seed builds the same valley, the same rings and the same weather.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function pick(list) {
    return list[Math.floor(next() * list.length) % list.length];
  }
  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }
  return { next, range, pick, int };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function wrapAngle(degrees) {
  let d = degrees % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
