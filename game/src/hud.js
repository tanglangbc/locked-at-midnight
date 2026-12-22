// Heads-up display: objectives checklist with numbered brass badges, message
// log, satchel bar, four command buttons, toasts, hover highlight/tooltip and
// the dashed guide arrows tying a checklist row or selected item to its badge.
//
// The numbering is the interface: objective 4, badge 4 on the clock and the
// little "4" chip on the brass gear all mean the same step, so the player
// never has to guess where a thing goes. `g` holds the frame's context.

import {
  BADGE_POS, COLORS, FONT, HOTSPOTS, HUD, ITEM_TARGET_HOTSPOT,
  ITEM_TARGET_NUM, OBJECTIVE_HOTSPOT, OBJECTIVE_NUM, STEP_TO_OBJECTIVE,
  VIEW, clamp, hexA, pointInRect,
} from './config.js';
import { countLocksOpen, formatTime, getObjectives, ITEM_DEFS } from './state.js';
import { nextStep } from './puzzles.js';
import { drawItemIcon } from './items-art.js';

const TAU = Math.PI * 2;
let g = null;
const BUTTONS = [
  { id: 'hud:hint', label: 'HINT', key: 'H' },
  { id: 'hud:reset', label: 'RESET', key: 'R' },
  { id: 'hud:sound', label: 'SOUND', key: 'M' },
  { id: 'hud:help', label: 'HELP', key: '?' },
];

// ---------- geometry shared with input ----------

export function slotRect(i) {
  return { x: HUD.slotX0 + i * (HUD.slotSize + HUD.slotGap), y: HUD.slotY, w: HUD.slotSize, h: HUD.slotSize };
}
export function buttonRect(i) {
  return { x: HUD.buttonX0 + i * (HUD.buttonW + HUD.buttonGap), y: HUD.buttonY, w: HUD.buttonW, h: HUD.buttonH };
}
export function objectiveRowRect(i) {
  const o = HUD.objectives;
  return { x: o.x + 10, y: o.y + o.headH + i * o.rowH, w: o.w - 20, h: o.rowH };
}
export function getHudRegions() {
  const regions = [];
  for (let i = 0; i < 8; i++) {
    const r = slotRect(i);
    regions.push({ id: `slot:${i}`, ...r, rect: r });
  }
  BUTTONS.forEach((b, i) => {
    const r = buttonRect(i);
    regions.push({ id: b.id, ...r, rect: r });
  });
  return regions;
}
export function hitHud(x, y) {
  if (y < HUD.barY) return null;
  for (const region of getHudRegions()) {
    if (pointInRect(x, y, region.rect)) return region;
  }
  return null;
}

// ---------- painter's helpers ----------

// Greedy word wrap against the canvas's own measuring.
export function wrapLines(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    if (ctx.measureText(`${line} ${word}`).width <= maxWidth) line = `${line} ${word}`;
    else { lines.push(line); line = word; }
  }
  lines.push(line);
  return lines;
}
function rr(x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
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
function text(str, x, y, font, style, align = 'center', maxW) {
  g.font = font; g.fillStyle = style; g.textAlign = align; g.textBaseline = 'middle';
  if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
}
function panel(x, y, w, h, r = 12) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  rr(x, y, w, h, r); fill(COLORS.panel);
  g.restore();
  rr(x, y, w, h, r); stroke(COLORS.panelEdge, 1.6);
  rr(x + 4, y + 4, w - 8, h - 8, Math.max(4, r - 4));
  stroke('rgba(232,184,90,0.18)', 1);
}

// ---------- objectives & badges ----------

export function currentObjectiveId(state) {
  const open = getObjectives(state).find((o) => !o.done);
  return open ? open.id : null;
}
function badgeStatus(state, objectiveId) {
  const mine = getObjectives(state).find((o) => o.id === objectiveId);
  if (mine?.done) return 'done';
  return currentObjectiveId(state) === objectiveId ? 'current' : 'locked';
}

