// HUD: objective checklist, lock counter, message log, top stats/buttons, inventory bar, toasts and tooltips.

import { HUD as L, COLORS, FONT, HOTSPOTS, pointInRect, clamp, hexA, easeOutCubic, BADGE_POS, HOTSPOT_NUM, OBJECTIVE_NUM, OBJECTIVE_HOTSPOT, STEP_TO_OBJECTIVE, ITEM_TARGET_NUM, ITEM_TARGET_HOTSPOT } from './config.js'; import { ITEM_DEFS, formatTime, countLocksOpen, getObjectives } from './state.js';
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
    ctx.fillStyle = open ? color : '#9aa3b5'; ctx.font = `bold 7px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 18);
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
  ctx.font = `bold 13px ${FONT.sans}`; const w1 = ctx.measureText(line1).width; ctx.font = `600 11px ${FONT.sans}`; const w2 = line2 ? ctx.measureText(line2).width + 14 : 0;
  const w = Math.max(w1, w2) + 30; const hgt = line2 ? 48 : 32; let x = clamp(r.x + r.w / 2 - w / 2, 8, 1272 - w); let y = r.y - hgt - 12; if (y < 44) y = Math.min(614 - hgt, r.y + r.h + 12);
  // If it would sit under the HUD panels near the top-left, nudge down.
  if (x < 270 && y < 350) y = Math.max(y, r.y + r.h + 12); if (id === 'safe' || id === 'painting') y = Math.min(610 - hgt, r.y + r.h + 12);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 2, y + 3, w, hgt, 8); ctx.fill(); ctx.fillStyle = 'rgba(12,16,28,0.96)'; rr(ctx, x, y, w, hgt, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,130,0.85)'; ctx.lineWidth = 1.4; rr(ctx, x + 0.7, y + 0.7, w - 1.4, hgt - 1.4, 7.3); ctx.stroke();
  ctx.fillStyle = '#fff0cc'; ctx.font = `bold 13px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(line1, x + 15, y + (line2 ? 16 : 16)); if (line2) {
    ctx.fillStyle = COLORS.gold; ctx.font = `600 11px ${FONT.sans}`; ctx.beginPath(); ctx.arc(x + 19, y + 35, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.fillText(line2, x + 26, y + 35.5);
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


// ---- Unified interaction badges & guide arrows ----
// Every clickable hotspot gets the same brass disc; puzzle-chain hotspots are
// numbered 1-8 to match the objective list, flavour hotspots get a dot.
// Colour language is shared with the objective rows: gold = current target,
// green = done, grey = not yet.
export function currentObjectiveId(state) {
  return STEP_TO_OBJECTIVE[nextStep(state)] || null;
}

function badgeState(state, hotspotId) {
  const num = HOTSPOT_NUM[hotspotId];
  if (!num) return 'flavour';
  const objId = Object.keys(OBJECTIVE_NUM).find((k) => OBJECTIVE_NUM[k] === num);
  const rows = getObjectives(state);
  const row = rows.find((o) => o.id === objId);
  if (row && row.done) return 'done';
  if (currentObjectiveId(state) === objId) return 'current';
  return 'locked';
}

export function drawBadgeDisc(ctx, x, y, r, label, mode, t = 0) {
  const pulse = mode === 'current' ? 0.5 + 0.5 * Math.sin(t * 4.2) : 0;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 2, r, 0, Math.PI * 2); ctx.fill();
  const fill = mode === 'done' ? lg(ctx, x, y - r, x, y + r, [[0, '#9fe8a8'], [0.5, '#4da862'], [1, '#27663a']])
    : mode === 'current' ? lg(ctx, x, y - r, x, y + r, [[0, '#fff3c4'], [0.5, '#f0c56c'], [1, '#a5732c']])
    : mode === 'locked' ? lg(ctx, x, y - r, x, y + r, [[0, '#6d7686'], [0.5, '#454e5e'], [1, '#2a303c']])
    : lg(ctx, x, y - r, x, y + r, [[0, '#e8cf96'], [0.5, '#b98d45'], [1, '#6b4a1e']]);
  if (mode === 'current') { ctx.shadowColor = `rgba(255,205,100,${0.65 + 0.35 * pulse})`; ctx.shadowBlur = 10 + 7 * pulse; }
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = mode === 'locked' ? 'rgba(200,210,225,0.55)' : mode === 'flavour' ? 'rgba(255,240,205,0.9)' : 'rgba(58,38,12,0.9)'; ctx.lineWidth = mode === 'flavour' ? 2 : 1.6;
  ctx.beginPath(); ctx.arc(x, y, r - 0.8, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,250,230,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, r - 2.6, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke();
  if (label != null && label !== '') {
    ctx.fillStyle = mode === 'locked' ? '#d5dbe6' : '#2a1a08';
    ctx.font = `bold ${Math.round(r * 1.12)}px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(label), x, y + 0.8);
  } else {
    ctx.fillStyle = 'rgba(42,26,8,0.85)'; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,220,0.8)'; ctx.beginPath(); ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHotspotBadges(ctx, state, ui) {
  if (ui.modal === 'title' || ui.modal === 'win') return;
  for (const h of HOTSPOTS) {
    const pos = BADGE_POS[h.id]; if (!pos) continue;
    const mode = badgeState(state, h.id);
    const num = HOTSPOT_NUM[h.id];
    const r = mode === 'current' ? 13 : num ? 11.5 : 9.5;
    drawBadgeDisc(ctx, pos[0], pos[1], r, num || '', mode, ui.t || 0);
  }
}

function guideArrow(ctx, x0, y0, x1, y1, color, alpha, t) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy); if (len < 30) return;
  const ux = dx / len, uy = dy / len;
  const sx = x0 + ux * 16, sy = y0 + uy * 16, ex = x1 - ux * 20, ey = y1 - uy * 20;
  // Gentle arc so the line reads as a guide, not a laser.
  const mx = (sx + ex) / 2 - uy * Math.min(46, len * 0.12), my = (sy + ey) / 2 + ux * Math.min(46, len * 0.12);
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.setLineDash([8, 7]); ctx.lineDashOffset = -(t || 0) * 34;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); ctx.setLineDash([]);
  const ang = Math.atan2(ey - my, ex - mx);
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(ex + Math.cos(ang) * 7, ey + Math.sin(ang) * 7);
  ctx.lineTo(ex + Math.cos(ang + 2.55) * 11, ey + Math.sin(ang + 2.55) * 11);
  ctx.lineTo(ex + Math.cos(ang - 2.55) * 11, ey + Math.sin(ang - 2.55) * 11);
  ctx.closePath(); ctx.fill(); ctx.restore();
}

// Dashed guides tying the panels to the scene: current objective row -> its
// numbered badge, and the selected satchel item -> the badge it is used on.
export function drawGuideArrows(ctx, state, ui) {
  if (ui.modal) return;
  const cur = currentObjectiveId(state);
  if (cur) {
    const idx = (ui.objectives || getObjectives(state)).findIndex((o) => o.id === cur);
    const pos = BADGE_POS[OBJECTIVE_HOTSPOT[cur]];
    if (idx >= 0 && pos) {
      const rowY = L.objectives.y + 70 + idx * 18.5;
      guideArrow(ctx, L.objectives.x + L.objectives.w - 4, rowY, pos[0], pos[1], '#ffd970', 0.38, ui.t);
    }
  }
  if (state.selectedItem) {
    const i = state.inventory.indexOf(state.selectedItem);
    const pos = BADGE_POS[ITEM_TARGET_HOTSPOT[state.selectedItem]];
    if (i >= 0 && pos) {
      const sx = L.slotStartX + i * L.slotStep + L.slotW / 2;
      guideArrow(ctx, sx, L.slotY - 6, pos[0], pos[1], '#ffe2a0', 0.85, ui.t);
    }
  }
}

function drawObjectives(ctx, state, ui) {
  const p = L.objectives; panel(ctx, p.x, p.y, p.w, p.h); const now = ui.nowMs || 0; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLORS.gold; ctx.font = `bold 13px ${FONT.sans}`;
  ctx.fillText('OBJECTIVES', p.x + 14, p.y + 18); const rows = ui.objectives || []; ctx.fillStyle = COLORS.muted; ctx.font = `600 11px ${FONT.mono}`; ctx.textAlign = 'right';
  ctx.fillText(`${rows.filter((o) => o.done).length}/${rows.length || 8}`, p.x + p.w - 14, p.y + 18); ctx.textAlign = 'left';
  // Locks row.
  const open = countLocksOpen(state); ctx.fillStyle = COLORS.cream; ctx.font = `600 12px ${FONT.sans}`; ctx.fillText('Locks open:', p.x + 14, p.y + 40);
  ctx.fillStyle = open === 3 ? COLORS.green : COLORS.goldHi; ctx.font = `bold 13px ${FONT.mono}`; ctx.fillText(`${open}/3`, p.x + 96, p.y + 40);
  lockIcon(ctx, p.x + 182, p.y + 36, state.locks.silver, '#d7e1ee', 'SILVER'); lockIcon(ctx, p.x + 212, p.y + 36, state.locks.gold, '#ffd166', 'GOLD');
  lockIcon(ctx, p.x + 242, p.y + 36, state.locks.keypad, '#7fe7ff', 'KEYPAD'); ctx.strokeStyle = 'rgba(232,184,90,0.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(p.x + 12, p.y + 57); ctx.lineTo(p.x + p.w - 12, p.y + 57); ctx.stroke();

  const cur = currentObjectiveId(state); rows.forEach((o, i) => {
    const cy = p.y + 70 + i * 18.5; const done = o.done; const isCur = !done && cur === o.id;
    const at = ui.objDoneAt?.[o.id]; const anim = done ? (at ? clamp((now - at) / 480, 0, 1) : 1) : 0;
    if (done && anim < 1) {
      ctx.fillStyle = `rgba(110,230,150,${0.16 * (1 - anim)})`; rr(ctx, p.x + 8, cy - 9, p.w - 16, 18, 5); ctx.fill();
    }
    if (isCur) {
      const pulse = 0.5 + 0.5 * Math.sin(ui.t * 3.2);
      ctx.fillStyle = `rgba(255,205,100,${0.13 + 0.07 * pulse})`; rr(ctx, p.x + 8, cy - 9, p.w - 16, 18, 5); ctx.fill();
      ctx.strokeStyle = `rgba(255,217,112,${0.55 + 0.35 * pulse})`; ctx.lineWidth = 1.4; rr(ctx, p.x + 8.7, cy - 8.3, p.w - 17.4, 16.6, 4.5); ctx.stroke();
      ctx.fillStyle = '#ffd970'; rr(ctx, p.x + 8, cy - 9, 4, 18, 2); ctx.fill();
    }
    // Number disc matching the scene badge.
    drawBadgeDisc(ctx, p.x + 24, cy, 8.5, OBJECTIVE_NUM[o.id], done ? 'done' : isCur ? 'current' : 'locked', ui.t || 0);
    // Checkbox.
    const bx = p.x + 38, by = cy - 6.5; rr(ctx, bx, by, 13, 13, 3);
    ctx.fillStyle = done ? 'rgba(56,150,104,0.92)' : isCur ? 'rgba(90,64,20,0.85)' : 'rgba(6,9,17,0.75)'; ctx.fill();
    ctx.strokeStyle = done ? '#9ff0b5' : isCur ? '#ffd970' : 'rgba(150,158,175,0.55)'; ctx.lineWidth = 1.2; ctx.stroke(); if (done) {
      const pop = 1 + 0.28 * Math.sin(Math.PI * anim); ctx.save(); ctx.translate(bx + 6.5, by + 6.5); ctx.scale(pop, pop); ctx.translate(-(bx + 6.5), -(by + 6.5));
      drawCheck(ctx, bx - 0.3, by - 0.3, anim, '#f4fff6'); ctx.restore();
    }
    ctx.fillStyle = done ? '#a8e6b0' : isCur ? '#ffd970' : '#9aa3b5';
    ctx.font = `${isCur ? 'bold' : done ? '600' : '500'} 11px ${FONT.sans}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(fitText(ctx, o.text, p.w - 66), p.x + 57, cy + 0.5);
  });
}

function drawLog(ctx, state) {
  const p = L.log; panel(ctx, p.x, p.y, p.w, p.h, 10); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(232,184,90,0.9)'; ctx.font = `bold 10px ${FONT.sans}`;
  ctx.fillText('MESSAGE LOG', p.x + 14, p.y + 14); ctx.fillStyle = 'rgba(232,184,90,0.3)'; ctx.fillRect(p.x + 96, p.y + 14, p.w - 110, 1);
  const tones = { good: '#ffe2a0', clue: '#8ceaff', bad: '#ff938a', info: '#e8dfca' }; if (!state.log.length) {
    ctx.fillStyle = COLORS.muted; ctx.font = `italic 11.5px ${FONT.serif}`; ctx.fillText('The study waits in silence...', p.x + 14, p.y + 36);
    ctx.fillStyle = 'rgba(216,205,180,0.75)'; ctx.font = `500 10.5px ${FONT.sans}`; ctx.fillText('Click a numbered badge to begin.', p.x + 14, p.y + 55); return;
  }
  state.log.forEach((m, i) => {
    const y = p.y + 33 + i * 17; const col = tones[m.tone] || tones.info; ctx.fillStyle = col; if (i === 0) { ctx.shadowColor = col; ctx.shadowBlur = 5; }
    ctx.beginPath(); ctx.arc(p.x + 17, y, i === 0 ? 3 : 2.4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = i === 0 ? col : hexA(col.length === 7 ? col : '#e8dfca', i === 1 ? 0.85 : 0.65); ctx.font = `${i === 0 ? '600' : '500'} 10.5px ${FONT.sans}`;
    ctx.fillText(fitText(ctx, m.text, p.w - 36), p.x + 26, y + 0.5);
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
    ctx.fillStyle = COLORS.muted; ctx.font = `bold 8px ${FONT.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '1px'; ctx.fillText(b.id.toUpperCase(), b.x + b.w / 2, b.y + 7);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillStyle = b.id === 'time' ? COLORS.goldHi : COLORS.cream; ctx.font = `bold 14px ${FONT.mono}`;
    ctx.fillText(values[b.id], b.x + b.w / 2, b.y + 17.5);
  }
  const now = ui.nowMs || 0; const armed = ui.resetConfirmUntil && now < ui.resetConfirmUntil; for (const b of L.buttons) {
    const isHover = ui.hoverRegion === `hud:${b.id}`; const isReset = b.id === 'reset'; const label = isReset && armed ? 'SURE?' : b.id === 'sound' && ui.soundOn === false ? 'MUTED' : b.label;
    const fill = isReset && armed
      ? lg(ctx, 0, b.y, 0, b.y + b.h, [[0, '#a83636'], [1, '#5e1a1e']])
      : isHover ? lg(ctx, 0, b.y, 0, b.y + b.h, [[0, 'rgba(232,184,90,0.42)'], [1, 'rgba(150,100,36,0.34)']])
        : lg(ctx, 0, b.y, 0, b.y + b.h, [[0, 'rgba(60,72,104,0.65)'], [1, 'rgba(26,34,56,0.75)']]); ctx.fillStyle = fill; rr(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
    ctx.strokeStyle = isReset && armed ? 'rgba(255,150,140,0.9)' : isHover ? 'rgba(255,224,150,0.95)' : 'rgba(232,184,90,0.32)'; ctx.lineWidth = isHover || (isReset && armed) ? 1.5 : 1;
    rr(ctx, b.x + 0.6, b.y + 0.6, b.w - 1.2, b.h - 1.2, 5.6); ctx.stroke();
    ctx.fillStyle = isHover || armed ? '#fff6e0' : '#f0e4c8'; ctx.font = `bold 9.5px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
  const lx = inv.x + 14, ly = inv.y + 16; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLORS.gold; ctx.font = `bold 11px ${FONT.sans}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillText('SATCHEL', lx, ly); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = COLORS.muted; ctx.font = `600 11px ${FONT.mono}`; ctx.fillText(`${state.inventory.length}/${L.slotCount}`, lx + 76, ly);
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, ly + 10); ctx.lineTo(inv.x + 292, ly + 10); ctx.stroke();
  const hoverSlot = ui.hoverRegion && ui.hoverRegion.startsWith('slot:') ? Number(ui.hoverRegion.slice(5)) : -1; const hoverItem = hoverSlot >= 0 ? state.inventory[hoverSlot] : null;
  const focusItem = state.selectedItem || hoverItem; if (focusItem) {
    const def = ITEM_DEFS[focusItem]; ctx.fillStyle = state.selectedItem === focusItem ? COLORS.goldHi : COLORS.cream; ctx.font = `bold 13.5px ${FONT.sans}`;
    ctx.fillText(def.name.toUpperCase(), lx, ly + 25); ctx.fillStyle = COLORS.muted; ctx.font = `500 10.5px ${FONT.sans}`; const lines = wrapLines(ctx, def.desc, 262).slice(0, 2);
    lines.forEach((ln, i) => ctx.fillText(ln, lx, ly + 41 + i * 13)); if (state.selectedItem === focusItem) {
      ctx.fillStyle = COLORS.teal; ctx.font = `600 9.5px ${FONT.sans}`; ctx.fillText(`SELECTED · FOLLOW THE ARROW TO BADGE ${ITEM_TARGET_NUM[focusItem]}`, lx, ly + 66);
    }
  } else {
    ctx.fillStyle = '#f0e4c8'; ctx.font = `600 11.5px ${FONT.sans}`; ctx.fillText('Pick a tool, then click its badge.', lx, ly + 28); ctx.fillStyle = COLORS.muted; ctx.font = `500 10.5px ${FONT.sans}`;
    ctx.fillText('Press 1–8 to select · click again to drop.', lx, ly + 45); ctx.fillStyle = 'rgba(216,205,180,0.8)'; ctx.font = `500 10.5px ${FONT.sans}`;
    ctx.fillText('Gold badge = current target.', lx, ly + 61);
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
      ctx.fillStyle = selected ? '#ffe9bd' : '#e0d4b8'; ctx.font = `bold 7.6px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(fitText(ctx, ITEM_DEFS[id].name.toUpperCase(), w - 8), 0, h / 2 - 10.5);
      // Target chip: the numbered scene badge this item is used on.
      drawBadgeDisc(ctx, w / 2 - 11, -h / 2 + 11, 9, ITEM_TARGET_NUM[id], selected ? 'current' : 'flavour', ui.t || 0);
    } else {
      ctx.fillStyle = 'rgba(160,170,195,0.32)'; ctx.font = `600 11px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('empty', 0, 2);
    }
    // Number badge.
    ctx.fillStyle = selected ? '#ffe2a0' : 'rgba(190,200,220,0.85)'; ctx.font = `bold 9px ${FONT.mono}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(String(i + 1), -w / 2 + 6, -h / 2 + 5); ctx.restore();
  }

  // Right: next-target guide (the old key cheat-sheet duplicated the top
  // buttons, so it is merged away; keys still work and HELP lists them).
  const rx = 956, ry = inv.y + 16; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = COLORS.gold; ctx.font = `bold 11px ${FONT.sans}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px'; ctx.fillText('NEXT TARGET', rx, ry); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(232,184,90,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(rx, ry + 10); ctx.lineTo(1252, ry + 10); ctx.stroke();
  const cur = currentObjectiveId(state);
  if (cur) {
    const row = (ui.objectives || getObjectives(state)).find((o) => o.id === cur);
    drawBadgeDisc(ctx, rx + 16, ry + 34, 14, OBJECTIVE_NUM[cur], 'current', ui.t || 0);
    ctx.fillStyle = '#ffd970'; ctx.font = `bold 13px ${FONT.sans}`; ctx.textAlign = 'left';
    ctx.fillText(fitText(ctx, row ? row.text : '', 252), rx + 40, ry + 30);
    ctx.fillStyle = COLORS.muted; ctx.font = `500 10.5px ${FONT.sans}`;
    ctx.fillText(state.selectedItem ? 'Follow the dashed arrow to the badge.' : 'Find the gold badge in the room.', rx + 40, ry + 48);
    ctx.fillStyle = 'rgba(216,205,180,0.75)'; ctx.font = `500 10px ${FONT.sans}`;
    ctx.fillText('H hint · M sound · ? help', rx, ry + 63);
  } else {
    ctx.fillStyle = COLORS.green; ctx.font = `bold 13px ${FONT.sans}`; ctx.fillText('All locks open — escape!', rx, ry + 34);
  }
}

function drawToasts(ctx, ui) {
  if (!ui.toasts || !ui.toasts.length) return; const now = ui.nowMs || 0; let y = 50; const shown = ui.toasts.slice(-2).reverse(); for (const toast of shown) {
    const age = (now - toast.created) / 1000; const dur = toast.duration || 3.4; if (age > dur) continue; const alpha = Math.min(1, age / 0.18) * Math.min(1, (dur - age) / 0.35); ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1); const toneCol = toast.tone === 'gold' ? '#ffe2a0' : toast.tone === 'clue' ? '#8ceaff' : toast.tone === 'bad' ? '#ff9a90' : '#f4ead2';
    ctx.font = `600 12.5px ${FONT.sans}`; const lines = wrapLines(ctx, toast.text, toast.wide ? 540 : 420); let maxW = 0; for (const ln of lines) maxW = Math.max(maxW, ctx.measureText(ln).width);
    const w = Math.min(600, maxW + 46), h = 18 + lines.length * 17; const x = 640 - w / 2; const slide = (1 - easeOutCubic(clamp(age / 0.25, 0, 1))) * -8;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x + 2, y + slide + 3, w, h, 9); ctx.fill(); ctx.fillStyle = 'rgba(10,14,26,0.95)'; rr(ctx, x, y + slide, w, h, 9); ctx.fill();
    ctx.strokeStyle = toast.tone === 'clue' ? 'rgba(127,231,255,0.8)' : toast.tone === 'bad' ? 'rgba(255,130,120,0.85)' : 'rgba(232,184,90,0.85)';
    ctx.lineWidth = 1.4; rr(ctx, x + 0.7, y + slide + 0.7, w - 1.4, h - 1.4, 8.3); ctx.stroke();
    ctx.fillStyle = toneCol; ctx.beginPath(); ctx.arc(x + 17, y + slide + 8 + 7, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = toneCol; ctx.font = `600 12.5px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((ln, i) => ctx.fillText(ln, x + 29, y + slide + 17 + i * 17));
    ctx.restore(); y += h + 8;
  }
}

export function drawHud(ctx, state, ui, env) {
  regions = []; for (const b of L.buttons) regions.push({ id: `hud:${b.id}`, rect: b });
  for (let i = 0; i < L.slotCount; i++) regions.push({ id: `slot:${i}`, rect: { x: L.slotStartX + i * L.slotStep, y: L.slotY, w: L.slotW, h: L.slotH } });
  ui.objectives = (env && env.objectives) || getObjectives(state); drawObjectives(ctx, state, ui); drawLog(ctx, state); drawTopBar(ctx, state, ui); drawInventory(ctx, state, ui); drawToasts(ctx, ui);
}
