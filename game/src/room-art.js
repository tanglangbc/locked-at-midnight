// The study, painted fresh every frame with Canvas 2D vectors: moonlit
// window, bookshelf, desk, grandfather clock, portrait, wall safe, fuse box,
// telescope, plant and the three-lock door. No images, no assets — seeded
// scene data (stars, book spines, leaves) keeps every frame deterministic.
//
// State shows in the art: the drawer slides out, the vent panel swings, the
// pendulum moves once the gear is fitted, the safe door yawns, lamp and
// keypad light up with power, UV digits burn on the portrait, and the door
// opens onto white-gold light. A module-level `g` holds the frame's context
// so the painter's helpers stay terse.

import { COLORS, FONT, GEO, VIEW, clamp, hexA } from './config.js';
import { RNG } from './random.js';

const TAU = Math.PI * 2;
let g = null;

// ---------- seeded set dressing ----------

export function createSceneData(seed = 1) {
  const rng = new RNG(seed);
  const stars = Array.from({ length: 90 }, () => ({
    x: rng.range(0.03, 0.97), y: rng.range(0.03, 0.92),
    r: rng.range(0.7, 2.1), tw: rng.range(0.5, 2.2), phase: rng.range(0, TAU),
  }));
  const palette = ['#7a2e2e', '#2e4a7a', '#2e6b46', '#7a5a1e', '#5a2e6b', '#8a4a2a', '#274156', '#6b1f2a'];
  const shelves = [];
  for (let s = 0; s < 4; s++) {
    const books = [];
    let x = 0.04;
    while (x < 0.9) {
      const w = rng.range(0.045, 0.085);
      books.push({
        x, w, h: rng.range(0.72, 0.98),
        color: palette[Math.floor(rng.next() * palette.length) % palette.length],
        lean: rng.chance(0.08) ? rng.range(-0.09, 0.09) : 0, band: rng.chance(0.6),
      });
      x += w + rng.range(0.004, 0.02);
    }
    shelves.push(books);
  }
  const leaves = Array.from({ length: 26 }, () => ({
    angle: rng.range(-Math.PI * 0.92, -Math.PI * 0.08), len: rng.range(44, 96),
    width: rng.range(7, 14), hue: rng.range(0, 1), sway: rng.range(0, TAU),
  }));
  const floorBoards = Array.from({ length: 9 }, (_, i) => i / 9 + rng.range(-0.012, 0.012));
  return { stars, shelves, leaves, floorBoards };
}

// ---------- painter's helpers ----------

