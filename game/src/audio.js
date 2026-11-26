// Synthesised sound only: an engine hum, wind, a ring chime and a
// crash thud, all made with WebAudio oscillators and noise. No files.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = "sawtooth";
      engineOsc.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 700;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, seconds, type, volume, when) {
    if (!ensure() || muted) return;
    const start = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume || 0.12, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === "suspended") ctx.resume();
    },
    engine(speed, throttle, flying) {
      if (!ensure() || muted || !flying) {
        if (engineGain) engineGain.gain.value = 0;
        if (windGain) windGain.gain.value = 0;
        return;
      }
      engineOsc.frequency.value = 42 + speed * 0.55 + throttle * 18;
      engineGain.gain.value = 0.035 + throttle * 0.035;
      windGain.gain.value = Math.min(0.09, speed * 0.00045);
    },
    ring() {
      tone(660, 0.5, "sine", 0.14, 0);
      tone(990, 0.6, "sine", 0.12, 0.09);
      tone(1320, 0.4, "sine", 0.08, 0.18);
    },
    crash() {
      tone(70, 0.5, "sine", 0.22, 0);
      tone(48, 0.7, "triangle", 0.18, 0.05);
    },
    win() {
      tone(523, 0.4, "sine", 0.12, 0);
      tone(659, 0.4, "sine", 0.12, 0.12);
      tone(784, 0.7, "sine", 0.14, 0.24);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
