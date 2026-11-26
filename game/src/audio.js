// SKYLINE COURIER — DUSK RUN. v2, written from scratch in this session.
// audio.js — everything is synthesised with WebAudio: no sound files.
(function () {
  'use strict';
  var SKY = globalThis.SKY || (globalThis.SKY = {});

  function createAudio() {
    var api = { muted: false, ctx: null, engine: null, wind: null, master: null };

    function ensure() {
      if (api.ctx) {
        if (api.ctx.state === 'suspended') api.ctx.resume();
        return true;
      }
      var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return false;
      try {
        api.ctx = new AC();
      } catch (e) {
        return false;
      }
      api.master = api.ctx.createGain();
      api.master.gain.value = 0.5;
      api.master.connect(api.ctx.destination);

      // Engine: two detuned saws through a lowpass, pitch follows throttle.
      var osc1 = api.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 52;
      var osc2 = api.ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 78;
      var lp = api.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      var eg = api.ctx.createGain();
      eg.gain.value = 0.0;
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(eg);
      eg.connect(api.master);
      osc1.start();
      osc2.start();
      api.engine = { osc1: osc1, osc2: osc2, lp: lp, gain: eg };

      // Wind: looped noise through a bandpass, gain follows speed.
      var len = api.ctx.sampleRate * 2;
      var buf = api.ctx.createBuffer(1, len, api.ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      var src = api.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var bp = api.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 700;
      bp.Q.value = 0.6;
      var wg = api.ctx.createGain();
      wg.gain.value = 0.0;
      src.connect(bp);
      bp.connect(wg);
      wg.connect(api.master);
      src.start();
      api.wind = { gain: wg, filter: bp };

      return true;
    }

    // Call every frame with the live flight state.
    function update(state) {
      if (!api.ctx || api.muted) return;
      var t = api.ctx.currentTime;
      var thr = state ? state.throttle : 0;
      var spd = state ? state.speed : 0;
      if (api.engine) {
        var f = 46 + thr * 66 + spd * 0.12;
        api.engine.osc1.frequency.setTargetAtTime(f, t, 0.08);
        api.engine.osc2.frequency.setTargetAtTime(f * 1.5 + 3, t, 0.08);
        api.engine.lp.frequency.setTargetAtTime(240 + thr * 700, t, 0.1);
        api.engine.gain.gain.setTargetAtTime(state && !state.over ? 0.05 + thr * 0.075 : 0.0, t, 0.1);
      }
      if (api.wind) {
        api.wind.gain.gain.setTargetAtTime(Math.max(0, (spd - 60) / 200) * 0.12, t, 0.15);
        api.wind.filter.frequency.setTargetAtTime(500 + spd * 4, t, 0.15);
      }
    }

    function tone(freq, dur, type, vol, when) {
      if (!api.ctx || api.muted) return;
      var t = api.ctx.currentTime + (when || 0);
      var o = api.ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.value = freq;
      var g = api.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(api.master);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    function ring() {
      tone(880, 0.35, 'sine', 0.22, 0);
      tone(1318, 0.4, 'sine', 0.16, 0.07);
    }

    function near() {
      tone(660, 0.2, 'sine', 0.14, 0);
    }

    function crash() {
      if (!api.ctx || api.muted) return;
      var t = api.ctx.currentTime;
      var len = api.ctx.sampleRate * 0.5;
      var buf = api.ctx.createBuffer(1, len, api.ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = api.ctx.createBufferSource();
      src.buffer = buf;
      var g = api.ctx.createGain();
      g.gain.value = 0.5;
      src.connect(g);
      g.connect(api.master);
      src.start(t);
      tone(55, 0.5, 'sine', 0.4, 0);
    }

    function win() {
      var notes = [523, 659, 784, 1047];
      for (var i = 0; i < notes.length; i += 1) tone(notes[i], 0.5, 'triangle', 0.2, i * 0.13);
    }

    function toggleMute() {
      api.muted = !api.muted;
      if (api.master) api.master.gain.value = api.muted ? 0 : 0.5;
      return api.muted;
    }

    api.ensure = ensure;
    api.update = update;
    api.ring = ring;
    api.near = near;
    api.crash = crash;
    api.win = win;
    api.toggleMute = toggleMute;
    return api;
  }

  SKY.audio = { createAudio: createAudio };
})();
