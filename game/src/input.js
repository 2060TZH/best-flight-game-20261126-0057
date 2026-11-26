// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// input.js — keyboard + mouse (+ touch) controls, one shared input object.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});

  function createInput(canvas) {
    var keys = {};
    var input = {
      pitch: 0, turn: 0, throttleUp: false, throttleDown: false, boost: false,
      mouseX: 0.5, mouseY: 0.5, mouseActive: false,
      pressed: {}, // edge-triggered keys, consumed by the game loop
      anyKey: false
    };

    function onKeyDown(e) {
      if (e.repeat) return;
      keys[e.code] = true;
      input.pressed[e.code] = true;
      input.anyKey = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
    }

    function onKeyUp(e) {
      keys[e.code] = false;
    }

    function poll() {
      var up = keys['ArrowUp'] || keys['KeyW'];
      var down = keys['ArrowDown'] || keys['KeyS'];
      var left = keys['ArrowLeft'] || keys['KeyA'];
      var right = keys['ArrowRight'] || keys['KeyD'];
      input.throttleUp = !!(keys['ShiftLeft'] || keys['ShiftRight'] || keys['Equal']);
      input.throttleDown = !!(keys['ControlLeft'] || keys['ControlRight'] || keys['Minus']);
      input.boost = !!keys['Space'] && false; // Space is start/pause, never boost

      var pitch = 0;
      var turn = 0;
      if (up) pitch += 1;
      if (down) pitch -= 1;
      if (left) turn -= 1;
      if (right) turn += 1;

      // Mouse steering: pointer offset from the canvas centre steers and pitches.
      if (input.mouseActive) {
        var mx = (input.mouseX - 0.5) * 2;
        var my = (input.mouseY - 0.5) * 2;
        if (Math.abs(mx) > 0.12) turn += mx * 0.9;
        if (Math.abs(my) > 0.12) pitch -= my * 0.9;
      }

      input.pitch = Math.max(-1, Math.min(1, pitch));
      input.turn = Math.max(-1, Math.min(1, turn));
    }

    function mousePos(e) {
      var rect = canvas.getBoundingClientRect();
      var cx = (e.clientX - rect.left) / rect.width;
      var cy = (e.clientY - rect.top) / rect.height;
      input.mouseX = Math.max(0, Math.min(1, cx));
      input.mouseY = Math.max(0, Math.min(1, cy));
      input.mouseActive = true;
    }

    function onMouseDown(e) {
      mousePos(e);
      input.pressed['Mouse'] = true;
      input.anyKey = true;
    }

    function onTouch(e) {
      if (e.touches && e.touches.length > 0) {
        var t = e.touches[0];
        var rect = canvas.getBoundingClientRect();
        input.mouseX = Math.max(0, Math.min(1, (t.clientX - rect.left) / rect.width));
        input.mouseY = Math.max(0, Math.min(1, (t.clientY - rect.top) / rect.height));
        input.mouseActive = true;
        input.anyKey = true;
      }
      if (e.cancelable) e.preventDefault();
    }

    if (typeof window !== 'undefined' && canvas) {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('mousemove', mousePos);
      canvas.addEventListener('mousedown', onMouseDown);
      canvas.addEventListener('touchstart', onTouch, { passive: false });
      canvas.addEventListener('touchmove', onTouch, { passive: false });
    }

    input.poll = poll;
    input.clearPressed = function () { input.pressed = {}; input.anyKey = false; };
    return input;
  }

  SKY.input = { createInput: createInput };
})();