function rr(x, y, w, h, r) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  g.beginPath(); g.moveTo(x + q, y);
  g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q);
  g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath();
}
function lg(x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
function fill(style) { g.fillStyle = style; g.fill(); }
function stroke(style, w) { g.strokeStyle = style; g.lineWidth = w; g.stroke(); }
function circ(x, y, r, style) {
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  if (style) fill(style);
}
function ell(x, y, rx, ry, style, rot = 0) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (style) fill(style);
}
function rect(x, y, w, h, style) { g.fillStyle = style; g.fillRect(x, y, w, h); }
function line(x0, y0, x1, y1, style, w, dash) {
  g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round';
  if (dash) g.setLineDash(dash);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  if (dash) g.setLineDash([]);
}
function text(str, x, y, font, style, align = 'center') {
  g.font = font; g.fillStyle = style; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(str, x, y);
}
function wood(x, y, w, h, tone = 0) {
  rect(x, y, w, h, lg(x, y, x + w, y + h, tone < 0
    ? [[0, '#4a2e16'], [0.5, '#38220f'], [1, '#2a190a']]
    : [[0, '#7d5228'], [0.45, '#65401e'], [1, '#4a2c12']]));
  g.strokeStyle = 'rgba(30,17,6,0.28)'; g.lineWidth = 1.3;
  for (let i = 1; i <= 3; i++) {
    const gy = y + (h / 4) * i + Math.sin(x * 0.7 + i * 2.1) * 2;
    g.beginPath(); g.moveTo(x + 3, gy);
    g.bezierCurveTo(x + w * 0.3, gy - 2.5, x + w * 0.7, gy + 2.5, x + w - 3, gy); g.stroke();
  }
  line(x, y + 1, x + w, y + 1, 'rgba(255,214,150,0.14)', 1);
}
// Soft contact shadow where furniture meets the floor.
function shadow(cx, cy, rx, ry, alpha = 0.42) {
  const gr = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
  gr.addColorStop(0, `rgba(0,0,0,${alpha})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.translate(-cx, -cy);
  circ(cx, cy, rx, gr); g.restore();
}
function glow(cx, cy, r, rgba) {
  const gr = g.createRadialGradient(cx, cy, 4, cx, cy, r);
  gr.addColorStop(0, rgba); gr.addColorStop(1, 'rgba(0,0,0,0)');
  rect(cx - r, cy - r, r * 2, r * 2, gr);
}
function disc(cx, cy, r, stops = [[0, '#ffe9b0'], [0.55, '#d9a84a'], [1, '#7a521a']]) {
  circ(cx, cy, r, lg(cx - r, cy - r, cx + r, cy + r, stops));
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); stroke('rgba(58,38,10,0.8)', 1.6);
}
function keyhole(cx, cy, s, color = '#14100a') {
  circ(cx, cy - s * 0.32, s * 0.34, color);
  g.beginPath();
  g.moveTo(cx - s * 0.2, cy - s * 0.1); g.lineTo(cx + s * 0.2, cy - s * 0.1);
  g.lineTo(cx + s * 0.34, cy + s * 0.62); g.lineTo(cx - s * 0.34, cy + s * 0.62);
  g.closePath(); fill(color);
}
function flame(x, y, env, phase = 0, scale = 1) {
  const fl = env.reduced ? 0 : Math.sin(env.t * 11 + phase) * 1.6 + Math.sin(env.t * 23 + phase) * 0.8;
  ell(x + fl, y, 5.4 * scale, 10 * scale, 'rgba(255,170,60,0.9)', fl * 0.04);
  ell(x + fl, y + 3 * scale, 2.6 * scale, 5.6 * scale, 'rgba(255,240,200,0.95)');
}

// ---------- architecture ----------

function drawWallAndFloor(scene, powerOn) {
  rect(0, 0, VIEW.w, GEO.floorY, lg(0, 0, 0, GEO.floorY, powerOn
    ? [[0, '#39436b'], [0.7, '#2b3355'], [1, '#232b47']]
    : [[0, COLORS.wallTop], [0.7, '#222a45'], [1, COLORS.wallBottom]]));
  g.fillStyle = 'rgba(255,255,255,0.025)'; // damask stripes, barely there
  for (let x = 24; x < VIEW.w; x += 64) g.fillRect(x, 0, 26, GEO.floorY);
  rect(0, 30, VIEW.w, 3, 'rgba(232,184,90,0.22)'); // picture rail
  wood(0, GEO.floorY - 16, VIEW.w, 16, -1); // skirting
  rect(0, GEO.floorY, VIEW.w, VIEW.roomH - GEO.floorY,
    lg(0, GEO.floorY, 0, VIEW.roomH, [[0, COLORS.floorTop], [1, COLORS.floorBottom]]));
  for (const f of scene.floorBoards) {
    const y = GEO.floorY + f * (VIEW.roomH - GEO.floorY);
    line(0, y, VIEW.w, y, 'rgba(16,9,3,0.55)', 2);
  }
  for (let i = 0; i < 14; i++) {
    const x = (i / 13) * VIEW.w;
    line(640 + (x - 640) * 0.82, GEO.floorY, x, VIEW.roomH, 'rgba(16,9,3,0.35)', 2);
  }
  glow(430, 560, 340, 'rgba(160,195,255,0.13)'); // moonlight pool
}

function drawRug() {
  const r = GEO.rug; const inset = 46;
  shadow(r.x + r.w / 2, r.y + r.h - 4, r.w / 2, 20, 0.5);
  g.beginPath(); // trapezoid: far edge narrower, selling the floor plane
  g.moveTo(r.x + inset, r.y); g.lineTo(r.x + r.w - inset, r.y);
  g.lineTo(r.x + r.w, r.y + r.h); g.lineTo(r.x, r.y + r.h); g.closePath();
  fill(lg(0, r.y, 0, r.y + r.h, [[0, '#6e2430'], [1, '#47141e']]));
  stroke('rgba(232,184,90,0.65)', 3);
  g.beginPath();
  g.moveTo(r.x + inset + 18, r.y + 11); g.lineTo(r.x + r.w - inset - 18, r.y + 11);
  g.lineTo(r.x + r.w - 22, r.y + r.h - 11); g.lineTo(r.x + 22, r.y + r.h - 11); g.closePath();
  stroke('rgba(232,184,90,0.4)', 2);
  for (let i = 0; i < 5; i++) {
    const cx = r.x + 90 + i * ((r.w - 180) / 4); const cy = r.y + r.h / 2;
    g.beginPath();
    g.moveTo(cx, cy - 13); g.lineTo(cx + 17, cy); g.lineTo(cx, cy + 13); g.lineTo(cx - 17, cy);
    g.closePath(); fill('rgba(232,184,90,0.35)');
  }
}

function drawWindow(scene, env) {
  const w = GEO.window;
  shadow(w.x + w.w / 2, w.y + w.h + 8, w.w * 0.62, 14, 0.35);
  rect(w.x, w.y, w.w, w.h, lg(0, w.y, 0, w.y + w.h, [[0, '#0a1230'], [0.7, '#14224e'], [1, '#1d3060']]));
  g.save(); g.beginPath(); g.rect(w.x, w.y, w.w, w.h); g.clip();
  for (const s of scene.stars) {
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(env.t * s.tw + s.phase));
    circ(w.x + s.x * w.w, w.y + s.y * w.h, s.r, `rgba(230,240,255,${0.85 * tw})`);
  }
  const mx = w.x + w.w * 0.72; const my = w.y + 52;
  glow(mx, my, 74, 'rgba(210,228,255,0.4)');
  circ(mx, my, 21, '#eef3ff');
  for (const [dx, dy, r] of [[-7, -4, 4.5], [5, 7, 3.4], [9, -9, 2.6]]) {
    circ(mx + dx, my + dy, r, 'rgba(160,180,215,0.55)');
  }
  g.beginPath(); // rooftops far below, lit windows
  g.moveTo(w.x, w.y + w.h); g.lineTo(w.x, w.y + w.h - 34); g.lineTo(w.x + 34, w.y + w.h - 52);
  g.lineTo(w.x + 62, w.y + w.h - 30); g.lineTo(w.x + 92, w.y + w.h - 46);
  g.lineTo(w.x + w.w, w.y + w.h - 28); g.lineTo(w.x + w.w, w.y + w.h); g.closePath();
  fill('#0a1024');
  for (const [dx, dy] of [[18, -22], [48, -14], [80, -26], [104, -16]]) {
    rect(w.x + dx, w.y + w.h + dy, 5, 7, 'rgba(255,205,110,0.9)');
  }
  g.restore();
  g.strokeStyle = '#3a2410'; g.lineWidth = 9; g.strokeRect(w.x, w.y, w.w, w.h);
  g.strokeStyle = 'rgba(232,184,90,0.35)'; g.lineWidth = 1.6;
  g.strokeRect(w.x - 6, w.y - 6, w.w + 12, w.h + 12);
  line(w.x + w.w / 2, w.y, w.x + w.w / 2, w.y + w.h, '#2c1a0a', 5);
  line(w.x, w.y + w.h * 0.38, w.x + w.w, w.y + w.h * 0.38, '#2c1a0a', 5);
  line(w.x, w.y + w.h * 0.72, w.x + w.w, w.y + w.h * 0.72, '#2c1a0a', 5);
  wood(w.x - 12, w.y + w.h + 2, w.w + 24, 12, -1); // sill
  const sway = env.reduced ? 0 : Math.sin(env.t * 0.7) * 3;
  for (const side of [0, 1]) { // curtains, swaying a breath
    const cx = side ? w.x + w.w + 8 : w.x - 8; const dir = side ? 1 : -1;
    g.beginPath();
    g.moveTo(cx - dir * 4, w.y - 16);
    g.quadraticCurveTo(cx + dir * (26 + sway), w.y + w.h * 0.4, cx + dir * (14 + sway), w.y + w.h + 26);
    g.lineTo(cx - dir * 16, w.y + w.h + 26);
    g.quadraticCurveTo(cx - dir * 8, w.y + w.h * 0.45, cx - dir * 4, w.y - 16);
    g.closePath();
    fill(lg(cx - 22, 0, cx + 22, 0, [[0, '#3d1626'], [0.5, '#6e2438'], [1, '#2c0f1a']]));
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(cx + dir * (2 + i * 6), w.y - 8);
      g.quadraticCurveTo(cx + dir * (10 + i * 5 + sway), w.y + w.h * 0.45,
        cx + dir * (4 + i * 4 + sway), w.y + w.h + 22);
      stroke('rgba(0,0,0,0.35)', 2);
    }
    line(cx - dir * 14, w.y + w.h * 0.62, cx + dir * 16, w.y + w.h * 0.68, COLORS.brass, 3.4);
  }
  line(w.x - 34, w.y - 18, w.x + w.w + 34, w.y - 18, COLORS.brassDeep, 5);
  disc(w.x - 38, w.y - 18, 7); disc(w.x + w.w + 38, w.y - 18, 7);
}

// ---------- furniture ----------

function drawBookshelf(scene) {
  const b = GEO.bookshelf;
  shadow(b.x + b.w / 2, b.y + b.h + 6, b.w * 0.66, 16, 0.45);
  wood(b.x - 6, b.y - 10, b.w + 12, 16);
  wood(b.x, b.y, 10, b.h, -1); wood(b.x + b.w - 10, b.y, 10, b.h, -1);
  rect(b.x + 10, b.y + 4, b.w - 20, b.h - 8, '#17100a');
  const shelfH = (b.h - 16) / 4;
  scene.shelves.forEach((books, s) => {
    const base = b.y + 8 + s * shelfH + shelfH - 12;
    for (const book of books) {
      const bw = book.w * (b.w - 24); const bh = book.h * (shelfH - 26);
      const bx = b.x + 12 + book.x * (b.w - 24);
      g.save(); g.translate(bx + bw / 2, base); g.rotate(book.lean);
      rect(-bw / 2, -bh, bw, bh, book.color);
      rect(-bw / 2, -bh, 2.4, bh, 'rgba(255,255,255,0.14)');
      if (book.band) {
        rect(-bw / 2 + 1.5, -bh + 7, bw - 3, 2.4, 'rgba(232,184,90,0.75)');
        rect(-bw / 2 + 1.5, -13, bw - 3, 2.4, 'rgba(232,184,90,0.75)');
      }
      g.restore();
    }
    wood(b.x + 6, base, b.w - 12, 10, -1);
  });
  wood(b.x - 4, b.y + b.h - 6, b.w + 8, 14, -1);
}

function drawSconce(env, powerOn) {
  const s = GEO.sconce; const cx = s.x + s.w / 2;
  glow(cx, s.y + 30, 96, `rgba(255,196,100,${powerOn ? 0.34 : 0.24})`);
  disc(cx, s.y + 58, 11);
  g.beginPath(); g.moveTo(cx, s.y + 58);
  g.quadraticCurveTo(cx, s.y + 34, cx, s.y + 30); stroke(COLORS.brassDeep, 5);
  rr(cx - 6, s.y + 16, 12, 20, 3); fill('#f4ead2');
  flame(cx, s.y + 8, env);
}

function drawClock(state, env) {
  const c = GEO.clock; const cx = c.x + c.w / 2;
  shadow(cx, c.y + c.h + 4, c.w * 0.72, 17, 0.5);
  wood(c.x, c.y + 26, c.w, c.h - 26);
  wood(c.x - 8, c.y + 14, c.w + 16, 20);
  g.beginPath(); // arched hood
  g.moveTo(c.x - 4, c.y + 40); g.quadraticCurveTo(cx, c.y - 26, c.x + c.w + 4, c.y + 40);
  g.closePath(); fill(lg(c.x, c.y - 6, c.x + c.w, c.y + 60, [[0, '#7d5228'], [1, '#4a2c12']]));
  disc(cx, c.y + 2, 8); disc(c.x + 2, c.y + 30, 6); disc(c.x + c.w - 2, c.y + 30, 6);

  const faceY = c.y + 92; const faceR = 40; // hands frozen at 11:47
  disc(cx, faceY, faceR + 6);
  circ(cx, faceY, faceR, lg(cx - faceR, faceY - faceR, cx + faceR, faceY + faceR,
    [[0, '#fdf6e0'], [1, '#e3d3ab']]));
  g.beginPath(); g.arc(cx, faceY, faceR, 0, TAU); stroke('rgba(90,64,24,0.6)', 1.4);
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  numerals.forEach((n, i) => {
    const a = (i / 12) * TAU - Math.PI / 2;
    text(n, cx + Math.cos(a) * (faceR - 10), faceY + Math.sin(a) * (faceR - 10),
      `bold 11px ${FONT.serif}`, '#3a2a12');
  });
  const hand = (angle, len, w) => line(cx - Math.cos(angle) * 7, faceY - Math.sin(angle) * 7,
    cx + Math.cos(angle) * len, faceY + Math.sin(angle) * len, '#241806', w);
  hand(((11 + 47 / 60) / 12) * TAU - Math.PI / 2, 22, 5);
  hand((47 / 60) * TAU - Math.PI / 2, 33, 3.6);
  disc(cx, faceY, 5);
  text('E. Voss', cx, faceY + 21, `italic 11px ${FONT.serif}`, '#6b4c1e');

  const trunk = { x: c.x + 16, y: c.y + 152, w: c.w - 32, h: 238 };
  rr(trunk.x, trunk.y, trunk.w, trunk.h, 8); fill('rgba(10,14,26,0.88)');
  g.save(); rr(trunk.x, trunk.y, trunk.w, trunk.h, 8); g.clip();
  for (const dx of [-22, 22]) { // weights on chains
    line(cx + dx, trunk.y + 6, cx + dx, trunk.y + 128, 'rgba(200,170,110,0.6)', 1.6, [3, 3]);
    rr(cx + dx - 8, trunk.y + 128, 16, 52, 7);
    fill(lg(cx + dx - 8, 0, cx + dx + 8, 0, [[0, '#8a6a34'], [0.5, '#e8c87a'], [1, '#6b4c1e']]));
  }
  const swing = state.flags.clockWound // still until wound, then stately
    ? Math.sin(env.t * (env.reduced ? 1.1 : 2.2)) * (env.reduced ? 0.1 : 0.24) : 0.16;
  const pivotY = trunk.y + 12; const rodLen = 168;
  const bobX = cx + Math.sin(swing) * rodLen; const bobY = pivotY + Math.cos(swing) * rodLen;
  line(cx, pivotY, bobX, bobY, '#c9a45c', 3.4);
  disc(bobX, bobY, 17);
  circ(bobX - 6, bobY - 6, 5, 'rgba(255,243,207,0.5)');
  g.beginPath(); // glass sheen
  g.moveTo(trunk.x + 8, trunk.y + trunk.h); g.lineTo(trunk.x + trunk.w * 0.55, trunk.y);
  g.lineTo(trunk.x + trunk.w * 0.8, trunk.y); g.lineTo(trunk.x + trunk.w * 0.34, trunk.y + trunk.h);
  g.closePath(); fill('rgba(190,220,255,0.09)');
  g.restore();
  rr(trunk.x, trunk.y, trunk.w, trunk.h, 8); stroke('rgba(232,184,90,0.5)', 2);

  const baseY = c.y + c.h - 86; // base drawer slides out with the fuse
  wood(c.x + 8, baseY, c.w - 16, 66, -1);
  const openK = state.flags.clockWound ? env.clockDrawer : 0;
  const slide = openK * 26;
  rect(c.x + 18, baseY + 12, c.w - 36, 42, '#1c1107');
  wood(c.x + 14 - slide * 0.25, baseY + 8 + slide * 0.55, c.w - 28, 50);
  g.strokeStyle = 'rgba(232,184,90,0.55)'; g.lineWidth = 1.8;
  g.strokeRect(c.x + 22 - slide * 0.25, baseY + 15 + slide * 0.55, c.w - 44, 36);
  disc(cx - slide * 0.25, baseY + 33 + slide * 0.55, 7);
}

function drawPainting(state, env) {
  const p = GEO.painting; const cx = p.x + p.w / 2;
  shadow(cx, p.y + p.h + 10, p.w * 0.58, 13, 0.35);
  rr(p.x - 8, p.y - 8, p.w + 16, p.h + 16, 6); // gilt frame
  fill(lg(p.x, p.y, p.x + p.w, p.y + p.h, [[0, '#a87c2e'], [0.5, '#e8c87a'], [1, '#7a521a']]));
  rect(p.x, p.y, p.w, p.h, '#2a1c0c');
  g.save(); g.beginPath(); g.rect(p.x, p.y, p.w, p.h); g.clip();
  rect(p.x, p.y, p.w, p.h, lg(0, p.y, 0, p.y + p.h, [[0, '#3d2c1e'], [1, '#1d130c']]));
  glow(cx, p.y + 74, 110, 'rgba(255,220,160,0.32)');
  g.beginPath(); // shoulders and coat
  g.moveTo(cx - 58, p.y + p.h);
  g.quadraticCurveTo(cx - 54, p.y + 128, cx - 24, p.y + 116);
  g.lineTo(cx + 24, p.y + 116);
  g.quadraticCurveTo(cx + 54, p.y + 128, cx + 58, p.y + p.h);
  g.closePath(); fill('#232733');
  g.beginPath();
  g.moveTo(cx - 15, p.y + 116); g.lineTo(cx + 15, p.y + 116); g.lineTo(cx, p.y + 152);
  g.closePath(); fill('#e8e0cc');
  g.beginPath(); // pocket-watch chain
  g.moveTo(cx - 34, p.y + 146); g.quadraticCurveTo(cx, p.y + 172, cx + 34, p.y + 146);
  stroke(COLORS.brass, 2.4);
  disc(cx + 36, p.y + 150, 8);
  ell(cx, p.y + 78, 27, 34, '#d9b48f'); // head
  g.beginPath(); g.ellipse(cx, p.y + 52, 29, 17, 0, Math.PI, TAU); fill('#4a4038');
  rect(cx - 30, p.y + 48, 7, 34, '#4a4038'); rect(cx + 23, p.y + 48, 7, 34, '#4a4038');
  g.beginPath(); g.ellipse(cx, p.y + 104, 21, 17, 0, 0, Math.PI); fill('#5a5049'); // beard
  for (const dx of [-11, 11]) {
    ell(cx + dx, p.y + 76, 3.6, 2.4, '#241a12');
    line(cx + dx - 7, p.y + 68, cx + dx + 7, p.y + 70, '#3a2c20', 3);
  }
  line(cx, p.y + 80, cx - 2, p.y + 92, 'rgba(90,58,36,0.8)', 2);
  for (let i = 0; i < 7; i++) { // craquelure
    line(p.x + 14 + i * 22, p.y + 6, p.x + 8 + i * 24, p.y + p.h - 8, 'rgba(255,240,210,0.07)', 1);
  }
  if (state.flags.uvRevealed) { // hidden digits burn violet
    g.save(); g.globalCompositeOperation = 'lighter';
    g.font = `bold 54px ${FONT.mono}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = COLORS.violet; g.shadowBlur = 26;
    g.fillStyle = `rgba(216,190,255,${0.92 + Math.sin(env.t * 2.6) * 0.08})`;
    g.fillText('7 2 9 1', cx, p.y + p.h - 34);
    g.shadowBlur = 10; g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillText('7 2 9 1', cx, p.y + p.h - 34);
    g.restore();
  }
  g.restore();
  rr(cx - 44, p.y + p.h + 2, 88, 16, 4); // name plate
  fill(lg(cx - 44, 0, cx + 44, 0, [[0, '#8a6424'], [0.5, '#e8c87a'], [1, '#8a6424']]));
  text('E. VOSS', cx, p.y + p.h + 10.5, `bold 11.5px ${FONT.serif}`, '#33240c');
}

