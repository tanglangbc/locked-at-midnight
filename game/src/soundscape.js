// Procedural ambient soundscape built entirely with WebAudio — no samples, no network.
// Layers: slow minor-key chord pads (detuned oscillators through a lowpass with long
// envelopes), a soft clock tick pattern that quickens as locks open, occasional
// music-box notes from a pentatonic scale, and filtered rain noise following weather.
// Every AudioContext interaction is wrapped in try/catch so audio can never break play.

import { RNG } from './random.js';

const PENTATONIC = [
  293.66, 349.23, 392.0, 440.0, 523.25,
  587.33, 698.46, 783.99, 880.0, 1046.5,
];

// Slow D-minor flavoured progression. Each chord is [root, intervals...].
const CHORDS = [
  [146.83, 174.61, 220.0, 261.63],  // Dm7  — D F A C
  [116.54, 146.83, 174.61, 220.0],  // Bbmaj7 — Bb D F A
  [98.0, 116.54, 146.83, 196.0],    // Gm7  — G Bb D G
  [110.0, 130.81, 164.81, 196.0],   // Am7  — A C E G
  [130.81, 155.56, 196.0, 233.08],  // Cm7  — C Eb G Bb
  [146.83, 174.61, 220.0, 293.66],  // Dm(add9) — D F A D
];