// One brass disc, three moods: gold and pulsing for the current target,
// green once done, dull grey while still locked away in the future.
export function drawBadgeDisc(ctx, x, y, num, status, t = 0, radius = 17) {
  g = ctx;
  const r = radius * (status === 'current' ? 1 + Math.sin(t * 3.4) * 0.09 : 1);
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 7; g.shadowOffsetY = 3;
  const stops = status === 'done' ? ['#b9f4c6', '#57d977', '#1e7a3c']
    : status === 'current' ? ['#fff3cf', '#f4c34e', '#9a6a26']
      : ['#aab3c4', '#6d7689', '#3c4356'];
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  gr.addColorStop(0, stops[0]); gr.addColorStop(0.55, stops[1]); gr.addColorStop(1, stops[2]);
  g.beginPath(); g.arc(x, y, r, 0, TAU); fill(gr);
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  stroke(status === 'locked' ? 'rgba(20,24,38,0.8)' : 'rgba(74,46,16,0.85)', 2);
  g.beginPath(); g.arc(x, y, r - 3.4, Math.PI * 1.05, Math.PI * 1.55);
  stroke('rgba(255,255,255,0.45)', 1.4);
  if (status === 'current') {
    g.beginPath(); g.arc(x, y, r + 5 + Math.sin(t * 3.4) * 2, 0, TAU);
    stroke(hexA(COLORS.brassBright, 0.55 + Math.sin(t * 3.4) * 0.3), 2.4);
  }
  text(String(num), x, y + 1, `bold ${Math.round(r * 1.05)}px ${FONT.sans}`,
    status === 'locked' ? '#e6eaf2' : '#2a1c08');
  g.restore();
}

export function drawHotspotBadges(ctx, state, ui) {
  g = ctx;
  if (!state.started && !ui.shotMode) return;
  for (const [objectiveId, hotspotId] of Object.entries(OBJECTIVE_HOTSPOT)) {
    const pos = BADGE_POS[hotspotId];
    if (pos) {
      drawBadgeDisc(g, pos.x, pos.y, OBJECTIVE_NUM[objectiveId],
        badgeStatus(state, objectiveId), ui.t);
    }
  }
}

// Dashed, gently marching arrow from a panel row or satchel slot to its badge.
function dashedArrow(x0, y0, x1, y1, t, color) {
  const bend = Math.max(36, Math.abs(x1 - x0) * 0.22);
  const cx = (x0 + x1) / 2; const cy = Math.min(y0, y1) - bend * 0.55;
  g.save();
  g.strokeStyle = color; g.lineWidth = 3; g.lineCap = 'round';
  g.setLineDash([9, 8]); g.lineDashOffset = -t * 42;
  g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = 5;
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
  g.setLineDash([]);
  const ang = Math.atan2(y1 - cy, x1 - cx); // head aligned with arrival
  g.beginPath();
  g.moveTo(x1 + Math.cos(ang) * 13, y1 + Math.sin(ang) * 13);
  g.lineTo(x1 + Math.cos(ang + 2.55) * 13, y1 + Math.sin(ang + 2.55) * 13);
  g.lineTo(x1 + Math.cos(ang - 2.55) * 13, y1 + Math.sin(ang - 2.55) * 13);
  g.closePath(); fill(color);
  g.restore();
}

export function drawGuideArrows(ctx, state, ui) {
  g = ctx;
  if (ui.modal || state.won) return;
  const objectiveId = currentObjectiveId(state);
  if (objectiveId && state.started) {
    const index = getObjectives(state).findIndex((o) => o.id === objectiveId);
    const row = objectiveRowRect(index);
    const badge = BADGE_POS[OBJECTIVE_HOTSPOT[objectiveId]];
    if (badge) {
      dashedArrow(row.x + row.w + 6, row.y + row.h / 2, badge.x - 22, badge.y,
        ui.t, hexA(COLORS.brassBright, 0.9));
    }
  }
  const selected = state.selectedItem;
  if (selected && ITEM_TARGET_HOTSPOT[selected]) {
    const slotIndex = state.inventory.indexOf(selected);
    const badge = BADGE_POS[ITEM_TARGET_HOTSPOT[selected]];
    if (slotIndex >= 0 && badge) {
      const slot = slotRect(slotIndex);
      dashedArrow(slot.x + slot.w / 2, slot.y - 8, badge.x, badge.y + 24,
        ui.t, hexA(COLORS.cyan, 0.92));
    }
  }
}

