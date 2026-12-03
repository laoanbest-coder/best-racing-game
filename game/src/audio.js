// Ember Ridge Grand Prix — synthesised sound, no audio files.
// Engine hum from two detuned oscillators, skid from filtered noise,
// and little beeps for the countdown, laps and the finish.
export function createAudio() {
  let ctx = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc1 = ctx.createOscillator();
      engineOsc2 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc1.start();
      engineOsc2.start();
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buf;
      skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
    } catch {
      ctx = null;
    }
  }

  function beep(freq, dur, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  return {
    ensure,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    setEngine(speed01, racing) {
      if (!ctx || muted || !racing) {
        if (engineGain) engineGain.gain.value = 0;
        return;
      }
      const f = 55 + speed01 * 165;
      engineOsc1.frequency.value = f;
      engineOsc2.frequency.value = f * 1.5 + 3;
      engineGain.gain.value = 0.028 + speed01 * 0.035;
    },
    setSkid(on) {
      if (!ctx) return;
      skidGain.gain.value = on && !muted ? 0.05 : 0;
    },
    countBeep(final) {
      beep(final ? 880 : 440, final ? 0.4 : 0.16, 0.18);
    },
    lapChime() {
      beep(660, 0.12, 0.16);
      beep(880, 0.2, 0.16, 0.12);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.28, 0.18, i * 0.14));
    },
    bump() {
      beep(120, 0.08, 0.2);
    },
  };
}
