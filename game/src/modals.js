// Overlay screens: title, help, the torn note, clock and painting close-ups,
// the safe's three dials, the door keypad and the win report.
//
// main.js hit-tests with hitModalCircle(x, y) alone, so this module keeps
// the state/ui pair from the most recent drawModal call and answers hit
// tests against the regions that frame actually painted. Regions are
// returned backdrop-first; hit testing walks them back-to-front so the
// topmost control wins. `g` holds the frame's context.

import { COLORS, FONT, VIEW, hexA, pointInRect } from './config.js';
import { ACHIEVEMENTS, countLocksOpen, formatTime } from './state.js';
import { SAFE_DIALS } from './puzzles.js';
import { drawAchIcon } from './items-art.js';
import { wrapLines } from './hud.js';

const TAU = Math.PI * 2;
let g = null;
let current = { state: null, ui: null }; // frame on screen, for hit testing

// ---------- region plumbing ----------

function region(id, action, rect, data = null, circle = null) {
  return {
    id, action, data, x: rect.x, y: rect.y, w: rect.w, h: rect.h, rect,
    cx: circle?.cx ?? rect.x + rect.w / 2,
    cy: circle?.cy ?? rect.y + rect.h / 2,
    r: circle?.r ?? null,
  };
}
// Panel rectangles per modal, shared by drawing and hit regions.
const PANELS = {
  title: { x: 336, y: 40, w: 608, h: 544 },
  help: { x: 356, y: 76, w: 568, h: 472 },
  note: { x: 412, y: 128, w: 456, h: 368 },
  clock: { x: 412, y: 84, w: 456, h: 456 },
  painting: { x: 392, y: 72, w: 496, h: 480 },
  dial: { x: 356, y: 84, w: 568, h: 456 },
  keypad: { x: 456, y: 64, w: 368, h: 496 },
  win: { x: 336, y: 40, w: 608, h: 544 },
};
function dialCentres(panel) {
  return [0, 1, 2].map((i) => ({
    cx: panel.x + panel.w / 2 + (i - 1) * 168, cy: panel.y + 216, r: 62,
  }));
}
function keypadKeys(panel) {
  return ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'DEL'].map((label, i) => ({
    label,
    rect: {
      x: panel.x + 56 + (i % 3) * 92,
      y: panel.y + 168 + Math.floor(i / 3) * 62,
      w: 80, h: 52,
    },
  }));
}

export function getModalRegions(state, ui) {
  const modal = ui?.modal;
  if (!modal || !PANELS[modal]) return [];
  const p = PANELS[modal];
  const regions = [region('m:backdrop', 'backdrop', { x: 0, y: 0, w: VIEW.w, h: VIEW.h })];
  if (modal === 'title') {
    regions.push(region('m:start', 'start', { x: p.x + 164, y: p.y + 282, w: 280, h: 58 }));
    regions.push(region('m:help', 'help', { x: p.x + 204, y: p.y + 352, w: 200, h: 44 }));
  } else if (modal === 'win') {
    regions.push(region('m:again', 'again', { x: p.x + 84, y: p.y + 452, w: 210, h: 58 }));
    regions.push(region('m:menu', 'menu', { x: p.x + 314, y: p.y + 452, w: 210, h: 58 }));
  } else if (modal === 'dial') {
    dialCentres(p).forEach((c, i) => {
      regions.push(region(`m:dialArea:${i}`, 'dialArea',
        { x: c.cx - c.r, y: c.cy - c.r, w: c.r * 2, h: c.r * 2 }, { dial: i }, c));
      regions.push(region(`m:dialPlus:${i}`, 'dialStep',
        { x: c.cx - 30, y: c.cy - c.r - 52, w: 60, h: 42 }, { dial: i, delta: 1 }));
      regions.push(region(`m:dialMinus:${i}`, 'dialStep',
        { x: c.cx - 30, y: c.cy + c.r + 12, w: 60, h: 42 }, { dial: i, delta: -1 }));
    });
    regions.push(region('m:safeOpen', 'safeOpen', { x: p.x + 174, y: p.y + 366, w: 220, h: 56 }));
  } else if (modal === 'keypad') {
    for (const key of keypadKeys(p)) {
      if (key.label === 'C') regions.push(region('m:keyClear', 'keyClear', key.rect));
      else if (key.label === 'DEL') regions.push(region('m:key:back', 'keypad', key.rect, 'back'));
      else regions.push(region(`m:key:${key.label}`, 'keypad', key.rect, key.label));
    }
    regions.push(region('m:key:enter', 'keypad',
      { x: p.x + 56, y: p.y + 416, w: 256, h: 52 }, 'enter'));
  }
  if (!['title', 'win'].includes(modal)) { // close cross, top-right
    regions.push(region('m:close', 'close',
      { x: p.x + p.w - 52, y: p.y + 12, w: 40, h: 40 },
      null, { cx: p.x + p.w - 32, cy: p.y + 32, r: 21 }));
  }
  return regions;
}

