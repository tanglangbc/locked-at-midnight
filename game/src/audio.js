// WebAudio-synthesised sound effects. No files, no network — every sound is built from oscillators and noise.

export class SoundEngine {
  constructor() {
    this.ctx = null; this.master = null; this.noiseBuf = null; this.muted = false; this.volume = 0.5;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return false; this.ctx = new AC(); this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume; this.master.connect(this.ctx.destination); const len = Math.floor(this.ctx.sampleRate * 1.2);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate); const data = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return true;
    } catch { return false; }
  }

  setMuted(m) {
    this.muted = !!m; try {
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.012);
    } catch { /* ignore */ }
  }

  toggle() { this.setMuted(!this.muted); return this.muted; }

  tone({ f, f2 = null, type = 'sine', t = 0, dur = 0.15, g = 0.15, a = 0.006 }) {
    const c = this.ctx, o = c.createOscillator(), gn = c.createGain(), now = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(Math.max(20, f), now);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur); gn.gain.setValueAtTime(0.0001, now); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), now + a);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(dur, a + 0.02)); o.connect(gn); gn.connect(this.master); o.start(now); o.stop(now + dur + 0.05);
  }

  noise({ t = 0, dur = 0.12, g = 0.15, freq = 1200, q = 1, type = 'bandpass', f2 = null, a = 0.004 }) {
    const c = this.ctx, now = c.currentTime + t; const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(freq, now); flt.Q.value = q; if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, now); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), now + a); gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(flt); flt.connect(gn); gn.connect(this.master); src.start(now); src.stop(now + dur + 0.05);
  }

  bell(freq, t, dur, gain = 0.14) {
    this.tone({ f: freq, t, dur, g: gain, type: 'sine', a: 0.004 }); this.tone({ f: freq * 2, t, dur: dur * 0.7, g: gain * 0.32, type: 'sine', a: 0.004 });
    this.tone({ f: freq * 2.76, t, dur: dur * 0.45, g: gain * 0.16, type: 'sine', a: 0.003 }); this.tone({ f: freq * 0.5, t, dur: dur * 1.1, g: gain * 0.35, type: 'triangle', a: 0.008 });
  }

  play(name) {
    if (!this.ctx || this.muted) return; try { (SFX[name] || SFX.click)(this); } catch { /* audio must never break the game */ }
  }
}