// ---------- hover / focus ----------

function focusHotspot(ui) {
  const id = ui.hover || ui.focusHotspot;
  if (!id || ui.modal) return null;
  return HOTSPOTS.find((h) => h.id === id) || null;
}

export function drawHotspotHighlight(ctx, state, ui, t) {
  g = ctx;
  const h = focusHotspot(ui);
  if (!h) return;
  const { x, y, w, h: hh } = h.rect;
  g.save();
  g.shadowColor = hexA(COLORS.brass, 0.8); g.shadowBlur = 14;
  rr(x - 4, y - 4, w + 8, hh + 8, 14);
  stroke(hexA(COLORS.brassBright, 0.75 + Math.sin(t * 5) * 0.25), 3);
  g.shadowBlur = 0;
  rr(x - 9, y - 9, w + 18, hh + 18, 18);
  stroke('rgba(255,243,207,0.5)', 1.2);
  g.restore();
}

export function drawHotspotTooltip(ctx, state, ui) {
  g = ctx;
  const h = focusHotspot(ui);
  if (!h) return;
  const num = { plant: 1, drawer: 2, vent: 3, clock: 4, safe: 5, fusebox: 6, painting: 7, door: 8, lockSilver: 8, lockGold: 8, lockKeypad: 8 }[h.id];
  const label = num ? `${num} · ${h.label}` : h.label;
  g.save();
  g.font = `bold 19px ${FONT.sans}`;
  const w = g.measureText(label).width + 34;
  const cx = clamp(h.rect.x + h.rect.w / 2, w / 2 + 10, VIEW.w - w / 2 - 10);
  let y = h.rect.y - 52;
  if (y < 12) y = h.rect.y + h.rect.h + 14;
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
  rr(cx - w / 2, y, w, 40, 20); fill('rgba(13,17,30,0.94)');
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  rr(cx - w / 2, y, w, 40, 20); stroke(COLORS.brass, 1.8);
  text(label, cx, y + 21, `bold 19px ${FONT.sans}`, COLORS.brassBright);
  g.restore();
}

// ---------- panels ----------