export function hitModal(x, y, state = current.state, ui = current.ui) {
  const regions = getModalRegions(state, ui);
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i];
    if (r.r != null) {
      const dx = x - r.cx; const dy = y - r.cy;
      if (dx * dx + dy * dy <= r.r * r.r) return r;
    } else if (pointInRect(x, y, r.rect)) return r;
  }
  return null;
}
export function hitModalCircle(x, y, state = current.state, ui = current.ui) {
  return hitModal(x, y, state, ui);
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
function text(str, x, y, font, style, align = 'center') {
  g.font = font; g.fillStyle = style; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(str, x, y);
}
function backdrop(strong = 0.62) {
  g.fillStyle = `rgba(4,6,13,${strong})`;
  g.fillRect(0, 0, VIEW.w, VIEW.h);
}
function panelBox(p, shake = 0, t = 0) {
  const dx = shake > 0 ? Math.sin(t * 55) * 9 * shake : 0;
  g.save(); g.translate(dx, 0);
  g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 34; g.shadowOffsetY = 14;
  rr(p.x, p.y, p.w, p.h, 20);
  fill(lg(p.x, p.y, p.x, p.y + p.h, [[0, 'rgba(30,38,62,0.97)'], [1, 'rgba(14,18,34,0.97)']]));
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  rr(p.x, p.y, p.w, p.h, 20); stroke(COLORS.brass, 2.4);
  rr(p.x + 7, p.y + 7, p.w - 14, p.h - 14, 15); stroke('rgba(232,184,90,0.28)', 1.2);
  g.restore();
  return dx;
}
function heading(str, cx, y, size = 34) {
  g.save();
  g.shadowColor = 'rgba(232,184,90,0.45)'; g.shadowBlur = 16;
  text(str, cx, y, `bold ${size}px ${FONT.serif}`, COLORS.brassBright);
  g.restore();
}
function bodyText(str, cx, y, { size = 18, color = COLORS.parchment, width = 480, lineH = 26 } = {}) {
  g.font = `${size}px ${FONT.sans}`;
  wrapLines(g, str, width).forEach((line, i) => {
    text(line, cx, y + i * lineH, `${size}px ${FONT.sans}`, color);
  });
}
function button(rect, label, { hover = false, primary = false, danger = false, size = 21 } = {}) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  rr(rect.x, rect.y + (hover ? -2 : 0), rect.w, rect.h, 14);
  fill(lg(rect.x, rect.y, rect.x, rect.y + rect.h, danger
    ? [[0, '#a52a30'], [1, '#5f141a']]
    : primary ? [[0, '#e8b85a'], [0.55, '#c9962e'], [1, '#8a6424']]
      : [[0, '#333f59'], [1, '#1d2640']]));
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  rr(rect.x, rect.y + (hover ? -2 : 0), rect.w, rect.h, 14);
  stroke(hover ? COLORS.brassBright : primary ? '#ffe9b0' : 'rgba(232,184,90,0.6)', hover ? 3 : 2);
  text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + (hover ? -2 : 0) + 1,
    `bold ${size}px ${FONT.sans}`, primary ? '#2a1c08' : COLORS.parchment);
  g.restore();
}
function closeCross(p, hover) {
  const cx = p.x + p.w - 32; const cy = p.y + 32;
  g.beginPath(); g.arc(cx, cy, 20, 0, TAU);
  fill(hover ? '#a52a30' : 'rgba(40,48,72,0.95)');
  g.beginPath(); g.arc(cx, cy, 20, 0, TAU);
  stroke(hover ? COLORS.red : 'rgba(232,184,90,0.6)', 2);
  g.strokeStyle = COLORS.parchment; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - 7, cy - 7); g.lineTo(cx + 7, cy + 7);
  g.moveTo(cx + 7, cy - 7); g.lineTo(cx - 7, cy + 7);
  g.stroke();
}
function achievementRow(ownedIds, cx, y, label) {
  text(label, cx, y, `bold 14px ${FONT.sans}`, 'rgba(203,189,156,0.9)');
  const spacing = 58;
  const x0 = cx - ((ACHIEVEMENTS.length - 1) * spacing) / 2;
  ACHIEVEMENTS.forEach((ach, i) => {
    const on = ownedIds.includes(ach.id);
    drawAchIcon(g, ach.icon, x0 + i * spacing, y + 36, 34, on);
    ach.name.split(' ').forEach((word, wi) => {
      text(word, x0 + i * spacing, y + 62 + wi * 12, `10.5px ${FONT.sans}`,
        on ? COLORS.brassBright : 'rgba(139,147,167,0.75)');
    });
  });
}

