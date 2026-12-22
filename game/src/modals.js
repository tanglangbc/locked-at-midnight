// Canvas-drawn modals: title, help, note, painting, clock, safe dials, keypad and win screen.

import { FONT, COLORS, clamp, hexA, easeOutCubic } from './config.js'; import { ACHIEVEMENTS, ITEM_DEFS, formatTime, computeRank, MAX_ITEMS } from './state.js';
import { SAFE_DIALS, SAFE_CODE, KEYPAD_CODE, KEYPAD_LENGTH } from './puzzles.js'; import { drawItemIcon, drawAchIcon } from './items-art.js';
import { drawClockFace, getClockAngles, drawPainting } from './room-art.js';

const TAU = Math.PI * 2; let regions = []; let uiRef = null;

export function getModalRegions() { return regions; }

export function hitModal(x, y) {
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i].rect; if (x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h) return regions[i];
  }
  return null;
}

function pointInCircle(x, y, cx, cy, r) { return Math.hypot(x - cx, y - cy) <= r; }
export function hitModalCircle(x, y) {
  for (let i = regions.length - 1; i >= 0; i--) {
    const rg = regions[i]; if (rg.circle && pointInCircle(x, y, rg.circle.cx, rg.circle.cy, rg.circle.r)) return rg;
  }
  return hitModal(x, y);
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}

function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g;
}

function rg(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (const [o, c] of stops) g.addColorStop(o, c); return g;
}

function reg(id, x, y, w, h, action, data = null, extra = null) {
  const r = { id: `m:${id}`, rect: { x, y, w, h }, action: action || id, data }; if (extra) Object.assign(r, extra); regions.push(r); return r;
}

function hovered(ui, id) { return ui && ui.hoverRegion === `m:${id}`; }

