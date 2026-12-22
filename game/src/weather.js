// Living window weather and ambience: deterministic seeded rain, snow, dust motes,
// pulsing moon glow, delayed distant lightning, and candle-flame sway values.
// Pure simulation functions are DOM-free so they can be unit tested under node:test.

import { RNG } from './random.js';

const TAU = Math.PI * 2;

export const WEATHER_MODES = [
  {
    id: 'clear',
    label: 'Moonlit Clear',
    rain: 0.0,
    snow: 0.0,
    bolt: 0.0,
    stars: 1.0,
    moon: 1.0,
    wind: 0.22,
    skyTop: '#0a1630',
    skyBottom: '#1a2a4a',
    masterTint: 'rgba(42, 78, 140, 0.10)',
  },
  {
    id: 'rain',
    label: 'Soft Rain',
    rain: 0.72,
    snow: 0.0,
    bolt: 0.14,
    stars: 0.16,
    moon: 0.38,
    wind: 0.55,
    skyTop: '#081120',
    skyBottom: '#17263c',
    masterTint: 'rgba(34, 62, 104, 0.14)',
  },
  {
    id: 'snow',
    label: 'Drifting Snow',
    rain: 0.0,
    snow: 1.0,
    bolt: 0.0,
    stars: 0.52,
    moon: 0.68,
    wind: 0.3,
    skyTop: '#0d1a31',
    skyBottom: '#2a3f5f',
    masterTint: 'rgba(120, 160, 210, 0.10)',
  },
  {
    id: 'storm',
    label: 'Distant Storm',
    rain: 1.0,
    snow: 0.0,
    bolt: 1.0,
    stars: 0.04,
    moon: 0.12,
    wind: 0.95,
    skyTop: '#050a15',
    skyBottom: '#111c2c',
    masterTint: 'rgba(20, 34, 66, 0.18)',
  },
];

const MODE_DURATION = 45;
const RAIN_COUNT = 160;
const SNOW_COUNT = 96;
const DUST_COUNT = 64;
const STAR_COUNT = 48;
const FALLBACK_WINDOW = { x: 96, y: 70, w: 292, h: 286 };

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrap01(v) {
  v %= 1;
  return v < 0 ? v + 1 : v;
}

function modeDef(weather) {
  let m = WEATHER_MODES[weather.modeIndex] || WEATHER_MODES[0];
  if (weather.mode && m.id !== weather.mode) {
    const found = WEATHER_MODES.find((x) => x.id === weather.mode);
    if (found) m = found;
  }
  return m;
}

function seedRain(rng) {
  const arr = new Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    arr[i] = {
      x: rng.next(),
      y: rng.next(),
      len: rng.range(0.55, 1.55),
      speed: rng.range(0.78, 1.48),
      alpha: rng.range(0.34, 0.9),
    };
  }
  return arr;
}

function seedSnow(rng) {
  const arr = new Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    arr[i] = {
      x: rng.next(),
      y: rng.next(),
      radius: rng.range(0.8, 2.3),
      speed: rng.range(0.42, 1.05),
      drift: rng.range(0.45, 1.35),
      phase: rng.range(0, TAU),
      alpha: rng.range(0.55, 0.96),
    };
  }
  return arr;
}

function seedDust(rng) {
  const arr = new Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    arr[i] = {
      x: rng.next(),
      y: rng.next(),
      radius: rng.range(0.5, 1.65),
      speed: rng.range(0.008, 0.032),
      phase: rng.range(0, TAU),
      alpha: rng.range(0.22, 0.62),
    };
  }
  return arr;
}

function seedStars(rng) {
  const arr = new Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    arr[i] = {
      x: rng.range(0.04, 0.96),
      y: rng.range(0.04, 0.72),
      radius: rng.range(0.45, 1.4),
      phase: rng.range(0, TAU),
      twinkle: rng.range(0.6, 2.2),
    };
  }
  return arr;
}

