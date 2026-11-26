// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// render.js — the pseudo-3D dusk renderer, the HUD and the screens.
// Part 1: sky, ridges, ground, runway, rings.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});
  var C = SKY.CONFIG;
  var W = SKY.world;

  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mix(a, b, t) {
    var ca = hexRgb(a), cb = hexRgb(b);
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    var g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    var bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function groundColor(seg, fogT) {
    var base;
    if (seg.ground === 'fieldA') base = C.FIELD_A;
    else if (seg.ground === 'fieldB') base = C.FIELD_B;
    else if (seg.ground === 'forest') base = C.FOREST;
    else if (seg.ground === 'water') base = C.WATER;
    else base = C.RUNWAY;
    if (fogT <= 0) return base;
    return mix(base, C.SKY_LOW, Math.min(0.85, fogT));
  }

  // Camera for the current state. The plane's lateral position is relative
  // to the valley centreline, so the camera follows the centreline too.
  function cameraFor(world, state) {
    var gz = W.groundElevAt(world, state.z);
    return {
      x: W.courseXAt(world, state.z) + state.x * 0.55,
      y: gz + state.alt + C.CAM_HEIGHT,
      z: state.z - C.CAM_BACK,
      groundZ: gz
    };
  }

  function drawSky(ctx, viewW, viewH, time) {
    var g = ctx.createLinearGradient(0, 0, 0, viewH * 0.46);
    g.addColorStop(0, C.SKY_TOP);
    g.addColorStop(0.55, C.SKY_MID);
    g.addColorStop(1, C.SKY_LOW);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH * 0.46 + 2);

    // Faint early stars high up.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (var i = 0; i < 24; i += 1) {
      var sx = ((i * 197.3) % 100) / 100 * viewW;
      var sy = ((i * 89.7) % 100) / 100 * viewH * 0.16;
      var tw = 0.25 + 0.25 * Math.sin(time * 0.7 + i * 2.1);
      ctx.globalAlpha = Math.max(0.08, tw);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Low sun with a wide glow.
    var sunX = viewW * C.SUN_X;
    var sunY = viewH * C.SUN_Y;
    var glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
    glow.addColorStop(0, 'rgba(255,214,140,0.95)');
    glow.addColorStop(0.25, 'rgba(255,150,80,0.55)');
    glow.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(ctx, world, state, viewW, viewH, time) {
    for (var i = 0; i < world.clouds.length; i += 1) {
      var c = world.clouds[i];
      var drift = (time * c.speed * (c.layer + 1)) % 1.4;
      var x = ((c.x + drift) % 1.4) * viewW - viewW * 0.2;
      var y = c.y * viewH;
      var depth = 1 - c.layer * 0.22;
      var w = c.w * depth;
      var h = c.h * depth;
      ctx.globalAlpha = 0.28 + c.layer * 0.12;
      ctx.fillStyle = '#ffd9b0';
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8a0a8';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.15, y + h * 0.45, w * 0.8, h * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // A mountain ridge silhouette from a sum of sines; parallax by camera x.
  function drawRidge(ctx, viewW, viewH, horizonY, camX, parallax, color, amp, snow) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    var x;
    for (x = 0; x <= viewW; x += 16) {
      var t = x / viewW;
      var peak = Math.sin(t * 5.1 + parallax) * 0.5 + Math.sin(t * 11.7 + parallax * 1.7) * 0.3 + Math.sin(t * 23.3 + parallax * 0.6) * 0.2;
      var y = horizonY - (0.35 + peak * 0.5) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW, horizonY + 2);
    ctx.closePath();
    ctx.fill();
    if (snow) {
      ctx.fillStyle = 'rgba(255,228,200,0.85)';
      for (x = 0; x <= viewW; x += 16) {
        var t2 = x / viewW;
        var p2 = Math.sin(t2 * 5.1 + parallax) * 0.5 + Math.sin(t2 * 11.7 + parallax * 1.7) * 0.3 + Math.sin(t2 * 23.3 + parallax * 0.6) * 0.2;
        var y2 = horizonY - (0.35 + p2 * 0.5) * amp;
        if (p2 > 0.62) {
          ctx.beginPath();
          ctx.moveTo(x - 9, y2 + 12);
          ctx.lineTo(x, y2 - 2);
          ctx.lineTo(x + 9, y2 + 12);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  function drawGround(ctx, world, state, cam, viewW, viewH) {
    var horizonY = viewH * 0.42;
    var camSeg = Math.floor(cam.z / C.SEG_LEN);
    var start = Math.max(0, camSeg);
    var end = Math.min(world.segs.length - 1, camSeg + C.DRAW_DIST);
    var i, s0, s1, p0l, p0r, p1l, p1r, fogT;

    for (i = end; i >= start; i -= 1) {
      s0 = world.segs[i];
      s1 = world.segs[Math.min(i + 1, world.segs.length - 1)];
      fogT = (i - camSeg - C.FOG_START) / (C.DRAW_DIST - C.FOG_START);
      if (fogT < 0) fogT = 0;

      p0l = W.project(cam.x, cam.y, cam.z, s0.cx - C.GROUND_HALF, s0.elev, s0.z, viewW, viewH);
      p0r = W.project(cam.x, cam.y, cam.z, s0.cx + C.GROUND_HALF, s0.elev, s0.z, viewW, viewH);
      p1l = W.project(cam.x, cam.y, cam.z, s1.cx - C.GROUND_HALF, s1.elev, s1.z, viewW, viewH);
      p1r = W.project(cam.x, cam.y, cam.z, s1.cx + C.GROUND_HALF, s1.elev, s1.z, viewW, viewH);
      if (!p0l || !p0r || !p1l || !p1r) continue;
      if (p0l.y < horizonY - 2 && p1l.y < horizonY - 2) continue;

      ctx.fillStyle = groundColor(s0, fogT);
      ctx.beginPath();
      ctx.moveTo(p0l.x, p0l.y);
      ctx.lineTo(p0r.x, p0r.y);
      ctx.lineTo(p1r.x, p1r.y);
      ctx.lineTo(p1l.x, p1l.y);
      ctx.closePath();
      ctx.fill();

      // Field striping: a darker band across every other segment.
      if ((s0.ground === 'fieldA' || s0.ground === 'fieldB') && i % 2 === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.beginPath();
        ctx.moveTo(p0l.x, p0l.y);
        ctx.lineTo(p0r.x, p0r.y);
        ctx.lineTo(p1r.x, p1r.y);
        ctx.lineTo(p1l.x, p1l.y);
        ctx.closePath();
        ctx.fill();
      }

      // River band winding through the valley.
      if (s0.riverX !== null && s0.riverX !== undefined) {
        var rw = 260;
        var r0l = W.project(cam.x, cam.y, cam.z, s0.cx + s0.riverX - rw, s0.elev + 1, s0.z, viewW, viewH);
        var r0r = W.project(cam.x, cam.y, cam.z, s0.cx + s0.riverX + rw, s0.elev + 1, s0.z, viewW, viewH);
        var r1l = W.project(cam.x, cam.y, cam.z, s1.cx + s0.riverX - rw, s1.elev + 1, s1.z, viewW, viewH);
        var r1r = W.project(cam.x, cam.y, cam.z, s1.cx + s0.riverX + rw, s1.elev + 1, s1.z, viewW, viewH);
        if (r0l && r0r && r1l && r1r) {
          ctx.fillStyle = mix(C.WATER, C.WATER_GLINT, 0.25 + 0.2 * Math.sin(i * 1.3));
          ctx.beginPath();
          ctx.moveTo(r0l.x, r0l.y);
          ctx.lineTo(r0r.x, r0r.y);
          ctx.lineTo(r1r.x, r1r.y);
          ctx.lineTo(r1l.x, r1l.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Runway strip with centre dashes and glowing edge lights.
      if (s0.ground === 'runway') {
        var w0l = W.project(cam.x, cam.y, cam.z, s0.cx - C.RUNWAY_HALF, s0.elev + 1, s0.z, viewW, viewH);
        var w0r = W.project(cam.x, cam.y, cam.z, s0.cx + C.RUNWAY_HALF, s0.elev + 1, s0.z, viewW, viewH);
        var w1l = W.project(cam.x, cam.y, cam.z, s1.cx - C.RUNWAY_HALF, s1.elev + 1, s1.z, viewW, viewH);
        var w1r = W.project(cam.x, cam.y, cam.z, s1.cx + C.RUNWAY_HALF, s1.elev + 1, s1.z, viewW, viewH);
        if (w0l && w0r && w1l && w1r) {
          ctx.fillStyle = mix(C.RUNWAY, C.SKY_LOW, Math.min(0.7, fogT));
          ctx.beginPath();
          ctx.moveTo(w0l.x, w0l.y);
          ctx.lineTo(w0r.x, w0r.y);
          ctx.lineTo(w1r.x, w1r.y);
          ctx.lineTo(w1l.x, w1l.y);
          ctx.closePath();
          ctx.fill();
          // Centre dash.
          var d0 = W.project(cam.x, cam.y, cam.z, s0.cx - 4, s0.elev + 2, s0.z, viewW, viewH);
          var d1 = W.project(cam.x, cam.y, cam.z, s0.cx + 4, s0.elev + 2, s0.z, viewW, viewH);
          var d2 = W.project(cam.x, cam.y, cam.z, s1.cx + 4, s1.elev + 2, s1.z, viewW, viewH);
          var d3 = W.project(cam.x, cam.y, cam.z, s1.cx - 4, s1.elev + 2, s1.z, viewW, viewH);
          if (d0 && d1 && d2 && d3 && i % 2 === 0) {
            ctx.fillStyle = C.RUNWAY_LINE;
            ctx.beginPath();
            ctx.moveTo(d0.x, d0.y);
            ctx.lineTo(d1.x, d1.y);
            ctx.lineTo(d2.x, d2.y);
            ctx.lineTo(d3.x, d3.y);
            ctx.closePath();
            ctx.fill();
          }
          // Edge lights (capped: the nearest strip is very wide on screen).
          var glowR = Math.min(6, Math.max(1.5, (w0r.x - w0l.x) * 0.02));
          ctx.fillStyle = '#ffd9a0';
          ctx.beginPath();
          ctx.arc(w0l.x, w0l.y, glowR, 0, Math.PI * 2);
          ctx.arc(w0r.x, w0r.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Trees on forest and field segments.
      for (var t = 0; t < s0.trees.length; t += 1) {
        var tree = s0.trees[t];
        var tp = W.project(cam.x, cam.y, cam.z, s0.cx + tree.x, s0.elev, s0.z, viewW, viewH);
        if (!tp) continue;
        var th = tree.s * tp.w * 0.9;
        if (th < 2 || th > 400) continue;
        ctx.fillStyle = mix('#1e3a1a', C.SKY_LOW, Math.min(0.7, fogT));
        ctx.beginPath();
        ctx.moveTo(tp.x, tp.y - th);
        ctx.lineTo(tp.x - th * 0.42, tp.y);
        ctx.lineTo(tp.x + th * 0.42, tp.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawRings(ctx, world, state, cam, viewW, viewH, time) {
    for (var i = world.rings.length - 1; i >= 0; i -= 1) {
      var ring = world.rings[i];
      if (ring.passed) continue;
      if (ring.z < cam.z + 40) continue;
      var ry = W.groundElevAt(world, ring.z) + ring.alt;
      var p = W.project(cam.x, cam.y, cam.z, ring.wx, ry, ring.z, viewW, viewH);
      if (!p) continue;
      var r = Math.max(3, p.scale * ring.r * (viewW / 2));
      var isNext = i === state.nextRing;
      var pulse = isNext ? 1 + 0.08 * Math.sin(time * 5) : 1;
      var rr = r * pulse;

      var glow = ctx.createRadialGradient(p.x, p.y, rr * 0.4, p.x, p.y, rr * 1.9);
      glow.addColorStop(0, 'rgba(255,170,60,0.28)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - rr * 2, p.y - rr * 2, rr * 4, rr * 4);

      ctx.lineWidth = Math.max(2, rr * 0.14);
      ctx.strokeStyle = C.RING_COLOR;
      ctx.shadowColor = C.RING_GLOW;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rr, rr * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1, rr * 0.05);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rr * 0.86, rr * 0.79, 0, Math.PI * 1.15, Math.PI * 1.6);
      ctx.stroke();

      if (isNext) {
        var label = 'NEXT RING';
        ctx.font = 'bold 15px Arial, sans-serif';
        var lw = ctx.measureText(label).width + 18;
        ctx.fillStyle = 'rgba(10,14,30,0.78)';
        ctx.fillRect(p.x - lw / 2, p.y - rr - 34, lw, 24);
        ctx.fillStyle = '#ffd34d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x, p.y - rr - 22);
      }
    }
  }

  SKY.renderPart1 = {
    hexRgb: hexRgb, mix: mix, cameraFor: cameraFor,
    drawSky: drawSky, drawClouds: drawClouds, drawRidge: drawRidge,
    drawGround: drawGround, drawRings: drawRings
  };
})();

// Part 2: the aircraft, speed effects, HUD, instruments and screens.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});
  var C = SKY.CONFIG;
  var P1 = SKY.renderPart1;

  // The jet, drawn in chase view at the centre of the screen. Bank is the
  // smoothed turn value (-1..1); the nose lifts a touch when climbing.
  function drawPlane(ctx, state, viewW, viewH, time) {
    var cx = viewW / 2;
    var cy = viewH * 0.60 + Math.sin(time * 2.2) * 2.5;
    var bank = Math.max(-0.55, Math.min(0.55, state.bank * 0.5));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bank);
    ctx.scale(1, 1);

    var S = 1.0; // overall scale
    // Exhaust glow (twin jets), flickering with throttle.
    var thr = state.throttle || 0.6;
    var fl = 0.75 + 0.25 * Math.sin(time * 31);
    var eg = ctx.createRadialGradient(0, 52 * S, 2, 0, 52 * S, 46 * S * (0.5 + thr * 0.7) * fl);
    eg.addColorStop(0, 'rgba(255,220,120,0.95)');
    eg.addColorStop(0.4, 'rgba(255,130,40,0.55)');
    eg.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.ellipse(-26 * S, 54 * S, 16 * S, 30 * S * (0.5 + thr * 0.7), 0, 0, Math.PI * 2);
    ctx.ellipse(26 * S, 54 * S, 16 * S, 30 * S * (0.5 + thr * 0.7), 0, 0, Math.PI * 2);
    ctx.fill();

    // Main wings: swept, dusk-lit on top, dark below.
    var wingGrad = ctx.createLinearGradient(0, -14 * S, 0, 26 * S);
    wingGrad.addColorStop(0, '#ffe3b0');
    wingGrad.addColorStop(0.45, '#c8ccd8');
    wingGrad.addColorStop(1, '#5a6274');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-14 * S, -6 * S);
    ctx.lineTo(-138 * S, 26 * S);
    ctx.lineTo(-128 * S, 38 * S);
    ctx.lineTo(-10 * S, 16 * S);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14 * S, -6 * S);
    ctx.lineTo(138 * S, 26 * S);
    ctx.lineTo(128 * S, 38 * S);
    ctx.lineTo(10 * S, 16 * S);
    ctx.closePath();
    ctx.fill();

    // Wingtip nav lights: red left, green right, plus a strobe blink.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(-134 * S, 30 * S, 5 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#35e05a';
    ctx.beginPath();
    ctx.arc(134 * S, 30 * S, 5 * S, 0, Math.PI * 2);
    ctx.fill();
    if (Math.sin(time * 6) > 0.4) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(-128 * S, 36 * S, 3.5 * S, 0, Math.PI * 2);
      ctx.arc(128 * S, 36 * S, 3.5 * S, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tailplanes and fin.
    ctx.fillStyle = '#8b93a5';
    ctx.beginPath();
    ctx.moveTo(-8 * S, 34 * S);
    ctx.lineTo(-52 * S, 62 * S);
    ctx.lineTo(-44 * S, 68 * S);
    ctx.lineTo(-6 * S, 46 * S);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8 * S, 34 * S);
    ctx.lineTo(52 * S, 62 * S);
    ctx.lineTo(44 * S, 68 * S);
    ctx.lineTo(6 * S, 46 * S);
    ctx.closePath();
    ctx.fill();
    var finGrad = ctx.createLinearGradient(0, 20 * S, 0, 62 * S);
    finGrad.addColorStop(0, '#ff9a3c');
    finGrad.addColorStop(1, '#c22e2e');
    ctx.fillStyle = finGrad;
    ctx.beginPath();
    ctx.moveTo(-9 * S, 30 * S);
    ctx.lineTo(-4 * S, 66 * S);
    ctx.lineTo(10 * S, 66 * S);
    ctx.lineTo(8 * S, 28 * S);
    ctx.closePath();
    ctx.fill();

    // Fuselage: silver with a warm dusk rim on top.
    var fus = ctx.createLinearGradient(-16 * S, 0, 16 * S, 0);
    fus.addColorStop(0, '#7c8496');
    fus.addColorStop(0.35, '#f2f4f8');
    fus.addColorStop(0.62, '#ffd9a0');
    fus.addColorStop(1, '#565e70');
    ctx.fillStyle = fus;
    ctx.beginPath();
    ctx.moveTo(0, -78 * S);
    ctx.quadraticCurveTo(15 * S, -52 * S, 16 * S, -10 * S);
    ctx.lineTo(15 * S, 52 * S);
    ctx.quadraticCurveTo(0, 62 * S, -15 * S, 52 * S);
    ctx.lineTo(-16 * S, -10 * S);
    ctx.quadraticCurveTo(-15 * S, -52 * S, 0, -78 * S);
    ctx.closePath();
    ctx.fill();

    // Nose stripe.
    ctx.fillStyle = '#ff5a2a';
    ctx.beginPath();
    ctx.moveTo(0, -78 * S);
    ctx.quadraticCurveTo(7 * S, -62 * S, 8 * S, -44 * S);
    ctx.lineTo(-8 * S, -44 * S);
    ctx.quadraticCurveTo(-7 * S, -62 * S, 0, -78 * S);
    ctx.closePath();
    ctx.fill();

    // Canopy: dark glass with a bright glint.
    var can = ctx.createLinearGradient(-8 * S, -46 * S, 10 * S, -8 * S);
    can.addColorStop(0, '#9fd8ff');
    can.addColorStop(0.4, '#2a5a8a');
    can.addColorStop(1, '#0e2a4a');
    ctx.fillStyle = can;
    ctx.beginPath();
    ctx.ellipse(0, -28 * S, 9.5 * S, 19 * S, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.4 * S;
    ctx.beginPath();
    ctx.moveTo(-4 * S, -42 * S);
    ctx.lineTo(3 * S, -18 * S);
    ctx.stroke();

    ctx.restore();
  }

  function drawSpeedLines(ctx, state, viewW, viewH, time) {
    var spd = state.speed || 0;
    if (spd < 140 || !state.airborne) return;
    var a = Math.min(0.5, (spd - 140) / 180);
    ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
    ctx.lineWidth = 2;
    for (var i = 0; i < 16; i += 1) {
      var seed = i * 137.5 + Math.floor(time * 9) * 61.7;
      var side = i % 2 === 0 ? 0 : 1;
      var x = side === 0 ? (seed % 130) : viewW - (seed % 130);
      var y = (seed * 0.731) % viewH;
      var len = 26 + (seed % 40);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (side === 0 ? -len * 0.25 : len * 0.25), y + len);
      ctx.stroke();
    }
  }

  function drawVignette(ctx, viewW, viewH) {
    var g = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(8,6,20,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // ---- HUD ----

  function bar(ctx, viewW) {
    ctx.fillStyle = 'rgba(8,12,28,0.72)';
    ctx.fillRect(0, 0, viewW, 62);
    ctx.fillStyle = 'rgba(255,211,77,0.9)';
    ctx.fillRect(0, 62, viewW, 2);
  }

  function hudText(ctx, state, viewW) {
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    var alt = Math.round(state.alt);
    var spd = Math.round(state.speed);
    var hdg = Math.round(((state.heading % 360) + 360) % 360);
    ctx.fillText('ALT ' + alt + ' FT', 18, 32);
    ctx.fillText('SPD ' + spd + ' KT', 250, 32);
    ctx.fillText('HDG ' + String(hdg).padStart(3, '0') + '°', 470, 32);
    ctx.textAlign = 'right';
    ctx.fillText('SCORE ' + state.score, viewW - 18, 32);
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText('RING ' + Math.min(state.nextRing + 1, C.RINGS) + '/' + C.RINGS, viewW - 18, 52);
    ctx.textAlign = 'left';
  }

  function drawLives(ctx, state, viewW) {
    for (var i = 0; i < C.LIVES; i += 1) {
      ctx.beginPath();
      ctx.arc(viewW - 190 + i * 26, 50, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < state.lives ? '#35e05a' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
  }

  function drawTimer(ctx, state, viewW) {
    var t = Math.max(0, Math.ceil(state.timeLeft));
    var mm = Math.floor(t / 60);
    var ss = String(t % 60).padStart(2, '0');
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillStyle = t <= 20 ? '#ff6b5e' : '#ffffff';
    ctx.fillText('TIME ' + mm + ':' + ss, viewW - 300, 32);
    ctx.textAlign = 'left';
  }

  function drawMessage(ctx, state, viewW) {
    if (!state.message || state.messageT <= 0) return;
    ctx.font = 'bold 21px Arial, sans-serif';
    var w = ctx.measureText(state.message).width + 30;
    ctx.fillStyle = 'rgba(8,12,28,0.78)';
    ctx.fillRect(viewW / 2 - w / 2, 82, w, 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, viewW / 2, 100);
    ctx.textAlign = 'left';
  }

  // Attitude indicator: a ball with a horizon that rolls with the bank.
  function drawAttitude(ctx, x, y, r, state) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(state.bank * 0.5);
    var g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#7fb2e8');
    g.addColorStop(0.48, '#c96a4a');
    g.addColorStop(0.52, '#8a5a34');
    g.addColorStop(1, '#4a2f1c');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    // Fixed aircraft symbol.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 16, y - 2, 32, 3);
    ctx.fillRect(x - 2, y - 6, 4, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', x, y + r + 13);
    ctx.textAlign = 'left';
  }

  function drawDial(ctx, x, y, r, label, value, max, color) {
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r - 2, -Math.PI * 0.75, -Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, value / max)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(value)), x, y - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px Arial, sans-serif';
    ctx.fillText(label, x, y + r + 13);
    ctx.textAlign = 'left';
  }

  function drawHeadingTape(ctx, x, y, w, state) {
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    ctx.fillRect(x - w / 2, y - 20, w, 40);
    var hdg = ((state.heading % 360) + 360) % 360;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - w / 2, y - 20, w, 40);
    ctx.clip();
    for (var d = -60; d <= 60; d += 5) {
      var h = ((Math.round(hdg + d) % 360) + 360) % 360;
      var px = x + d * (w / 130);
      var major = h % 30 === 0;
      ctx.strokeStyle = major ? '#ffffff' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(px, y - 12);
      ctx.lineTo(px, y + (major ? 12 : 4));
      ctx.stroke();
      if (major) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px Arial, sans-serif';
        ctx.textAlign = 'center';
        var label = h === 0 ? 'N' : h === 90 ? 'E' : h === 180 ? 'S' : h === 270 ? 'W' : String(h).padStart(3, '0');
        ctx.fillText(label, px, y - 16);
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(x, y + 18);
    ctx.lineTo(x - 7, y + 8);
    ctx.lineTo(x + 7, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HDG', x, y + 34);
    ctx.textAlign = 'left';
  }

  function drawThrottle(ctx, x, y, w, state) {
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    ctx.fillRect(x - w / 2, y - 20, w, 40);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x - w / 2 + 8, y - 8, w - 16, 16);
    ctx.fillStyle = state.throttle > 0.85 ? '#ff8a3c' : '#35e05a';
    ctx.fillRect(x - w / 2 + 8, y - 8, (w - 16) * state.throttle, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THR ' + Math.round(state.throttle * 100) + '%', x, y + 34);
    ctx.textAlign = 'left';
  }

  function drawBottomStrip(ctx, state, viewW, viewH) {
    var y0 = viewH - 96;
    ctx.fillStyle = 'rgba(8,12,28,0.78)';
    ctx.fillRect(0, y0, viewW, 96);
    ctx.fillStyle = 'rgba(255,211,77,0.9)';
    ctx.fillRect(0, y0, viewW, 2);
    var cy = y0 + 42;
    drawAttitude(ctx, 92, cy, 32, state);
    drawDial(ctx, 222, cy, 32, 'ALT FT', state.alt, C.MAX_ALT, '#35e05a');
    drawDial(ctx, 340, cy, 32, 'SPD KT', state.speed, C.MAX_SPEED, '#ffb03c');
    drawHeadingTape(ctx, 560, cy, 260, state);
    drawThrottle(ctx, 800, cy, 150, state);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RINGS ' + state.nextRing + ' / ' + C.RINGS, 920, cy - 8);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('SCORE ' + state.score, 920, cy + 18);
    ctx.textAlign = 'left';
  }

  // ---- Screens ----

  function centerText(ctx, text, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 640, y);
    ctx.textAlign = 'left';
  }

  function dim(ctx, viewW, viewH, alpha) {
    ctx.fillStyle = 'rgba(6,8,20,' + alpha + ')';
    ctx.fillRect(0, 0, viewW, viewH);
  }

  function drawTitle(ctx, viewW, viewH) {
    dim(ctx, viewW, viewH, 0.45);
    centerText(ctx, 'SKYLINE COURIER', 168, 'bold 74px Arial, sans-serif', '#ffffff');
    centerText(ctx, 'D U S K   R U N', 228, 'bold 26px Arial, sans-serif', '#ffd34d');
    centerText(ctx, 'Fly the valley at dusk. Thread all 8 glowing rings, then bring her home', 288, '20px Arial, sans-serif', '#ffe9c4');
    centerText(ctx, 'onto the runway before the light — and the clock — runs out.', 316, '20px Arial, sans-serif', '#ffe9c4');
    centerText(ctx, '↑ ↓  CLIMB / DIVE      ← →  BANK / TURN      SHIFT  THROTTLE      MOUSE  STEER', 392, 'bold 18px Arial, sans-serif', '#ffffff');
    centerText(ctx, 'SPACE  START / PAUSE      R  RESTART      H  HELP      M  MUTE', 424, 'bold 18px Arial, sans-serif', '#ffffff');
    centerText(ctx, '8 RINGS  ·  3 LIVES  ·  180 SECONDS  ·  LAND UNDER 175 KT', 470, '17px Arial, sans-serif', '#ffb03c');
    var pulse = 0.65 + 0.35 * Math.sin(Date.now() / 280);
    ctx.globalAlpha = pulse;
    centerText(ctx, 'PRESS SPACE OR CLICK TO FLY', 552, 'bold 26px Arial, sans-serif', '#ffffff');
    ctx.globalAlpha = 1;
  }

  function drawHelp(ctx, viewW, viewH) {
    dim(ctx, viewW, viewH, 0.6);
    centerText(ctx, 'HOW TO FLY', 150, 'bold 44px Arial, sans-serif', '#ffffff');
    var rows = [
      'CLIMB / DIVE ............ ↑ / W  and  ↓ / S  (or move the mouse up / down)',
      'BANK / TURN ............. ← / A  and  → / D  (or move the mouse left / right)',
      'THROTTLE ................ SHIFT to speed up, CTRL to slow down',
      'RINGS ................... fly through the glowing ring, centre first — +250',
      'LANDING ................. after ring 8, sink onto the runway under 175 KT',
      'CRASH ................... terrain, valley walls and hard landings cost a life',
      'SPACE pause · R restart · M mute · H close this help'
    ];
    for (var i = 0; i < rows.length; i += 1) {
      centerText(ctx, rows[i], 220 + i * 34, '18px Arial, sans-serif', '#ffe9c4');
    }
    centerText(ctx, 'PRESS H OR SPACE TO CLOSE', 500, 'bold 20px Arial, sans-serif', '#ffd34d');
  }

  function drawPaused(ctx, viewW, viewH) {
    dim(ctx, viewW, viewH, 0.5);
    centerText(ctx, 'PAUSED', 300, 'bold 56px Arial, sans-serif', '#ffffff');
    centerText(ctx, 'PRESS SPACE TO KEEP FLYING', 372, 'bold 20px Arial, sans-serif', '#ffd34d');
  }

  function drawWin(ctx, state, viewW, viewH) {
    dim(ctx, viewW, viewH, 0.45);
    centerText(ctx, 'TOUCHDOWN!', 190, 'bold 64px Arial, sans-serif', '#ffd34d');
    centerText(ctx, 'You flew the valley, threaded the rings and landed her clean.', 256, '20px Arial, sans-serif', '#ffffff');
    centerText(ctx, 'RINGS HIT  ' + state.ringsHit + ' / ' + C.RINGS + '    ·    NEAR MISSES  ' + state.ringsNear, 330, 'bold 20px Arial, sans-serif', '#ffe9c4');
    centerText(ctx, 'TIME LEFT  ' + Math.ceil(state.timeLeft) + 's    ·    FINAL SCORE  ' + state.score, 372, 'bold 24px Arial, sans-serif', '#ffffff');
    centerText(ctx, 'PRESS R TO FLY AGAIN', 452, 'bold 20px Arial, sans-serif', '#ffd34d');
  }

  function drawOver(ctx, state, viewW, viewH) {
    dim(ctx, viewW, viewH, 0.55);
    centerText(ctx, 'GAME OVER', 260, 'bold 60px Arial, sans-serif', '#ff6b5e');
    centerText(ctx, state.message || 'OUT OF LIVES', 330, 'bold 22px Arial, sans-serif', '#ffffff');
    centerText(ctx, 'RINGS  ' + state.nextRing + ' / ' + C.RINGS + '    ·    SCORE  ' + state.score, 386, 'bold 20px Arial, sans-serif', '#ffe9c4');
    centerText(ctx, 'PRESS R TO TRY AGAIN', 452, 'bold 20px Arial, sans-serif', '#ffd34d');
  }

  // ---- Main entry ----

  function render(ctx, world, state, screen, time) {
    var viewW = C.VIEW_W;
    var viewH = C.VIEW_H;
    var cam = P1.cameraFor(world, state);
    var horizonY = viewH * 0.42;

    P1.drawSky(ctx, viewW, viewH, time);
    P1.drawClouds(ctx, world, state, viewW, viewH, time);
    P1.drawRidge(ctx, viewW, viewH, horizonY, cam.x * 0.02, 1.3, C.MOUNTAIN_FAR, 150, true);
    P1.drawRidge(ctx, viewW, viewH, horizonY, cam.x * 0.05, 4.1, C.MOUNTAIN_NEAR, 95, false);
    P1.drawGround(ctx, world, state, cam, viewW, viewH);
    P1.drawRings(ctx, world, state, cam, viewW, viewH, time);
    drawPlane(ctx, state, viewW, viewH, time);
    drawSpeedLines(ctx, state, viewW, viewH, time);
    drawVignette(ctx, viewW, viewH);

    // HUD is always on: the brief demands lit instruments in every shot.
    bar(ctx, viewW);
    hudText(ctx, state, viewW);
    drawLives(ctx, state, viewW);
    drawTimer(ctx, state, viewW);
    drawMessage(ctx, state, viewW);
    drawBottomStrip(ctx, state, viewW, viewH);

    if (state.flash > 0) {
      ctx.fillStyle = 'rgba(255,40,30,' + Math.min(0.45, state.flash).toFixed(2) + ')';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (screen === 'title') drawTitle(ctx, viewW, viewH);
    else if (screen === 'help') drawHelp(ctx, viewW, viewH);
    else if (screen === 'pause') drawPaused(ctx, viewW, viewH);
    else if (screen === 'win') drawWin(ctx, state, viewW, viewH);
    else if (screen === 'over') drawOver(ctx, state, viewW, viewH);
  }

  SKY.render = {
    drawPlane: drawPlane, drawSpeedLines: drawSpeedLines,
    drawBottomStrip: drawBottomStrip, drawTitle: drawTitle,
    drawHelp: drawHelp, drawPaused: drawPaused,
    drawWin: drawWin, drawOver: drawOver, render: render
  };
})();