// ---------- individual screens ----------

function drawTitle(state, ui) {
  const p = PANELS.title; const cx = p.x + p.w / 2;
  backdrop(0.44); panelBox(p);
  text('1 ROOM · 3 LOCKS · 6 TOOLS · A CLUE IN PLAIN SIGHT', cx, p.y + 40,
    `bold 17px ${FONT.sans}`, COLORS.cyan);
  heading('LOCKED AT', cx, p.y + 88, 50);
  heading('MIDNIGHT', cx, p.y + 142, 62);
  text('— The Clockmaker\'s Study —', cx, p.y + 186,
    `italic 22px ${FONT.serif}`, COLORS.parchmentDim);
  bodyText('E. Voss\'s study, midnight. The grandfather clock stopped at 11:47, '
    + 'the wall safe is listening, and the heavy door has three locks. '
    + 'Search, collect, solve — and follow the numbered badges.',
  cx, p.y + 220, { size: 17.5, width: p.w - 96, lineH: 25 });
  const regions = getModalRegions(state, ui);
  const start = regions.find((r) => r.action === 'start');
  const help = regions.find((r) => r.action === 'help');
  button(start.rect, '▶  START ESCAPING',
    { primary: true, hover: ui.hoverRegion === start.id, size: 24 });
  button(help.rect, '?  HOW TO PLAY', { hover: ui.hoverRegion === help.id, size: 19 });
  const best = ui.savedBest ?? ui.bestTime;
  text(best ? `Best escape: ${formatTime(best)} · Enter to start`
    : 'No escapes yet — be the first. Enter to start.',
  cx, p.y + 420, `16px ${FONT.sans}`, 'rgba(244,234,210,0.85)');
  achievementRow(ui.savedAchievements || [], cx, p.y + 436, 'ACHIEVEMENTS');
}

function drawHelp(state, ui) {
  const p = PANELS.help; const cx = p.x + p.w / 2;
  backdrop(); panelBox(p);
  heading('HOW TO PLAY', cx, p.y + 46, 34);
  const rows = [
    ['①–⑧ badges', 'Gold = current target, green = done, grey = later. The dashed arrow links the checklist to the badge.'],
    ['Satchel', 'Click an item (or press 1–8) to select it — its chip shows the badge it belongs to. Then click that badge.'],
    ['Codes', 'Every code is in plain sight: the stopped clock, the torn note, the portrait under UV.'],
    ['H / HINT', 'Tiered hints: nudge → guide → answer. Each press counts.'],
    ['Tab · Arrows', 'Move the golden focus ring between objects; Enter or Space interacts.'],
    ['Safe dials', 'Click − / +, drag a wheel vertically, use the mouse wheel or arrow keys.'],
    ['Keypad', 'Type 0–9, Backspace deletes, C clears, Enter submits.'],
    ['R · M · Esc', 'Reset (press twice), mute, close / drop item. ? reopens this help.'],
  ];
  let y = p.y + 96;
  for (const [key, str] of rows) {
    text(key, p.x + 168, y, `bold 16.5px ${FONT.sans}`, COLORS.brassBright, 'right');
    g.font = `16.5px ${FONT.sans}`;
    const lines = wrapLines(g, str, p.w - 216);
    lines.forEach((line, i) => {
      text(line, p.x + 186, y + i * 22, `16.5px ${FONT.sans}`, COLORS.parchment, 'left');
    });
    y += Math.max(30, lines.length * 22 + 9);
  }
  closeCross(p, ui.hoverRegion === 'm:close');
}