export function createWeather(seed = 1) {
  const s = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : 1;
  const rng = new RNG(s || 1);
  const weather = {
    seed: s,
    rng,
    modeIndex: 0,
    mode: WEATHER_MODES[0].id,
    modeElapsed: 0,
    modeDuration: MODE_DURATION,
    time: 0,
    reduced: false,
    rain: seedRain(rng),
    snow: seedSnow(rng),
    dust: seedDust(rng),
    stars: seedStars(rng),
    rainCount: RAIN_COUNT,
    snowCount: SNOW_COUNT,
    dustCount: DUST_COUNT,
    starCount: STAR_COUNT,
    moonPhase: rng.range(0, TAU),
    moonGlow: 0.7,
    moonX: 0.74,
    moonY: 0.24,
    dustPhase: rng.range(0, TAU),
    windPhase: rng.range(0, TAU),
    wind: 0.2,
    rainLevel: 0,
    snowLevel: 0,
    dustDensity: 0.3,
    lightningFlash: 0,
    lightning: {
      timer: rng.range(7.5, 15),
      pending: 0,
      delay: 0,
      echo: 0,
      flash: 0,
      strikes: 0,
      x: rng.range(0.2, 0.8),
      seed: rng.next(),
    },
    candle: {
      phase: rng.range(0, TAU),
      sway: 0,
      tilt: 0,
      flicker: 1,
    },
  };
  updateWeather(weather, 0);
  return weather;
}

// Advances ambient modes by 45 seconds each or returns the next mode when called directly.
export function cycleWeather(weather) {
  if (!weather) return 'clear';
  const prev = weather.mode;
  weather.modeIndex = (weather.modeIndex + 1) % WEATHER_MODES.length;
  weather.mode = WEATHER_MODES[weather.modeIndex].id;
  weather.modeElapsed = 0;
  const def = WEATHER_MODES[weather.modeIndex];
  weather.rainLevel = def.rain;
  weather.snowLevel = def.snow;
  if (prev !== weather.mode && def.bolt > 0 && weather.lightning) {
    // Give a newly arrived storm a plausible first distant flash without immediate strikes.
    const maxFirst = Math.min(weather.lightning.timer, 5.5);
    weather.lightning.timer = Math.max(2.2, maxFirst);
    weather.lightning.pending = 0;
  }
  if (def.bolt === 0 && weather.lightning) {
    weather.lightning.pending = 0;
  }
  return weather.mode;
}

export function weatherLabel(weather) {
  if (typeof weather === 'string') {
    const found = WEATHER_MODES.find((m) => m.id === weather);
    return found ? found.label : weather;
  }
  if (!weather) return WEATHER_MODES[0].label;
  return modeDef(weather).label;
}