function drawSafe(state, env) {
  const s = GEO.safe;
  const openK = state.flags.safeOpened ? env.safeOpen : 0;
  shadow(s.x + s.w / 2, s.y + s.h + 8, s.w * 0.62, 14, 0.4);
  rr(s.x, s.y, s.w, s.h, 10);
  fill(lg(s.x, s.y, s.x + s.w, s.y + s.h, [[0, '#3d465c'], [0.5, '#2a3247'], [1, '#1a2133']]));
  stroke('rgba(232,184,90,0.5)', 2);
  if (openK > 0.03) {
    rr(s.x + 12, s.y + 12, s.w - 24, s.h - 24, 8); fill('#0d0a06');
    glow(s.x + s.w / 2, s.y + s.h / 2, 76, `rgba(255,214,140,${0.4 * openK})`);
    text('EMPTY — LOOTED', s.x + s.w / 2, s.y + s.h / 2,
      `bold 13px ${FONT.sans}`, hexA(COLORS.brassBright, openK));
  }
  const doorW = (s.w - 20) * (1 - openK * 0.82); // foreshortened by the swing
  const doorX = s.x + 10;
  rr(doorX, s.y + 10, Math.max(8, doorW), s.h - 20, 8);
  fill(lg(doorX, s.y, doorX + doorW, s.y + s.h, [[0, '#4a5875'], [0.55, '#333f59'], [1, '#232c42']]));
  stroke('rgba(200,215,240,0.35)', 1.6);
  if (doorW > 34) {
    const cx = doorX + doorW / 2; const cy = s.y + s.h / 2 - 8;
    disc(cx, cy, 27); // combination wheel
    circ(cx, cy, 20, '#1c2438');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + (state.flags.safeOpened ? 0.8 : 0.25);
      line(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15,
        cx + Math.cos(a) * 19, cy + Math.sin(a) * 19, COLORS.brassBright, 2);
    }
    disc(cx, cy, 6);
    for (let i = 0; i < 3; i++) { // handle spokes
      const a = (i / 3) * TAU + 0.5 + openK * 1.4;
      line(cx, s.y + s.h - 34, cx + Math.cos(a) * 17, s.y + s.h - 34 + Math.sin(a) * 17,
        COLORS.brass, 4.4);
    }
    disc(cx, s.y + s.h - 34, 6.5);
  }
  for (const [dx, dy] of [[8, 8], [s.w - 8, 8], [8, s.h - 8], [s.w - 8, s.h - 8]]) {
    circ(s.x + dx, s.y + dy, 3, 'rgba(220,230,248,0.55)'); // rivets
  }
}

