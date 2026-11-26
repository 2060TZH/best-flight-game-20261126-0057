// Drawing only: the flight state and the current screen in, pixels out.
// A 1280x720 playfield scaled to the window. Chase view: sky, layered
// mountains, a perspective valley floor, the runway, glowing rings, the
// courier plane seen from behind, then a lit instrument panel and HUD.
import { CONFIG } from "./config.js";
import { clamp, lerp } from "./random.js";

export const SCREEN_TITLE = "title";
export const SCREEN_PLAY = "play";
export const SCREEN_PAUSED = "paused";
export const SCREEN_OVER = "over";
export const SCREEN_WIN = "win";

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const view = { scale: 1, x: 0, y: 0 };
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  const C = CONFIG.colors;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / W, height / H);
    view.x = (width - W * view.scale) / 2;
    view.y = (height - H * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    ctx.font = `${bold ? "700 " : ""}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(String(value), x, y);
  }

  function project(state, distAhead, lateral, height) {
    const dz = Math.max(60, distAhead);
    const scale = CONFIG.focalLength / dz;
    const x = W / 2 + (lateral - state.x * 0.35) * scale * 0.9;
    const y = CONFIG.horizonY - (height - state.altitude) * scale * 0.9 + (state.pitch * 2.2);
    return { x, y, scale };
  }

  function drawSky(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.horizonY + 40);
    grad.addColorStop(0, C.skyTop);
    grad.addColorStop(0.55, C.skyMid);
    grad.addColorStop(1, C.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, CONFIG.horizonY + 40);
    const sunX = W * 0.78 - state.heading * 1.2;
    const sunY = 92;
    ctx.fillStyle = C.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 217, 122, 0.25)";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
    for (const cloud of state.clouds) {
      const dz = cloud.dist - state.dist;
      if (dz < 80 || dz > 4200) continue;
      const p = project(state, dz, cloud.x, cloud.y);
      const r = cloud.size * p.scale * 0.55;
      if (r < 4) continue;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.5, p.y + r * 0.08, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMountains(state) {
    const layers = [
      { base: 268, amp: 74, color: "#6d8fb5", offset: 0.4 },
      { base: 284, amp: 52, color: "#54749e", offset: 0.8 },
      { base: 296, amp: 34, color: "#3d5a80", offset: 1.4 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(0, CONFIG.horizonY + 8);
      for (let x = 0; x <= W; x += 32) {
        const t = x / W;
        const peak = Math.sin(t * 9.1 + layer.offset + state.dist * 0.00012 + state.heading * 0.01) * layer.amp
          + Math.sin(t * 23.7 + layer.offset * 2) * layer.amp * 0.35;
        ctx.lineTo(x, layer.base - Math.abs(peak));
      }
      ctx.lineTo(W, CONFIG.horizonY + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function groundColorAt(dist, x) {
    const riverX = -180 + 140 * Math.sin(dist * 0.0009 + 1.2);
    if (Math.abs(x - riverX) < 55) return C.sea;
    const band = Math.floor(dist / 420 + Math.sin(x * 0.01)) % 2 === 0;
    if (Math.abs(x) > 620) return C.forest;
    return band ? C.fieldA : C.fieldB;
  }

  function drawGround(state) {
    ctx.fillStyle = C.fieldA;
    ctx.fillRect(0, CONFIG.horizonY, W, H - CONFIG.horizonY);
    const bands = 14;
    for (let i = bands; i >= 1; i -= 1) {
      const near = 120 + (i - 1) * 220;
      const far = 120 + i * 220;
      const yNear = CONFIG.horizonY + (H - CONFIG.horizonY) * (1 - 120 / near) * 0.92;
      const yFar = CONFIG.horizonY + (H - CONFIG.horizonY) * (1 - 120 / far) * 0.92;
      const midDist = state.dist + (near + far) / 2;
      ctx.fillStyle = groundColorAt(midDist, state.x * 0.4);
      ctx.fillRect(0, Math.min(yNear, yFar), W, Math.abs(yNear - yFar) + 2);
      // Field patches: a few contrasting rectangles per band so the
      // valley floor reads as fields and forest, not one flat colour.
      const patchRng = Math.sin(midDist * 0.013) * 1000;
      for (let p = 0; p < 5; p += 1) {
        const px = ((patchRng + p * 271) % 1100 + 1100) % 1100 + 40;
        const pw = 90 + ((p * 53) % 110);
        ctx.fillStyle = p % 2 === 0 ? C.forest : C.fieldB;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(px, Math.min(yNear, yFar), pw, Math.abs(yNear - yFar) + 2);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, yFar, W, 2);
    }
    // River: a blue ribbon winding down the valley floor.
    ctx.strokeStyle = C.sea;
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let y = CONFIG.horizonY; y <= H; y += 24) {
      const t = (y - CONFIG.horizonY) / (H - CONFIG.horizonY);
      const distAhead = 140 / Math.max(0.08, 1 - t);
      const riverX = -180 + 140 * Math.sin((state.dist + distAhead) * 0.0009 + 1.2);
      const px = W / 2 + (riverX - state.x) * (0.12 + t * 0.5);
      if (y === CONFIG.horizonY) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  function drawRunway(state) {
    if (state.dist > 1800) return;
    const startDz = Math.max(260, 0 - state.dist + 40);
    const endDz = Math.max(260, CONFIG.runwayLength - state.dist);
    const pNear = project(state, startDz, 0, 0);
    const pFar = project(state, endDz, 0, 0);
    const wNear = Math.min(300, 90 * pNear.scale * 0.9);
    const wFar = Math.min(300, 90 * pFar.scale * 0.9);
    ctx.fillStyle = C.runway;
    ctx.beginPath();
    ctx.moveTo(pNear.x - wNear, Math.min(H, pNear.y + 260));
    ctx.lineTo(pFar.x - wFar, pFar.y);
    ctx.lineTo(pFar.x + wFar, pFar.y);
    ctx.lineTo(pNear.x + wNear, Math.min(H, pNear.y + 260));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.runwayLine;
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 22]);
    ctx.beginPath();
    ctx.moveTo(pNear.x, Math.min(H, pNear.y + 260));
    ctx.lineTo(pFar.x, pFar.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawRings(state) {
    const sorted = [...state.rings].sort((a, b) => b.dist - a.dist);
    for (const ring of sorted) {
      const dz = ring.dist - state.dist;
      if (dz < 60 || dz > 5200) continue;
      const p = project(state, dz, ring.x, ring.y);
      const r = Math.max(6, ring.radius * p.scale * 1.15);
      const col = ring.passed ? C.gaugeGreen : ring.missed ? "#8b93a3" : C.ring;
      ctx.save();
      ctx.shadowColor = ring.passed ? C.gaugeGreen : C.ringGlow;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (!ring.passed && !ring.missed && ring === state.rings[state.nextRing]) {
        ctx.fillStyle = "rgba(8, 18, 30, 0.65)";
        const label = "NEXT RING";
        ctx.font = "700 18px " + FONT;
        const lw = ctx.measureText(label).width + 18;
        ctx.fillRect(p.x - lw / 2, p.y - r - 34, lw, 26);
        text(label, p.x, p.y - r - 15, 18, C.ring, "center", true);
      }
    }
  }

  function drawPlane(state) {
    const cx = W / 2;
    const cy = 512;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((-state.roll * Math.PI) / 180 * 0.55);
    const flash = false;
    // Wings, seen from behind.
    ctx.fillStyle = flash ? "#ff8a7a" : "#e8eef4";
    ctx.beginPath();
    ctx.moveTo(-150, 6);
    ctx.lineTo(-34, -6);
    ctx.lineTo(-30, 14);
    ctx.lineTo(-150, 26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(150, 6);
    ctx.lineTo(34, -6);
    ctx.lineTo(30, 14);
    ctx.lineTo(150, 26);
    ctx.closePath();
    ctx.fill();
    // Tail fin.
    ctx.fillStyle = "#d64541";
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.lineTo(0, -58);
    ctx.lineTo(16, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("SKY", 0, -18);
    // Fuselage, tapering away from us, with a blue cheatline.
    ctx.fillStyle = flash ? "#ff8a7a" : "#f4f7fa";
    ctx.beginPath();
    ctx.moveTo(-30, -8);
    ctx.lineTo(-18, -34);
    ctx.lineTo(18, -34);
    ctx.lineTo(30, -8);
    ctx.lineTo(22, 34);
    ctx.lineTo(-22, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1f6fb2";
    ctx.fillRect(-22, -2, 44, 7);
    // Engine glow and navigation lights.
    ctx.fillStyle = "#ffb02e";
    ctx.beginPath();
    ctx.arc(-24, 18, 7, 0, Math.PI * 2);
    ctx.arc(24, 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff3b30";
    ctx.beginPath();
    ctx.arc(-150, 16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#35e08a";
    ctx.beginPath();
    ctx.arc(150, 16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDial(cx, cy, r, label, value, max, unit, color) {
    ctx.fillStyle = "#0a1420";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    const frac = clamp(value / max, 0, 1);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, -Math.PI * 0.75, -Math.PI * 0.75 + frac * Math.PI * 1.5);
    ctx.stroke();
    text(Math.round(value), cx, cy + 2, 20, C.hud, "center", true);
    text(label + " " + unit, cx, cy + r + 13, 11, C.hudDim, "center");
  }

  function drawPanel(state) {
    ctx.fillStyle = C.panel;
    ctx.fillRect(0, 602, W, 118);
    ctx.fillStyle = C.panelEdge;
    ctx.fillRect(0, 602, W, 3);
    // Artificial horizon.
    const hx = 150;
    const hy = 656;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, 42, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#2f7fc9";
    ctx.fillRect(hx - 42, hy - 42 - state.pitch * 1.4, 84, 42 + state.pitch * 1.4);
    ctx.fillStyle = "#7a5a34";
    ctx.fillRect(hx - 42, hy, 84, 42);
    ctx.restore();
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hx, hy, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = C.hud;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - 26, hy - state.roll * 0.3);
    ctx.lineTo(hx + 26, hy - state.roll * 0.3);
    ctx.stroke();
    text("ATTITUDE", hx, hy + 58, 11, C.hudDim, "center");
    drawDial(330, 656, 38, "ALT", state.altitude, 1000, "FT", C.gaugeGreen);
    drawDial(470, 656, 38, "SPD", state.speed, 185, "KT", C.gaugeAmber);
    // Compass strip.
    const headings = [0, 45, 90, 135, 180, 225, 270, 315];
    text("HDG", 640, 640, 12, C.hudDim, "center");
    for (const h of headings) {
      const diff = ((h - state.heading + 540) % 360) - 180;
      if (Math.abs(diff) > 70) continue;
      const x = 640 + diff * 2.4;
      text(String(h).padStart(3, "0"), x, 668, diff === 0 ? 20 : 14, diff === 0 ? C.ring : C.hudDim, "center", diff === 0);
    }
    ctx.fillStyle = C.ring;
    ctx.beginPath();
    ctx.moveTo(640, 676);
    ctx.lineTo(632, 688);
    ctx.lineTo(648, 688);
    ctx.closePath();
    ctx.fill();
    // Throttle bar.
    text("THR", 830, 640, 12, C.hudDim, "center");
    ctx.fillStyle = "#0a1420";
    ctx.fillRect(790, 648, 80, 14);
    ctx.fillStyle = C.gaugeGreen;
    ctx.fillRect(790, 648, 80 * state.throttle, 14);
    text("RINGS " + state.ringsCleared + " / " + CONFIG.ringCount, 960, 668, 20, C.hud, "center", true);
    text("SCORE " + state.score, 1150, 668, 20, C.hud, "center", true);
    const mm = Math.floor(Math.max(0, state.timeLeft) / 60);
    const ss = Math.floor(Math.max(0, state.timeLeft) % 60);
    text("TIME " + mm + ":" + String(ss).padStart(2, "0"), 1150, 692, 14, C.hudDim, "center");
  }

  function drawHud(state) {
    ctx.fillStyle = "rgba(8, 18, 30, 0.55)";
    ctx.fillRect(16, 14, 560, 64);
    text("ALT " + Math.round(state.altitude) + " FT", 32, 44, 30, C.hud, "left", true);
    text("SPD " + Math.round(state.speed) + " KT", 250, 44, 30, C.hud, "left", true);
    text("HDG " + String(Math.round(((state.heading % 360) + 360) % 360)).padStart(3, "0") + "°", 440, 44, 30, C.hud, "left", true);
    ctx.fillStyle = "rgba(8, 18, 30, 0.55)";
    ctx.fillRect(W - 260, 14, 244, 64);
    text("SCORE " + state.score, W - 244, 44, 26, C.hud, "left", true);
    const ringShown = Math.min(state.nextRing + 1, CONFIG.ringCount);
    text("RING " + ringShown + "/" + CONFIG.ringCount, W - 244, 68, 16, C.hudDim, "left");
    if (state.message) {
      text(state.message, W / 2, 108, 22, state.flash > 0 ? C.ring : C.hud, "center", true);
    }
    // Lives as small dots.
    for (let i = 0; i < CONFIG.lives; i += 1) {
      ctx.fillStyle = i < state.lives ? C.gaugeGreen : "#334455";
      ctx.beginPath();
      ctx.arc(W - 40 - i * 26, 96, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawOverlay(title, lines, prompt) {
    ctx.fillStyle = "rgba(6, 14, 24, 0.62)";
    ctx.fillRect(0, 0, W, H);
    const panelW = 680;
    const panelH = 150 + lines.length * 36;
    const x = (W - panelW) / 2;
    const y = (H - panelH) / 2 - 40;
    ctx.fillStyle = "rgba(13, 28, 44, 0.96)";
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = C.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, panelW, panelH);
    text(title, W / 2, y + 64, 44, C.hud, "center", true);
    lines.forEach((line, i) => {
      text(line, W / 2, y + 108 + i * 36, 20, C.hudDim, "center");
    });
    text(prompt, W / 2, y + panelH - 28, 22, C.ring, "center", true);
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0b1622";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawMountains(state);
    drawGround(state);
    drawRunway(state);
    drawRings(state);
    if (screen !== SCREEN_TITLE) drawPlane(state);
    drawHud(state);
    drawPanel(state);
    if (screen === SCREEN_TITLE) {
      drawPlane({ ...state, roll: 0, flash: 0 });
      drawOverlay("SKYLINE COURIER", [
        "Fly the courier run: 8 glowing rings over the coastal valley,",
        "then land back on the strip. Arrows / WASD to fly, Shift throttle,",
        "mouse steers too. Watch the terrain — the valley bites.",
        "Best score: " + best,
      ], "Press Space or click to take off");
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay("Paused", ["The valley will wait for you."], "Press P to resume");
    } else if (screen === SCREEN_OVER) {
      drawOverlay("Run over", [
        state.message || "The courier run ended.",
        "Score " + state.score + "  •  Rings " + state.ringsCleared + " / " + CONFIG.ringCount + "  •  Best " + best,
      ], "Press Space or click to fly again");
    } else if (screen === SCREEN_WIN) {
      drawOverlay("Courier run complete!", [
        state.message || "All rings flown.",
        "Score " + state.score + "  •  Rings " + state.ringsCleared + " / " + CONFIG.ringCount + "  •  Best " + best,
      ], "Press Space or click to fly again");
    }
    if (state.flash > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = `rgba(255, 207, 61, ${Math.min(0.25, state.flash * 0.3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  resize();
  window.addEventListener("resize", resize);
  return { draw };
}