const WEATHER_AUDIO = {
  clear: { rain: 0.0, cutoff: 620, q: 0.5, wind: 0.0 },
  rain:  { rain: 0.14, cutoff: 1350, q: 0.55, wind: 0.25 },
  snow:  { rain: 0.012, cutoff: 760, q: 0.7, wind: 0.14 },
  storm: { rain: 0.23, cutoff: 1950, q: 0.45, wind: 0.75 },
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function safeNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export class Soundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.padBus = null;
    this.musicBus = null;
    this.tickBus = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.rainSource = null;
    this.noiseBuffer = null;
    this.started = false;
    this.muted = false;
    this.volume = 0.2;
    this.tension = 0;
    this.weatherMode = 'clear';
    this.intervalId = null;
    this.tickToggle = false;
    this.chordIndex = 0;
    this.nextChordAt = 0;
    this.nextTickAt = 0;
    this.nextBoxAt = 0;
    this.nextCrackleAt = 0;
    this.rng = new RNG(0x5eed1e);
    this.voices = [];
    this.pendingMode = 'clear';
    this.lastError = null;
  }

  tickInterval() {
    const t = clamp(safeNumber(this.tension, 0), 0, 3) / 3;
    return 1.06 - 0.58 * t;
  }

  weatherTargets() {
    const t = WEATHER_AUDIO[this.weatherMode] || WEATHER_AUDIO.clear;
    return t;
  }

  start() {
    if (this.started) return true;
    try {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return false;
      const ctx = new AC();
      this.ctx = ctx;

      // Master bus.
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(ctx.destination);

      // Sub-buses keep each layer easy to balance.
      this.padBus = ctx.createGain();
      this.padBus.gain.value = 0.9;
      this.padBus.connect(this.master);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.85;
      this.musicBus.connect(this.master);

      this.tickBus = ctx.createGain();
      this.tickBus.gain.value = 0.9;
      this.tickBus.connect(this.master);

      this._buildRain(ctx);
      this._applyWeather();
      this._applyTension();

      const now = ctx.currentTime;
      this.nextChordAt = now + 0.08;
      this.nextTickAt = now + 0.7;
      this.nextBoxAt = now + 4.2;
      this.nextCrackleAt = now + 1.5;

      this._scheduleChord(now + 0.08, 8.4);

      this.intervalId = setInterval(() => {
        try {
          this._pump();
        } catch (err) {
          this.lastError = err;
        }
      }, 180);

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      this.started = true;
      return true;
    } catch (err) {
      this.lastError = err;
      this._cleanupFailedStart();
      return false;
    }
  }

  _cleanupFailedStart() {
    try {
      if (this.intervalId != null) clearInterval(this.intervalId);
    } catch { /* ignore */ }
    this.intervalId = null;
    try {
      if (this.rainSource) this.rainSource.stop();
    } catch { /* ignore */ }
    try {
      if (this.ctx && this.ctx.state !== 'closed') this.ctx.close();
    } catch { /* ignore */ }
    this.ctx = null;
    this.master = null;
    this.padBus = null;
    this.musicBus = null;
    this.tickBus = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.rainSource = null;
    this.started = false;
    this.voices.length = 0;
  }

  _buildNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 2.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const nrng = new RNG(0x0a11ce);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = nrng.next() * 2 - 1;
      // Light smoothing gives a softer rain-like texture.
      last = last * 0.24 + white * 0.76;
      data[i] = last;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  _buildRain(ctx) {
    try {
      const buffer = this._buildNoiseBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.5;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
      this.rainSource = src;
      this.rainFilter = filter;
      this.rainGain = gain;
    } catch (err) {
      this.lastError = err;
    }
  }

  _applyWeather() {
    if (!this.ctx || !this.rainGain) return;
    try {
      const now = this.ctx.currentTime;
      const target = this.weatherTargets();
      const gain = Math.max(0.0001, target.rain);
      const ramp = 1.1;
      if (this.rainGain.gain.cancelScheduledValues) this.rainGain.gain.cancelScheduledValues(now);
      if (this.rainGain.gain.setTargetAtTime) this.rainGain.gain.setTargetAtTime(gain, now, ramp);
      else this.rainGain.gain.value = gain;
      if (this.rainFilter) {
        if (this.rainFilter.frequency.setTargetAtTime) {
          this.rainFilter.frequency.setTargetAtTime(target.cutoff, now, ramp);
        } else {
          this.rainFilter.frequency.value = target.cutoff;
        }
        this.rainFilter.Q.value = target.q;
      }
    } catch (err) {
      this.lastError = err;
    }
  }

  _applyTension() {
    const t = clamp(safeNumber(this.tension, 0), 0, 3) / 3;
    if (!this.ctx || !this.padBus) return;
    try {
      const now = this.ctx.currentTime;
      const level = 0.86 + t * 0.12;
      if (this.padBus.gain.setTargetAtTime) this.padBus.gain.setTargetAtTime(level, now, 0.6);
      else this.padBus.gain.value = level;
    } catch (err) {
      this.lastError = err;
    }
  }

  _pump() {
    if (!this.ctx || !this.started) return;
    if (this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;

    // Clock ticks: schedule on a precise grid that accelerates with tension.
    const tickGap = this.tickInterval();
    if (now >= this.nextTickAt - 0.05) {
      const at = Math.max(now + 0.01, this.nextTickAt);
      this._scheduleTick(at, this.tickToggle);
      this.tickToggle = !this.tickToggle;
      this.nextTickAt += tickGap;
      if (this.nextTickAt < now - 0.12) this.nextTickAt = now + tickGap;
    }

    // Slow pad progression.
    if (now >= this.nextChordAt - 0.05) {
      const at = Math.max(now + 0.02, this.nextChordAt);
      this._scheduleChord(at, 8.4);
      this.nextChordAt = at + 8.0;
    }

    // Occasional music-box notes.
    if (now >= this.nextBoxAt - 0.05) {
      const at = Math.max(now + 0.02, this.nextBoxAt);
      const count = this.rng.next() < 0.3 ? 3 : this.rng.next() < 0.35 ? 2 : 1;
      let cursor = at;
      for (let i = 0; i < count; i++) {
        const note = PENTATONIC[Math.floor(this.rng.next() * PENTATONIC.length) % PENTATONIC.length];
        this._scheduleMusicBox(cursor, note);
        cursor += 0.28 + this.rng.next() * 0.32;
      }
      this.nextBoxAt = cursor + 3.4 + this.rng.next() * 4.8;
    }

    // Very soft high tick/rain-droplet accents.
    if (now >= this.nextCrackleAt - 0.05) {
      const at = Math.max(now + 0.01, this.nextCrackleAt);
      const def = this.weatherTargets();
      if (def.rain > 0.05 && this.rng.next() < 0.7) this._scheduleDroplet(at);
      this.nextCrackleAt = at + 0.9 + this.rng.next() * 2.4;
    }
  }

  _scheduleTick(at, tock) {
    if (!this.ctx || !this.tickBus) return;
    try {
      const ctx = this.ctx;
      const gain = ctx.createGain();
      gain.connect(this.tickBus);
      const f1 = tock ? 820 : 1320;
      const f2 = tock ? 560 : 940;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.034, at + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.055);
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f1, at);
      osc.frequency.exponentialRampToValueAtTime(f2, at + 0.045);
      osc.connect(gain);
      osc.start(at);
      osc.stop(at + 0.075);

      // A whisper of filtered noise gives the escapement its wooden click.
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(tock ? 1900 : 2700, at);
        bp.Q.value = 2.4;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, at);
        ng.gain.exponentialRampToValueAtTime(0.02, at + 0.002);
        ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.tickBus);
        src.start(at, this.rng.next() * 1.5, 0.05);
      }
    } catch (err) {
      this.lastError = err;
    }
  }

  _scheduleChord(at, duration) {
    if (!this.ctx || !this.padBus) return;
    try {
      const ctx = this.ctx;
      const notes = CHORDS[this.chordIndex % CHORDS.length];
      this.chordIndex = (this.chordIndex + 1) % CHORDS.length;

      const t = clamp(safeNumber(this.tension, 0), 0, 3) / 3;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(430 + t * 170, at);
      filter.frequency.linearRampToValueAtTime(620 + t * 260, at + duration * 0.45);
      filter.frequency.linearRampToValueAtTime(380 + t * 130, at + duration + 2.2);
      filter.Q.value = 0.75;

      const chordGain = ctx.createGain();
      const peak = 0.052;
      chordGain.gain.setValueAtTime(0.0001, at);
      chordGain.gain.linearRampToValueAtTime(peak, at + 1.9);
      chordGain.gain.setValueAtTime(peak, at + duration - 0.4);
      chordGain.gain.exponentialRampToValueAtTime(0.0001, at + duration + 2.4);
      filter.connect(chordGain);
      chordGain.connect(this.padBus);

      const chordVoices = [];
      for (let i = 0; i < notes.length; i++) {
        const f = notes[i];
        // Two detuned oscillators per note give a slow, breathing chorus.
        for (let d = 0; d < 2; d++) {
          const osc = ctx.createOscillator();
          osc.type = i === 0 ? 'triangle' : 'sine';
          const detune = (d === 0 ? -5.5 : 5.5) + (this.rng.next() - 0.5) * 2.5;
          osc.frequency.setValueAtTime(f, at);
          osc.detune.setValueAtTime(detune, at);
          const amp = ctx.createGain();
          amp.gain.value = i === 0 ? 0.34 : 0.22;
          osc.connect(amp);
          amp.connect(filter);
          osc.start(at);
          osc.stop(at + duration + 2.55);
          chordVoices.push(osc);
        }
      }
      // Track playing oscillators briefly so stop() can silence them cleanly.
      this.voices = this.voices.concat(chordVoices).slice(-32);
      const cleanupAt = at + duration + 2.8;
      setTimeout(() => {
        try {
          if (this.ctx && this.ctx.currentTime >= cleanupAt - 0.5) {
            const active = new Set(chordVoices);
            this.voices = this.voices.filter((v) => !active.has(v));
          }
        } catch { /* ignore */ }
      }, Math.max(0, (cleanupAt - ctx.currentTime) * 1000));
    } catch (err) {
      this.lastError = err;
    }
  }

  _scheduleMusicBox(at, freq) {
    if (!this.ctx || !this.musicBus) return;
    try {
      const ctx = this.ctx;
      const g = ctx.createGain();
      const vel = 0.6 + this.rng.next() * 0.4;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.036 * vel, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 1.75);
      g.connect(this.musicBus);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, at);
      osc.connect(g);
      osc.start(at);
      osc.stop(at + 1.85);

      // Bright metallic partials characteristic of a music-box comb tooth.
      const p1 = ctx.createOscillator();
      p1.type = 'sine';
      p1.frequency.setValueAtTime(freq * 2.01, at);
      const pg1 = ctx.createGain();
      pg1.gain.setValueAtTime(0.0001, at);
      pg1.gain.exponentialRampToValueAtTime(0.014 * vel, at + 0.005);
      pg1.gain.exponentialRampToValueAtTime(0.0001, at + 0.62);
      p1.connect(pg1);
      pg1.connect(this.musicBus);
      p1.start(at);
      p1.stop(at + 0.7);

      const p2 = ctx.createOscillator();
      p2.type = 'sine';
      p2.frequency.setValueAtTime(freq * 3.98, at);
      const pg2 = ctx.createGain();
      pg2.gain.setValueAtTime(0.0001, at);
      pg2.gain.exponentialRampToValueAtTime(0.006 * vel, at + 0.004);
      pg2.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
      p2.connect(pg2);
      pg2.connect(this.musicBus);
      p2.start(at);
      p2.stop(at + 0.32);
    } catch (err) {
      this.lastError = err;
    }
  }

  _scheduleDroplet(at) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    try {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const f = 1800 + this.rng.next() * 2600;
      bp.frequency.setValueAtTime(f, at);
      bp.Q.value = 5.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.016, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(at, this.rng.next() * 1.8, 0.11);
    } catch (err) {
      this.lastError = err;
    }
  }

  stop() {
    if (!this.started && !this.ctx) {
      this.started = false;
      return;
    }
    try {
      if (this.intervalId != null) clearInterval(this.intervalId);
    } catch { /* ignore */ }
    this.intervalId = null;
    const ctx = this.ctx;
    try {
      if (this.master && ctx) {
        const now = ctx.currentTime;
        if (this.master.gain.setTargetAtTime) this.master.gain.setTargetAtTime(0.0001, now, 0.08);
        else this.master.gain.value = 0;
      }
    } catch { /* ignore */ }
    try {
      if (this.rainSource) this.rainSource.stop();
    } catch { /* ignore */ }
    for (const v of this.voices) {
      try { v.stop(); } catch { /* ignore */ }
    }
    this.voices.length = 0;
    try {
      if (ctx && ctx.state !== 'closed') {
        setTimeout(() => {
          try { if (ctx && ctx.state !== 'closed') ctx.close(); } catch { /* ignore */ }
        }, 260);
      }
    } catch { /* ignore */ }
    this.ctx = null;
    this.master = null;
    this.padBus = null;
    this.musicBus = null;
    this.tickBus = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.rainSource = null;
    this.noiseBuffer = null;
    this.started = false;
  }

  setMuted(m) {
    this.muted = !!m;
    try {
      if (!this.ctx || !this.master) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.volume;
      if (this.master.gain.setTargetAtTime) this.master.gain.setTargetAtTime(target, now, 0.06);
      else this.master.gain.value = target;
    } catch (err) {
      this.lastError = err;
    }
  }

  setTension(locksOpen) {
    const next = clamp(safeNumber(locksOpen, 0), 0, 3);
    if (next === this.tension) return;
    this.tension = next;
    this._applyTension();
    try {
      // Nudge the next tick closer when tension rises so the speed-up is felt promptly.
      if (this.ctx && this.started) {
        const now = this.ctx.currentTime;
        const gap = this.tickInterval();
        if (this.nextTickAt > now + gap) this.nextTickAt = now + gap * 0.65;
      }
    } catch (err) {
      this.lastError = err;
    }
  }

  setWeather(mode) {
    let id = 'clear';
    if (typeof mode === 'string' && WEATHER_AUDIO[mode]) id = mode;
    else if (typeof mode === 'number') {
      const order = ['clear', 'rain', 'snow', 'storm'];
      id = order[((Math.floor(mode) % order.length) + order.length) % order.length];
    }
    if (id === this.weatherMode) return;
    this.weatherMode = id;
    this._applyWeather();
  }
}

// Export the static tables for tests or UI tooltips without requiring WebAudio.
export { PENTATONIC, CHORDS, WEATHER_AUDIO };