function drawFuseBox(state, env) {
  const f = GEO.fusebox; const on = state.flags.powerOn; const bx = f.x + f.w / 2;
  shadow(bx, f.y + f.h + 7, f.w * 0.66, 11, 0.35);
  if (on) glow(bx, f.y + 30, 84, 'rgba(110,255,160,0.3)');
  line(bx, f.y, bx, 34, 'rgba(120,130,155,0.7)', 5); // conduit up the wall
  rr(f.x, f.y, f.w, f.h, 8);
  fill(lg(f.x, f.y, f.x + f.w, f.y + f.h, on
    ? [[0, '#2e5c3e'], [1, '#17301f']] : [[0, '#4a3a28'], [1, '#2a2013']]));
  stroke(on ? COLORS.green : 'rgba(232,184,90,0.55)', 2.2);
  g.beginPath(); // lightning badge
  g.moveTo(bx + 6, f.y + 10); g.lineTo(bx - 8, f.y + 34); g.lineTo(bx - 1, f.y + 34);
  g.lineTo(bx - 6, f.y + 52); g.lineTo(bx + 9, f.y + 27); g.lineTo(bx + 2, f.y + 27);
  g.closePath(); fill(on ? '#c9ffd8' : 'rgba(244,234,210,0.55)');
  rr(f.x + 12, f.y + 58, f.w - 24, 22, 6); fill('#0d0f16'); // fuse window
  stroke('rgba(200,215,240,0.4)', 1.4);
  if (on) {
    const flicker = env.reduced ? 1 : 0.9 + Math.sin(env.t * 17) * 0.1;
    g.save(); g.shadowColor = '#ffbe5a'; g.shadowBlur = 9;
    line(f.x + 18, f.y + 69, f.x + f.w - 18, f.y + 69, `rgba(255,214,140,${flicker})`, 2.6);
    g.restore();
  } else {
    text('NO FUSE', bx, f.y + 69.5, `bold 10.5px ${FONT.sans}`, 'rgba(255,179,171,0.9)');
  }
}