function drawNote(state, ui) {
  const p = PANELS.note;
  backdrop();
  g.save(); // a torn scrap of parchment, slightly askew
  g.translate(p.x + p.w / 2, p.y + p.h / 2); g.rotate(-0.022);
  g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 30; g.shadowOffsetY = 14;
  const w = p.w - 56; const h = p.h - 56;
  const jag = [0, 9, 3, 12, 5, 10, 2, 8];
  g.beginPath(); g.moveTo(-w / 2, -h / 2 + jag[0]);
  for (let i = 1; i <= 7; i++) g.lineTo(-w / 2 + (w / 7) * i, -h / 2 + jag[i]);
  g.lineTo(w / 2, h / 2 - 6);
  for (let i = 6; i >= 0; i--) g.lineTo(-w / 2 + (w / 7) * i, h / 2 - jag[i]);
  g.closePath();
  fill(lg(-w / 2, -h / 2, w / 2, h / 2, [[0, '#f7ecd2'], [1, '#e0cda2']]));
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  stroke('rgba(120,90,44,0.6)', 2);
  text('T O R N   N O T E', 0, -h / 2 + 44, `bold 17px ${FONT.sans}`, '#7a1f24');
  text('“The clock remembers', 0, -52, `italic 30px ${FONT.serif}`, '#33240c');
  text('11:47', 0, 8, `bold 58px ${FONT.serif}`, '#7a1f24');
  text('The safe listens.”', 0, 66, `italic 30px ${FONT.serif}`, '#33240c');
  text('— E. V.', 0, 112, `italic 19px ${FONT.serif}`, 'rgba(90,64,24,0.85)');
  g.restore();
  closeCross(p, ui.hoverRegion === 'm:close');
}

function drawClockCloseup(state, ui) {
  const p = PANELS.clock; const cx = p.x + p.w / 2;
  backdrop(); panelBox(p);
  heading('GRANDFATHER CLOCK', cx, p.y + 44, 30);
  const cy = p.y + 196; const r = 118;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 22; g.shadowOffsetY = 8;
  g.beginPath(); g.arc(cx, cy, r + 12, 0, TAU);
  fill(lg(cx - r, cy - r, cx + r, cy + r, [[0, '#a87c2e'], [0.5, '#e8c87a'], [1, '#7a521a']]));
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.beginPath(); g.arc(cx, cy, r, 0, TAU);
  fill(lg(cx - r, cy - r, cx + r, cy + r, [[0, '#fdf6e0'], [1, '#e0cda2']]));
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); stroke('rgba(90,64,24,0.6)', 2);
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  numerals.forEach((n, i) => {
    const a = (i / 12) * TAU - Math.PI / 2;
    text(n, cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24),
      `bold 24px ${FONT.serif}`, '#3a2a12');
  });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU; const big = i % 5 === 0;
    g.strokeStyle = 'rgba(58,42,18,0.75)'; g.lineWidth = big ? 3 : 1.4;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - (big ? 12 : 8)), cy + Math.sin(a) * (r - (big ? 12 : 8)));
    g.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    g.stroke();
  }
  const hand = (angle, len, w) => {
    g.strokeStyle = '#241806'; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - Math.cos(angle) * 14, cy - Math.sin(angle) * 14);
    g.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    g.stroke();
  };
  hand(((11 + 47 / 60) / 12) * TAU - Math.PI / 2, 62, 9);
  hand((47 / 60) * TAU - Math.PI / 2, 92, 6.4);
  g.beginPath(); g.arc(cx, cy, 9, 0, TAU); fill(COLORS.brass);
  text('E. Voss · fecit', cx, cy + 46, `italic 19px ${FONT.serif}`, '#6b4c1e');
  g.restore();
  bodyText(state.flags.clockWound
    ? 'The pendulum swings again and the base drawer gave up its fuse — but the hands still rest at 11:47. The safe is listening.'
    : 'Stopped at 11:47. Through the glass you can see a gear missing from the movement. Something round and brass would fit…',
  cx, p.y + 352, { size: 18.5, width: p.w - 84, lineH: 27 });
  g.save();
  g.shadowColor = hexA(COLORS.cyan, 0.6); g.shadowBlur = 14;
  text('11 : 47', cx, p.y + 424, `bold 30px ${FONT.mono}`, COLORS.cyan);
  g.restore();
  closeCross(p, ui.hoverRegion === 'm:close');
}