export function updateWeather(weather, dt) {
  if (!weather) return weather;
  const step = Math.max(0, Number.isFinite(Number(dt)) ? Number(dt) : 0);

  // Auto-cycle modes every 45 seconds (large dt values can skip several modes).
  weather.modeElapsed += step;
  let guard = 0;
  while (weather.modeElapsed >= weather.modeDuration && guard < 16) {
    const overflow = weather.modeElapsed - weather.modeDuration;
    cycleWeather(weather);
    weather.modeElapsed = overflow;
    guard++;
  }
  if (guard >= 16) weather.modeElapsed = weather.modeElapsed % weather.modeDuration;

  weather.time += step;
  const def = modeDef(weather);
  const t = weather.time;

  // Wind and intensity levels.
  weather.wind = def.wind * (0.78 + 0.22 * Math.sin(t * 0.47 + weather.windPhase));
  weather.rainLevel = clamp(def.rain * (0.86 + 0.14 * Math.sin(t * 0.83 + 1.3)), 0, 1);
  weather.snowLevel = def.snow;

  // Moon glow pulse.
  weather.moonGlow = clamp(
    0.58 + 0.28 * Math.sin(t * 0.82 + weather.moonPhase) + 0.12 * Math.sin(t * 1.93 + weather.moonPhase * 1.7),
    0,
    1,
  );

  // Preallocated rain integration.
  const windDrift = 0.12 + weather.wind * 0.24;
  for (let i = 0; i < weather.rain.length; i++) {
    const p = weather.rain[i];
    p.y = wrap01(p.y + (0.95 + p.speed * 0.55) * step);
    p.x = wrap01(p.x + windDrift * p.speed * step);
  }

  // Preallocated snow integration with lateral drift.
  const snowSide = weather.wind * 0.025;
  for (let i = 0; i < weather.snow.length; i++) {
    const p = weather.snow[i];
    p.y = wrap01(p.y + (0.055 + p.speed * 0.09) * step);
    const sway = Math.sin(t * (0.55 + p.drift * 0.6) + p.phase) * 0.02;
    p.x = wrap01(p.x + (sway + snowSide) * step);
  }

  // Preallocated dust motes drift slowly upward and sideways.
  for (let i = 0; i < weather.dust.length; i++) {
    const p = weather.dust[i];
    p.x = wrap01(p.x + (Math.sin(t * 0.27 + p.phase) * 0.012 + weather.wind * 0.01) * step);
    p.y = wrap01(p.y - p.speed * step);
  }

  // Dust density by time of night: a slow breathing cycle plus storm/weather variance.
  const cycle = ((t % 120) + 120) % 120 / 120;
  const slowWave = 0.5 + 0.5 * Math.sin(cycle * TAU - Math.PI / 2);
  weather.dustDensity = clamp(
    0.24 + 0.4 * slowWave + 0.08 * Math.sin(t * 0.11 + weather.dustPhase) + weather.wind * 0.12,
    0.08,
    1,
  );

  // Candle-flame sway values derived from wind and time (drawn elsewhere or read by effects).
  const c = weather.candle;
  const sway = Math.sin(t * 2.15 + c.phase) * 0.55 + Math.sin(t * 5.4 + c.phase * 1.7) * 0.25;
  c.sway = clamp(sway + weather.wind * 0.3, -1.4, 1.4);
  c.tilt = clamp(c.sway * 0.55 + Math.sin(t * 3.1 + c.phase) * 0.12, -1, 1);
  c.flicker = clamp(
    0.78 + 0.15 * Math.sin(t * 11.7 + c.phase) + 0.07 * Math.sin(t * 23.3 + c.phase * 2.3),
    0.35,
    1,
  );

  // Distant lightning: schedule a delayed flash, then decay with a small echo pulse.
  const lt = weather.lightning;
  if (lt.flash > 0) lt.flash = Math.max(0, lt.flash - step * 2.45);
  if (lt.echo > 0) {
    lt.echo -= step;
    if (lt.echo <= 0) {
      const over = Math.max(0, -lt.echo);
      lt.echo = 0;
      lt.flash = Math.max(lt.flash, Math.max(0, 0.52 - over * 2.45));
    }
  }
  if (lt.pending > 0) {
    lt.pending -= step;
    if (lt.pending <= 0) {
      const over = Math.max(0, -lt.pending);
      lt.pending = 0;
      lt.flash = Math.max(lt.flash, Math.max(0, 1 - over * 2.45));
      lt.echo = Math.max(0, 0.17 - over);
      lt.strikes += 1;
      lt.x = rngRange(weather.rng, 0.18, 0.82);
      lt.seed = weather.rng.next();
    }
  } else {
    lt.timer -= step;
    if (lt.timer <= 0) {
      if (def.bolt > 0) {
        const delay = weather.rng.range(0.32, 1.25);
        lt.delay = delay;
        lt.pending = delay;
        lt.timer = weather.rng.range(9.5, 22) / Math.max(0.45, 0.55 + def.bolt * 0.45);
      } else {
        lt.timer = weather.rng.range(3.5, 7.5);
      }
    }
  }
  weather.lightningFlash = clamp(lt.flash * (0.35 + def.bolt * 0.65), 0, 1);
  return weather;
}