function drawDesk(state, env) {
  const d = GEO.desk; const dr = GEO.drawer;
  shadow(d.x + d.w / 2, d.y + d.h + 2, d.w * 0.56, 18, 0.5);
  wood(d.x + 8, d.y + 26, 20, d.h - 26, -1);
  wood(d.x + d.w - 28, d.y + 26, 20, d.h - 26, -1);
  rect(d.x + 28, dr.y + dr.h + 6, d.w - 56, d.y + d.h - dr.y - dr.h - 8, 'rgba(8,5,2,0.72)');
  const openK = state.flags.drawerUnlocked ? env.drawerOpen : 0;
  rect(dr.x - 4, dr.y - 4, dr.w + 8, dr.h + 8, '#140b04'); // cavity
  const slide = openK * 30;
  if (openK > 0.05) { // drawer box sliding toward the viewer
    g.beginPath();
    g.moveTo(dr.x, dr.y + dr.h); g.lineTo(dr.x + 14, dr.y + dr.h + slide);
    g.lineTo(dr.x + dr.w - 14, dr.y + dr.h + slide); g.lineTo(dr.x + dr.w, dr.y + dr.h);
    g.closePath(); fill('#5a3c1c');
    g.beginPath();
    g.moveTo(dr.x + 10, dr.y + dr.h - 4); g.lineTo(dr.x + 20, dr.y + dr.h + slide - 5);
    g.lineTo(dr.x + dr.w - 20, dr.y + dr.h + slide - 5); g.lineTo(dr.x + dr.w - 10, dr.y + dr.h - 4);
    g.closePath(); fill('#2a1a0a');
  }
  const faceY = dr.y + slide;
  wood(dr.x, faceY, dr.w, dr.h);
  g.strokeStyle = 'rgba(232,184,90,0.5)'; g.lineWidth = 1.8;
  g.strokeRect(dr.x + 9, faceY + 9, dr.w - 18, dr.h - 18);
  g.beginPath(); // pull handle
  g.moveTo(dr.x + dr.w / 2 - 24, faceY + 20);
  g.quadraticCurveTo(dr.x + dr.w / 2, faceY + 36, dr.x + dr.w / 2 + 24, faceY + 20);
  stroke(COLORS.brass, 4);
  disc(dr.x + dr.w / 2 - 24, faceY + 20, 5); disc(dr.x + dr.w / 2 + 24, faceY + 20, 5);
  if (!state.flags.drawerUnlocked) {
    disc(dr.x + dr.w / 2, faceY + dr.h - 14, 8);
    keyhole(dr.x + dr.w / 2, faceY + dr.h - 14, 9);
  }
  wood(d.x - 8, d.y, d.w + 16, 22); // desktop slab
  rect(d.x - 8, d.y, d.w + 16, 3, 'rgba(255,225,170,0.18)');
  g.save(); g.translate(d.x + 150, d.y - 4); g.rotate(-0.06); // papers
  rect(-52, -7, 104, 12, '#e9dfc6');
  for (let i = 0; i < 3; i++) {
    line(-44, -3.5 + i * 3.6, 38 - i * 9, -3.5 + i * 3.6, 'rgba(90,70,40,0.55)', 1.2);
  }
  g.restore();
  rr(d.x + 222, d.y - 13, 20, 13, 4); fill('#1c2438'); // inkwell
  stroke(COLORS.brass, 1.6);
}

