// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// main.js — the game loop and the screen state machine.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});
  var C = SKY.CONFIG;
  var W = SKY.world;

  function boot() {
    var params = new URLSearchParams(window.location.search);
    var seed = parseInt(params.get('seed') || '1', 10) || 1;
    var shot = params.get('shot');

    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    canvas.width = C.VIEW_W;
    canvas.height = C.VIEW_H;

    var world = W.createWorld(seed);
    var audio = SKY.audio.createAudio();
    var input = SKY.input.createInput(canvas);

    var state = W.newGame(world);
    var screen = 'title';
    var time = 0;
    var last = performance.now();
    var shotDone = false;

    // Screenshot mode: render one posed frame and stop.
    if (shot) {
      var pose = SKY.shots.poseFor(world, shot);
      state = pose.state;
      screen = pose.screen;
      SKY.render.render(ctx, world, state, screen, 3.2);
      window.__shotDone = true;
      window.__game = { world: world, state: state, screen: screen };
      return;
    }

    function startGame() {
      state = W.newGame(world);
      screen = 'play';
      audio.ensure();
      W.setMessage(state, 'THROTTLE UP — LIFT OFF AT 95 KT', 3);
    }

    function handleEvents(events) {
      for (var i = 0; i < events.length; i += 1) {
        var e = events[i];
        if (e.type === 'ring') audio.ring();
        else if (e.type === 'near') audio.near();
        else if (e.type === 'crash') audio.crash();
        else if (e.type === 'win') audio.win();
        if (e.type === 'win') screen = 'win';
        else if (e.type === 'lose') screen = 'over';
      }
    }

    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      input.poll();

      // Edge-triggered keys.
      if (input.pressed['Space'] || input.pressed['Enter'] || input.pressed['Mouse']) {
        audio.ensure();
        if (screen === 'title') startGame();
        else if (screen === 'play') screen = 'pause';
        else if (screen === 'pause') screen = 'play';
        else if (screen === 'help') screen = 'play';
        else if (screen === 'win' || screen === 'over') startGame();
      }
      if (input.pressed['KeyR']) {
        if (screen !== 'title') startGame();
      }
      if (input.pressed['KeyH']) {
        if (screen === 'play') screen = 'help';
        else if (screen === 'help') screen = 'play';
      }
      if (input.pressed['KeyM']) {
        audio.ensure();
        audio.toggleMute();
      }
      if (input.pressed['Escape']) {
        if (screen === 'play') screen = 'pause';
        else if (screen === 'pause') screen = 'play';
      }
      input.clearPressed();

      if (screen === 'play') {
        var events = W.stepGame(world, state, input, dt);
        handleEvents(events);
        audio.update(state);
      }

      SKY.render.render(ctx, world, state, screen, time);
      window.__game = { world: world, state: state, screen: screen };
      if (!shotDone) requestAnimationFrame(frame);
    }

    window.__game = { world: world, state: state, screen: screen };
    requestAnimationFrame(frame);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})();
