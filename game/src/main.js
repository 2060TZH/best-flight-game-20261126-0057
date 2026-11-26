// Boot and the one loop for SKYLINE COURIER. Input every frame, the
// flight model advances in fixed 1/60 s steps, the renderer paints.
// Screens: title, play, paused, over, win.
// ?seed=N fixes the valley. ?shot=start|play|ring|win stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { CONFIG } from "./config.js";
import { makeRng } from "./random.js";
import { createFlight, EVENT_CRASH, EVENT_OVER, EVENT_RING, EVENT_WIN } from "./world.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from "./render.js";
import { stageShot } from "./shots.js";

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const BEST_KEY = "skyline-courier.best";

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
const seedParam = Number.parseInt(params.get("seed") || "", 10);
const seed = Number.isInteger(seedParam) ? seedParam : CONFIG.terrainSeed;

const canvas = document.getElementById("game");
const status = document.getElementById("status");
const flight = createFlight(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) || "0", 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows: best lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, flight);
  let painted = 0;
  function paint() {
    renderer.draw(flight.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    if (status) status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    flight.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce("Playing. Fly through 8 rings, then land on the strip.");
  }

  function finishGame(win) {
    screen = win ? SCREEN_WIN : SCREEN_OVER;
    if (flight.state.score > best) {
      best = flight.state.score;
      saveBest(best);
    }
    if (win) audio.win();
    announce((win ? "Run complete. " : "Run over. ") + "Score " + flight.state.score + ". Best " + best + ".");
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (input.anyKey && screen === SCREEN_TITLE) {
      input.anyKey = false;
      startGame();
    } else if (input.anyKey && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      input.anyKey = false;
      startGame();
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = flight.step(STEP, input);
        accumulator -= STEP;
        audio.engine(flight.state.speed, flight.state.throttle, true);
        if (events & EVENT_RING) audio.ring();
        if (events & EVENT_CRASH) audio.crash();
        if (events & EVENT_WIN) {
          finishGame(true);
          break;
        }
        if (events & EVENT_OVER) {
          finishGame(false);
          break;
        }
      }
    } else {
      accumulator = 0;
      audio.engine(0, 0, false);
    }
    renderer.draw(flight.state, screen, best);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce("Paused.");
    }
  });
  window.addEventListener("keydown", (event) => {
    if ((event.key === "p" || event.key === "P" || event.key === "Escape") && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce("Paused.");
    } else if ((event.key === "p" || event.key === "P") && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce("Playing.");
    }
  });

  announce("Skyline Courier. Press Space or click to take off.");
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