function drawLamp(state, env) {
  const l = GEO.lamp; const cx = l.x + l.w / 2; const on = state.flags.powerOn;
  if (on) {
    glow(cx, l.y + 26, 190, 'rgba(255,216,150,0.42)');
    g.beginPath(); // light cone onto the desk
    g.moveTo(cx - 24, l.y + 34); g.lineTo(cx + 24, l.y + 34);
    g.lineTo(cx + 96, GEO.desk.y + 4); g.lineTo(cx - 62, GEO.desk.y + 4);
    g.closePath(); fill('rgba(255,224,165,0.1)');
  }
  shadow(cx, GEO.desk.y + 3, 34, 7, 0.45);
  ell(cx, GEO.desk.y - 3, 24, 7,
    lg(cx - 24, 0, cx + 24, 0, [[0, '#6b4c1e'], [0.5, '#e8c87a'], [1, '#5a3c14']]));
  g.beginPath(); g.moveTo(cx, GEO.desk.y - 6);
  g.quadraticCurveTo(cx + 4, l.y + 58, cx, l.y + 34); stroke(COLORS.brassDeep, 5);
  g.beginPath(); // green banker's shade, lit from within when powered
  g.moveTo(cx - 33, l.y + 38);
  g.quadraticCurveTo(cx - 30, l.y + 2, cx, l.y);
  g.quadraticCurveTo(cx + 30, l.y + 2, cx + 33, l.y + 38);
  g.quadraticCurveTo(cx, l.y + 48, cx - 33, l.y + 38);
  g.closePath();
  fill(lg(cx - 32, l.y, cx + 32, l.y + 40, on
    ? [[0, '#7fe0a8'], [0.55, '#2e8a54'], [1, '#175c34']]
    : [[0, '#3d6b4e'], [0.55, '#24452f'], [1, '#142a1b']]));
  stroke('rgba(232,184,90,0.7)', 2);
  if (on) {
    const flicker = env.reduced ? 1 : 0.92 + Math.sin(env.t * 13) * 0.08;
    ell(cx, l.y + 40, 20, 6, `rgba(255,240,200,${flicker})`);
  }
}

function drawCandles(env) {
  const c = GEO.candles;
  glow(c.x + c.w / 2, c.y + 8, 86, 'rgba(255,196,100,0.26)');
  shadow(c.x + c.w / 2, GEO.desk.y + 3, 36, 7, 0.4);
  [[10, 34], [29, 46], [48, 27]].forEach(([dx, h], i) => {
    const x = c.x + dx; const top = GEO.desk.y - h;
    rr(x - 6, top, 12, h, 4);
    fill(lg(x - 6, 0, x + 6, 0, [[0, '#cbbd9c'], [0.5, '#fdf6e0'], [1, '#b3a17c']]));
    rect(x - 6, top + 5, 3, 9 + i * 3, 'rgba(160,130,80,0.5)'); // wax drip
    disc(x, GEO.desk.y - 2, 10);
    flame(x, top - 8, env, i * 2.2, 0.86);
  });
}

function drawGlobe(env) {
  const gb = GEO.globe; const cx = gb.x + gb.w / 2; const cy = gb.y + 30; const r = 29;
  shadow(cx, GEO.desk.y + 3, 30, 7, 0.4);
  line(cx, cy + r - 2, cx, GEO.desk.y - 8, COLORS.brassDeep, 4.4);
  ell(cx, GEO.desk.y - 4, 23, 6.5,
    lg(cx - 22, 0, cx + 22, 0, [[0, '#4a2c12'], [0.5, '#7d5228'], [1, '#38220f']]));
  g.save(); g.translate(cx, cy); g.rotate(0.41); // meridian ring
  g.beginPath(); g.arc(0, 0, r + 5, 0, TAU); stroke(COLORS.brass, 3);
  g.restore();
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
  rect(cx - r, cy - r, r * 2, r * 2,
    lg(cx - r, cy - r, cx + r, cy + r, [[0, '#2e5a7a'], [1, '#16324a']]));
  const spin = env.reduced ? 0.4 : (env.t * 0.05) % 1; // continents drift past
  const blobs = [[0.15, 0.32, 13, 9], [0.52, 0.22, 10, 7], [0.78, 0.55, 12, 10],
    [0.34, 0.72, 9, 7], [0.95, 0.3, 8, 6]];
  for (const [fx, fy, rx, ry] of blobs) {
    for (const wrap of [-1, 0, 1]) {
      ell(cx - r + ((fx + spin + wrap) % 1) * r * 2, cy - r + fy * r * 2, rx, ry, '#c9a86a', 0.4);
    }
  }
  for (const f of [-0.55, 0, 0.55]) {
    g.beginPath(); g.ellipse(cx, cy + f * r, r * Math.cos(f * 0.9), r * 0.24, 0, 0, TAU);
    stroke('rgba(220,235,255,0.3)', 1.2);
  }
  const sheen = g.createRadialGradient(cx - 11, cy - 13, 3, cx, cy, r + 6);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.42)');
  rect(cx - r, cy - r, r * 2, r * 2, sheen);
  g.restore();
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); stroke('rgba(20,32,48,0.8)', 1.8);
}

