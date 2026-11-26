// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// random.js — tiny seeded RNG so the course, the clouds and the screenshots
// are the same every run for the same seed.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});

  // Mulberry32: small, fast, deterministic.
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Deterministic pick from an array.
  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  // Deterministic range.
  function range(rng, lo, hi) {
    return lo + rng() * (hi - lo);
  }

  SKY.rng = { makeRng: makeRng, pick: pick, range: range };
})();