function drawPaintingCloseup(state, ui, t) {
  const p = PANELS.painting; const cx = p.x + p.w / 2;
  backdrop(0.7); panelBox(p);
  heading('PORTRAIT OF E. VOSS', cx, p.y + 42, 29);
  const c = { x: p.x + 58, y: p.y + 76, w: p.w - 116, h: 292 };
  rr(c.x, c.y, c.w, c.h, 8); // canvas washed violet by the torch
  fill(lg(c.x, c.y, c.x + c.w, c.y + c.h, [[0, '#4a3560'], [1, '#241733']]));
  rr(c.x, c.y, c.w, c.h, 8); stroke(COLORS.violet, 2.4);
  g.save(); rr(c.x, c.y, c.w, c.h, 8); g.clip();
  g.beginPath(); g.ellipse(cx, c.y + 118, 52, 66, 0, 0, TAU);
  fill('rgba(216,200,255,0.24)'); // the sitter, ghosted under UV
  g.beginPath();
  g.moveTo(cx - 104, c.y + c.h);
  g.quadraticCurveTo(cx - 92, c.y + 208, cx - 40, c.y + 192);
  g.lineTo(cx + 40, c.y + 192);
  g.quadraticCurveTo(cx + 92, c.y + 208, cx + 104, c.y + c.h);
  g.closePath(); fill('rgba(216,200,255,0.24)');
  for (const dx of [-20, 20]) {
    g.beginPath(); g.ellipse(cx + dx, c.y + 112, 6.4, 4.2, 0, 0, TAU);
    fill('rgba(20,10,34,0.85)');
  }
  if (state.flags.uvRevealed) {
    g.globalCompositeOperation = 'lighter';
    g.font = `bold 96px ${FONT.mono}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = COLORS.violet; g.shadowBlur = 38;
    g.fillStyle = `rgba(216,190,255,${0.9 + Math.sin(t * 2.6) * 0.1})`;
    g.fillText('7 2 9 1', cx, c.y + c.h - 62);
    g.shadowBlur = 14; g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillText('7 2 9 1', cx, c.y + c.h - 62);
  }
  g.restore();
  bodyText(state.flags.uvRevealed
    ? 'Hidden ink, invisible in ordinary light: 7 2 9 1. Four digits — exactly what a keypad wants.'
    : 'Ordinary light shows only varnish and disapproval. A different kind of light might make it confess.',
  cx, p.y + 404, { size: 18.5, width: p.w - 88, lineH: 27 });
  closeCross(p, ui.hoverRegion === 'm:close');
}

function drawDial(state, ui, t) {
  const p = PANELS.dial;
  backdrop();
  const dx = panelBox(p, ui.dial.shake, t);
  const cx = p.x + p.w / 2 + dx;
  heading('WALL SAFE', cx, p.y + 44, 34);
  bodyText('The safe listens for a time. Hour, then minutes.', cx, p.y + 80,
    { size: 17.5, color: COLORS.parchmentDim });
  const centres = dialCentres(p);
  centres.forEach((c, i) => {
    const value = ui.dial.values[i];
    const active = ui.dial.active === i;
    const x = c.cx + dx;
    button({ x: x - 30, y: c.cy - c.r - 52, w: 60, h: 42 }, '+',
      { hover: ui.hoverRegion === `m:dialPlus:${i}`, size: 26 });
    button({ x: x - 30, y: c.cy + c.r + 12, w: 60, h: 42 }, '−',
      { hover: ui.hoverRegion === `m:dialMinus:${i}`, size: 26 });
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 16; g.shadowOffsetY = 7;
    g.beginPath(); g.arc(x, c.cy, c.r, 0, TAU);
    fill(lg(x - c.r, c.cy - c.r, x + c.r, c.cy + c.r,
      [[0, '#f0d18a'], [0.5, '#b98a3e'], [1, '#6b4c1e']]));
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.beginPath(); g.arc(x, c.cy, c.r, 0, TAU);
    stroke(active ? COLORS.brassBright : 'rgba(58,38,10,0.85)', active ? 4 : 2.4);
    if (active) {
      g.beginPath(); g.arc(x, c.cy, c.r + 8, 0, TAU);
      stroke(hexA(COLORS.brassBright, 0.4 + Math.sin(t * 4) * 0.2), 2.4);
    }
    g.beginPath(); g.arc(x, c.cy, c.r - 13, 0, TAU);
    fill(lg(x - c.r, c.cy - c.r, x + c.r, c.cy + c.r, [[0, '#2c3550'], [1, '#141b30']]));
    const max = SAFE_DIALS[i].max; // tick ring; top marker is the reading point
    for (let v = 0; v <= max; v++) {
      const a = ((v - value) / (max + 1)) * TAU - Math.PI / 2;
      g.strokeStyle = v === value ? COLORS.brassBright : 'rgba(203,189,156,0.55)';
      g.lineWidth = v === value ? 3.4 : 2;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * (c.r - 24), c.cy + Math.sin(a) * (c.r - 24));
      g.lineTo(x + Math.cos(a) * (c.r - 15), c.cy + Math.sin(a) * (c.r - 15));
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x - 7, c.cy - c.r - 2); g.lineTo(x + 7, c.cy - c.r - 2);
    g.lineTo(x, c.cy - c.r + 10); g.closePath(); fill(COLORS.red);
    g.shadowColor = hexA(COLORS.brass, 0.55); g.shadowBlur = 12;
    text(String(value), x, c.cy + 2, `bold 52px ${FONT.mono}`, COLORS.brassBright);
    g.shadowBlur = 0;
    text(SAFE_DIALS[i].label, x, c.cy + c.r + 66, `bold 15px ${FONT.sans}`,
      active ? COLORS.brassBright : COLORS.parchmentDim);
    g.restore();
  });
  text(':', (centres[0].cx + centres[1].cx) / 2 + dx, centres[0].cy,
    `bold 44px ${FONT.mono}`, 'rgba(244,234,210,0.75)');
  text('·', (centres[1].cx + centres[2].cx) / 2 + dx, centres[0].cy,
    `bold 44px ${FONT.mono}`, 'rgba(244,234,210,0.75)');
  const open = getModalRegions(state, ui).find((r) => r.action === 'safeOpen');
  button({ ...open.rect, x: open.rect.x + dx }, 'OPEN SAFE',
    { primary: true, hover: ui.hoverRegion === open.id, size: 23 });
  bodyText(ui.dial.msg || 'Drag a wheel, scroll, or use ↑ ↓ · ← → switch wheel · Enter opens',
    cx, p.y + p.h - 24, {
      size: ui.dial.msg ? 16.5 : 15, width: p.w - 80,
      color: ui.dial.msg
        ? (ui.dial.msgTone === 'bad' ? '#ffb3ab' : COLORS.parchment)
        : 'rgba(203,189,156,0.75)',
    });
  closeCross({ ...p, x: p.x + dx }, ui.hoverRegion === 'm:close');
}

function drawKeypad(state, ui, t) {
  const p = PANELS.keypad;
  backdrop();
  const dx = panelBox(p, ui.keypad.shake, t);
  const cx = p.x + p.w / 2 + dx;
  heading('KEYPAD LOCK', cx, p.y + 42, 31);
  text(`Locks open: ${countLocksOpen(state)}/3`, cx, p.y + 74,
    `bold 15px ${FONT.sans}`, COLORS.parchmentDim);
  const input = ui.keypad.input || '';
  for (let i = 0; i < 4; i++) { // four digit boxes
    const bx = p.x + 56 + i * 68 + dx; const by = p.y + 94;
    const filled = i < input.length; const next = i === input.length;
    rr(bx, by, 56, 58, 10);
    fill(filled ? 'rgba(20,60,44,0.9)' : 'rgba(13,17,30,0.9)');
    rr(bx, by, 56, 58, 10);
    stroke(filled ? COLORS.green
      : next ? hexA(COLORS.cyan, 0.65 + Math.sin(t * 4) * 0.35)
        : 'rgba(139,147,167,0.5)', filled || next ? 2.8 : 1.8);
    text(filled ? input[i] : '–', bx + 28, by + 31, `bold 36px ${FONT.mono}`,
      filled ? '#8ff0b0' : 'rgba(139,147,167,0.6)');
  }
  for (const key of keypadKeys(p)) {
    const id = key.label === 'C' ? 'm:keyClear'
      : key.label === 'DEL' ? 'm:key:back' : `m:key:${key.label}`;
    button({ ...key.rect, x: key.rect.x + dx }, key.label,
      { hover: ui.hoverRegion === id, danger: key.label === 'C', size: key.label.length > 1 ? 18 : 25 });
  }
  const enter = getModalRegions(state, ui).find((r) => r.id === 'm:key:enter');
  button({ ...enter.rect, x: enter.rect.x + dx }, '✓ ENTER',
    { primary: true, hover: ui.hoverRegion === enter.id, size: 23 });
  if (ui.keypad.msg) {
    bodyText(ui.keypad.msg, cx, p.y + p.h - 18, {
      size: 15.5, width: p.w - 48,
      color: ui.keypad.msgTone === 'bad' ? '#ffb3ab' : COLORS.parchment,
    });
  }
  closeCross({ ...p, x: p.x + dx }, ui.hoverRegion === 'm:close');
}

function drawWin(state, ui) {
  const p = PANELS.win; const cx = p.x + p.w / 2;
  backdrop(0.38); panelBox(p);
  heading('YOU ESCAPED!', cx, p.y + 52, 46);
  bodyText('Three locks yield, dawn spills in, and the study keeps its secrets.',
    cx, p.y + 92, { size: 17.5, color: COLORS.parchmentDim, width: p.w - 100 });
  if (ui.newBest) {
    g.save();
    g.shadowColor = hexA(COLORS.green, 0.6); g.shadowBlur = 12;
    text('★ NEW BEST TIME ★', cx, p.y + 122, `bold 18px ${FONT.sans}`, COLORS.green);
    g.restore();
  }
  const rx = p.x + 128; const ry = p.y + 216; // rank medallion
  const glowGr = g.createRadialGradient(rx, ry, 8, rx, ry, 96);
  glowGr.addColorStop(0, 'rgba(255,220,150,0.4)');
  glowGr.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = glowGr; g.fillRect(rx - 96, ry - 96, 192, 192);
  g.beginPath(); g.arc(rx, ry, 58, 0, TAU);
  fill(lg(rx - 58, ry - 58, rx + 58, ry + 58, [[0, '#fff3b8'], [0.55, '#e0aa3e'], [1, '#8a5f16']]));
  g.beginPath(); g.arc(rx, ry, 58, 0, TAU); stroke('#ffe9b0', 3);
  g.beginPath(); g.arc(rx, ry, 47, 0, TAU); stroke('rgba(90,58,16,0.55)', 2);
  text(state.rank || 'C', rx, ry + 3, `bold 62px ${FONT.serif}`, '#33240c');
  text('RANK', rx, ry + 78, `bold 14px ${FONT.sans}`, COLORS.parchmentDim);

  const stats = [
    ['Time', formatTime(state.elapsedSeconds)],
    ['Clicks', String(state.clicks)],
    ['Hints used', String(state.hintsUsed)],
    ['Safe attempts', String(state.dialAttempts)],
    ['Keypad attempts', String(state.keypadAttempts)],
    ['Best time', ui.bestTime ? formatTime(ui.bestTime) : '—'],
  ];
  let y = p.y + 156;
  for (const [label, value] of stats) {
    text(label, p.x + 248, y, `17px ${FONT.sans}`, COLORS.parchmentDim, 'left');
    text(value, p.x + p.w - 64, y, `bold 19px ${FONT.mono}`, COLORS.brassBright, 'right');
    g.strokeStyle = 'rgba(232,184,90,0.18)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(p.x + 248, y + 15); g.lineTo(p.x + p.w - 64, y + 15); g.stroke();
    y += 34;
  }
  achievementRow(state.achievements, cx, p.y + 356,
    `ACHIEVEMENTS ${state.achievements.length}/8`);
  const regions = getModalRegions(state, ui);
  const again = regions.find((r) => r.action === 'again');
  const menu = regions.find((r) => r.action === 'menu');
  button(again.rect, '↻ PLAY AGAIN',
    { primary: true, hover: ui.hoverRegion === again.id, size: 21 });
  button(menu.rect, 'MAIN MENU', { hover: ui.hoverRegion === menu.id, size: 21 });
}

// ---------- entry point ----------

export function drawModal(ctx, state, ui, opts = {}) {
  g = ctx;
  current = { state, ui };
  const t = opts.t ?? ui.t ?? 0;
  switch (ui.modal) {
    case 'title': drawTitle(state, ui); break;
    case 'help': drawHelp(state, ui); break;
    case 'note': drawNote(state, ui); break;
    case 'clock': drawClockCloseup(state, ui); break;
    case 'painting': drawPaintingCloseup(state, ui, t); break;
    case 'dial': drawDial(state, ui, t); break;
    case 'keypad': drawKeypad(state, ui, t); break;
    case 'win': drawWin(state, ui); break;
    default: break;
  }
}