function drawVent(state, env) {
  const v = GEO.vent;
  const openK = state.flags.ventOpened ? env.ventOpen : 0;
  shadow(v.x + v.w / 2, v.y + v.h + 6, v.w * 0.62, 11, 0.35);
  rr(v.x, v.y, v.w, v.h, 7); fill('#07090f'); // dark cavity
  if (openK > 0.05) {
    text('EMPTY', v.x + v.w / 2, v.y + v.h / 2,
      `bold 11px ${FONT.sans}`, hexA(COLORS.parchmentDim, openK * 0.8));
  }
  const panelW = v.w * (1 - openK * 0.86); // swings on its left hinge
  rr(v.x, v.y, Math.max(7, panelW), v.h, 7);
  fill(lg(v.x, v.y, v.x + panelW, v.y + v.h, [[0, '#5a6478'], [0.55, '#3c4459'], [1, '#262e42']]));
  stroke('rgba(200,215,240,0.45)', 1.8);
  if (panelW > 26) {
    for (let i = 0; i < 5; i++) {
      rr(v.x + 9, v.y + 11 + i * 12, panelW - 18, 6, 3); fill('rgba(10,13,22,0.85)');
    }
    for (const [dx, dy] of [[8, 8], [panelW - 8, 8], [8, v.h - 8], [panelW - 8, v.h - 8]]) {
      disc(v.x + dx, v.y + dy, 4.6); // four slotted screws
      line(v.x + dx - 3, v.y + dy, v.x + dx + 3, v.y + dy, '#33240c', 1.8);
    }
  }
}

function drawTelescope(env) {
  const t = GEO.telescope; const pivotX = t.x + 52; const pivotY = t.y + 92;
  shadow(pivotX, t.y + t.h - 2, 66, 15, 0.45);
  for (const dx of [-46, 4, 48]) {
    line(pivotX, pivotY + 16, pivotX + dx, t.y + t.h - 4, '#4a2c12', 7);
  }
  line(pivotX - 30, pivotY + 92, pivotX + 34, pivotY + 92, COLORS.brassDeep, 3);
  const aim = -0.62 + (env.reduced ? 0 : Math.sin(env.t * 0.4) * 0.006);
  g.save(); g.translate(pivotX, pivotY); g.rotate(aim); // tube aimed at the window
  const tube = lg(0, -15, 0, 15, [[0, '#f0d18a'], [0.45, '#b98a3e'], [1, '#6b4c1e']]);
  rr(-96, -13, 150, 26, 11); fill(tube);
  const bright = lg(0, -10, 0, 10, [[0, '#ffe9b0'], [1, '#8a6424']]);
  rr(-122, -10, 34, 20, 8); fill(bright);
  rr(52, -8, 26, 16, 6); fill(bright);
  ell(-122, 0, 4.5, 9, '#bfe4ff'); // lens glint
  circ(-123.5, -3.5, 2, 'rgba(255,255,255,0.85)');
  rect(-58, -15, 9, 30, '#5a3c14'); rect(18, -15, 9, 30, '#5a3c14');
  rr(-70, -24, 62, 9, 4); fill(tube); // finder scope
  g.restore();
  disc(pivotX, pivotY + 12, 11);
}

function drawPlant(state, scene, env) {
  const p = GEO.plant; const cx = p.x + p.w / 2; const potY = p.y + p.h - 62;
  shadow(cx, p.y + p.h - 2, 52, 13, 0.48);
  for (const leaf of scene.leaves) {
    const sway = env.reduced ? 0 : Math.sin(env.t * 0.9 + leaf.sway) * 0.035;
    const a = leaf.angle + sway;
    const tipX = cx + Math.cos(a) * leaf.len; const tipY = potY + 6 + Math.sin(a) * leaf.len;
    const midX = cx + Math.cos(a) * leaf.len * 0.55;
    const midY = potY + 6 + Math.sin(a) * leaf.len * 0.55 - 12;
    g.beginPath();
    g.moveTo(cx, potY + 8);
    g.quadraticCurveTo(midX - leaf.width * 0.4, midY, tipX, tipY);
    g.quadraticCurveTo(midX + leaf.width * 0.4, midY + 6, cx, potY + 8);
    g.closePath(); fill(leaf.hue < 0.5 ? '#2e7a46' : '#3f9a58');
    g.beginPath(); g.moveTo(cx, potY + 8);
    g.quadraticCurveTo(midX, midY, tipX, tipY); stroke('rgba(18,60,32,0.55)', 1.3);
  }
  g.beginPath(); // terracotta pot
  g.moveTo(cx - 38, potY); g.lineTo(cx + 38, potY);
  g.lineTo(cx + 28, p.y + p.h - 4); g.lineTo(cx - 28, p.y + p.h - 4);
  g.closePath();
  fill(lg(cx - 38, 0, cx + 38, 0, [[0, '#8a4a2e'], [0.5, '#b96a42'], [1, '#6e3620']]));
  rr(cx - 42, potY - 14, 84, 18, 6);
  fill(lg(cx - 42, 0, cx + 42, 0, [[0, '#9a5636'], [0.5, '#c97c50'], [1, '#7a4026']]));
  stroke('rgba(70,34,16,0.6)', 1.6);
  ell(cx, potY - 13, 36, 7.5, '#2a1a0e'); // soil
  if (!state.flags.plantSearched) { // the buried key glints until searched
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = `rgba(255,226,160,${0.55 + 0.45 * Math.sin(env.t * 3.2)})`;
    g.shadowColor = COLORS.brassBright; g.shadowBlur = 12;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 3 : 10; const a = (i / 8) * TAU + env.t * 0.6;
      g.lineTo(cx + 13 + Math.cos(a) * r, potY - 16 + Math.sin(a) * r);
    }
    g.closePath(); g.fill(); g.restore();
  } else {
    ell(cx + 10, potY - 13, 13, 4.6, 'rgba(0,0,0,0.4)');
  }
}

// ---------- the door and its three locks ----------