function drawObjectives(state, ui, objectives) {
  const o = HUD.objectives;
  const done = objectives.filter((x) => x.done).length;
  panel(o.x, o.y, o.w, o.headH + objectives.length * o.rowH + o.footH, 14);
  text('OBJECTIVES', o.x + 18, o.y + 24, `bold 19px ${FONT.serif}`, COLORS.brassBright, 'left');
  text(`${done}/8`, o.x + o.w - 18, o.y + 24, `bold 19px ${FONT.sans}`,
    done === 8 ? COLORS.green : COLORS.parchment, 'right');

  const currentId = currentObjectiveId(state);
  objectives.forEach((objective, i) => {
    const row = objectiveRowRect(i);
    const isCurrent = objective.id === currentId && !objective.done;
    if (isCurrent) {
      rr(row.x, row.y + 2, row.w, row.h - 4, 9);
      fill('rgba(232,184,90,0.16)');
      rr(row.x, row.y + 2, row.w, row.h - 4, 9);
      stroke('rgba(232,184,90,0.65)', 1.4);
    }
    const status = objective.done ? 'done' : isCurrent ? 'current' : 'locked';
    drawBadgeDisc(g, row.x + 17, row.y + row.h / 2, OBJECTIVE_NUM[objective.id], status, ui.t, 13.5);
    const doneAt = ui.objDoneAt?.[objective.id]; // tick ripple on completion
    if (objective.done && doneAt) {
      const k = clamp((ui.nowMs - doneAt) / 450, 0, 1);
      if (k < 1) {
        g.beginPath(); g.arc(row.x + 17, row.y + row.h / 2, 16 + k * 14, 0, TAU);
        stroke(hexA(COLORS.green, 1 - k), 3);
      }
    }
    let label = objective.text;
    if (objective.id === 'uv' && objective.done) label = 'UV code found: 7 2 9 1';
    if (objective.id === 'escape' && !objective.done) {
      label = `Unlock 3 locks (${countLocksOpen(state)}/3)`;
    }
    const font = `${isCurrent ? 'bold ' : ''}16.5px ${FONT.sans}`;
    text(label, row.x + 42, row.y + row.h / 2 + 1, font,
      objective.done ? 'rgba(159,230,176,0.85)'
        : isCurrent ? COLORS.brassBright : 'rgba(244,234,210,0.72)',
      'left', row.w - 48);
    if (objective.done) {
      g.font = font;
      const tw = Math.min(g.measureText(label).width, row.w - 48);
      g.strokeStyle = 'rgba(87,217,119,0.55)'; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(row.x + 42, row.y + row.h / 2 + 1);
      g.lineTo(row.x + 42 + tw, row.y + row.h / 2 + 1);
      g.stroke();
    }
  });

  const footY = o.y + o.headH + objectives.length * o.rowH + 12;
  g.strokeStyle = 'rgba(232,184,90,0.3)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(o.x + 18, footY - 6); g.lineTo(o.x + o.w - 18, footY - 6); g.stroke();
  const lockDefs = [['silver', COLORS.silver, 'SILVER'], ['gold', COLORS.gold, 'GOLD'],
    ['keypad', COLORS.cyan, 'KEYPAD']];
  lockDefs.forEach(([key, color, label], i) => {
    const cx = o.x + 48 + i * 80;
    const open = state.locks[key];
    const lit = key === 'keypad' && state.flags.powerOn && !open;
    g.beginPath(); g.arc(cx, footY + 14, 11, 0, TAU);
    fill(open ? COLORS.green : lit ? hexA(COLORS.cyan, 0.85) : 'rgba(90,100,124,0.55)');
    g.beginPath(); g.arc(cx, footY + 14, 11, 0, TAU);
    stroke(open ? '#b9f4c6' : color, 2);
    text(open ? '✓' : '✕', cx, footY + 15, `bold 13px ${FONT.sans}`,
      open ? '#0d2b16' : COLORS.parchment);
    text(label, cx, footY + 36, `bold 11.5px ${FONT.sans}`,
      open ? COLORS.green : 'rgba(244,234,210,0.75)');
  });

  const step = nextStep(state);
  if (state.won || step === 'done') {
    text('NEXT TARGET · ESCAPED ✓', o.x + o.w / 2, footY + 60,
      `bold 15px ${FONT.sans}`, COLORS.green);
  } else {
    text(`NEXT TARGET → BADGE ${OBJECTIVE_NUM[STEP_TO_OBJECTIVE[step]]}`,
      o.x + o.w / 2, footY + 60, `bold 15px ${FONT.sans}`, COLORS.brassBright);
  }
}

function drawLogAndStats(state) {
  const { x, y, w } = HUD.log;
  text(`⏱ ${formatTime(state.elapsedSeconds)}`, x + 4, y + 13,
    `bold 17px ${FONT.mono}`, COLORS.brassBright, 'left');
  text(`Clicks ${state.clicks} · Hints ${state.hintsUsed} · Locks ${countLocksOpen(state)}/3`,
    x + 104, y + 13, `15px ${FONT.sans}`, 'rgba(244,234,210,0.85)', 'left');
  g.font = `15.5px ${FONT.sans}`;
  let ly = y + 40;
  state.log.slice(0, 2).forEach((entry, i) => { // newest bright, older fading
    const color = i === 0
      ? (entry.tone === 'bad' ? '#ffb3ab' : entry.tone === 'clue' ? COLORS.cyan : COLORS.parchment)
      : 'rgba(203,189,156,0.62)';
    for (const line of wrapLines(g, entry.text, w - 8).slice(0, i === 0 ? 2 : 1)) {
      if (ly > y + 76) break;
      text(line, x + 4, ly, `15.5px ${FONT.sans}`, color, 'left');
      ly += 19;
    }
  });
  if (!state.log.length) {
    text('Follow the numbered badges.', x + 4, ly, `15.5px ${FONT.sans}`,
      'rgba(203,189,156,0.7)', 'left');
  }
}

