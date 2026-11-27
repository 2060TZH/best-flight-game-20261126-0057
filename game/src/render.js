// The renderer: night sky, the lit city in perspective, the glowing rings,
// the courier jet, the lit instruments and the screens. One clear job:
// turn the flight state into a picture. Nothing here changes the rules.

import { GAME, PALETTE } from './config.js';
import { altitudeFeet, headingDegrees, speedKnots } from './physics.js';
import { mulberry32 } from './random.js';

const W = GAME.canvasW;
const H = GAME.canvasH;

export function newRenderer() {
  const rand = mulberry32(77);
  const stars = [];
  for (let i = 0; i < 140; i++) {
    stars.push({ x: rand() * W, y: rand() * GAME.horizonY * 0.85, r: rand() * 1.4 + 0.4, tw: rand() * 6.28 });
  }
  return {
    stars,
    streaks: [],
    time: 0,
    flash: 0,
  };
}

function project(x, y, z, cam) {
  const dz = z - cam.z;
  if (dz < 12) return null;
  const s = GAME.focal / dz;
  return {
    x: W / 2 + (x - cam.x) * s,
    y: GAME.horizonY + (cam.y - y) * s,
    s,
  };
}

function cameraFor(f) {
  return { x: f.x * 0.92, y: f.y + 30, z: f.z - 110 };
}

export function drawFrame(ctx, r, f, city, dt) {
  r.time += dt;
  _t = r.time;
  const cam = cameraFor(f);
  drawSky(ctx, r, f);
  drawGround(ctx, cam, city, f);
  drawSearchlights(ctx, r, cam, city);
  drawTowers(ctx, cam, city, f);
  drawRunways(ctx, cam);
  drawRings(ctx, cam, city, f);
  drawStreaks(ctx, r, f, dt);
  if (f.state !== 'title') drawPlane(ctx, r, f);
  drawHud(ctx, r, f, city);
  drawBanner(ctx, f);
  if (f.state === 'title') drawTitle(ctx, r, city);
  if (f.state === 'crashed') drawCrashed(ctx, f);
  if (f.state === 'won') drawWon(ctx, f);
  if (f.state === 'lost') drawLost(ctx, f);
  if (f.paused) drawPaused(ctx);
  if (f.help) drawHelp(ctx);
}