function frame(ctx, x, y, w, h, opts = {}) {
  const r = opts.r ?? 16; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [[0, '#151f38'], [0.4, '#0d1426'], [1, '#070b16']]); rr(ctx, x, y, w, h, r); ctx.fill(); ctx.restore(); ctx.save();
  const g = lg(ctx, x, y, x + w, y + h, [[0, '#7a521e'], [0.2, '#f0c56c'], [0.5, '#9a6a26'], [0.8, '#ffe2a0'], [1, '#6b4514']]);
  ctx.strokeStyle = g; ctx.lineWidth = 2.2; rr(ctx, x + 1, y + 1, w - 2, h - 2, r - 1); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; rr(ctx, x + 7, y + 7, w - 14, h - 14, Math.max(2, r - 6)); ctx.stroke();
  // Faint inner glow at the top.
  ctx.fillStyle = rg(ctx, x + w / 2, y + 30, 5, w * 0.6, [[0, 'rgba(90,130,200,0.12)'], [1, 'rgba(90,130,200,0)']]); rr(ctx, x + 2, y + 2, w - 4, h - 4, r - 2); ctx.fill();
  // Corner flourishes.
  ctx.strokeStyle = 'rgba(255,226,160,0.8)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; const c = 18;
  for (const [cx, cy, dx, dy] of [[x + 12, y + 12, 1, 1], [x + w - 12, y + 12, -1, 1], [x + 12, y + h - 12, 1, -1], [x + w - 12, y + h - 12, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
    ctx.save(); ctx.translate(cx + dx * 11, cy + dy * 11); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#ffe2a0'; ctx.fillRect(-2.4, -2.4, 4.8, 4.8); ctx.restore();
  }
  ctx.restore();
}

function ornament(ctx, cx, y, halfW, color = 'rgba(232,184,90,0.65)') {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - halfW, y); ctx.lineTo(cx - 16, y); ctx.moveTo(cx + 16, y); ctx.lineTo(cx + halfW, y); ctx.stroke(); ctx.fillStyle = color;
  ctx.save(); ctx.translate(cx, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.restore();
  ctx.beginPath(); ctx.arc(cx - 14, y, 1.9, 0, TAU); ctx.arc(cx + 14, y, 1.9, 0, TAU); ctx.fill(); ctx.restore();
}

function titleText(ctx, text, cx, y, size, opt = {}) {
  ctx.save();
  ctx.font = `${opt.weight || 'bold'} ${size}px ${opt.font || FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opt.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = opt.spacing; const g = ctx.createLinearGradient(0, y - size * 0.6, 0, y + size * 0.6);
  g.addColorStop(0, opt.top || '#fff3cf'); g.addColorStop(0.48, opt.mid || '#f2c568'); g.addColorStop(1, opt.bot || '#a8712a');
  if (opt.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2; }
  ctx.fillStyle = g; ctx.fillText(text, cx + (opt.spacing ? Number(opt.spacing.replace('px', '')) / 2 : 0), y); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
}

function button(ctx, ui, id, x, y, w, h, label, kind = 'primary', opts = {}) {
  const hov = hovered(ui, id) || (ui.focusRegion === `m:${id}`); const dis = !!opts.disabled; ctx.save();
  if (!dis) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 2, y + 3, w, h, opts.r ?? 10); ctx.fill(); }
  let fill, border, txt, glow = 0; if (kind === 'primary') {
    fill = dis ? '#4a4a48' : hov ? lg(ctx, 0, y, 0, y + h, [[0, '#fff2c4'], [0.45, '#f0bf5e'], [1, '#b17a2c']]) : lg(ctx, 0, y, 0, y + h, [[0, '#f6d688'], [0.45, '#dca548'], [1, '#99641f']]);
    border = hov ? '#fff6dc' : '#ffe9b8'; txt = dis ? '#9a958a' : '#241406'; if (hov) glow = 16;
  } else if (kind === 'danger') {
    fill = hov ? lg(ctx, 0, y, 0, y + h, [[0, '#e0605a'], [1, '#8f2a2e']]) : lg(ctx, 0, y, 0, y + h, [[0, '#a63c3c'], [1, '#641c22']]); border = hov ? '#ffb0a8' : '#d87a72'; txt = '#fff0e8';
  } else {
    fill = hov ? lg(ctx, 0, y, 0, y + h, [[0, 'rgba(70,88,128,0.95)'], [1, 'rgba(30,40,68,0.96)']]) : lg(ctx, 0, y, 0, y + h, [[0, 'rgba(42,54,86,0.95)'], [1, 'rgba(20,27,48,0.96)']]);
    border = hov ? 'rgba(255,228,160,0.95)' : 'rgba(232,184,90,0.5)'; txt = hov ? '#fff4d8' : '#e6d9bd';
  }
  if (glow) { ctx.shadowColor = 'rgba(255,200,100,0.6)'; ctx.shadowBlur = glow; }
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, opts.r ?? 10); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = border; ctx.lineWidth = 1.5; rr(ctx, x + 0.8, y + 0.8, w - 1.6, h - 1.6, (opts.r ?? 10) - 0.8); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, x + 7, y + 2, w - 14, 2, 1); ctx.fill();
  ctx.fillStyle = txt; ctx.font = `bold ${opts.fontSize || 13}px ${opts.font || FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = opts.spacing ?? '1.2px'; ctx.fillText(label, x + w / 2 + 1, y + h / 2 + 1); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.restore();
  if (!dis) reg(id, x, y, w, h, opts.action || id, opts.data);
}

function backdrop(ctx, ui, strength = 0.62, tint = '4,6,14') {
  ctx.save();
  ctx.fillStyle = `rgba(${tint},${strength})`; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = rg(ctx, 640, 330, 180, 820, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0.15)'], [1, `rgba(0,0,0,${strength * 0.6})`]]); ctx.fillRect(0, 0, 1280, 720); ctx.restore();
  reg('backdrop', 0, 0, 1280, 720, 'backdrop');
}

function closeButton(ctx, ui, x, y, w = 150, h = 38, label = 'CLOSE') {
  button(ctx, ui, 'close', x, y, w, h, label, 'secondary', { fontSize: 11.5, action: 'close' });
}

// ---------- Title / start overlay ----------
function drawTitle(ctx, state, ui) {
  backdrop(ctx, ui, 0.46); const x = 322, y = 24, w = 636, h = 580; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); const cx = x + w / 2;
  // Crest: little clock with gear.
  ctx.save();
  ctx.translate(cx, y + 36); ctx.fillStyle = '#e0ad52'; ctx.beginPath();
  for (let i = 0; i < 24; i++) { const rr2 = i % 2 ? 11.5 : 15.5, a = (i / 24) * TAU; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  ctx.closePath(); ctx.fill(); ctx.fillStyle = '#151f38'; ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -6); ctx.moveTo(0, 0); ctx.lineTo(4.6, 2.4); ctx.stroke(); ctx.restore();
  titleText(ctx, 'LOCKED AT', cx, y + 70, 25, { spacing: '6px', top: '#f8e6bb', mid: '#dcb26a', bot: '#9a6a2a', font: FONT.serif }); titleText(ctx, 'MIDNIGHT', cx, y + 122, 68, { spacing: '3px' });
  ctx.save();
  ctx.font = `italic 500 20px ${FONT.serif}`; ctx.fillStyle = '#eadfc8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
  ctx.fillText('The Clockmaker’s Study', cx, y + 166); ctx.restore(); ornament(ctx, cx, y + 188, 210);
  ctx.fillStyle = '#9fe6e0'; ctx.font = `600 13px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0.5px';
  ctx.fillText('1 room · 3 locks · 6 tools · a clue in plain sight', cx, y + 205); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // How to play.
  const bx = x + 38, by = y + 222, bw = w - 76, bh = 106; ctx.fillStyle = 'rgba(8,12,24,0.62)'; rr(ctx, bx, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; rr(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 9.5); ctx.stroke();
  ctx.fillStyle = COLORS.gold; ctx.font = `bold 11px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
  ctx.fillText('HOW TO PLAY', bx + 16, by + 16); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; const tips = [
    'Follow the numbered badges — gold is your current target.',
    'Select a tool, then follow its arrow to the matching badge.',
    'Every answer hides in plain sight — the clock knows one.',
    'Open all three locks on the door: silver, gold, keypad.',
  ]; tips.forEach((t, i) => {
    const ty = by + 34 + i * 17.5; ctx.fillStyle = 'rgba(232,184,90,0.9)'; ctx.font = `bold 11.5px ${FONT.mono}`; ctx.textAlign = 'left'; ctx.fillText(String(i + 1), bx + 18, ty);
    ctx.fillStyle = '#d9d0be'; ctx.font = `500 10.6px ${FONT.sans}`; ctx.fillText(t, bx + 34, ty + 0.5);
  });

  // Achievements preview.
  const saved = ui.savedAchievements || []; ctx.fillStyle = COLORS.gold; ctx.font = `bold 11px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px'; ctx.fillText('ACHIEVEMENTS', bx, y + 345); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = COLORS.muted; ctx.font = `600 10.5px ${FONT.mono}`; ctx.textAlign = 'right';
  ctx.fillText(`${ACHIEVEMENTS.filter((a) => saved.includes(a.id)).length}/${ACHIEVEMENTS.length}`, bx + bw, y + 345); const chipW = 144, chipH = 40, gap = 5; const gridX = cx - (chipW * 4 + gap * 3) / 2;
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 4, row = Math.floor(i / 4); const ax = gridX + col * (chipW + gap), ay = y + 356 + row * (chipH + 6); const on = saved.includes(a.id);
    ctx.fillStyle = on ? 'rgba(74,56,26,0.75)' : 'rgba(14,20,36,0.72)'; rr(ctx, ax, ay, chipW, chipH, 7); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,214,130,0.8)' : 'rgba(120,134,160,0.28)'; ctx.lineWidth = 1; rr(ctx, ax + 0.5, ay + 0.5, chipW - 1, chipH - 1, 6.5); ctx.stroke();
    ctx.fillStyle = on ? 'rgba(255,214,130,0.14)' : 'rgba(90,100,125,0.12)'; ctx.beginPath(); ctx.arc(ax + 19, ay + chipH / 2, 13, 0, TAU); ctx.fill();
    drawAchIcon(ctx, a.icon, ax + 19, ay + chipH / 2, 17, on); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = on ? '#ffe8b8' : '#8d95a3'; ctx.font = `bold 8.4px ${FONT.sans}`;
    ctx.fillText(fit(ctx, a.name, chipW - 40), ax + 37, ay + 14.5); ctx.fillStyle = on ? 'rgba(232,200,150,0.8)' : 'rgba(120,130,148,0.75)'; ctx.font = `500 6.9px ${FONT.sans}`;
    ctx.fillText(fit(ctx, a.desc, chipW - 40), ax + 37, ay + 26.5);
  });

  // Best escape record.
  const best = ui.savedBest; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = best ? '#ffe2a0' : COLORS.muted; ctx.font = `600 12.5px ${FONT.sans}`;
  ctx.fillText(best ? `BEST ESCAPE  ·  ${formatTime(best)}` : 'NO ESCAPES RECORDED YET — BE THE FIRST', cx, y + 452); if (best) {
    ctx.strokeStyle = 'rgba(232,184,90,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - 130, y + 452); ctx.lineTo(cx - 98, y + 452); ctx.moveTo(cx + 98, y + 452); ctx.lineTo(cx + 130, y + 452); ctx.stroke();
  }

  // Start button.
  button(ctx, ui, 'start', cx - 154, y + 470, 308, 52, 'BEGIN ESCAPE', 'primary', { fontSize: 17, spacing: '2.4px', r: 12, action: 'start' });
  ctx.fillStyle = COLORS.muted; ctx.font = `500 11px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Press Enter to begin  ·  H hints  ·  M sound  ·  ? help', cx, y + 540);
  // Small help link.
  const hx = x + w - 40, hy = y + 36; const hh = hovered(ui, 'titleHelp'); ctx.fillStyle = hh ? 'rgba(232,184,90,0.9)' : 'rgba(42,54,86,0.9)'; ctx.beginPath(); ctx.arc(hx, hy, 13, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.7)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(hx, hy, 13, 0, TAU); ctx.stroke();
  ctx.fillStyle = hh ? '#1a1208' : '#ffe2a0'; ctx.font = `bold 13px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', hx, hy + 0.8);
  regions.push({ id: 'm:titleHelp', rect: { x: hx - 14, y: hy - 14, w: 28, h: 28 }, action: 'help', data: null });
}

function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text; let s = text; while (s.length > 2 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s.trimEnd() + '…';
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/), out = []; let cur = ''; for (const w of words) {
    const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { out.push(cur); cur = w; } else cur = test;
  }
  if (cur) out.push(cur); return out;
}

function paragraph(ctx, text, x, y, maxW, lineH, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const lines = wrap(ctx, text, maxW); lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
  return y + lines.length * lineH;
}

// ---------- Help ----------
function drawHelp(ctx, state, ui) {
  backdrop(ctx, ui, 0.68); const x = 300, y = 78, w = 680, h = 478; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); titleText(ctx, 'HOW TO PLAY', 640, y + 38, 27, { spacing: '3px' });
  ctx.fillStyle = COLORS.muted; ctx.font = `italic 500 13px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('A point-and-click escape from the Clockmaker’s Study', 640, y + 61); ornament(ctx, 640, y + 76, 230);

  const colL = x + 34, colR = x + 356, colW = 296; const head = (text, hx, hy) => {
    ctx.fillStyle = COLORS.gold; ctx.font = `bold 11px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.3px';
    ctx.fillText(text, hx, hy); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.strokeStyle = 'rgba(232,184,90,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, hy + 8.5); ctx.lineTo(hx + colW, hy + 8.5); ctx.stroke();
  }; const bullets = (arr, bx, by, lineH) => {
    ctx.font = `500 11.5px ${FONT.sans}`; arr.forEach((t, i) => {
      const rows = wrap(ctx, t, colW - 12); rows.forEach((ln, j) => {
        ctx.fillStyle = j === 0 ? '#ffe2a0' : '#d9d0be'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; if (j === 0) { ctx.beginPath(); ctx.arc(bx + 3, by + i * lineH, 2.1, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#d9d0be'; ctx.font = `500 11.5px ${FONT.sans}`; ctx.fillText(ln, bx + 12, by + i * lineH);
      });
    });
  }; let yy = y + 100; head('THE GOAL', colL, yy);
  yy = paragraph(ctx, 'You are locked in E. Voss’s study at midnight. Open all three locks on the heavy door — silver, gold and keypad — to escape.', colL, yy + 22, colW, 14, `500 10px ${FONT.sans}`, '#d9d0be') + 10;
  head('WITH THE MOUSE', colL, yy); bullets([
    'Click room objects to inspect, collect and solve.',
    'Click a satchel item (or press 1–8) to select it.',
    'With a tool selected, click its target in the room.',
    'Click the selected item again (or right-click) to drop it.',
    'Click the Torn Note in your satchel to reread it.',
  ], colL, yy + 24, 18.5); head('TIPS', colL, y + 296); bullets([
    'Every code is visible somewhere in the room.',
    'Wrong tools get witty remarks, never penalties.',
    'Each hint press gets more specific.',
    'Hover any hotspot for its name and a golden ring.',
  ], colL, y + 320, 18.5);

  head('KEYBOARD', colR, y + 100); const keys = [
    ['H', 'Tiered hint (counts as a hint)'],
    ['R', 'Reset room (press twice to confirm)'],
    ['M', 'Mute / unmute sound'],
    ['TAB', 'Cycle hotspot focus; arrows move too'],
    ['ENTER', 'Interact with the focused hotspot'],
    ['ESC', 'Close a modal or cancel reset'],
    ['1–8', 'Select an inventory item'],
    ['0–9', 'Type digits on the keypad modal'],
  ]; keys.forEach(([k, d], i) => {
    const ky = y + 124 + i * 19; ctx.font = `bold 9.5px ${FONT.sans}`; const kw = Math.max(30, ctx.measureText(k).width + 12);
    ctx.fillStyle = 'rgba(58,68,96,0.9)'; rr(ctx, colR, ky - 8, kw, 16, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(232,184,90,0.55)'; ctx.lineWidth = 1; rr(ctx, colR + 0.5, ky - 7.5, kw - 1, 15, 3.5); ctx.stroke();
    ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k, colR + kw / 2, ky + 0.6);
    ctx.fillStyle = '#d9d0be'; ctx.font = `500 11.5px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.fillText(d, colR + kw + 9, ky + 0.6);
  }); head('RANKS', colR, y + 300);
  const ranks = [['S', 'No hints and under 3:00', '#ffe2a0'], ['A', 'At most 1 hint, under 5:00', '#8ceaff'], ['B', 'At most 4 hints, under 8:00', '#d7e1ee'], ['C', 'You escaped — that is what counts', '#e0a070']];
  ranks.forEach(([r, d, col], i) => {
    const ry = y + 323 + i * 17.5; ctx.fillStyle = col; ctx.font = `bold 13.5px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(r, colR + 8, ry);
    ctx.fillStyle = '#d9d0be'; ctx.font = `500 11.5px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.fillText(d, colR + 24, ry + 0.5);
  }); ctx.fillStyle = 'rgba(185,174,152,0.8)'; ctx.font = `italic 500 11px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.fillText('Best time and achievements are saved in this browser.', colR, y + 402);
  button(ctx, ui, 'close', 640 - 88, y + 420, 176, 40, 'GOT IT', 'primary', { fontSize: 12.5, action: 'close' });
}

// ---------- Torn note close-up ----------
function drawNote(ctx, state, ui) {
  backdrop(ctx, ui, 0.66); const x = 350, y = 92, w = 580, h = 496; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); titleText(ctx, 'TORN NOTE', 640, y + 36, 26, { spacing: '3px' });
  ornament(ctx, 640, y + 60, 190);

  ctx.save();
  ctx.translate(640, 322); ctx.rotate(-0.022); ctx.translate(-640, -322);
  // Paper shadow and sheet with torn edges.
  const paper = (ox, oy) => {
    ctx.beginPath(); ctx.moveTo(404 + ox, 178 + oy); ctx.lineTo(868 + ox, 172 + oy); ctx.lineTo(864 + ox, 204 + oy); ctx.lineTo(874 + ox, 222 + oy); ctx.lineTo(866 + ox, 248 + oy);
    ctx.lineTo(876 + ox, 272 + oy); ctx.lineTo(866 + ox, 298 + oy); ctx.lineTo(874 + ox, 330 + oy); ctx.lineTo(862 + ox, 356 + oy); ctx.lineTo(868 + ox, 386 + oy); ctx.lineTo(854 + ox, 414 + oy);
    ctx.lineTo(860 + ox, 442 + oy); ctx.lineTo(844 + ox, 466 + oy); ctx.lineTo(812 + ox, 462 + oy); ctx.lineTo(786 + ox, 476 + oy); ctx.lineTo(752 + ox, 468 + oy);
    ctx.lineTo(718 + ox, 480 + oy); ctx.lineTo(684 + ox, 470 + oy); ctx.lineTo(646 + ox, 482 + oy); ctx.lineTo(612 + ox, 472 + oy); ctx.lineTo(576 + ox, 480 + oy); ctx.lineTo(542 + ox, 468 + oy);
    ctx.lineTo(506 + ox, 474 + oy); ctx.lineTo(470 + ox, 462 + oy); ctx.lineTo(432 + ox, 468 + oy); ctx.lineTo(402 + ox, 458 + oy); ctx.lineTo(410 + ox, 424 + oy); ctx.lineTo(398 + ox, 394 + oy);
    ctx.lineTo(408 + ox, 362 + oy); ctx.lineTo(396 + ox, 330 + oy); ctx.lineTo(406 + ox, 298 + oy); ctx.lineTo(396 + ox, 264 + oy); ctx.lineTo(406 + ox, 230 + oy); ctx.lineTo(400 + ox, 200 + oy);
    ctx.closePath();
  }; ctx.fillStyle = 'rgba(0,0,0,0.45)'; paper(5, 7); ctx.fill();
  paper(0, 0); ctx.fillStyle = lg(ctx, 400, 170, 870, 480, [[0, '#fff6dd'], [0.45, '#f0e0b9'], [0.8, '#dcc594'], [1, '#c2a570']]); ctx.fill();
  ctx.strokeStyle = 'rgba(112,78,36,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Paper fibres, stains and a fold.
  ctx.save(); paper(0, 0); ctx.clip();
  ctx.fillStyle = rg(ctx, 860, 460, 10, 130, [[0, 'rgba(120,82,36,0.28)'], [1, 'rgba(120,82,36,0)']]); ctx.fillRect(380, 160, 520, 340);
  ctx.fillStyle = rg(ctx, 420, 190, 4, 90, [[0, 'rgba(120,82,36,0.18)'], [1, 'rgba(120,82,36,0)']]); ctx.fillRect(380, 160, 520, 340); ctx.strokeStyle = 'rgba(120,86,42,0.16)'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(430, 200 + i * 42); ctx.bezierCurveTo(560, 196 + i * 44, 700, 206 + i * 42, 850, 198 + i * 44); ctx.stroke(); }
  ctx.fillStyle = 'rgba(70,46,22,0.1)'; ctx.fillRect(644, 170, 3, 320); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(647, 170, 2, 320); ctx.restore();
  // Header and ink.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(96,62,30,0.75)'; ctx.font = `bold 11.5px ${FONT.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.fillText('FROM THE DESK OF E. VOSS · 1847', 636, 208); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(96,62,30,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(470, 222); ctx.lineTo(804, 222); ctx.stroke();
  // Little clock doodle with 11:47.
  ctx.save(); ctx.translate(462, 270);
  ctx.strokeStyle = 'rgba(62,38,20,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ctx.beginPath(); ctx.moveTo(Math.sin(a) * 14.5, -Math.cos(a) * 14.5); ctx.lineTo(Math.sin(a) * 17, -Math.cos(a) * 17); ctx.stroke(); }
  ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin((11 * 60 + 47) / 720 * TAU) * 8.5, -Math.cos((11 * 60 + 47) / 720 * TAU) * 8.5); ctx.stroke();
  ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(47 / 60 * TAU) * 13, -Math.cos(47 / 60 * TAU) * 13); ctx.stroke();
  ctx.fillStyle = 'rgba(62,38,20,0.85)'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill(); ctx.restore();
  // The two-line clue, written large.
  ctx.fillStyle = '#2c1a10'; ctx.font = `italic 600 27px ${FONT.serif}`; ctx.fillText('“The clock remembers 11:47.', 664, 268); ctx.fillText('The safe listens.”', 664, 312);
  ctx.strokeStyle = 'rgba(140,36,40,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(498, 330); ctx.quadraticCurveTo(690, 322, 868, 330); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(600, 338); ctx.quadraticCurveTo(720, 334, 820, 338); ctx.stroke();
  // Signature.
  ctx.fillStyle = 'rgba(62,38,20,0.85)'; ctx.font = `italic 500 17px ${FONT.serif}`; ctx.textAlign = 'right'; ctx.fillText('— E. Voss, Clockmaker', 838, 396);
  ctx.fillStyle = 'rgba(96,62,30,0.6)'; ctx.font = `500 11.5px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.fillText('P.S. The plant has been acting suspiciously.', 450, 432);
  ctx.fillStyle = 'rgba(140,36,40,0.55)'; ctx.beginPath(); ctx.arc(804, 438, 13, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,220,190,0.35)'; ctx.beginPath(); ctx.arc(800, 434, 4, 0, TAU); ctx.fill();
  ctx.restore(); button(ctx, ui, 'close', 640 - 82, y + 426, 164, 40, 'FOLD IT AWAY', 'primary', { fontSize: 11.5, action: 'close' });
}

// ---------- Painting close-up ----------
function drawPaintingModal(ctx, state, ui, t) {
  backdrop(ctx, ui, 0.7); const x = 244, y = 38, w = 792, h = 628; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); titleText(ctx, 'THE CLOCKMAKER', 640, y + 36, 27, { spacing: '3px' });
  ctx.fillStyle = COLORS.muted; ctx.font = `italic 500 13px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Oil on canvas · E. Voss, Est. 1847', 640, y + 60);
  ornament(ctx, 640, y + 74, 230);
  // Reuse the room painting, enlarged.
  const s = 1.68; ctx.save(); ctx.translate(640 - 818 * s, 334 - 174 * s); ctx.scale(s, s); drawPainting(ctx, state, t); ctx.restore();
  // Thin inner vignette to seat the enlarged frame on the card.
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5; rr(ctx, 640 - 238, 132, 476, 412, 8); ctx.stroke(); const uv = state.flags.uvRevealed; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = uv ? '#8ceaff' : '#cfc5b2'; ctx.font = `${uv ? 'bold' : '500 italic'} ${uv ? 12.5 : 11}px ${FONT.sans}`;
  ctx.fillText(uv ? 'UV BEAM ACTIVE  ·  HIDDEN DIGITS REVEALED:  7  2  9  1' : 'Ordinary light shows only oil, impasto and a very stern beard.', 640, y + 540);
  if (uv) { ctx.strokeStyle = 'rgba(127,231,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(500, y + 552); ctx.lineTo(780, y + 552); ctx.stroke(); }
  closeButton(ctx, ui, 640 - 90, y + 566, 180, 42);
}

// ---------- Clock close-up ----------
function drawClockModal(ctx, state, ui, t) {
  backdrop(ctx, ui, 0.68); const x = 316, y = 68, w = 648, h = 560; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); titleText(ctx, 'THE GRANDFATHER CLOCK', 640, y + 36, 25, { spacing: '2.5px' });
  ornament(ctx, 640, y + 60, 220); const wound = state.flags.clockWound; const cxF = x + 142, cyF = y + 186;
  // Soft halo behind the dial.
  ctx.fillStyle = rg(ctx, cxF, cyF, 20, 150, [[0, wound ? 'rgba(255,205,120,0.22)' : 'rgba(120,160,220,0.12)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(x + 14, y + 74, 280, 320); if (wound) {
    ctx.strokeStyle = `rgba(255,214,130,${0.45 + 0.2 * Math.sin(t * 2.4)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cxF, cyF, 102, 0, TAU); ctx.stroke();
  }
  drawClockFace(ctx, cxF, cyF, 84, getClockAngles(wound, t), { glowOn: wound, t });
  // Name plaque with the remembered time.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, cxF - 74, y + 294, 152, 42, 5); ctx.fill(); ctx.fillStyle = lg(ctx, 0, y + 292, 0, y + 334, [[0, '#ffe9a8'], [0.45, '#d9a84a'], [1, '#8a5c24']]);
  rr(ctx, cxF - 76, y + 292, 152, 42, 5); ctx.fill(); ctx.strokeStyle = 'rgba(50,30,10,0.8)'; ctx.lineWidth = 1.2; rr(ctx, cxF - 72, y + 296, 144, 34, 3); ctx.stroke();
  ctx.fillStyle = '#2a180a'; ctx.font = `bold 24px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('11:47', cxF, y + 314);
  // Small pendulum niche.
  const px = cxF - 34, py = y + 348, pw = 68, ph = 94;
  ctx.fillStyle = '#080504'; ctx.beginPath(); ctx.moveTo(px, py + 20); ctx.quadraticCurveTo(px, py, px + pw / 2, py); ctx.quadraticCurveTo(px + pw, py, px + pw, py + 20); ctx.lineTo(px + pw, py + ph); ctx.lineTo(px, py + ph); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.moveTo(px, py + 20); ctx.quadraticCurveTo(px, py, px + pw / 2, py); ctx.quadraticCurveTo(px + pw, py, px + pw, py + 20); ctx.lineTo(px + pw, py + ph); ctx.lineTo(px, py + ph); ctx.closePath(); ctx.clip();
  ctx.fillStyle = rg(ctx, cxF, py + 30, 4, 70, [[0, wound ? 'rgba(255,190,90,0.3)' : 'rgba(120,90,60,0.12)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(px, py, pw, ph);
  const sw = wound ? Math.sin(t * 2.4) * 0.3 : 0; ctx.save(); ctx.translate(cxF, py + 10); ctx.rotate(sw);
  ctx.strokeStyle = '#c9963f'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 62); ctx.stroke();
  ctx.fillStyle = rg(ctx, -4, 58, 1, 13, [[0, '#fff2c0'], [0.45, '#e6b655'], [0.85, '#8a5c24'], [1, '#4a2e10']]); ctx.beginPath(); ctx.arc(0, 68, 11, 0, TAU); ctx.fill(); ctx.restore(); ctx.restore();
  ctx.strokeStyle = '#b8863c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py + 20); ctx.quadraticCurveTo(px, py, cxF, py); ctx.quadraticCurveTo(px + pw, py, px + pw, py + 20); ctx.lineTo(px + pw, py + ph); ctx.lineTo(px, py + ph); ctx.closePath(); ctx.stroke();

  // Right-hand notes.
  const tx = x + 272, tw = 344; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = wound ? '#8ff0b0' : COLORS.gold; ctx.font = `bold 14px ${FONT.serif}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px'; ctx.fillText(wound ? 'TICKING AGAIN' : 'FROZEN AT 11:47', tx, y + 104); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; let ty = y + 128;
  const paras = wound ? [
    'The brass gear clicks home. The old movement shudders, chimes, and resumes its patient count.',
    'The little drawer in the base sprang open — the FUSE is already in your satchel.',
    'The hands still remember 11:47. So should you: three dials, hour then minutes.',
  ] : [
    'The pendulum hangs still. Two hands are locked at eleven forty-seven, and the glass fogs with old breath.',
    'A toothed socket in the movement sits empty. The clock needs a BRASS GEAR to wake.',
    'What the clock remembers, the safe listens for: 11, then 4, then 7.',
  ]; for (const ptxt of paras) {
    ty = paragraph(ctx, ptxt, tx, ty, tw, 15, `500 10.5px ${FONT.sans}`, '#d9d0be') + 12;
  }
  // Status checklist.
  const rows = [
    ['Brass gear fitted', wound],
    ['Fuse recovered', wound],
    ['Time remembered', true],
  ]; rows.forEach(([label, ok], i) => {
    const ry = y + 322 + i * 25; ctx.fillStyle = ok ? 'rgba(56,150,104,0.85)' : 'rgba(20,28,46,0.9)'; rr(ctx, tx, ry - 9, 18, 18, 5); ctx.fill();
    ctx.strokeStyle = ok ? '#9ff0b5' : 'rgba(232,184,90,0.45)'; ctx.lineWidth = 1.3; rr(ctx, tx, ry - 9, 18, 18, 5); ctx.stroke();
    if (ok) { ctx.strokeStyle = '#f4fff6'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx + 4.5, ry); ctx.lineTo(tx + 8, ry + 3.6); ctx.lineTo(tx + 13.5, ry - 3.4); ctx.stroke(); }
    ctx.fillStyle = ok ? '#e6f3e8' : '#b9ae98'; ctx.font = `600 12px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.fillText(label, tx + 28, ry + 0.5);
    ctx.fillStyle = ok ? '#8ff0b0' : 'rgba(185,174,152,0.6)'; ctx.font = `600 8.5px ${FONT.mono}`; ctx.textAlign = 'right'; ctx.fillText(ok ? 'DONE' : 'NEEDED', tx + tw, ry + 0.5); ctx.textAlign = 'left';
  }); ctx.fillStyle = 'rgba(140,234,255,0.85)'; ctx.font = `600 11.5px ${FONT.mono}`; ctx.textAlign = 'left'; ctx.fillText('CLUE  ·  11 : 47  →  DIALS 11 · 4 · 7', tx, y + 412);
  closeButton(ctx, ui, 640 - 92, y + 482, 184, 42);
}

// ---------- Safe rotary dial modal ----------
function drawDialModal(ctx, state, ui, t, nowMs) {
  backdrop(ctx, ui, 0.7); const x = 312, y = 74, w = 656, h = 448; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop');
  titleText(ctx, 'WALL SAFE  ·  ROTARY LOCK', 640, y + 34, 24, { spacing: '2.2px' });
  ctx.fillStyle = COLORS.muted; ctx.font = `italic 500 13px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Three dials. The clock remembers; the safe listens.', 640, y + 58); ornament(ctx, 640, y + 72, 220);

  const dial = ui.dial; const shake = dial.shake || 0; const sx = shake > 0 ? Math.sin(nowMs * 0.05) * 7 * shake : 0; ctx.save(); ctx.translate(sx, 0); const cy = y + 172;
  const centers = [x + 112, x + 328, x + 544]; for (let i = 0; i < 3; i++) {
    const d = SAFE_DIALS[i], cx = centers[i]; const val = dial.values[i], active = dial.active === i; const span = d.max - d.min + 1;
    // Label.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = active ? '#ffe2a0' : COLORS.muted; ctx.font = `bold 11px ${FONT.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
    ctx.fillText(d.label, cx, cy - 82); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    if (active) { ctx.fillStyle = COLORS.gold; ctx.beginPath(); ctx.arc(cx - 34, cy - 82, 2.4, 0, TAU); ctx.arc(cx + 34, cy - 82, 2.4, 0, TAU); ctx.fill(); }
    // Bezel.
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx + 2, cy + 4, 67, 0, TAU); ctx.fill(); if (active) { ctx.shadowColor = 'rgba(255,200,100,0.8)'; ctx.shadowBlur = 18; }
    ctx.fillStyle = active
      ? rg(ctx, cx - 18, cy - 20, 4, 72, [[0, '#fff2c0'], [0.35, '#e0ad52'], [0.72, '#8a5c24'], [1, '#3a2410']])
      : rg(ctx, cx - 18, cy - 20, 4, 72, [[0, '#b9c6d6'], [0.4, '#647282'], [0.78, '#343e4c'], [1, '#1a2029']]); ctx.beginPath(); ctx.arc(cx, cy, 66, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(15,18,24,0.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, 66, 0, TAU); ctx.stroke();
    // Number wheel.
    ctx.fillStyle = rg(ctx, cx - 14, cy - 18, 4, 60, [[0, '#33445c'], [0.5, '#141c2c'], [1, '#080c14']]); ctx.beginPath(); ctx.arc(cx, cy, 56, 0, TAU); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(255,224,150,0.55)' : 'rgba(160,180,205,0.3)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(cx, cy, 56, 0, TAU); ctx.stroke();
    // Ticks and numbers rotate with the wheel so the chosen value sits under the pointer.
    for (let k = 0; k < span * 2; k++) {
      const a = -Math.PI / 2 + (k / (span * 2)) * TAU; const major = k % 2 === 0; ctx.strokeStyle = major ? 'rgba(200,220,240,0.55)' : 'rgba(150,170,195,0.25)'; ctx.lineWidth = major ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (major ? 50 : 52.5), cy + Math.sin(a) * (major ? 50 : 52.5)); ctx.lineTo(cx + Math.cos(a) * 55.5, cy + Math.sin(a) * 55.5); ctx.stroke();
    }
    for (let v = d.min; v <= d.max; v++) {
      const a = -Math.PI / 2 + ((v - val) / span) * TAU; const nx = cx + Math.cos(a) * 40, ny = cy + Math.sin(a) * 40; const top = v === val; ctx.fillStyle = top ? '#ffe9b0' : '#9fb0c6';
      ctx.font = `${top ? 'bold 15px' : '600 10px'} ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(v), nx, ny + 0.5);
    }
    // Hub with current value.
    ctx.fillStyle = rg(ctx, cx - 6, cy - 7, 2, 25, active ? [[0, '#5d4a2a'], [0.6, '#2a2118'], [1, '#120d09']] : [[0, '#2c3a4e'], [0.6, '#141b28'], [1, '#080c13']]);
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, TAU); ctx.fill();
    ctx.strokeStyle = active ? '#ffd98a' : 'rgba(170,190,215,0.45)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, 21, 0, TAU); ctx.stroke();
    ctx.fillStyle = active ? '#fff2cc' : '#d7e1ee'; ctx.font = `bold 21px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(val), cx, cy + 1);
    // Fixed pointer.
    ctx.fillStyle = active ? '#ffe2a0' : '#b9c6d6'; ctx.beginPath(); ctx.moveTo(cx, cy - 58); ctx.lineTo(cx - 7, cy - 73); ctx.lineTo(cx + 7, cy - 73); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,8,0.6)'; ctx.lineWidth = 1; ctx.stroke();

    // Minus / plus buttons.
    button(ctx, ui, `dialMinus:${i}`, cx - 60, cy + 76, 42, 30, '−', 'secondary', { fontSize: 18, r: 8, action: 'dialStep', data: { dial: i, delta: -1 }, spacing: '0px' });
    button(ctx, ui, `dialPlus:${i}`, cx + 18, cy + 76, 42, 30, '+', 'secondary', { fontSize: 16, r: 8, action: 'dialStep', data: { dial: i, delta: 1 }, spacing: '0px' });
    ctx.fillStyle = 'rgba(185,174,152,0.75)'; ctx.font = `600 9.5px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(i === 0 ? 'HOUR  ·  0–11' : 'MINUTE  ·  0–9', cx, cy + 119);
    // Drag / click region for the dial face.
    regions.push({ id: `m:dialArea:${i}`, rect: { x: cx - 64, y: cy - 64, w: 128, h: 128 }, circle: { cx, cy, r: 64 }, action: 'dialArea', data: { dial: i } });
  }
  // Feedback line.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const msg = dial.msg || 'Drag a dial, click − / +, or use ← → and ↑ ↓.';
  ctx.fillStyle = dial.msg ? (dial.msgTone === 'bad' ? '#ff938a' : '#8ff0b0') : 'rgba(185,174,152,0.85)'; ctx.font = `${dial.msg ? '600' : '500'} 12px ${FONT.sans}`; ctx.fillText(msg, 640, y + 310 + 0);
  button(ctx, ui, 'safeCancel', 444, y + 332, 156, 40, 'CANCEL', 'secondary', { fontSize: 11.5, action: 'close', r: 9 });
  button(ctx, ui, 'safeOpen', 614, y + 324, 248, 54, 'OPEN SAFE', 'primary', { fontSize: 15.5, spacing: '2.2px', action: 'safeOpen', r: 11 }); ctx.restore();
  ctx.fillStyle = 'rgba(185,174,152,0.7)'; ctx.font = `500 11px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Drag vertically on a dial  ·  ← → choose dial  ·  ↑ ↓ turn  ·  Enter opens  ·  Esc closes', 640, y + 404);
}

// ---------- Door keypad modal ----------
function keypadKey(ctx, ui, x, y, w, h, label, kind, action, data) {
  const id = `key:${action}`; const hov = hovered(ui, id); ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 1.5, y + 3, w, h, 9); ctx.fill(); let fill, border, txt; if (kind === 'enter') {
    fill = hov ? lg(ctx, 0, y, 0, y + h, [[0, '#b6ffd0'], [0.5, '#4bcf8e'], [1, '#227a52']]) : lg(ctx, 0, y, 0, y + h, [[0, '#67d99e'], [0.5, '#2f9d68'], [1, '#176040']]);
    border = hov ? '#e0ffe9' : '#8ff0b0'; txt = '#062015';
  } else if (kind === 'back') {
    fill = hov ? lg(ctx, 0, y, 0, y + h, [[0, '#ffcf8a'], [1, '#a8642a']]) : lg(ctx, 0, y, 0, y + h, [[0, '#8a6034'], [1, '#4c3018']]);
    border = hov ? '#fff0cc' : 'rgba(255,205,130,0.6)'; txt = hov ? '#2a1506' : '#ffe2b0';
  } else {
    fill = hov ? lg(ctx, 0, y, 0, y + h, [[0, 'rgba(96,116,158,0.98)'], [1, 'rgba(40,54,88,0.98)']]) : lg(ctx, 0, y, 0, y + h, [[0, 'rgba(56,70,104,0.98)'], [1, 'rgba(26,35,60,0.98)']]);
    border = hov ? '#fff0cc' : 'rgba(160,190,220,0.35)'; txt = hov ? '#ffffff' : '#eef3fb';
  }
  if (hov) { ctx.shadowColor = kind === 'enter' ? 'rgba(110,240,160,0.8)' : 'rgba(255,210,130,0.65)'; ctx.shadowBlur = 12; }
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 9); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = border; ctx.lineWidth = 1.4; rr(ctx, x + 0.7, y + 0.7, w - 1.4, h - 1.4, 8.3); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(ctx, x + 6, y + 2, w - 12, 2.2, 1.1); ctx.fill(); ctx.fillStyle = txt; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 'enter') { ctx.font = `bold 13px ${FONT.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillText('ENTER', x + w / 2 + 4, y + h / 2 + 2); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.strokeStyle = txt; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 9, y + h / 2 + 0.5); ctx.lineTo(x + 12.5, y + h / 2 + 4); ctx.lineTo(x + 18.5, y + h / 2 - 4); ctx.stroke(); }
  else if (kind === 'back') { ctx.font = `bold 13.5px ${FONT.sans}`; ctx.fillText('DEL', x + w / 2 + 5, y + h / 2 + 1); ctx.beginPath(); ctx.moveTo(x + 11, y + h / 2); ctx.lineTo(x + 17, y + h / 2); ctx.lineTo(x + 22, y + h / 2 - 4.5); ctx.moveTo(x + 17, y + h / 2); ctx.lineTo(x + 22, y + h / 2 + 4.5); ctx.stroke(); }
  else { ctx.font = `bold 22px ${FONT.mono}`; ctx.fillText(label, x + w / 2, y + h / 2 + 1.5); }
  ctx.restore(); regions.push({ id: `m:${id}`, rect: { x, y, w, h }, action: 'keypad', data });
}

function drawKeypadModal(ctx, state, ui, t, nowMs) {
  backdrop(ctx, ui, 0.7); const x = 328, y = 54, w = 624, h = 520; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); titleText(ctx, 'DOOR KEYPAD  ·  LOCK 3', 640, y + 34, 24, { spacing: '2.2px' });
  const openLocks = (state.locks.silver ? 1 : 0) + (state.locks.gold ? 1 : 0) + (state.locks.keypad ? 1 : 0);
  ctx.fillStyle = COLORS.muted; ctx.font = `500 12px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`Enter the four-digit code to release the last bolt  ·  locks open ${openLocks}/3`, 640, y + 57); const kp = ui.keypad; const shake = kp.shake || 0;
  const sx = shake > 0 ? Math.sin(nowMs * 0.055) * 7 * shake : 0; ctx.save(); ctx.translate(sx, 0);
  // LCD bezel.
  const dx = 462, dy = y + 74, dw = 356, dh = 72; ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, dx + 2, dy + 4, dw, dh, 12); ctx.fill();
  ctx.fillStyle = lg(ctx, dx, dy, dx, dy + dh, [[0, '#5c6876'], [0.25, '#2c3540'], [0.7, '#1a2029'], [1, '#39434f']]); rr(ctx, dx, dy, dw, dh, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(200,220,240,0.4)'; ctx.lineWidth = 1.4; rr(ctx, dx + 1, dy + 1, dw - 2, dh - 2, 11); ctx.stroke(); const err = kp.msg && kp.msgTone === 'bad';
  ctx.fillStyle = err ? '#2a0d0d' : '#04130f'; rr(ctx, dx + 10, dy + 8, dw - 20, dh - 16, 7); ctx.fill();
  ctx.strokeStyle = err ? 'rgba(255,110,100,0.65)' : 'rgba(100,220,180,0.45)'; ctx.lineWidth = 1.2; rr(ctx, dx + 10, dy + 8, dw - 20, dh - 16, 7); ctx.stroke(); ctx.save();
  ctx.shadowColor = err ? '#ff6b5e' : '#5fe6c0'; ctx.shadowBlur = 8; const slotW = 58, slotH = 44, gap = 12, startX = 640 - (4 * slotW + 3 * gap) / 2, slotY = dy + 14; for (let i = 0; i < 4; i++) {
    const sx0 = startX + i * (slotW + gap); const ch = kp.input[i]; const active = i === kp.input.length && kp.input.length < KEYPAD_LENGTH && !err;
    ctx.fillStyle = err ? 'rgba(70,20,20,0.65)' : 'rgba(16,60,50,0.55)'; rr(ctx, sx0, slotY, slotW, slotH, 6); ctx.fill();
    ctx.strokeStyle = err ? 'rgba(255,120,110,0.55)' : active ? '#a8ffe4' : ch ? 'rgba(120,235,200,0.6)' : 'rgba(90,150,140,0.3)';
    ctx.lineWidth = active ? 1.8 : 1.1; rr(ctx, sx0 + 0.5, slotY + 0.5, slotW - 1, slotH - 1, 5.5); ctx.stroke(); ctx.fillStyle = err ? '#ff9a90' : '#9dffe0';
    ctx.font = `bold 30px ${FONT.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (ch) ctx.fillText(ch, sx0 + slotW / 2, slotY + slotH / 2 + 1.5);
    else if (active && Math.floor((nowMs || 0) / 450) % 2 === 0) ctx.fillRect(sx0 + slotW / 2 - 1.2, slotY + 9, 2.4, slotH - 18);
  }
  ctx.restore();
  // Status line.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const msg = kp.msg || (kp.input.length === KEYPAD_LENGTH ? 'PRESS ENTER TO SUBMIT' : 'ENTER 4-DIGIT CODE');
  ctx.fillStyle = kp.msg ? (kp.msgTone === 'bad' ? '#ff938a' : '#8ff0b0') : kp.input.length === KEYPAD_LENGTH ? '#8ceaff' : 'rgba(185,174,152,0.85)'; ctx.font = `600 11.5px ${FONT.mono}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillText(msg, 640, y + 162); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // Keys.
  const kw = 98, kh = 47, gx = 13, gy = 9; const gx0 = 640 - (3 * kw + 2 * gx) / 2, gy0 = y + 176;
  const layout = [['1', 'digit', '1'], ['2', 'digit', '2'], ['3', 'digit', '3'], ['4', 'digit', '4'], ['5', 'digit', '5'], ['6', 'digit', '6'], ['7', 'digit', '7'], ['8', 'digit', '8'], ['9', 'digit', '9'], ['DEL', 'back', 'back'], ['0', 'digit', '0'], ['ENTER', 'enter', 'enter']];
  layout.forEach(([label, kind, data], i) => {
    const col = i % 3, row = Math.floor(i / 3); keypadKey(ctx, ui, gx0 + col * (kw + gx), gy0 + row * (kh + gy), kw, kh, label, kind, data, data);
  }); ctx.restore(); button(ctx, ui, 'keyClear', 474, y + 408, 156, 38, 'CLEAR', 'secondary', { fontSize: 11, action: 'keyClear', r: 8 });
  button(ctx, ui, 'close', 650, y + 408, 156, 38, 'CLOSE', 'secondary', { fontSize: 11, action: 'close', r: 8 });
  ctx.fillStyle = 'rgba(185,174,152,0.75)'; ctx.font = `500 11px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Click the keys or type 0–9  ·  Enter submits  ·  Backspace deletes  ·  Esc closes', 640, y + 472);
}

// ---------- Win screen ----------
function drawWin(ctx, state, ui) {
  // Lighter backdrop so the open door and its light stay visible around the card.
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.4)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = rg(ctx, 640, 330, 260, 820, [[0, 'rgba(0,0,0,0)'], [0.72, 'rgba(2,4,10,0.18)'], [1, 'rgba(1,2,8,0.62)']]); ctx.fillRect(0, 0, 1280, 720); ctx.restore();
  reg('backdrop', 0, 0, 1280, 720, 'noop'); const x = 300, y = 38, w = 680, h = 560; frame(ctx, x, y, w, h); reg('card', x, y, w, h, 'noop'); const cx = 640;
  // Radial glow behind the title.
  ctx.fillStyle = rg(ctx, cx, y + 56, 10, 220, [[0, 'rgba(255,205,110,0.28)'], [0.5, 'rgba(255,180,80,0.08)'], [1, 'rgba(0,0,0,0)']]); ctx.fillRect(x + 20, y + 8, w - 40, 120);
  titleText(ctx, 'YOU ESCAPED!', cx, y + 54, 46, { spacing: '2.5px' }); ctx.fillStyle = '#eadfc8'; ctx.font = `italic 500 13px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('The clock strikes twelve behind you — and you are already gone.', cx, y + 86); ornament(ctx, cx, y + 101, 230);

  // Stat tiles.
  const rank = state.rank || computeRank(state); const rankCol = { S: '#ffe2a0', A: '#8ceaff', B: '#d7e1ee', C: '#e8a878' }[rank] || '#ffe2a0'; const tiles = [
    { label: 'TIME', value: formatTime(state.elapsedSeconds), col: '#ffe2a0' },
    { label: 'CLICKS', value: String(state.clicks), col: '#f4ead2' },
    { label: 'HINTS', value: String(state.hintsUsed), col: '#f4ead2' },
    { label: 'RANK', value: rank || '—', col: rankCol },
  ]; const tw = 148, tg = 12, tx0 = cx - (tw * 4 + tg * 3) / 2, ty = y + 113; tiles.forEach((tl, i) => {
    const tx = tx0 + i * (tw + tg); ctx.fillStyle = 'rgba(6,10,20,0.72)'; rr(ctx, tx, ty, tw, 72, 9); ctx.fill();
    ctx.strokeStyle = i === 3 ? hexA(rankCol, 0.75) : 'rgba(232,184,90,0.35)'; ctx.lineWidth = i === 3 ? 1.8 : 1.1; rr(ctx, tx + 0.6, ty + 0.6, tw - 1.2, 71 - 1.2, 8.4); ctx.stroke();
    ctx.fillStyle = 'rgba(232,184,90,0.85)'; ctx.font = `bold 9.5px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
    ctx.fillText(tl.label, tx + tw / 2, ty + 16); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillStyle = tl.col; ctx.font = i === 3 ? `bold 34px ${FONT.serif}` : `bold 24px ${FONT.mono}`;
    if (i === 3) { ctx.shadowColor = rankCol; ctx.shadowBlur = 10; }
    ctx.fillText(tl.value, tx + tw / 2, ty + 45); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, tx + 8, ty + 2, tw - 16, 1.6, 0.8); ctx.fill();
  });

  // Best time line.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (ui.newBest) {
    ctx.fillStyle = '#ffe2a0'; ctx.font = `bold 13px ${FONT.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.fillText(`★  NEW BEST TIME  ·  ${formatTime(ui.bestTime ?? state.elapsedSeconds)}  ·  SAVED LOCALLY  ★`, cx, y + 207); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  } else {
    ctx.fillStyle = COLORS.muted; ctx.font = `600 12.5px ${FONT.sans}`; ctx.fillText(`BEST ESCAPE  ·  ${formatTime(ui.bestTime ?? state.elapsedSeconds)}`, cx, y + 207);
  }

  // Achievements.
  const earned = ACHIEVEMENTS.filter((a) => state.achievements.includes(a.id)); ctx.fillStyle = COLORS.gold; ctx.font = `bold 11px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px'; ctx.fillText('ACHIEVEMENTS', x + 36, y + 230); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = COLORS.muted; ctx.font = `600 11px ${FONT.mono}`; ctx.textAlign = 'right'; ctx.fillText(`${earned.length} / ${ACHIEVEMENTS.length} EARNED`, x + w - 36, y + 230);
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 36, y + 240); ctx.lineTo(x + w - 36, y + 240); ctx.stroke();
  const chipW = 300, chipH = 40, gapX = 12, gapY = 6, gx0 = cx - (chipW * 2 + gapX) / 2, gy0 = y + 248; ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 2, row = Math.floor(i / 2); const ax = gx0 + col * (chipW + gapX), ay = gy0 + row * (chipH + gapY); const on = state.achievements.includes(a.id);
    ctx.fillStyle = on ? 'rgba(62,48,24,0.72)' : 'rgba(11,16,30,0.7)'; rr(ctx, ax, ay, chipW, chipH, 8); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,214,130,0.72)' : 'rgba(110,124,150,0.25)'; ctx.lineWidth = 1; rr(ctx, ax + 0.5, ay + 0.5, chipW - 1, chipH - 1, 7.5); ctx.stroke();
    ctx.fillStyle = on ? 'rgba(255,214,130,0.15)' : 'rgba(90,100,125,0.1)'; ctx.beginPath(); ctx.arc(ax + 22, ay + chipH / 2, 14, 0, TAU); ctx.fill();
    drawAchIcon(ctx, a.icon, ax + 22, ay + chipH / 2, 18, on); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = on ? '#ffe8b8' : '#8d95a3'; ctx.font = `bold 12px ${FONT.sans}`;
    ctx.fillText(a.name, ax + 44, ay + 13.5); ctx.fillStyle = on ? 'rgba(226,206,170,0.8)' : 'rgba(120,130,148,0.75)'; ctx.font = `500 8.4px ${FONT.sans}`;
    ctx.fillText(fit(ctx, a.desc, chipW - 86), ax + 44, ay + 27); if (on) {
      ctx.fillStyle = '#7be08a'; ctx.beginPath(); ctx.arc(ax + chipW - 18, ay + chipH / 2, 7.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0c2a18'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax + chipW - 21.5, ay + chipH / 2); ctx.lineTo(ax + chipW - 19, ay + chipH / 2 + 2.6); ctx.lineTo(ax + chipW - 14.5, ay + chipH / 2 - 2.8); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(130,142,165,0.7)'; ctx.font = `bold 7px ${FONT.sans}`; ctx.textAlign = 'right'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0.8px';
      ctx.fillText('LOCKED', ax + chipW - 11, ay + chipH / 2 + 0.5); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
  });

  button(ctx, ui, 'again', 404, y + 444, 228, 50, 'PLAY AGAIN', 'primary', { fontSize: 14.5, spacing: '2px', action: 'again', r: 11 });
  button(ctx, ui, 'menu', 648, y + 444, 228, 50, 'MAIN MENU', 'secondary', { fontSize: 13, spacing: '1.6px', action: 'menu', r: 11 });
  ctx.fillStyle = 'rgba(185,174,152,0.82)'; ctx.font = `italic 500 11.5px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Every lock opened, every secret found. Fancy another midnight?', cx, y + 520);
}

export function drawModal(ctx, state, ui, env = {}) {
  regions = []; uiRef = ui; const t = env.t ?? 0, nowMs = env.nowMs ?? 0; switch (ui.modal) {
    case 'title': drawTitle(ctx, state, ui); break;
    case 'help': drawHelp(ctx, state, ui); break;
    case 'note': drawNote(ctx, state, ui); break;
    case 'painting': drawPaintingModal(ctx, state, ui, t); break;
    case 'clock': drawClockModal(ctx, state, ui, t); break;
    case 'dial': drawDialModal(ctx, state, ui, t, nowMs); break;
    case 'keypad': drawKeypadModal(ctx, state, ui, t, nowMs); break;
    case 'win': drawWin(ctx, state, ui); break;
    default: break;
  }
}
