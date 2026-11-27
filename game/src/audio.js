// Synthesised sound: no audio files, no network. A WebAudio engine hum whose
// pitch follows the throttle, wind noise, a ring chime, a crash thud and a
// win arpeggio. Silent until the player first presses a key or clicks.

export function newAudio() {
  return {
    ctx: null,
    muted: false,
    engine: null,
    engineGain: null,
    wind: null,
    windGain: null,
    started: false,
  };
}

export function ensureAudio(a) {
  if (a.ctx || a.muted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    a.ctx = new Ctx();
    // Engine: two detuned saws through a low-pass filter.
    a.engineGain = a.ctx.createGain();
    a.engineGain.gain.value = 0.0;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const o1 = a.ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 55;
    const o2 = a.ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.value = 82.5;
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(a.engineGain);
    a.engineGain.connect(a.ctx.destination);
    o1.start();
    o2.start();
    a.engine = [o1, o2];
    // Wind: looped filtered noise.
    const len = a.ctx.sampleRate * 2;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const windFilter = a.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.6;
    a.windGain = a.ctx.createGain();
    a.windGain.gain.value = 0.0;
    src.connect(windFilter);
    windFilter.connect(a.windGain);
    a.windGain.connect(a.ctx.destination);
    src.start();
    a.wind = src;
    a.started = true;
  } catch (err) {
    a.ctx = null;
  }
}

export function updateEngineSound(a, throttle, speed, flying) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  const level = flying ? 0.05 + throttle * 0.06 : 0.0;
  a.engineGain.gain.setTargetAtTime(level, t, 0.1);
  a.engine[0].frequency.setTargetAtTime(48 + throttle * 70, t, 0.1);
  a.engine[1].frequency.setTargetAtTime(72 + throttle * 105, t, 0.1);
  a.windGain.gain.setTargetAtTime(flying ? speed / 260 * 0.05 : 0, t, 0.2);
}

function blip(a, freq, dur, type, vol, when = 0) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime + when;
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(a.ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function ringSound(a) {
  blip(a, 880, 0.35, 'sine', 0.22);
  blip(a, 1318, 0.4, 'sine', 0.18, 0.07);
  blip(a, 1760, 0.5, 'sine', 0.12, 0.14);
}

export function crashSound(a) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.type = 'square';
  o.frequency.setValueAtTime(160, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.5);
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  o.connect(g);
  g.connect(a.ctx.destination);
  o.start(t);
  o.stop(t + 0.65);
}

export function winSound(a) {
  [523, 659, 784, 1046].forEach((f, i) => blip(a, f, 0.5, 'triangle', 0.2, i * 0.12));
}

export function clickSound(a) {
  blip(a, 660, 0.08, 'sine', 0.12);
}

export function toggleMute(a) {
  a.muted = !a.muted;
  if (a.ctx) {
    if (a.muted) {
      a.engineGain.gain.value = 0;
      a.windGain.gain.value = 0;
    }
  }
  return a.muted;
}
