// HUD: objective checklist, lock counter, message log, top stats/buttons, inventory bar, toasts and tooltips.

import { HUD as L, COLORS, FONT, HOTSPOTS, pointInRect, clamp, hexA, easeOutCubic } from './config.js'; import { ITEM_DEFS, formatTime, countLocksOpen, getObjectives } from './state.js';
import { nextStep } from './puzzles.js'; import { drawItemIcon } from './items-art.js';

let regions = [];

export function getHudRegions() { return regions; }

export function hitHud(x, y) {
  for (let i = regions.length - 1; i >= 0; i--) {
    if (pointInRect(x, y, regions[i].rect)) return regions[i];
  }
  return null;
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}

function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g;
}

function panel(ctx, x, y, w, h, r = 10, accent = 'rgba(232,184,90,0.5)') {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.42)'; rr(ctx, x + 2, y + 4, w, h, r); ctx.fill();
  ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [[0, 'rgba(19,26,45,0.94)'], [0.55, 'rgba(11,15,28,0.93)'], [1, 'rgba(7,10,20,0.95)']]); rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 1.3; rr(ctx, x + 0.7, y + 0.7, w - 1.4, h - 1.4, r - 0.7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1; rr(ctx, x + 3.5, y + 3.5, w - 7, h - 7, Math.max(1, r - 3)); ctx.stroke();
  ctx.fillStyle = 'rgba(255,235,190,0.08)'; rr(ctx, x + 10, y + 1.2, w - 20, 1.6, 1); ctx.fill(); ctx.restore();
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text; let s = text; while (s.length > 2 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s.trimEnd() + '…';
}

export function wrapLines(ctx, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = ''; for (const w of words) {
    const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur); return lines;
}

function lockIcon(ctx, x, y, open, color, label) {
  ctx.save();
  ctx.translate(x, y); const col = open ? color : '#586170';
  // Body.
  ctx.fillStyle = open ? col : '#2a323f'; rr(ctx, -8, -2, 16, 13, 3); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; if (open) { ctx.shadowColor = color; ctx.shadowBlur = 7; }
  // Shackle.
  ctx.beginPath(); if (open) { ctx.arc(-1, -3, 5, Math.PI, 0, false); ctx.lineTo(4, -9); } else { ctx.arc(0, -3, 5, Math.PI, 0, false); ctx.lineTo(5, 1); }
  ctx.moveTo(open ? -6 : -5, -3); ctx.lineTo(open ? -6 : -5, 0); ctx.lineTo(open ? -6 : 5, 0); ctx.stroke(); ctx.shadowBlur = 0;
  // Keyhole.
  ctx.fillStyle = open ? '#0c1420' : '#7c8593'; ctx.beginPath(); ctx.arc(0, 3.2, 2.1, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-1, 4, 2, 4.2); if (open) {
    ctx.fillStyle = '#8ff0a0'; ctx.beginPath(); ctx.arc(7, -10, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0c2a18'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4.8, -10); ctx.lineTo(6.5, -8.3); ctx.lineTo(9.3, -11.8); ctx.stroke();
  }
  if (label) {
    ctx.fillStyle = open ? color : '#6f7886'; ctx.font = `bold 6px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 18);
  }
  ctx.restore();
}

function drawCheck(ctx, x, y, prog, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const pts = [[x + 3, y + 7.3], [x + 6.3, y + 10.4], [x + 12.4, y + 3.6]];
  const segs = [Math.hypot(3.3, 3.1), Math.hypot(6.1, 6.8)]; const total = segs[0] + segs[1]; let remain = total * prog; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 3; i++) {
    if (remain <= 0) break; const d = i === 1 ? segs[0] : segs[1]; const t = Math.min(1, remain / d);
    ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t); remain -= d;
  }
  ctx.stroke(); ctx.restore();
}

export function drawHotspotHighlight(ctx, state, ui, t) {
  if (ui.modal) return; const id = ui.hover || ui.focusHotspot; if (!id) return; const h = HOTSPOTS.find((s) => s.id === id); if (!h) return; const r = h.rect; const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
  ctx.save();
  ctx.fillStyle = `rgba(255,220,130,${0.07 + 0.04 * pulse})`; rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 9); ctx.fill(); ctx.strokeStyle = `rgba(255,224,140,${0.72 + 0.25 * pulse})`; ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(255,200,90,0.9)'; ctx.shadowBlur = 12 + 6 * pulse; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 26; rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 9); ctx.stroke();
  ctx.setLineDash([]); ctx.shadowBlur = 0;
  // Corner brackets.
  ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; const b = 10;
  for (const [cx, cy, dx, dy] of [[r.x - 3, r.y - 3, 1, 1], [r.x + r.w + 3, r.y - 3, -1, 1], [r.x - 3, r.y + r.h + 3, 1, -1], [r.x + r.w + 3, r.y + r.h + 3, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx + dx * b, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * b); ctx.stroke();
  }
  ctx.restore();
}

export function drawHotspotTooltip(ctx, state, ui) {
  if (ui.modal) return; const id = ui.hover || ui.focusHotspot; if (!id) return; const h = HOTSPOTS.find((s) => s.id === id); if (!h) return; const r = h.rect;
  const selected = state.selectedItem ? ITEM_DEFS[state.selectedItem] : null; const line1 = hotspotLabel(state, h); const line2 = selected ? `Use ${selected.name}` : null; ctx.save();
  ctx.font = `bold 11.5px ${FONT.sans}`; const w1 = ctx.measureText(line1).width; ctx.font = `600 9.5px ${FONT.sans}`; const w2 = line2 ? ctx.measureText(line2).width + 14 : 0;
  const w = Math.max(w1, w2) + 26; const hgt = line2 ? 42 : 27; let x = clamp(r.x + r.w / 2 - w / 2, 8, 1272 - w); let y = r.y - hgt - 12; if (y < 44) y = Math.min(614 - hgt, r.y + r.h + 12);
  // If it would sit under the HUD panels near the top-left, nudge down.
  if (x < 270 && y < 350) y = Math.max(y, r.y + r.h + 12); if (id === 'safe' || id === 'painting') y = Math.min(610 - hgt, r.y + r.h + 12);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 2, y + 3, w, hgt, 8); ctx.fill(); ctx.fillStyle = 'rgba(12,16,28,0.96)'; rr(ctx, x, y, w, hgt, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,130,0.85)'; ctx.lineWidth = 1.4; rr(ctx, x + 0.7, y + 0.7, w - 1.4, hgt - 1.4, 7.3); ctx.stroke();
  ctx.fillStyle = '#fff0cc'; ctx.font = `bold 11.5px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(line1, x + 13, y + (line2 ? 14 : 14)); if (line2) {
    ctx.fillStyle = COLORS.gold; ctx.font = `600 9.5px ${FONT.sans}`; ctx.beginPath(); ctx.arc(x + 17, y + 30, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.fillText(line2, x + 23, y + 30.5);
  }
  ctx.restore();
}

function hotspotLabel(state, h) {
  switch (h.id) {
    case 'lockSilver': return state.locks.silver ? 'Silver Lock · Open' : h.label;
    case 'lockGold': return state.locks.gold ? 'Gold Lock · Open' : h.label;
    case 'lockKeypad': return state.locks.keypad ? 'Keypad · Open' : state.flags.powerOn ? h.label : 'Keypad · No Power';
    case 'safe': return state.flags.safeOpened ? 'Wall Safe · Open' : 'Wall Safe';
    case 'painting': return state.flags.uvRevealed ? 'Painting · 7291 glows' : h.label;
    case 'plant': return state.flags.plantSearched ? 'Potted Plant' : 'Potted Plant · Search';
    default: return h.label;
  }
}

function drawObjectives(ctx, state, ui) {
  const p = L.objectives; panel(ctx, p.x, p.y, p.w, p.h); const now = ui.nowMs || 0; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLORS.gold; ctx.font = `bold 11.5px ${FONT.sans}`;
  ctx.fillText('OBJECTIVES', p.x + 14, p.y + 18); const rows = ui.objectives || []; ctx.fillStyle = COLORS.muted; ctx.font = `600 9px ${FONT.mono}`; ctx.textAlign = 'right';
  ctx.fillText(`${rows.filter((o) => o.done).length}/${rows.length || 8}`, p.x + p.w - 14, p.y + 18); ctx.textAlign = 'left';
  // Locks row.
  const open = countLocksOpen(state); ctx.fillStyle = COLORS.cream; ctx.font = `600 10.5px ${FONT.sans}`; ctx.fillText('Locks open:', p.x + 14, p.y + 40);
  ctx.fillStyle = open === 3 ? COLORS.green : COLORS.goldHi; ctx.font = `bold 11px ${FONT.mono}`; ctx.fillText(`${open}/3`, p.x + 86, p.y + 40);
  lockIcon(ctx, p.x + 170, p.y + 36, state.locks.silver, '#d7e1ee', 'SILVER'); lockIcon(ctx, p.x + 200, p.y + 36, state.locks.gold, '#ffd166', 'GOLD');
  lockIcon(ctx, p.x + 230, p.y + 36, state.locks.keypad, '#7fe7ff', 'KEYPAD'); ctx.strokeStyle = 'rgba(232,184,90,0.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(p.x + 12, p.y + 59); ctx.lineTo(p.x + p.w - 12, p.y + 59); ctx.stroke();

  const next = nextStep(state); rows.forEach((o, i) => {
    const cy = p.y + 73 + i * 19.3; const done = o.done; const at = ui.objDoneAt?.[o.id]; const anim = done ? (at ? clamp((now - at) / 480, 0, 1) : 1) : 0; if (done && anim < 1) {
      ctx.fillStyle = `rgba(110,230,150,${0.16 * (1 - anim)})`; rr(ctx, p.x + 8, cy - 9.5, p.w - 16, 18, 5); ctx.fill();
    }
    if (!done && next === o.id) {
      const pulse = 0.5 + 0.5 * Math.sin(ui.t * 3.2); ctx.fillStyle = `rgba(255,210,120,${0.06 + 0.05 * pulse})`; rr(ctx, p.x + 8, cy - 9.5, p.w - 16, 18, 5); ctx.fill();
      ctx.fillStyle = `rgba(255,214,130,${0.6 + 0.4 * pulse})`;
      ctx.beginPath(); ctx.moveTo(p.x + 12, cy - 3.5); ctx.lineTo(p.x + 15.5, cy); ctx.lineTo(p.x + 12, cy + 3.5); ctx.lineTo(p.x + 8.5, cy); ctx.closePath(); ctx.fill();
    }
    // Checkbox.
    const bx = p.x + 22, by = cy - 6; rr(ctx, bx, by, 12.5, 12.5, 3); ctx.fillStyle = done ? 'rgba(56,150,104,0.92)' : 'rgba(6,9,17,0.75)'; ctx.fill();
    ctx.strokeStyle = done ? '#9ff0b5' : 'rgba(232,184,90,0.42)'; ctx.lineWidth = 1.1; ctx.stroke(); if (done) {
      const pop = 1 + 0.28 * Math.sin(Math.PI * anim); ctx.save(); ctx.translate(bx + 6.2, by + 6.2); ctx.scale(pop, pop); ctx.translate(-(bx + 6.2), -(by + 6.2));
      drawCheck(ctx, bx - 0.6, by - 0.6, anim, '#f4fff6'); ctx.restore();
    }
    ctx.fillStyle = done ? '#d9e8d8' : next === o.id ? '#fff0cc' : COLORS.muted; ctx.font = `${next === o.id && !done ? '600' : '500'} 10.5px ${FONT.sans}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(o.text, p.x + 42, cy + 0.5);
  });
  // Tick each row uses 19.3px; eight rows fill y+64..y+208.
}

function drawLog(ctx, state) {
  const p = L.log; panel(ctx, p.x, p.y, p.w, p.h, 10); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(232,184,90,0.85)'; ctx.font = `bold 9px ${FONT.sans}`;
  ctx.fillText('MESSAGE LOG', p.x + 14, p.y + 15); ctx.fillStyle = 'rgba(232,184,90,0.3)'; ctx.fillRect(p.x + 88, p.y + 15, p.w - 102, 1);
  const tones = { good: '#ffe2a0', clue: '#8ceaff', bad: '#ff938a', info: '#ddd4c2' }; if (!state.log.length) {
    ctx.fillStyle = COLORS.dim; ctx.font = `italic 10px ${FONT.serif}`; ctx.fillText('The study waits in silence...', p.x + 14, p.y + 38);
    ctx.fillStyle = 'rgba(127,118,103,0.65)'; ctx.font = `500 9px ${FONT.sans}`; ctx.fillText('Click glowing objects. Select tools below.', p.x + 14, p.y + 56); return;
  }
  state.log.forEach((m, i) => {
    const y = p.y + 35 + i * 21; const col = tones[m.tone] || tones.info; ctx.fillStyle = col; if (i === 0) { ctx.shadowColor = col; ctx.shadowBlur = 5; }
    ctx.beginPath(); ctx.arc(p.x + 17, y, i === 0 ? 2.8 : 2.2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = i === 0 ? col : hexA(col.length === 7 ? col : '#ddd4c2', i === 1 ? 0.8 : 0.6); ctx.font = `${i === 0 ? '600' : '500'} 9.2px ${FONT.sans}`;
    ctx.fillText(fitText(ctx, m.text, p.w - 34), p.x + 25, y + 0.5);
  });
}

function drawTopBar(ctx, state, ui) {
  // Title plate (hidden behind the title overlay so it never peeks out from under the card).
  if (ui.modal !== 'title') {
    const tp = L.titlePlate; ctx.save(); ctx.fillStyle = 'rgba(8,11,21,0.78)'; rr(ctx, tp.x, tp.y, tp.w, tp.h, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(232,184,90,0.5)'; ctx.lineWidth = 1.2; rr(ctx, tp.x + 0.6, tp.y + 0.6, tp.w - 1.2, tp.h - 1.2, 14.4); ctx.stroke();
    ctx.fillStyle = COLORS.gold; ctx.font = `bold 12.5px ${FONT.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.8px';
    ctx.fillText('LOCKED AT MIDNIGHT', tp.x + tp.w / 2 + 1, tp.y + tp.h / 2 + 1); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; for (const dx of [22, tp.w - 22]) {
      ctx.fillStyle = 'rgba(232,184,90,0.75)'; ctx.save(); ctx.translate(tp.x + dx, tp.y + tp.h / 2); ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -3, 6, 6); ctx.restore();
    }
    ctx.restore();
  }

  // Stats panel.
  const sp = L.stats; panel(ctx, sp.x, sp.y, sp.w, sp.h, 11); const values = { time: formatTime(state.elapsedSeconds), clicks: String(state.clicks), hints: String(state.hintsUsed) };
  for (const b of L.statBoxes) {
    ctx.fillStyle = 'rgba(255,255,255,0.045)'; rr(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(232,184,90,0.18)'; ctx.lineWidth = 1; rr(ctx, b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 5.5); ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.muted; ctx.font = `bold 6.8px ${FONT.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '1px'; ctx.fillText(b.id.toUpperCase(), b.x + b.w / 2, b.y + 7);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillStyle = b.id === 'time' ? COLORS.goldHi : COLORS.cream; ctx.font = `bold 12.5px ${FONT.mono}`;
    ctx.fillText(values[b.id], b.x + b.w / 2, b.y + 18);
  }
  const now = ui.nowMs || 0; const armed = ui.resetConfirmUntil && now < ui.resetConfirmUntil; for (const b of L.buttons) {
    const isHover = ui.hoverRegion === `hud:${b.id}`; const isReset = b.id === 'reset'; const label = isReset && armed ? 'SURE?' : b.id === 'sound' && ui.soundOn === false ? 'MUTED' : b.label;
    const fill = isReset && armed
      ? lg(ctx, 0, b.y, 0, b.y + b.h, [[0, '#a83636'], [1, '#5e1a1e']])
      : isHover ? lg(ctx, 0, b.y, 0, b.y + b.h, [[0, 'rgba(232,184,90,0.42)'], [1, 'rgba(150,100,36,0.34)']])
        : lg(ctx, 0, b.y, 0, b.y + b.h, [[0, 'rgba(60,72,104,0.65)'], [1, 'rgba(26,34,56,0.75)']]); ctx.fillStyle = fill; rr(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
    ctx.strokeStyle = isReset && armed ? 'rgba(255,150,140,0.9)' : isHover ? 'rgba(255,224,150,0.95)' : 'rgba(232,184,90,0.32)'; ctx.lineWidth = isHover || (isReset && armed) ? 1.5 : 1;
    rr(ctx, b.x + 0.6, b.y + 0.6, b.w - 1.2, b.h - 1.2, 5.6); ctx.stroke();
    ctx.fillStyle = isHover || armed ? '#fff6e0' : '#e3d6ba'; ctx.font = `bold 8px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0.6px'; ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 0.6); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    // Key badge.
    if (b.id === 'sound') {
      ctx.fillStyle = ui.soundOn === false ? '#ff8b82' : '#7be08a'; ctx.beginPath(); ctx.arc(b.x + 9, b.y + 7, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(ctx, b.x + 6, b.y + 1.6, b.w - 12, 1.2, 0.6); ctx.fill();
  }
  ctx.fillStyle = 'rgba(185,174,152,0.6)'; ctx.font = `500 8px ${FONT.sans}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
}

function drawInventory(ctx, state, ui) {
  const inv = L.inv; const now = ui.nowMs || 0; ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, inv.x + 2, inv.y + 3, inv.w, inv.h, 14); ctx.fill();
  ctx.fillStyle = lg(ctx, 0, inv.y, 0, inv.y + inv.h, [[0, 'rgba(30,24,30,0.97)'], [0.18, 'rgba(17,19,32,0.97)'], [1, 'rgba(8,11,21,0.98)']]); rr(ctx, inv.x, inv.y, inv.w, inv.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,90,0.55)'; ctx.lineWidth = 1.4; rr(ctx, inv.x + 0.7, inv.y + 0.7, inv.w - 1.4, inv.h - 1.4, 13.3); ctx.stroke();
  ctx.fillStyle = 'rgba(255,225,160,0.12)'; rr(ctx, inv.x + 18, inv.y + 1.2, inv.w - 36, 1.6, 1); ctx.fill(); ctx.restore();

  // Left: satchel info.
  const lx = inv.x + 14, ly = inv.y + 16; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLORS.gold; ctx.font = `bold 9.5px ${FONT.sans}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillText('SATCHEL', lx, ly); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = COLORS.muted; ctx.font = `600 9px ${FONT.mono}`; ctx.fillText(`${state.inventory.length}/${L.slotCount}`, lx + 66, ly);
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, ly + 10); ctx.lineTo(inv.x + 292, ly + 10); ctx.stroke();
  const hoverSlot = ui.hoverRegion && ui.hoverRegion.startsWith('slot:') ? Number(ui.hoverRegion.slice(5)) : -1; const hoverItem = hoverSlot >= 0 ? state.inventory[hoverSlot] : null;
  const focusItem = state.selectedItem || hoverItem; if (focusItem) {
    const def = ITEM_DEFS[focusItem]; ctx.fillStyle = state.selectedItem === focusItem ? COLORS.goldHi : COLORS.cream; ctx.font = `bold 12px ${FONT.sans}`;
    ctx.fillText(def.name.toUpperCase(), lx, ly + 24); ctx.fillStyle = COLORS.muted; ctx.font = `500 9.2px ${FONT.sans}`; const lines = wrapLines(ctx, def.desc, 262).slice(0, 2);
    lines.forEach((ln, i) => ctx.fillText(ln, lx, ly + 39 + i * 12)); if (state.selectedItem === focusItem) {
      ctx.fillStyle = COLORS.teal; ctx.font = `600 8.5px ${FONT.sans}`; ctx.fillText('SELECTED · CLICK A TARGET IN THE ROOM', lx, ly + 63);
    }
  } else {
    ctx.fillStyle = '#ddd4c2'; ctx.font = `600 10px ${FONT.sans}`; ctx.fillText('Pick a tool, then click the room.', lx, ly + 27); ctx.fillStyle = COLORS.muted; ctx.font = `500 9px ${FONT.sans}`;
    ctx.fillText('Press 1–8 to select · click again to drop.', lx, ly + 42); ctx.fillStyle = 'rgba(185,174,152,0.65)'; ctx.font = `500 9px ${FONT.sans}`;
    ctx.fillText('The torn note can be reread any time.', lx, ly + 56);
  }

  // Slots.
  for (let i = 0; i < L.slotCount; i++) {
    const x = L.slotStartX + i * L.slotStep, y = L.slotY, w = L.slotW, h = L.slotH; const id = state.inventory[i] || null; const selected = id && state.selectedItem === id;
    const hovered = ui.hoverRegion === `slot:${i}`; const pickedAt = id ? ui.pickupAt?.[id] : 0; const pop = pickedAt ? clamp((now - pickedAt) / 520, 0, 1) : 1;
    const lift = selected ? -4 : hovered ? -2 : 0; ctx.save(); ctx.translate(x + w / 2, y + h / 2 + lift); const sc = selected ? 1.04 : 1 + (pickedAt ? 0.22 * Math.sin(Math.PI * pop) * (1 - pop) : 0);
    ctx.scale(sc, sc);
    // Slot body.
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -w / 2 + 1.5, -h / 2 + 3, w, h, 10); ctx.fill(); const g = selected
      ? lg(ctx, 0, -h / 2, 0, h / 2, [[0, 'rgba(88,66,30,0.95)'], [1, 'rgba(34,28,22,0.96)']])
      : hovered ? lg(ctx, 0, -h / 2, 0, h / 2, [[0, 'rgba(44,58,90,0.95)'], [1, 'rgba(20,27,46,0.96)']])
        : lg(ctx, 0, -h / 2, 0, h / 2, [[0, 'rgba(30,38,62,0.92)'], [1, 'rgba(14,19,34,0.95)']]); ctx.fillStyle = g; rr(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill();
    if (selected) { ctx.shadowColor = 'rgba(255,200,90,0.85)'; ctx.shadowBlur = 16; }
    ctx.strokeStyle = selected ? '#ffe2a0' : hovered ? 'rgba(255,224,150,0.8)' : id ? 'rgba(232,184,90,0.34)' : 'rgba(120,130,155,0.22)'; ctx.lineWidth = selected ? 2.2 : 1.2;
    rr(ctx, -w / 2 + 0.8, -h / 2 + 0.8, w - 1.6, h - 1.6, 9.4); ctx.stroke(); ctx.shadowBlur = 0;
    // Inner recess.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; rr(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 7); ctx.stroke(); if (id) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.arc(0, -3, 23, 0, Math.PI * 2); ctx.fill(); drawItemIcon(ctx, id, 0, -4, 42);
      ctx.fillStyle = selected ? '#ffe9bd' : '#c9bfa9'; ctx.font = `bold 6.6px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(fitText(ctx, ITEM_DEFS[id].name.toUpperCase(), w - 8), 0, h / 2 - 10.5); if (selected) {
        const pulse = 0.5 + 0.5 * Math.sin((ui.t || 0) * 4.5); ctx.fillStyle = `rgba(255,224,150,${0.65 + 0.3 * pulse})`; ctx.beginPath(); ctx.arc(w / 2 - 9, -h / 2 + 9, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(130,142,170,0.2)'; ctx.font = `600 10px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('empty', 0, 2);
    }
    // Number badge.
    ctx.fillStyle = selected ? '#ffe2a0' : 'rgba(160,170,195,0.7)'; ctx.font = `bold 8px ${FONT.mono}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(String(i + 1), -w / 2 + 6, -h / 2 + 5); ctx.restore();
  }

  // Right: controls cheat-sheet.
  const rx = 956, ry = inv.y + 16; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLORS.gold; ctx.font = `bold 9.5px ${FONT.sans}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillText('CONTROLS', rx, ry); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(rx, ry + 10); ctx.lineTo(1252, ry + 10); ctx.stroke();
  const keys = [['H', 'Hint'], ['R', 'Reset'], ['M', 'Sound'], ['?', 'Help'], ['TAB', 'Focus'], ['ESC', 'Close']]; keys.forEach(([k, label], i) => {
    const col = i % 2, row = Math.floor(i / 2); const kx = rx + col * 150, ky = ry + 25 + row * 17; ctx.font = `bold 7.8px ${FONT.sans}`; const kw = Math.max(19, ctx.measureText(k).width + 10);
    ctx.fillStyle = 'rgba(58,68,96,0.85)'; rr(ctx, kx, ky - 7, kw, 14, 3.5); ctx.fill();
    ctx.strokeStyle = 'rgba(232,184,90,0.45)'; ctx.lineWidth = 1; rr(ctx, kx + 0.5, ky - 6.5, kw - 1, 13, 3); ctx.stroke();
    ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center'; ctx.fillText(k, kx + kw / 2, ky + 0.6); ctx.fillStyle = COLORS.muted; ctx.font = `500 9px ${FONT.sans}`; ctx.textAlign = 'left';
    ctx.fillText(label, kx + kw + 6, ky + 0.6);
  });
}

function drawToasts(ctx, ui) {
  if (!ui.toasts || !ui.toasts.length) return; const now = ui.nowMs || 0; let y = 50; const shown = ui.toasts.slice(-2).reverse(); for (const toast of shown) {
    const age = (now - toast.created) / 1000; const dur = toast.duration || 3.4; if (age > dur) continue; const alpha = Math.min(1, age / 0.18) * Math.min(1, (dur - age) / 0.35); ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1); const toneCol = toast.tone === 'gold' ? '#ffe2a0' : toast.tone === 'clue' ? '#8ceaff' : toast.tone === 'bad' ? '#ff9a90' : '#f4ead2';
    ctx.font = `600 11px ${FONT.sans}`; const lines = wrapLines(ctx, toast.text, toast.wide ? 540 : 420); let maxW = 0; for (const ln of lines) maxW = Math.max(maxW, ctx.measureText(ln).width);
    const w = Math.min(600, maxW + 46), h = 16 + lines.length * 15; const x = 640 - w / 2; const slide = (1 - easeOutCubic(clamp(age / 0.25, 0, 1))) * -8;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x + 2, y + slide + 3, w, h, 9); ctx.fill(); ctx.fillStyle = 'rgba(10,14,26,0.95)'; rr(ctx, x, y + slide, w, h, 9); ctx.fill();
    ctx.strokeStyle = toast.tone === 'clue' ? 'rgba(127,231,255,0.8)' : toast.tone === 'bad' ? 'rgba(255,130,120,0.85)' : 'rgba(232,184,90,0.85)';
    ctx.lineWidth = 1.4; rr(ctx, x + 0.7, y + slide + 0.7, w - 1.4, h - 1.4, 8.3); ctx.stroke();
    ctx.fillStyle = toneCol; ctx.beginPath(); ctx.arc(x + 17, y + slide + 8 + 7, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = toneCol; ctx.font = `600 11px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((ln, i) => ctx.fillText(ln, x + 29, y + slide + 15 + i * 15));
    ctx.restore(); y += h + 8;
  }
}

export function drawHud(ctx, state, ui, env) {
  regions = []; for (const b of L.buttons) regions.push({ id: `hud:${b.id}`, rect: b });
  for (let i = 0; i < L.slotCount; i++) regions.push({ id: `slot:${i}`, rect: { x: L.slotStartX + i * L.slotStep, y: L.slotY, w: L.slotW, h: L.slotH } });
  ui.objectives = (env && env.objectives) || getObjectives(state); drawObjectives(ctx, state, ui); drawLog(ctx, state); drawTopBar(ctx, state, ui); drawInventory(ctx, state, ui); drawToasts(ctx, ui);
}