const SFX = {
  click(a) {
    a.tone({ f: 700, f2: 520, type: 'triangle', dur: 0.055, g: 0.1 }); a.noise({ dur: 0.025, g: 0.04, freq: 2600, q: 2 });
  },
  pickup(a) {
    [659.25, 880, 1318.5].forEach((f, i) => a.tone({ f, type: 'triangle', t: i * 0.075, dur: 0.2, g: 0.12 })); a.tone({ f: 2637, type: 'sine', t: 0.2, dur: 0.22, g: 0.05 });
    a.noise({ t: 0.02, dur: 0.18, g: 0.03, freq: 5200, q: 3 });
  },
  unlock(a) {
    a.noise({ dur: 0.14, g: 0.26, freq: 420, type: 'lowpass', q: 0.7 }); a.tone({ f: 135, f2: 52, type: 'sine', dur: 0.24, g: 0.34 });
    a.tone({ f: 92, f2: 60, type: 'triangle', dur: 0.18, g: 0.16, t: 0.03 }); a.tone({ f: 1180, f2: 940, type: 'triangle', dur: 0.2, g: 0.055, t: 0.05 });
    a.noise({ t: 0.2, dur: 0.05, g: 0.1, freq: 1900, q: 2 });
  },
  chime(a) {
    const notes = [[659.25, 0], [523.25, 0.3], [587.33, 0.6], [392.0, 0.9], [523.25, 1.25], [659.25, 1.25], [783.99, 1.25]];
    for (const [f, t] of notes) a.bell(f, t, 1.5, f === 392 || f === 783.99 ? 0.12 : 0.1); a.tone({ f: 98, t: 0.9, dur: 2.0, g: 0.08, type: 'triangle', a: 0.05 });
    a.noise({ t: 0.9, dur: 0.08, g: 0.06, freq: 300, type: 'lowpass' });
  },
  dial(a) {
    a.tone({ f: 980, f2: 760, type: 'square', dur: 0.028, g: 0.055 }); a.noise({ dur: 0.02, g: 0.06, freq: 3200, q: 2.5 });
  },
  beep(a) {
    a.tone({ f: 1046.5, type: 'square', dur: 0.07, g: 0.07 }); a.tone({ f: 2093, type: 'sine', dur: 0.05, g: 0.03 });
  },
  error(a) {
    a.tone({ f: 160, f2: 102, type: 'sawtooth', dur: 0.19, g: 0.11 }); a.tone({ f: 136, f2: 86, type: 'square', dur: 0.2, g: 0.07, t: 0.13 }); a.noise({ dur: 0.14, g: 0.05, freq: 260, type: 'lowpass' });
  },
  tick(a) {
    a.tone({ f: 1500, f2: 900, type: 'triangle', dur: 0.03, g: 0.022 }); a.noise({ dur: 0.022, g: 0.02, freq: 2800, q: 3 });
  },
  power(a) {
    a.tone({ f: 58, f2: 122, type: 'sawtooth', dur: 0.55, g: 0.09, a: 0.05 }); a.tone({ f: 116, f2: 244, type: 'sine', dur: 0.45, g: 0.08, a: 0.04 });
    a.noise({ dur: 0.35, g: 0.07, freq: 500, f2: 2400, q: 1.2 }); a.tone({ f: 880, type: 'triangle', dur: 0.18, g: 0.07, t: 0.42 }); a.tone({ f: 1318.5, type: 'triangle', dur: 0.25, g: 0.07, t: 0.5 });
  },
  sparkle(a) {
    [1567.98, 2093, 2637, 3135.96].forEach((f, i) => a.tone({ f, type: 'sine', t: i * 0.055, dur: 0.28, g: 0.06 })); a.noise({ dur: 0.3, g: 0.03, freq: 6000, q: 2, t: 0.02 });
  },
  door(a) {
    a.noise({ dur: 1.2, g: 0.2, freq: 180, f2: 520, type: 'lowpass', q: 0.8, a: 0.15 }); a.tone({ f: 74, f2: 44, type: 'sawtooth', dur: 1.1, g: 0.1, a: 0.08 });
    a.tone({ f: 220, f2: 330, type: 'triangle', dur: 0.6, g: 0.05, t: 0.35 });
  },
  win(a) {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]; seq.forEach((f, i) => {
      a.tone({ f, type: 'triangle', t: i * 0.105, dur: 0.55, g: 0.12 }); a.tone({ f: f * 2, type: 'sine', t: i * 0.105, dur: 0.3, g: 0.035 });
    }); [523.25, 659.25, 783.99, 1046.5].forEach((f) => a.tone({ f, type: 'sine', t: 0.82, dur: 1.7, g: 0.075, a: 0.03 })); a.tone({ f: 130.81, type: 'triangle', t: 0.82, dur: 1.7, g: 0.08, a: 0.05 });
    [2093, 2637, 3136].forEach((f, i) => a.tone({ f, type: 'sine', t: 1.2 + i * 0.09, dur: 0.4, g: 0.035 }));
  },
  achievement(a) {
    a.tone({ f: 783.99, type: 'triangle', dur: 0.28, g: 0.1 }); a.tone({ f: 987.77, type: 'triangle', t: 0.08, dur: 0.3, g: 0.1 }); a.tone({ f: 1174.66, type: 'triangle', t: 0.16, dur: 0.42, g: 0.11 });
    a.tone({ f: 2349.3, type: 'sine', t: 0.2, dur: 0.3, g: 0.03 });
  },
  deny(a) {
    a.tone({ f: 220, f2: 180, type: 'square', dur: 0.09, g: 0.06 });
  },
};