function drawSatchel(state, ui) {
  for (let i = 0; i < 8; i++) {
    const r = slotRect(i);
    const id = state.inventory[i];
    const selected = id && state.selectedItem === id;
    const hovered = ui.hoverRegion === `slot:${i}`;
    const lift = selected ? -6 : hovered && id ? -3 : 0;
    rr(r.x + 2, r.y + 5, r.w, r.h, 12); fill('rgba(0,0,0,0.45)'); // contact shadow
    rr(r.x, r.y + lift, r.w, r.h, 12);
    fill(lg(r.x, r.y + lift, r.x, r.y + lift + r.h, selected
      ? [[0, '#5a4517'], [1, '#33270d']]
      : id ? [[0, '#2c3550'], [1, '#171e33']]
        : [[0, 'rgba(28,34,54,0.75)'], [1, 'rgba(16,20,36,0.75)']]));
    rr(r.x, r.y + lift, r.w, r.h, 12);
    if (!id) g.setLineDash([5, 5]);
    stroke(selected ? COLORS.brassBright
      : hovered && id ? COLORS.brass
        : id ? 'rgba(232,184,90,0.5)' : 'rgba(139,147,167,0.35)', selected ? 3 : 1.8);
    g.setLineDash([]);
    if (id) {
      const pickedAt = ui.pickupAt?.[id];
      const pop = pickedAt ? 1 + Math.max(0, 0.35 - (ui.nowMs - pickedAt) / 900) : 1;
      drawItemIcon(g, id, r.x + r.w / 2, r.y + lift + 27, 44 * pop);
      text(ITEM_DEFS[id].short.toUpperCase(), r.x + r.w / 2, r.y + lift + r.h - 10,
        `bold 11.5px ${FONT.sans}`, selected ? COLORS.brassBright : COLORS.parchment,
        'center', r.w - 6);
      const num = ITEM_TARGET_NUM[id]; // chip: the badge this item belongs to
      if (num) drawBadgeDisc(g, r.x + r.w - 4, r.y + lift + 4, num, selected ? 'current' : 'done', ui.t, 12);
    } else {
      text('·', r.x + r.w / 2, r.y + r.h / 2, `15px ${FONT.sans}`, 'rgba(139,147,167,0.5)');
    }
    text(String(i + 1), r.x + 6, r.y + lift + 11, `bold 11px ${FONT.mono}`,
      'rgba(203,189,156,0.65)', 'left');
  }
}

function drawButtons(state, ui) {
  BUTTONS.forEach((button, i) => {
    const r = buttonRect(i);
    const hovered = ui.hoverRegion === button.id;
    const confirming = button.id === 'hud:reset' && ui.resetConfirmUntil > ui.nowMs;
    const pressed = button.id === 'hud:sound' && !ui.soundOn;
    rr(r.x + 2, r.y + 5, r.w, r.h, 12); fill('rgba(0,0,0,0.45)');
    rr(r.x, r.y + (hovered ? -2 : 0), r.w, r.h, 12);
    fill(lg(r.x, r.y, r.x, r.y + r.h, confirming
      ? [[0, '#a52a30'], [1, '#5f141a']]
      : hovered ? [[0, '#4a3a16'], [1, '#2c2210']]
        : [[0, '#2c3550'], [1, '#171e33']]));
    rr(r.x, r.y + (hovered ? -2 : 0), r.w, r.h, 12);
    stroke(confirming ? COLORS.red : hovered ? COLORS.brassBright : 'rgba(232,184,90,0.55)',
      hovered || confirming ? 2.6 : 1.8);
    text(confirming ? 'SURE?' : button.label, r.x + r.w / 2, r.y + 24,
      `bold 17px ${FONT.sans}`,
      confirming ? '#ffe1dd' : pressed ? COLORS.grey : COLORS.parchment);
    const sub = button.id === 'hud:sound' ? (ui.soundOn ? 'on · M' : 'muted · M')
      : button.id === 'hud:hint' ? `used ${state.hintsUsed} · H` : `key ${button.key}`;
    text(sub, r.x + r.w / 2, r.y + 46, `12.5px ${FONT.sans}`, 'rgba(203,189,156,0.8)');
  });
}