function drawLockPlate(rect, kind, open, lit, env) {
  const cx = rect.x + rect.w / 2; const cy = rect.y + rect.h / 2;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 9; g.shadowOffsetY = 4;
  const metal = kind === 'silver' ? [[0, '#e8f0f8'], [0.5, '#9fb2c4'], [1, '#5a6a7c']]
    : kind === 'gold' ? [[0, '#fff3b8'], [0.5, '#e0aa3e'], [1, '#8a5f16']]
      : [[0, '#3d465c'], [1, '#1d2436']];
  rr(rect.x, rect.y, rect.w, rect.h, 12);
  fill(lg(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, metal));
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  stroke(open ? COLORS.green : 'rgba(20,16,8,0.65)', open ? 3.2 : 2);
  if (kind === 'keypad') {
    rr(rect.x + 11, rect.y + 8, rect.w - 22, 19, 5); // screen
    fill(open ? '#12351d' : lit ? '#0e2c3d' : '#0a0d14');
    stroke(open ? COLORS.green : lit ? COLORS.cyan : 'rgba(139,147,167,0.4)', 1.6);
    text(open ? 'OPEN' : lit ? '• • • •' : 'DEAD', cx, rect.y + 18.5,
      `bold 14px ${FONT.mono}`,
      open ? '#8ff0b0' : lit ? '#bdefff' : 'rgba(139,147,167,0.55)');
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        rr(rect.x + 13 + col * 15, rect.y + 33 + row * 9.5, 11, 7, 2.5);
        fill(lit || open ? 'rgba(190,230,255,0.85)' : 'rgba(120,130,155,0.5)');
      }
    }
    if (lit && !open) {
      rr(rect.x - 5, rect.y - 5, rect.w + 10, rect.h + 10, 15);
      stroke(hexA(COLORS.cyan, 0.35 + (0.5 + 0.5 * Math.sin(env.t * 3.6)) * 0.45), 2.6);
    }
  } else {
    disc(cx, cy - 4, 19, metal); // escutcheon
    circ(cx, cy - 4, 14.5, 'rgba(16,12,6,0.35)');
    keyhole(cx, cy - 2, 17, open ? '#57d977' : '#14100a');
    text(open ? 'OPEN ✓' : kind.toUpperCase(), cx, rect.y + rect.h - 11,
      `bold 11px ${FONT.sans}`, open ? '#0d2b16' : 'rgba(30,22,8,0.85)');
  }
  g.restore();
}

function drawDoor(state, env) {
  const d = GEO.door; const openK = clamp(env.doorOpen || 0, 0, 1);
  shadow(d.x + d.w / 2, d.y + d.h + 2, d.w * 0.62, 16, 0.5);
  rr(d.x - 14, d.y - 14, d.w + 28, d.h + 18, 10); // stone-ish frame
  fill(lg(d.x - 14, 0, d.x + d.w + 14, 0, [[0, '#4a4238'], [0.5, '#6b6050'], [1, '#3a332a']]));
  stroke('rgba(232,184,90,0.4)', 2);
  if (openK > 0.01) { // dawn beyond the door
    rect(d.x, d.y, d.w, d.h,
      lg(d.x, 0, d.x + d.w, 0, [[0, '#fff8e2'], [0.55, '#ffe6ae'], [1, '#ffc56e']]));
    g.beginPath();
    g.moveTo(d.x, d.y + d.h); g.lineTo(d.x, d.y + d.h - 90);
    g.lineTo(d.x + 52, d.y + d.h - 132); g.lineTo(d.x + 96, d.y + d.h - 84);
    g.lineTo(d.x + d.w, d.y + d.h - 118); g.lineTo(d.x + d.w, d.y + d.h);
    g.closePath(); fill('rgba(146,96,40,0.55)');
    g.save(); g.globalCompositeOperation = 'lighter'; // spill on the floorboards
    g.beginPath();
    g.moveTo(d.x + d.w, d.y + d.h - 130); g.lineTo(d.x + d.w, d.y + d.h);
    g.lineTo(d.x - 280, VIEW.roomH); g.lineTo(d.x - 120, d.y + d.h - 60);
    g.closePath();
    fill(lg(d.x + d.w, 0, d.x - 260, 0,
      [[0, `rgba(255,226,170,${0.4 * openK})`], [1, 'rgba(255,226,170,0)']]));
    g.restore();
  } else {
    rect(d.x, d.y, d.w, d.h, '#17100a');
  }
  const leafW = d.w * (1 - openK * 0.88); // hinged right, foreshortening
  const leafX = d.x + d.w - leafW;
  if (leafW > 10) {
    wood(leafX, d.y, leafW, d.h, -1);
    for (let i = 1; i < 4; i++) {
      const px = leafX + (leafW / 4) * i;
      line(px, d.y + 6, px, d.y + d.h - 6, 'rgba(12,7,2,0.6)', 2.4);
    }
    if (leafW > 74) {
      g.strokeStyle = 'rgba(232,184,90,0.32)'; g.lineWidth = 2;
      for (const py of [d.y + 26, d.y + 150, d.y + 408]) {
        g.strokeRect(leafX + 18, py, leafW - 36, py === d.y + 408 ? 104 : 96);
      }
      for (const by of [d.y + 132, d.y + 392]) { // iron bands and studs
        rect(leafX + 4, by, leafW - 8, 13, 'rgba(28,30,40,0.9)');
        for (let i = 0; i < 5; i++) {
          circ(leafX + 18 + i * ((leafW - 36) / 4), by + 6.5, 3, 'rgba(220,230,248,0.6)');
        }
      }
      g.beginPath(); g.arc(leafX + 30, d.y + 292, 15, 0, TAU); stroke(COLORS.brass, 4.6);
      disc(leafX + 30, d.y + 274, 7);
    }
    rect(leafX, d.y, 3.4, d.h, 'rgba(255,225,170,0.28)');
  }
  if (openK < 0.55) { // locks ride the leaf, then fade with it
    g.save(); g.globalAlpha = 1 - openK / 0.55;
    drawLockPlate(GEO.lockSilver, 'silver', state.locks.silver, false, env);
    drawLockPlate(GEO.lockGold, 'gold', state.locks.gold, false, env);
    drawLockPlate(GEO.lockKeypad, 'keypad', state.locks.keypad, state.flags.powerOn, env);
    g.restore();
  }
}

function drawLighting(state) {
  glow(350, 180, 620, 'rgba(140,180,255,0.12)'); // moon wash
  glow(640, 380, 560, `rgba(255,196,110,${state.flags.powerOn ? 0.13 : 0.08})`);
  const vig = g.createRadialGradient(640, 300, 330, 640, 320, 860); // vignette
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(2,4,10,0.52)');
  rect(0, 0, VIEW.w, VIEW.roomH, vig);
}

// ---------- the whole room ----------

export function drawRoom(ctx, state, env) {
  g = ctx;
  const scene = env.scene || createSceneData(1);
  drawWallAndFloor(scene, state.flags.powerOn);
  drawRug();
  drawWindow(scene, env);
  drawBookshelf(scene);
  drawSconce(env, state.flags.powerOn);
  drawVent(state, env);
  drawClock(state, env);
  drawPainting(state, env);
  drawSafe(state, env);
  drawFuseBox(state, env);
  drawTelescope(env);
  drawPlant(state, scene, env);
  drawDesk(state, env);
  drawLamp(state, env);
  drawCandles(env);
  drawGlobe(env);
  drawDoor(state, env);
  drawLighting(state);
}
