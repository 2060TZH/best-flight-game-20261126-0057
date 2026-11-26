// Screenshot scenes behind ?shot=start|play|ring|win. Each one sets
// the flight state directly to a frame a real game reaches, so the
// picture is what play really looks like and the same seed always
// gives the same frame. No autopilot, no simulation: the state is
// placed, the renderer paints it twice, window.__shotReady is set.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from "./render.js";

export function stageShot(name, flight) {
  const s = flight.state;
  if (name === "play") {
    s.status = "play";
    s.dist = 2650;
    s.x = -40;
    s.altitude = 385;
    s.heading = 4;
    s.pitch = 2;
    s.roll = -8;
    s.speed = 132;
    s.throttle = 0.72;
    s.score = 250;
    s.ringsCleared = 1;
    s.nextRing = 1;
    s.timeLeft = 128;
    s.message = "Ring 1 of 8 — +250";
    s.flash = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === "ring") {
    s.status = "play";
    const ring = s.rings[3];
    s.dist = ring.dist - 420;
    s.x = ring.x - 30;
    s.altitude = ring.y + 12;
    s.heading = -3;
    s.pitch = 1;
    s.roll = 12;
    s.speed = 148;
    s.throttle = 0.8;
    s.score = 750;
    s.ringsCleared = 3;
    s.nextRing = 3;
    s.timeLeft = 104;
    s.message = "Next ring dead ahead — line it up.";
    s.flash = 0;
    return { screen: SCREEN_PLAY, best: 750 };
  }
  if (name === "win") {
    s.status = "win";
    s.dist = s.finalDist - 120;
    s.x = 18;
    s.altitude = 62;
    s.heading = 0;
    s.pitch = -2;
    s.roll = 0;
    s.speed = 88;
    s.throttle = 0.3;
    s.score = 2680;
    s.ringsCleared = 8;
    s.nextRing = 8;
    s.timeLeft = 41;
    s.message = "Landed clean on the strip — +500 landing bonus.";
    s.flash = 0;
    return { screen: SCREEN_WIN, best: 2680 };
  }
  // start (and anything else): on the runway at dawn, title over it.
  s.status = "title";
  s.dist = 120;
  s.x = 0;
  s.altitude = 0;
  s.heading = 0;
  s.pitch = 0;
  s.roll = 0;
  s.speed = 0;
  s.throttle = 0.35;
  s.score = 0;
  s.ringsCleared = 0;
  s.nextRing = 0;
  s.timeLeft = 150;
  s.message = "";
  s.flash = 0;
  return { screen: SCREEN_TITLE, best: 0 };
}