function drawToasts(ui) {
  if (!ui.toasts?.length) return;
  let y = VIEW.roomH - 34;
  for (const toast of [...ui.toasts].reverse()) { // newest nearest the bar
    const age = (ui.nowMs - toast.created) / 1000;
    if (age > toast.duration) continue;
    const alpha = Math.min(clamp(age / 0.22, 0, 1), clamp((toast.duration - age) / 0.45, 0, 1));
    g.font = `bold 18px ${FONT.sans}`;
    const maxW = toast.wide ? 880 : 620;
    const lines = wrapLines(g, toast.text, maxW - 44).slice(0, 2);
    const w = Math.min(maxW, Math.max(...lines.map((l) => g.measureText(l).width)) + 48);
    const h = lines.length * 24 + 20;
    const x = VIEW.w / 2 - w / 2; const top = y - h;
    g.save();
    g.globalAlpha = alpha;
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    rr(x, top, w, h, 14); fill('rgba(13,17,30,0.94)');
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    rr(x, top, w, h, 14);
    stroke(toast.tone === 'bad' ? COLORS.red
      : toast.tone === 'clue' ? COLORS.cyan
        : toast.tone === 'gold' ? COLORS.gold : COLORS.brass, 2);
    lines.forEach((line, i) => {
      text(line, VIEW.w / 2, top + 22 + i * 24, `bold 18px ${FONT.sans}`,
        toast.tone === 'bad' ? '#ffd9d4' : COLORS.parchment);
    });
    g.restore();
    y = top - 10;
  }
}

// ---------- the whole HUD ----------

export function drawHud(ctx, state, ui, opts = {}) {
  g = ctx;
  drawObjectives(state, ui, opts.objectives || getObjectives(state));
  g.fillStyle = lg(0, HUD.barY, 0, VIEW.h,
    [[0, '#1d2440'], [0.12, '#141b30'], [1, '#0a0e1a']]);
  g.fillRect(0, HUD.barY, VIEW.w, HUD.barH);
  g.fillStyle = COLORS.brassDeep; g.fillRect(0, HUD.barY, VIEW.w, 3);
  g.fillStyle = hexA(COLORS.brassBright, 0.75); g.fillRect(0, HUD.barY, VIEW.w, 1.2);
  g.fillStyle = 'rgba(232,184,90,0.16)';
  g.fillRect(324, HUD.barY + 12, 1.5, HUD.barH - 24);
  g.fillRect(876, HUD.barY + 12, 1.5, HUD.barH - 24);
  drawLogAndStats(state);
  drawSatchel(state, ui);
  drawButtons(state, ui);
  drawToasts(ui);
  if (state.selectedItem && ITEM_DEFS[state.selectedItem] && !ui.modal) {
    const label = `${ITEM_DEFS[state.selectedItem].name} selected — click badge `
      + `${ITEM_TARGET_NUM[state.selectedItem]} to use it (Esc to drop)`;
    g.font = `bold 16px ${FONT.sans}`;
    const w = g.measureText(label).width + 36;
    const x = clamp(HUD.slotX0 + 4 * (HUD.slotSize + HUD.slotGap) - w / 2, 12, VIEW.w - w - 12);
    const y = HUD.barY - 118;
    rr(x, y, w, 34, 17); fill('rgba(13,17,30,0.9)');
    rr(x, y, w, 34, 17); stroke(hexA(COLORS.cyan, 0.7), 1.6);
    text(label, x + w / 2, y + 18, `bold 16px ${FONT.sans}`, COLORS.cyan);
  }
}
