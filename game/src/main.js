// The main loop: state machine, input wiring, sound wiring and the frame.
// One clear job: own the loop and nothing else. The rules live in physics,
// the city in city.js, the picture in render.js, the sound in audio.js.

import { GAME } from './config.js';
import { buildCity } from './city.js';
import { newFlight, resetFlight, respawn, stepFlight } from './physics.js';
import { drawFrame, newRenderer } from './render.js';
import { attachInput, consumePress, newInput, readSteer } from './input.js';
import {
  crashSound,
  ensureAudio,
  newAudio,
  ringSound,
  toggleMute,
  updateEngineSound,
  winSound,
  clickSound,
} from './audio.js';
import { applyShotPose, autopilotSteer, simulate } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = GAME.canvasW;
canvas.height = GAME.canvasH;

const city = buildCity();
const flight = newFlight();
const renderer = newRenderer();
const input = newInput();
const audio = newAudio();
attachInput(input, canvas);

// Test hook: live play-tests read the flight state through this.
window.__skyline = { flight, city };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);
void seed;

let frozen = false;
let last = performance.now();
let lastRingCount = 0;
let lastState = flight.state;

// A screenshot pose: set it up, fly the real rules forward, then freeze.
if (shot) {
  const posed = applyShotPose(flight, city, shot);
  if (posed) {
    if (shot === 'play') simulate(flight, city, (s, dt) => stepFlight(flight, city, s, dt), 0.8);
    frozen = true;
  }
}

function startFlying() {
  ensureAudio(audio);
  clickSound(audio);
  if (flight.state === 'title' || flight.state === 'lost') {
    resetFlight(flight);
    city.rings.forEach((r) => {
      r.passed = false; r.done = false;
      r.burst = 0;
    });
  }
  if (flight.state === 'crashed') {
    if (flight.lives > 0) respawn(flight, city);
    else {
      resetFlight(flight);
      city.rings.forEach((r) => {
        r.passed = false; r.done = false;
        r.burst = 0;
      });
    }
  }
  flight.state = 'flying';
  flight.paused = false;
  flight.help = false;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (consumePress(input, ' ')) {
    ensureAudio(audio);
    if (flight.state === 'flying') {
      flight.paused = !flight.paused;
    } else if (!flight.paused) {
      startFlying();
    }
  }
  if (consumePress(input, 'click')) {
    ensureAudio(audio);
    if (flight.state !== 'flying' && !flight.paused) startFlying();
  }
  if (consumePress(input, 'r')) {
    ensureAudio(audio);
    resetFlight(flight);
    city.rings.forEach((r) => {
      r.passed = false; r.done = false;
      r.burst = 0;
    });
    flight.state = 'flying';
    flight.paused = false;
  }
  if (consumePress(input, 'h')) {
    flight.help = !flight.help;
    if (flight.state === 'flying') flight.paused = flight.help;
  }
  if (consumePress(input, 'm')) {
    ensureAudio(audio);
    toggleMute(audio);
  }

  if (!frozen && !flight.paused && !flight.help) {
    const steer = readSteer(input);
    const before = flight.ringsPassed;
    stepFlight(flight, city, steer, dt);
    if (flight.ringsPassed > before) ringSound(audio);
    if (flight.state === 'crashed' && lastState !== 'crashed') crashSound(audio);
    if (flight.state === 'won' && lastState !== 'won') winSound(audio);
    lastState = flight.state;
    lastRingCount = flight.ringsPassed;
  }
  if (!frozen) {
    updateEngineSound(audio, flight.throttle, flight.speed, flight.state === 'flying');
  }

  drawFrame(ctx, renderer, flight, city, frozen ? 0 : dt);
  if (!frozen) requestAnimationFrame(frame);
}

// Keep the autopilot import honest: it steers the screenshot poses, and the
// live game uses the player's own stick. Exposed for the physics test.
export function autopilotForTest() {
  return autopilotSteer(flight, city);
}

requestAnimationFrame(frame);