function drawSky(ctx, r, f) {
  const g = ctx.createLinearGradient(0, 0, 0, GAME.horizonY + 40);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(0.85, PALETTE.skyLow);
  g.addColorStop(1, PALETTE.horizonBand);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, GAME.horizonY + 40);
  // Stars, twinkling.
  for (const s of r.stars) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(r.time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  // Moon with a soft halo.
  ctx.save();
  ctx.shadowColor = '#fff6d8';
  ctx.shadowBlur = 42;
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(1050, 92, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(13,16,48,0.85)';
  ctx.beginPath();
  ctx.arc(1040, 86, 26, 0, Math.PI * 2);
  ctx.fill();
  // Horizon glow: the city breathing light into the sky.
  const hg = ctx.createLinearGradient(0, GAME.horizonY - 26, 0, GAME.horizonY + 30);
  hg.addColorStop(0, 'rgba(255,122,60,0)');
  hg.addColorStop(0.6, 'rgba(255,122,60,0.28)');
  hg.addColorStop(1, 'rgba(255,122,60,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, GAME.horizonY - 26, W, 56);
  // Far skyline silhouette.
  ctx.fillStyle = '#0a0d20';
  const rand = mulberry32(9);
  let x = 0;
  ctx.beginPath();
  ctx.moveTo(0, GAME.horizonY + 6);
  while (x < W) {
    const bw = 30 + rand() * 70;
    const bh = 12 + rand() * 46;
    ctx.lineTo(x, GAME.horizonY + 6 - bh);
    ctx.lineTo(x + bw, GAME.horizonY + 6 - bh);
    ctx.lineTo(x + bw, GAME.horizonY + 6);
    x += bw + 4;
  }
  ctx.lineTo(W, GAME.horizonY + 6);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, cam, city, f) {
  const g = ctx.createLinearGradient(0, GAME.horizonY, 0, H);
  g.addColorStop(0, PALETTE.groundFar);
  g.addColorStop(1, PALETTE.groundNear);
  ctx.fillStyle = g;
  ctx.fillRect(0, GAME.horizonY, W, H - GAME.horizonY);
  // Street grid: avenues across, cross streets down the course.
  ctx.lineWidth = 1;
  for (let gx = -700; gx <= 700; gx += 175) {
    const a = project(gx, 0, cam.z + 20, cam);
    const b = project(gx, 0, cam.z + 2400, cam);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(70,90,160,0.5)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let gz = Math.ceil((cam.z + 20) / 220) * 220; gz < cam.z + 2400; gz += 220) {
    const a = project(-760, 0, gz, cam);
    const b = project(760, 0, gz, cam);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(70,90,160,0.35)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // The river: a dark band with a moving shine.
  const r = city.river;
  const p1 = project(r.x0, 0, r.z0, cam);
  const p2 = project(r.x1, 0, r.z0, cam);
  const p3 = project(r.x1, 0, r.z1, cam);
  const p4 = project(r.x0, 0, r.z1, cam);
  if (p1 && p2 && p3 && p4) {
    ctx.fillStyle = PALETTE.river;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(55,182,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const zz = r.z0 + ((_t * 40 + i * 140) % (r.z1 - r.z0));
      const a = project(-700, 0, zz, cam);
      const b = project(700, 0, zz, cam);
      if (a && b) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }
}

function drawSearchlights(ctx, r, cam, city) {
  for (const s of city.searchlights) {
    const base = project(s.x, 0, s.z, cam);
    if (!base) continue;
    const sweep = Math.sin(r.time * 0.5 + s.phase) * 260;
    const tip = project(s.x + sweep, 620, s.z + 160, cam);
    if (!tip) continue;
    const g = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
    g.addColorStop(0, s.color + '55');
    g.addColorStop(1, s.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(base.x - 6, base.y);
    ctx.lineTo(tip.x - 26, tip.y);
    ctx.lineTo(tip.x + 26, tip.y);
    ctx.lineTo(base.x + 6, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

function quad(ctx, pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawTowers(ctx, cam, city, f) {
  // Far to near so near towers paint over far ones.
  const list = city.towers.filter((t) => t.z > cam.z + 8 && t.z < cam.z + 2600);
  for (const t of list) {
    const zf = t.z - t.d / 2;
    const zb = t.z + t.d / 2;
    const x0 = t.x - t.w / 2;
    const x1 = t.x + t.w / 2;
    const fl = project(x0, 0, zf, cam);
    const fr = project(x1, 0, zf, cam);
    const tl = project(x0, t.h, zf, cam);
    const tr = project(x1, t.h, zf, cam);
    if (!fl || !fr || !tl || !tr) continue;
    if (fr.x < -60 || fl.x > W + 60) continue;
    // Front face.
    quad(ctx, [fl, fr, tr, tl], PALETTE.buildingFront);
    // Top face.
    const bl = project(x0, t.h, zb, cam);
    const br = project(x1, t.h, zb, cam);
    if (bl && br) quad(ctx, [tl, tr, br, bl], PALETTE.buildingTop);
    // Near side face.
    const sideX = cam.x < t.x ? x1 : x0;
    const sf = project(sideX, 0, zf, cam);
    const st = project(sideX, t.h, zf, cam);
    const sb = project(sideX, t.h, zb, cam);
    const sbb = project(sideX, 0, zb, cam);
    if (sf && st && sb && sbb) quad(ctx, [sf, st, sb, sbb], PALETTE.buildingSide);
    // Lit windows on the front face.
    const s = fl.s;
    if (s > 0.12) {
      for (const win of t.windows) {
        const wx = t.x + (win.u - 0.5) * t.w;
        const wy = t.h * win.v;
        const p = project(wx, wy, zf, cam);
        if (!p) continue;
        const ww = Math.max(1.5, (t.w / 9) * s);
        const wh = Math.max(2, 11 * s);
        ctx.globalAlpha = win.bright ? 0.95 : 0.62;
        ctx.fillStyle = win.color;
        ctx.fillRect(p.x - ww / 2, p.y - wh / 2, ww, wh);
      }
      ctx.globalAlpha = 1;
    }
    // Neon strip on a few towers.
    if (t.neon) {
      ctx.save();
      ctx.shadowColor = t.neon;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = t.neon;
      ctx.lineWidth = Math.max(2, 3 * s);
      const ex = t.neonSide === 'front' ? x1 - 4 : sideX;
      const a = project(ex, t.h * 0.15, zf, cam);
      const b = project(ex, t.h * 0.9, zf, cam);
      if (a && b) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Beacon on the spires, blinking.
    if (t.beacon) {
      const p = project(t.x, t.h + 6, zf, cam);
      if (p && Math.sin(_t * 3) > -0.2) {
        ctx.save();
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#ff6b61';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(3, 4 * s), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

// The renderer time lives on the frame state; beacons and the river read it here.
let _t = 0;

function drawRunways(ctx, cam) {
  for (const strip of [
    { z0: 0, z1: 620, w: 90 },
    { z0: 8300, z1: 9200, w: 110 },
  ]) {
    const a = project(-strip.w / 2, 0, strip.z0, cam);
    const b = project(strip.w / 2, 0, strip.z0, cam);
    const c = project(strip.w / 2, 0, strip.z1, cam);
    const d = project(-strip.w / 2, 0, strip.z1, cam);
    if (!a || !b || !c || !d) continue;
    quad(ctx, [a, b, c, d], PALETTE.runway);
    // Centreline dashes.
    ctx.fillStyle = PALETTE.runwayLine;
    for (let z = strip.z0 + 60; z < strip.z1; z += 120) {
      const p1 = project(-4, 0, z, cam);
      const p2 = project(4, 0, z, cam);
      const p3 = project(4, 0, z + 55, cam);
      const p4 = project(-4, 0, z + 55, cam);
      if (p1 && p2 && p3 && p4) quad(ctx, [p1, p2, p3, p4], PALETTE.runwayLine);
    }
    // Edge lights.
    for (let z = strip.z0 + 30; z < strip.z1; z += 110) {
      for (const x of [-strip.w / 2, strip.w / 2]) {
        const p = project(x, 2, z, cam);
        if (!p) continue;
        ctx.save();
        ctx.shadowColor = PALETTE.runwayLight;
        ctx.shadowBlur = 10;
        ctx.fillStyle = PALETTE.runwayLight;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, 3 * p.s), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawRings(ctx, cam, city, f) {
  const next = city.rings.find((r) => !r.done) ?? null;
  for (const ring of city.rings) {
    if (ring.passed && ring.burst <= 0) continue;
    const c = project(ring.x, ring.y, ring.z, cam);
    if (!c || c.s < 0.02) continue;
    const rad = GAME.ringRadius * c.s;
    if (rad < 2) continue;
    const isNext = next === ring;
    const alpha = ring.passed ? ring.burst : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = PALETTE.ring;
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.strokeStyle = isNext ? PALETTE.ring : 'rgba(0,240,255,0.55)';
    ctx.lineWidth = Math.max(2, rad * 0.09);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = PALETTE.ringCore;
    ctx.lineWidth = Math.max(1, rad * 0.03);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext) {
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NEXT RING', c.x, c.y - rad - 12);
    }
  }
}

function drawStreaks(ctx, r, f, dt) {
  if (f.state !== 'flying' || f.speed < 150) return;
  const n = Math.floor((f.speed - 140) / 26);
  for (let i = 0; i < n; i++) {
    if (r.streaks.length < 60 && Math.random() < 0.5) {
      const edge = Math.random();
      r.streaks.push({
        x: edge < 0.5 ? Math.random() * 90 : W - Math.random() * 90,
        y: Math.random() * H * 0.7 + 60,
        life: 1,
      });
    }
  }
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1.5;
  for (const s of r.streaks) {
    s.life -= dt * 2.4;
    s.y += dt * 900;
    ctx.globalAlpha = Math.max(0, s.life) * 0.4;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x, s.y + 26);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  r.streaks = r.streaks.filter((s) => s.life > 0 && s.y < H);
}

function drawPlane(ctx, r, f) {
  const px = W / 2;
  const py = H * 0.60;
  const scale = 1.05 + f.speed / 900;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.roll * 0.55);
  ctx.scale(scale, scale);
  // Engine glow.
  const glow = ctx.createRadialGradient(0, 46, 4, 0, 46, 42 + f.throttle * 26);
  glow.addColorStop(0, 'rgba(255,179,71,0.85)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 46, 42 + f.throttle * 26, 0, Math.PI * 2);
  ctx.fill();
  // Tail fins.
  ctx.fillStyle = '#5d678a';
  ctx.beginPath();
  ctx.moveTo(-8, -38);
  ctx.lineTo(-26, -66);
  ctx.lineTo(-14, -66);
  ctx.lineTo(0, -44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -38);
  ctx.lineTo(26, -66);
  ctx.lineTo(14, -66);
  ctx.lineTo(0, -44);
  ctx.closePath();
  ctx.fill();
  // Wings with nav lights.
  const wingGrad = ctx.createLinearGradient(-120, 0, 120, 0);
  wingGrad.addColorStop(0, '#aab2c8');
  wingGrad.addColorStop(0.5, '#eef1f8');
  wingGrad.addColorStop(1, '#aab2c8');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-128, 26);
  ctx.lineTo(-118, 38);
  ctx.lineTo(-8, 18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(128, 26);
  ctx.lineTo(118, 38);
  ctx.lineTo(8, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(-124, 31, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#39ff88';
  ctx.beginPath();
  ctx.arc(124, 31, 4, 0, Math.PI * 2);
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(-14, 0, 14, 0);
  body.addColorStop(0, '#9aa2b8');
  body.addColorStop(0.45, PALETTE.planeBody);
  body.addColorStop(1, '#7c86a0');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(13, -40, 12, 10);
  ctx.quadraticCurveTo(11, 42, 0, 52);
  ctx.quadraticCurveTo(-11, 42, -12, 10);
  ctx.quadraticCurveTo(-13, -40, 0, -78);
  ctx.closePath();
  ctx.fill();
  // Belly stripe.
  ctx.fillStyle = PALETTE.planeStripe;
  ctx.beginPath();
  ctx.moveTo(0, -70);
  ctx.lineTo(5, -20);
  ctx.lineTo(5, 30);
  ctx.lineTo(0, 44);
  ctx.lineTo(-5, 30);
  ctx.lineTo(-5, -20);
  ctx.closePath();
  ctx.fill();
  // Canopy with a sky reflection.
  const can = ctx.createLinearGradient(0, -62, 0, -18);
  can.addColorStop(0, '#bfefff');
  can.addColorStop(0.5, PALETTE.planeCanopy);
  can.addColorStop(1, '#1c5f8a');
  ctx.fillStyle = can;
  ctx.beginPath();
  ctx.ellipse(0, -40, 8, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -40, 8, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

function drawHud(ctx, r, f, city) {
  // Top bar.
  ctx.fillStyle = 'rgba(4,6,18,0.72)';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillRect(0, 64, W, 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`ALT ${altitudeFeet(f)} FT`, 18, 42);
  ctx.fillText(`SPD ${speedKnots(f)} KT`, 268, 42);
  ctx.fillText(`HDG ${String(headingDegrees(f)).padStart(3, '0')}°`, 520, 42);
  ctx.textAlign = 'right';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  const t = Math.max(0, Math.ceil(f.timeLeft));
  ctx.fillText(`TIME ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 1010, 40);
  ctx.fillStyle = f.fuel < 25 ? PALETTE.hudDanger : PALETTE.hudText;
  ctx.fillText(`FUEL ${Math.round(f.fuel)}%`, 1010, 62);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`SCORE ${f.score}`, 1262, 34);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(`RING ${f.ringsPassed} / ${GAME.ringCount}`, 1262, 58);
  // Lives.
  for (let i = 0; i < GAME.lives; i++) {
    ctx.fillStyle = i < f.lives ? PALETTE.hudGood : 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(1030 + i * 22, 24, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bottom instrument strip.
  ctx.fillStyle = 'rgba(4,6,18,0.78)';
  ctx.fillRect(0, H - 96, W, 96);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillRect(0, H - 96, W, 2);
  drawAttitude(ctx, 70, H - 48, 34, f);
  drawDial(ctx, 178, H - 48, 32, altitudeFeet(f), 2000, 'ALT FT', PALETTE.hudGood);
  drawDial(ctx, 282, H - 48, 32, speedKnots(f), 300, 'SPD KT', PALETTE.hudAccent);
  drawHeadingTape(ctx, 470, H - 48, f);
  // Throttle.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('THR', 640, H - 62);
  bar(ctx, 640, H - 52, 150, 12, f.throttle, '#ff8c42');
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${Math.round(f.throttle * 100)}%`, 798, H - 40);
  // Fuel.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('FUEL', 640, H - 22);
  bar(ctx, 690, H - 32, 150, 10, f.fuel / 100, f.fuel < 25 ? PALETTE.hudDanger : '#37b6ff');
  // Rings tally.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`RINGS ${f.ringsPassed} / ${GAME.ringCount}`, 1262, H - 52);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(`SCORE ${f.score}`, 1262, H - 24);
  if (f.fuel < 25 && f.state === 'flying') {
    ctx.fillStyle = Math.sin(r.time * 8) > 0 ? PALETTE.hudDanger : '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — THREAD A RING', W / 2, 108);
  }
}

function drawAttitude(ctx, cx, cy, rad, f) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-f.roll);
  ctx.translate(0, f.pitch * 40);
  ctx.fillStyle = '#2b6cb0';
  ctx.fillRect(-rad, -rad * 2, rad * 2, rad * 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-rad, 0, rad * 2, rad * 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-rad, -1.5, rad * 2, 3);
  ctx.restore();
  ctx.strokeStyle = PALETTE.hudAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy);
  ctx.lineTo(cx + 14, cy);
  ctx.moveTo(cx, cy - 4);
  ctx.lineTo(cx, cy + 4);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + rad + 14);
}

function drawDial(ctx, cx, cy, rad, value, max, label, color) {
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + (Math.min(1, value / max) * Math.PI * 2));
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), cx, cy + 7);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, cx, cy + rad + 14);
}

function drawHeadingTape(ctx, cx, cy, f) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 90, cy - 26, 180, 52);
  ctx.clip();
  const hdg = headingDegrees(f);
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = cx + d * 1.5;
    ctx.strokeStyle = d === 0 ? PALETTE.hudAccent : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = d === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, cy - 12);
    ctx.lineTo(x, cy + 12);
    ctx.stroke();
    if (Math.abs(d) > 45) continue;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(deg).padStart(3, '0'), x, cy - 16);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 30);
  ctx.lineTo(cx + 6, cy - 30);
  ctx.lineTo(cx, cy - 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HDG', cx, cy + 46);
}

function drawBanner(ctx, f) {
  if (!f.message || f.state !== 'flying') return;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(4,6,18,0.8)';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const w = ctx.measureText(f.message).width + 44;
  ctx.fillRect(W / 2 - w / 2, 84, w, 40);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.textAlign = 'center';
  ctx.fillText(f.message, W / 2, 112);
  ctx.restore();
}

function drawTitle(ctx, r, city) {
  ctx.fillStyle = 'rgba(3,5,16,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 34;
  ctx.fillText('SKYLINE COURIER', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('— NIGHT CITY RUN —', W / 2, 268);
  ctx.fillStyle = '#e8ecf4';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Fly the neon city after dark. Thread all 10 glowing rings,', W / 2, 330);
  ctx.fillText('then bring her home onto the landing strip before the clock runs out.', W / 2, 362);
  ctx.fillStyle = '#9aa7c7';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('↑ ↓  CLIMB / DIVE      ← →  BANK / TURN      SHIFT  THROTTLE', W / 2, 430);
  ctx.fillText('MOUSE  STEER      SPACE  START / PAUSE      R  RESTART      H  HELP      M  MUTE', W / 2, 462);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('10 RINGS  ·  3 LIVES  ·  180 SECONDS  ·  LAND UNDER 175 KT  ·  RINGS REFUEL YOU', W / 2, 500);
  if (Math.sin(r.time * 3) > -0.4) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO FLY', W / 2, 570);
  }
}

function drawCrashed(ctx, f) {
  ctx.fillStyle = 'rgba(20,2,8,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('CRASHED', W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(f.crashReason, W / 2, 350);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(
    f.lives > 0 ? `LIVES LEFT: ${f.lives} — PRESS SPACE TO FLY AGAIN` : 'PRESS R TO TRY AGAIN',
    W / 2, 400,
  );
}

function drawWon(ctx, f) {
  ctx.fillStyle = 'rgba(2,16,10,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#39ff88';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.shadowColor = '#39ff88';
  ctx.shadowBlur = 26;
  ctx.fillText('MISSION COMPLETE', W / 2, 290);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('All 10 rings threaded — the courier landed in the neon city.', W / 2, 340);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE ${f.score}`, W / 2, 396);
  ctx.fillStyle = '#9aa7c7';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('PRESS R TO FLY IT AGAIN', W / 2, 440);
}

function drawLost(ctx, f) {
  ctx.fillStyle = 'rgba(10,2,8,0.65)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('MISSION FAILED', W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(f.message || f.crashReason || 'THE CITY WENT DARK', W / 2, 350);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`SCORE ${f.score} — PRESS R TO FLY AGAIN`, W / 2, 400);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3,5,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, 340);
  ctx.fillStyle = '#9aa7c7';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('SPACE TO RESUME · H FOR HELP · R TO RESTART', W / 2, 384);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,5,16,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('HOW TO FLY', W / 2, 180);
  ctx.font = '22px system-ui, sans-serif';
  const lines = [
    '↑ / ↓ or W / S — climb and dive',
    '← / → or A / D — bank and turn',
    'SHIFT — throttle up · CTRL — throttle down',
    'MOUSE — hold and point to steer',
    'Thread the glowing rings in order — each one refuels you',
    'Land on the far strip under 175 KT after ring 10',
    'Towers and the ground end your run — you have 3 lives',
    'SPACE — start / pause · R — restart · M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 240 + i * 40));
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS H TO CLOSE', W / 2, 590);
}