function rngRange(rng, a, b) {
  if (rng && typeof rng.range === 'function') return rng.range(a, b);
  return a + Math.random() * (b - a);
}

function roundedClipPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

// Draws the weather behind the window glass and a subtle full-frame vignette.
// view: { w, h, window: {x,y,w,h}, t, reduced }
export function drawWeather(ctx, weather, view = {}) {
  if (!ctx || !weather) return;
  const w = view.w || 1280;
  const h = view.h || 720;
  const win = view.window || FALLBACK_WINDOW;
  const def = modeDef(weather);
  const reduced = !!view.reduced;
  const t = weather.time;

  ctx.save();
  // Window glass clip.
  roundedClipPath(ctx, win.x, win.y, win.w, win.h, 8);
  ctx.clip();

  // Night sky gradient.
  const sky = ctx.createLinearGradient(win.x, win.y, win.x, win.y + win.h);
  sky.addColorStop(0, def.skyTop);
  sky.addColorStop(0.7, def.skyBottom);
  sky.addColorStop(1, '#22344f');
  ctx.fillStyle = sky;
  ctx.fillRect(win.x, win.y, win.w, win.h);

  // Stars with twinkle.
  const starCount = Math.floor(weather.starCount * def.stars);
  if (starCount > 0) {
    for (let i = 0; i < starCount; i++) {
      const s = weather.stars[i];
      const tw = 0.55 + 0.45 * Math.sin(t * s.twinkle + s.phase);
      ctx.globalAlpha = (0.35 + 0.55 * tw) * def.stars;
      ctx.fillStyle = '#e9f2ff';
      ctx.beginPath();
      ctx.arc(win.x + s.x * win.w, win.y + s.y * win.h, s.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Pulsing moon and soft glow.
  const moonVisible = def.moon > 0.05;
  if (moonVisible) {
    const mx = win.x + win.w * weather.moonX;
    const my = win.y + win.h * weather.moonY;
    const pulse = 0.55 + weather.moonGlow * 0.45;
    const glowR = 26 + weather.moonGlow * 42;
    const glow = ctx.createRadialGradient(mx, my, 2, mx, my, glowR);
    glow.addColorStop(0, `rgba(220, 234, 255, ${0.62 * pulse * def.moon})`);
    glow.addColorStop(0.35, `rgba(150, 190, 255, ${0.2 * pulse * def.moon})`);
    glow.addColorStop(1, 'rgba(80, 120, 190, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, glowR, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.65 + 0.32 * def.moon;
    ctx.fillStyle = '#edf3ff';
    ctx.beginPath();
    ctx.arc(mx, my, 12.5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.22 * def.moon;
    ctx.fillStyle = '#7f9ac4';
    ctx.beginPath();
    ctx.arc(mx - 3.5, my - 2.5, 3, 0, TAU);
    ctx.arc(mx + 4, my + 3, 2.2, 0, TAU);
    ctx.arc(mx - 1, my + 5, 1.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Rain streaks.
  const rainCount = Math.floor(weather.rain.length * clamp(weather.rainLevel, 0, 1) * (reduced ? 0.55 : 1));
  if (rainCount > 0) {
    const slant = 0.16 + weather.wind * 0.34;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(178, 208, 250, 0.62)';
    ctx.lineWidth = reduced ? 1 : 1.15;
    ctx.beginPath();
    for (let i = 0; i < rainCount; i++) {
      const p = weather.rain[i];
      const x = win.x + p.x * win.w;
      const y = win.y + p.y * win.h;
      const len = (9 + p.len * 16) * (reduced ? 0.8 : 1);
      ctx.moveTo(x, y);
      ctx.lineTo(x + slant * len, y + len);
    }
    ctx.stroke();
    // A brighter half of the streaks layered on top for depth.
    ctx.strokeStyle = 'rgba(220, 236, 255, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < rainCount; i += 2) {
      const p = weather.rain[i];
      const x = win.x + p.x * win.w;
      const y = win.y + p.y * win.h;
      const len = (12 + p.len * 20) * (reduced ? 0.8 : 1);
      ctx.moveTo(x, y);
      ctx.lineTo(x + slant * len, y + len);
    }
    ctx.stroke();
  }

  // Drifting snowflakes.
  const snowCount = Math.floor(weather.snow.length * clamp(weather.snowLevel, 0, 1) * (reduced ? 0.6 : 1));
  if (snowCount > 0) {
    ctx.fillStyle = '#f2f7ff';
    for (let i = 0; i < snowCount; i++) {
      const p = weather.snow[i];
      const x = win.x + p.x * win.w;
      const y = win.y + p.y * win.h;
      const r = p.radius * (reduced ? 0.85 : 1);
      ctx.globalAlpha = p.alpha * (0.75 + 0.25 * Math.sin(t * 1.7 + p.phase));
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Distant lightning flash inside the window.
  if (weather.lightningFlash > 0.01) {
    const f = weather.lightningFlash;
    ctx.fillStyle = `rgba(196, 220, 255, ${f * 0.42})`;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    const lt = weather.lightning;
    const bx = win.x + win.w * lt.x;
    const local = lt.seed % 1;
    ctx.strokeStyle = `rgba(232, 244, 255, ${Math.min(1, f * 1.25)})`;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + (local - 0.5) * 16, win.y + 4);
    ctx.lineTo(bx - 7 + local * 10, win.y + win.h * 0.24);
    ctx.lineTo(bx + 5 - local * 12, win.y + win.h * 0.33);
    ctx.lineTo(bx - 2 + local * 6, win.y + win.h * 0.52);
    ctx.stroke();
    // Thin branch.
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 7 + local * 10, win.y + win.h * 0.24);
    ctx.lineTo(bx + 15 * local - 4, win.y + win.h * 0.36);
    ctx.stroke();
  }

  // Dust motes drifting through moonlight (density changes with time of night).
  const dustCount = Math.floor(weather.dust.length * clamp(weather.dustDensity, 0, 1) * (reduced ? 0.5 : 1));
  if (dustCount > 0) {
    ctx.fillStyle = '#ffe8bb';
    for (let i = 0; i < dustCount; i++) {
      const p = weather.dust[i];
      const x = win.x + p.x * win.w;
      const y = win.y + p.y * win.h;
      ctx.globalAlpha = p.alpha * (0.6 + 0.4 * Math.sin(t * 0.9 + p.phase)) * (0.55 + weather.moonGlow * 0.45);
      ctx.beginPath();
      ctx.arc(x, y, p.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Window inner shadow.
  const inner = ctx.createLinearGradient(win.x, win.y, win.x, win.y + win.h);
  inner.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
  inner.addColorStop(0.12, 'rgba(0, 0, 0, 0)');
  inner.addColorStop(0.88, 'rgba(0, 0, 0, 0)');
  inner.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
  ctx.fillStyle = inner;
  ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.restore();

  // Subtle full-frame tint and lightning spill.
  if (def.masterTint) {
    ctx.save();
    ctx.fillStyle = def.masterTint;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (weather.lightningFlash > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(190, 216, 255, ${weather.lightningFlash * 0.09})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Soft vignette around the whole frame.
  ctx.save();
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.72, 'rgba(0, 0, 0, 0.11)');
  vig.addColorStop(1, `rgba(0, 0, 0, ${def.bolt > 0.5 ? 0.4 : 0.3})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Optional candle glow driven by the sway/flicker values (if a candle rect is supplied).
  if (view.candle) {
    const cr = view.candle;
    const c = weather.candle;
    const cx = cr.x + cr.w / 2 + c.tilt * Math.min(10, cr.w * 0.15);
    const cy = cr.y + cr.h * 0.35;
    const radius = Math.max(18, cr.w * 2.2);
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius);
    const alpha = 0.16 * c.flicker;
    glow.addColorStop(0, `rgba(255, 190, 96, ${alpha})`);
    glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
