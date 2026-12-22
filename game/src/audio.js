// All sound is synthesised with WebAudio oscillators — no audio files.
// Engine hum tracks speed, short jingles mark pickups and items, and a
// light original marimba loop plays under the race. Everything is created
// lazily on the first user gesture so browsers never block it.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;

  // Original sunny loop: C major pentatonic marimba-ish plucks over a
  // soft bass pulse. 32 eighth-note steps, then it repeats.
  const MELODY = [
    523, 0, 659, 784, 0, 659, 587, 0,
    523, 0, 587, 659, 0, 0, 440, 0,
    523, 0, 659, 784, 880, 0, 784, 659,
    587, 659, 523, 0, 440, 0, 392, 0,
  ];
  const BASS = [131, 0, 0, 196, 0, 0, 175, 0, 147, 0, 0, 196, 0, 0, 131, 0];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 700;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();
    return true;
  }

  function tone(freq, duration, { type = 'sine', volume = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noiseBurst(duration, volume = 0.18, filterFreq = 1200) {
    if (!ctx || muted) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    // Called every frame while racing; pitch and growl follow speed,
    // with an extra snarl while boosting or drifting.
    engine(speedFraction, boosting, drifting) {
      if (!ctx || !engineOsc) return;
      const base = 55 + speedFraction * 165 + (boosting ? 38 : 0);
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(base, t, 0.05);
      engineOsc2.frequency.setTargetAtTime(base * 1.5 + 4, t, 0.05);
      engineFilter.frequency.setTargetAtTime(500 + speedFraction * 1600 + (drifting ? 500 : 0), t, 0.08);
      engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + speedFraction * 0.05, t, 0.09);
    },
    engineOff() {
      if (!ctx || !engineGain) return;
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    },
    countdownBeep(final) {
      if (!ensure()) return;
      tone(final ? 880 : 440, final ? 0.5 : 0.22, { type: 'square', volume: 0.16 });
      if (final) tone(1320, 0.5, { type: 'sine', volume: 0.12, delay: 0.02 });
    },
    coin() {
      tone(1318, 0.09, { type: 'sine', volume: 0.14 });
      tone(1760, 0.16, { type: 'sine', volume: 0.12, delay: 0.055 });
    },
    itemGet() {
      tone(659, 0.1, { type: 'triangle', volume: 0.18 });
      tone(880, 0.1, { type: 'triangle', volume: 0.18, delay: 0.08 });
      tone(1174, 0.2, { type: 'triangle', volume: 0.18, delay: 0.16 });
    },
    itemUse(kind) {
      if (kind === 'chili') {
        noiseBurst(0.45, 0.22, 900);
        tone(220, 0.45, { type: 'sawtooth', volume: 0.1, slideTo: 880 });
      } else if (kind === 'shield') {
        tone(520, 0.35, { type: 'sine', volume: 0.16, slideTo: 1040 });
      } else if (kind === 'ink') {
        tone(700, 0.4, { type: 'sine', volume: 0.16, slideTo: 160 });
        noiseBurst(0.3, 0.14, 600);
      } else if (kind === 'magnet') {
        tone(392, 0.12, { type: 'square', volume: 0.08 });
        tone(587, 0.12, { type: 'square', volume: 0.08, delay: 0.1 });
        tone(784, 0.24, { type: 'square', volume: 0.08, delay: 0.2 });
      } else {
        tone(1046, 0.12, { type: 'triangle', volume: 0.14 });
        tone(1568, 0.2, { type: 'triangle', volume: 0.12, delay: 0.08 });
      }
    },
    boostPad() {
      tone(330, 0.32, { type: 'sawtooth', volume: 0.09, slideTo: 990 });
      noiseBurst(0.25, 0.1, 1600);
    },
    driftRelease(tier) {
      tone(tier >= 2 ? 440 : 370, 0.35, { type: 'sawtooth', volume: 0.1, slideTo: tier >= 2 ? 1320 : 880 });
      noiseBurst(0.3, 0.12, 1400);
    },
    bump() {
      tone(120, 0.16, { type: 'sine', volume: 0.22, slideTo: 60 });
      noiseBurst(0.12, 0.12, 400);
    },
    spin() {
      tone(900, 0.7, { type: 'triangle', volume: 0.16, slideTo: 220 });
    },
    lapJingle(finalLap) {
      const notes = finalLap ? [659, 784, 988, 1318] : [587, 784, 988];
      notes.forEach((freq, i) => tone(freq, 0.22, { type: 'triangle', volume: 0.16, delay: i * 0.11 }));
    },
    fanfare() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((freq, i) => tone(freq, 0.34, { type: 'triangle', volume: 0.18, delay: i * 0.16 }));
      tone(262, 1.1, { type: 'sine', volume: 0.12, delay: 0.1 });
    },
    // Advances the music loop; call with frame dt while a race runs.
    music(dt, playing) {
      if (!ctx || muted || !playing) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = 0.21;
      const note = MELODY[musicStep % MELODY.length];
      if (note) tone(note, 0.19, { type: 'triangle', volume: 0.055 });
      const bass = BASS[musicStep % BASS.length];
      if (bass) tone(bass, 0.24, { type: 'sine', volume: 0.09 });
      musicStep++;
    },
  };
}
