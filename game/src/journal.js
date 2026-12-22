// In-game clue journal: a data-driven catalogue of every clue, item and objective.
// Pure state helpers (journalEntries, handleJournalKey, hitJournal) never touch the DOM;
// only drawJournal needs a 2D canvas context.

import {
  ITEM_DEFS,
  OBJECTIVES,
  hasItem,
  isObjectiveDone,
  allLocksOpen,
  countLocksOpen,
} from './state.js';

const KIND_META = {
  clue:      { label: 'CLUE',      color: '#8ceaff', soft: 'rgba(140,234,255,0.15)', accent: '#4aa9cc' },
  item:      { label: 'ITEM',      color: '#ffe2a0', soft: 'rgba(255,226,160,0.15)', accent: '#c9933a' },
  objective: { label: 'OBJECTIVE', color: '#8ff0b0', soft: 'rgba(143,240,176,0.15)', accent: '#4fae76' },
};

const ITEM_LORE = {
  brassKey:    'Found tucked under the soil of the potted plant, still warm from the lamp.',
  screwdriver: 'A flat-head left in the desk drawer. It fits the wall vent screws perfectly.',
  tornNote:    'Torn from a larger page. The clockmaker wrote one line in a hurry and underlined the time twice.',
  silverKey:   'Hidden behind the wall vent. Its narrow bit is cut for the top lock on the study door.',
  brassGear:   'A small toothed wheel that fits the grandfather clock mechanism. It belongs in the clock base.',
  fuse:        'Stored in the clock base drawer. A healthy filament — the fuse box has an empty socket waiting.',
  goldenKey:   'Locked in the wall safe. Heavy and warm gold; it turns the middle lock on the door.',
  uvTorch:     'Kept beside the golden key in the safe. Its violet beam reveals ink that daylight hides.',
};

const OBJECTIVE_BODIES = {
  plant:  'The potted plant beside the telescope had freshly disturbed soil. Searching it uncovered the brass key.',
  drawer: 'The brass key turned in the desk drawer lock. Inside were a screwdriver and a torn note.',
  vent:   'The screwdriver opened the low wall vent. A silver key and a brass gear were hidden in the duct.',
  clock:  'The brass gear fitted the grandfather clock mechanism. The pendulum woke, the clock chimed, and the base drawer slid open with the fuse.',
  safe:   'The wall safe under the painting accepted 11 · 4 · 7. Inside sat the golden key and a UV torch.',
  power:  'The fuse slotted into the fuse box. The desk lamp brightened, the box turned green, and the door keypad came alive.',
  uv:     'The UV torch swept across the painting and revealed the hidden digits 7 2 9 1 burning in violet light.',
  escape: 'Silver lock, gold lock, keypad: all three opened. The heavy study door swung inward and the night air rushed in.',
};

const CLUE_DEFS = [
  {
    id: 'intro',
    kind: 'clue',
    title: 'Locked In at 11:47',
    body: 'The study door sealed behind you with three locks: a silver keyhole on top, a golden keyhole in the middle, and a dead keypad below.\n\nThe clock is stopped at 11:47. Search the room, read what the clockmaker left behind, and find a way out before midnight.',
    unlock: (s) => !!s.started,
  },
  {
    id: 'clue_note',
    kind: 'clue',
    title: 'The Torn Note',
    body: '"The clock remembers 11:47. The safe listens."\n\nThe note was folded in the desk drawer beside a screwdriver. It points to two places at once: the grandfather clock and the wall safe.',
    unlock: (s) => !!s.flags.drawerUnlocked,
  },
  {
    id: 'clue_clock',
    kind: 'clue',
    title: 'The Clock Remembers',
    body: 'The grandfather clock stopped at 11:47 and its base drawer was locked by the mechanism.\n\nFitting the brass gear woke the pendulum, made the clock chime, and slid the base drawer open. A ceramic fuse was resting inside.',
    unlock: (s) => !!s.flags.clockWound,
  },
  {
    id: 'clue_vent',
    kind: 'clue',
    title: 'Behind the Wall Vent',
    body: 'The flat-head screwdriver removed the low vent panel between the bookshelf and the clock.\n\nTucked inside the dark duct were a slender silver key and a loose brass gear.',
    unlock: (s) => !!s.flags.ventOpened,
  },
  {
    id: 'clue_safe',
    kind: 'clue',
    title: 'The Safe Listens',
    body: 'The wall safe below the painting listened for a time, not a word. Set to 11 · 4 · 7 — the hour and minutes frozen on the clock — its three dials released the bolt.\n\nInside were a golden key and a UV torch.',
    unlock: (s) => !!s.flags.safeOpened,
  },
  {
    id: 'clue_power',
    kind: 'clue',
    title: 'Power Restored',
    body: 'The fuse from the clock base fitted the empty socket in the fuse box. The desk lamp glowed warm again, the fuse box turned green, and the dead keypad by the door lit up.\n\nAll three locks can now be opened.',
    unlock: (s) => !!s.flags.powerOn,
  },
  {
    id: 'clue_uv',
    kind: 'clue',
    title: 'Ink Under Violet',
    body: 'Under the UV torch, letters and numbers hidden in the painting blazed into view:\n\n7   2   9   1\n\nFour digits for the door keypad. The light fades when the torch is switched off.',
    unlock: (s) => !!s.flags.uvRevealed,
  },
  {
    id: 'clue_locks',
    kind: 'clue',
    title: 'Three Locks, One Door',
    body: 'The heavy door on the right is barred by three locks stacked vertically:\n\n• Top — silver keyhole\n• Middle — golden keyhole\n• Bottom — four-digit keypad\n\nEach lock answers to a different clue found in the study.',
    unlock: (s) => countLocksOpen(s) >= 1,
  },
  {
    id: 'clue_keypad',
    kind: 'clue',
    title: 'The Door Keypad',
    body: 'The keypad below the door locks is dead until power is restored at the fuse box.\n\nOnce lit it accepts four digits. Something hidden in the study holds the code — perhaps the painting looks different under another kind of light.',
    unlock: (s) => !!s.flags.powerOn || !!s.locks.keypad,
  },
  {
    id: 'clue_escape',
    kind: 'clue',
    title: 'The Door Yields',
    body: 'Silver, gold and the four-digit keypad — all three locks read open at once. The heavy door swung inward on its hinge, and the way out opened before midnight.',
    unlock: (s) => allLocksOpen(s) || !!s.won,
  },
  {
    id: 'clue_hint',
    kind: 'clue',
    title: 'A Nudge from the House',
    body: 'You asked for a hint and the study answered. Hints arrive in tiers — first a nudge, then a guide, then the answer — and every hint you request is counted when your run is ranked.\n\nThe journal is here for what you have already discovered; hints are for what you have not.',
    unlock: (s) => s.hintsUsed > 0,
  },
];

const ITEM_DEFS_LIST = Object.keys(ITEM_DEFS).map((id) => {
  const def = ITEM_DEFS[id];
  const flagUnlock = {
    brassKey: (s) => !!s.flags.plantSearched,
    screwdriver: (s) => !!s.flags.drawerUnlocked,
    tornNote: (s) => !!s.flags.drawerUnlocked,
    silverKey: (s) => !!s.flags.ventOpened,
    brassGear: (s) => !!s.flags.ventOpened || !!s.flags.clockWound,
    fuse: (s) => !!s.flags.clockWound || !!s.flags.powerOn,
    goldenKey: (s) => !!s.flags.safeOpened,
    uvTorch: (s) => !!s.flags.safeOpened,
  }[id] || (() => false);
  return {
    id: `item_${id}`,
    kind: 'item',
    title: def.name,
    body: `${def.desc}\n\n${ITEM_LORE[id] || 'A useful object recovered from the study.'}`,
    unlock: (s) => hasItem(s, id) || flagUnlock(s),
  };
});

const OBJECTIVE_DEFS_LIST = OBJECTIVES.map((o) => ({
  id: `objective_${o.id}`,
  kind: 'objective',
  title: o.text,
  body: OBJECTIVE_BODIES[o.id] || `Objective recorded: ${o.text}.`,
  unlock: (s) => isObjectiveDone(s, o.id),
}));

const ENTRY_DEFS = [
  CLUE_DEFS[0],
  ...CLUE_DEFS.slice(1),
  ...ITEM_DEFS_LIST,
  ...OBJECTIVE_DEFS_LIST,
];

const DEFAULT_WINDOW = { x: 96, y: 70, w: 292, h: 286 };

function clampNum(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function pointInRect(r, x, y) {
  return !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function roundedRectPath(ctx, x, y, w, h, r) {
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

function logicalSize() {
  // The game always draws in a fixed 1280x720 logical space; the canvas
  // transform only letterboxes it, so panel geometry uses logical units.
  return { w: 1280, h: 720 };
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${text.slice(0, mid)}…`;
    if (ctx.measureText(candidate).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${text.slice(0, lo)}…` : '…';
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text ?? '').split('\n');
  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p].trim();
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth || !line) {
        line = test;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    if (p < paragraphs.length - 1 && paragraphs[p + 1].trim()) lines.push('');
  }
  return lines;
}

// Returns every journal entry currently unlocked by the supplied game state.
export function journalEntries(state) {
  if (!state) return [];
  const out = [];
  for (const def of ENTRY_DEFS) {
    let open = false;
    try {
      open = !!def.unlock(state);
    } catch {
      open = false;
    }
    if (!open) continue;
    const meta = KIND_META[def.kind] || KIND_META.clue;
    out.push({
      id: def.id,
      kind: def.kind,
      kindLabel: meta.label,
      title: def.title,
      body: def.body,
    });
  }
  return out;
}

export function createJournal(initialState = null) {
  const entries = initialState ? journalEntries(initialState) : [];
  return {
    open: false,
    selectedId: entries.length ? entries[0].id : null,
    entries,
    rows: [],
    hoverId: null,
    hoverClose: false,
    detailScroll: 0,
    listScroll: 0,
    detailMax: 0,
    listMax: 0,
    rowH: 46,
    listViewH: 0,
    panelRect: null,
    listRect: null,
    detailRect: null,
    closeRect: null,
    openedAt: 0,
    t: 0,
    pulse: 0,
  };
}

function ensureSelectedVisible(journal, index) {
  const rowH = journal.rowH || 46;
  const viewH = journal.listViewH || 360;
  const top = index * rowH;
  const bottom = top + rowH;
  const scroll = journal.listScroll || 0;
  if (top < scroll) journal.listScroll = top;
  else if (bottom > scroll + viewH) journal.listScroll = bottom - viewH;
  const max = journal.listMax || 0;
  journal.listScroll = clampNum(journal.listScroll, 0, max);
}

// Mouse-wheel / trackpad scrolling for the open journal.
// Hovering the entry list scrolls the list when it overflows; otherwise the detail column scrolls.
export function scrollJournal(journal, deltaY, x = null, y = null) {
  if (!journal || !journal.open) return false;
  const raw = Number(deltaY) || 0;
  if (!raw) return false;
  const step = clampNum(raw, -180, 180);
  const overList = x != null && y != null && pointInRect(journal.listRect, x, y);
  const detailCan = (journal.detailMax || 0) > 0;
  const listCan = (journal.listMax || 0) > 0;
  let target = 'detail';
  if (overList && listCan) target = 'list';
  else if (!detailCan && listCan) target = 'list';
  if (target === 'list') {
    journal.listScroll = clampNum((journal.listScroll || 0) + step, 0, journal.listMax || 0);
  } else {
    journal.detailScroll = clampNum((journal.detailScroll || 0) + step, 0, journal.detailMax || 0);
  }
  return true;
}

// Keyboard handling while the journal overlay is open.
// Returns 'close' | 'scroll' | 'select' | 'none' so the caller can preventDefault.
export function handleJournalKey(journal, key) {
  if (!journal || !journal.open) return 'none';
  if (key === 'Escape') {
    journal.open = false;
    journal.hoverId = null;
    journal.hoverClose = false;
    return 'close';
  }
  if (typeof key === 'string' && key.length === 1 && key.toLowerCase() === 'j') {
    journal.open = false;
    journal.hoverId = null;
    journal.hoverClose = false;
    return 'close';
  }
  const detailMax = journal.detailMax || 0;
  if (key === 'ArrowDown') {
    journal.detailScroll = clampNum((journal.detailScroll || 0) + 38, 0, detailMax);
    return 'scroll';
  }
  if (key === 'ArrowUp') {
    journal.detailScroll = clampNum((journal.detailScroll || 0) - 38, 0, detailMax);
    return 'scroll';
  }
  if (key === 'PageDown' || key === ' ') {
    journal.detailScroll = clampNum((journal.detailScroll || 0) + 160, 0, detailMax);
    return 'scroll';
  }
  if (key === 'PageUp') {
    journal.detailScroll = clampNum((journal.detailScroll || 0) - 160, 0, detailMax);
    return 'scroll';
  }
  if (key === 'Home') {
    journal.detailScroll = 0;
    return 'scroll';
  }
  if (key === 'End') {
    journal.detailScroll = detailMax;
    return 'scroll';
  }
  if (key === 'ArrowRight' || key === 'ArrowLeft' || key === 'Tab') {
    const entries = journal.entries || [];
    if (!entries.length) return 'none';
    let idx = entries.findIndex((e) => e.id === journal.selectedId);
    if (idx < 0) idx = 0;
    const dir = key === 'ArrowLeft' ? -1 : 1;
    idx = (idx + dir + entries.length) % entries.length;
    journal.selectedId = entries[idx].id;
    journal.detailScroll = 0;
    ensureSelectedVisible(journal, idx);
    return 'select';
  }
  return 'none';
}

export function hitJournal(journal, x, y) {
  if (!journal || !journal.open) return null;
  if (pointInRect(journal.closeRect, x, y)) return { type: 'close' };
  if (pointInRect(journal.panelRect, x, y)) {
    const rows = journal.rows || [];
    for (const row of rows) {
      if (pointInRect(row, x, y)) return { type: 'entry', id: row.id };
    }
    return { type: 'panel' };
  }
  return { type: 'backdrop' };
}

export function drawJournal(ctx, state, journal) {
  if (!ctx || !journal) return;
  const { w, h } = logicalSize(ctx);
  const entries = journalEntries(state);
  journal.entries = entries;
  if (!journal.selectedId || !entries.some((e) => e.id === journal.selectedId)) {
    journal.selectedId = entries.length ? entries[0].id : null;
    journal.detailScroll = 0;
  }
  const selectedIndex = Math.max(0, entries.findIndex((e) => e.id === journal.selectedId));
  if (selectedIndex >= 0 && journal.selectedId) journal.selectedId = entries[selectedIndex].id;

  const pw = Math.min(1000, Math.max(360, w - 96));
  const ph = Math.min(626, Math.max(300, h - 74));
  const px = Math.round((w - pw) / 2);
  const py = Math.round((h - ph) / 2);
  const panel = { x: px, y: py, w: pw, h: ph };
  const pad = 28;
  const headerH = 78;
  const footerH = 42;
  const colGap = 24;
  const listW = Math.min(344, Math.max(230, Math.round(pw * 0.35)));
  const bodyY = py + headerH;
  const bodyH = ph - headerH - footerH;
  const listRect = { x: px + pad, y: bodyY, w: listW, h: bodyH - 6 };
  const detailRect = {
    x: listRect.x + listW + colGap,
    y: bodyY,
    w: pw - pad * 2 - listW - colGap,
    h: bodyH - 6,
  };
  const closeRect = { x: px + pw - 54, y: py + 20, w: 32, h: 32 };
  journal.panelRect = panel;
  journal.listRect = listRect;
  journal.detailRect = detailRect;
  journal.closeRect = closeRect;
  journal.rows = [];
  journal.listViewH = listRect.h;

  // Backdrop dimming the study behind the journal.
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 13, 0.74)';
  ctx.fillRect(0, 0, w, h);
  const halo = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, Math.max(w, h) * 0.7);
  halo.addColorStop(0, 'rgba(64, 104, 168, 0.16)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Main panel.
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  roundedRectPath(ctx, px, py, pw, ph, 16);
  const panelGrad = ctx.createLinearGradient(px, py, px, py + ph);
  panelGrad.addColorStop(0, '#151f35');
  panelGrad.addColorStop(0.45, '#0e1628');
  panelGrad.addColorStop(1, '#090f1d');
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.restore();
  roundedRectPath(ctx, px, py, pw, ph, 16);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(232, 184, 90, 0.5)';
  ctx.stroke();
  roundedRectPath(ctx, px + 5, py + 5, pw - 10, ph - 10, 12);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(140, 234, 255, 0.08)';
  ctx.stroke();

  // Header.
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f6ecd6';
  ctx.font = "700 26px 'DejaVu Serif', Georgia, serif";
  ctx.fillText('CLUE JOURNAL', px + pad, py + 42);
  ctx.fillStyle = 'rgba(232, 184, 90, 0.85)';
  ctx.font = "600 12px 'DejaVu Sans', sans-serif";
  ctx.fillText(`${entries.length} ${entries.length === 1 ? 'ENTRY' : 'ENTRIES'} LOGGED`, px + pad, py + 62);
  ctx.fillStyle = 'rgba(200, 216, 240, 0.55)';
  ctx.font = "12px 'DejaVu Sans', sans-serif";
  ctx.fillText('Every clue, tool and objective you uncover is recorded here.', px + pad + 170, py + 62);

  // Close button.
  const closeHover = !!journal.hoverClose;
  roundedRectPath(ctx, closeRect.x, closeRect.y, closeRect.w, closeRect.h, 8);
  ctx.fillStyle = closeHover ? 'rgba(232, 184, 90, 0.24)' : 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = closeHover ? 'rgba(255, 226, 160, 0.85)' : 'rgba(232, 184, 90, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = closeHover ? '#fff3cf' : '#d9b36a';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(closeRect.x + 11, closeRect.y + 11);
  ctx.lineTo(closeRect.x + 21, closeRect.y + 21);
  ctx.moveTo(closeRect.x + 21, closeRect.y + 11);
  ctx.lineTo(closeRect.x + 11, closeRect.y + 21);
  ctx.stroke();
  ctx.restore();

  // Divider under header.
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 184, 90, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + pad, py + headerH - 12);
  ctx.lineTo(px + pw - pad, py + headerH - 12);
  ctx.stroke();

  // Left column: entry list.
  const rowH = journal.rowH || 46;
  const rowGap = 8;
  const contentH = entries.length ? entries.length * rowH + (entries.length - 1) * rowGap : 0;
  journal.listMax = Math.max(0, contentH - listRect.h + 6);
  journal.listScroll = clampNum(journal.listScroll || 0, 0, journal.listMax);

  ctx.save();
  ctx.beginPath();
  ctx.rect(listRect.x, listRect.y, listRect.w, listRect.h);
  ctx.clip();
  if (!entries.length) {
    ctx.fillStyle = 'rgba(200, 216, 240, 0.55)';
    ctx.font = "14px 'DejaVu Sans', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('Nothing recorded yet.', listRect.x + listRect.w / 2, listRect.y + 34);
    ctx.fillText('Explore the study to fill these pages.', listRect.x + listRect.w / 2, listRect.y + 56);
    ctx.textAlign = 'left';
  }
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const meta = KIND_META[entry.kind] || KIND_META.clue;
    const y = listRect.y + i * (rowH + rowGap) - journal.listScroll;
    if (y + rowH < listRect.y - 4 || y > listRect.y + listRect.h + 4) continue;
    const row = { x: listRect.x, y, w: listRect.w - 8, h: rowH, id: entry.id };
    journal.rows.push(row);
    const selected = entry.id === journal.selectedId;
    const hovered = entry.id === journal.hoverId;
    roundedRectPath(ctx, row.x, row.y, row.w, row.h, 9);
    if (selected) {
      const selGrad = ctx.createLinearGradient(row.x, row.y, row.x + row.w, row.y);
      selGrad.addColorStop(0, meta.soft);
      selGrad.addColorStop(1, 'rgba(255, 255, 255, 0.035)');
      ctx.fillStyle = selGrad;
    } else {
      ctx.fillStyle = hovered ? 'rgba(255, 255, 255, 0.075)' : 'rgba(255, 255, 255, 0.028)';
    }
    ctx.fill();
    ctx.lineWidth = selected ? 1.4 : 1;
    ctx.strokeStyle = selected ? `${meta.color}aa` : 'rgba(170, 190, 220, 0.12)';
    ctx.stroke();
    // Left accent strip.
    roundedRectPath(ctx, row.x, row.y + 7, 4, row.h - 14, 2);
    ctx.fillStyle = meta.color;
    ctx.globalAlpha = selected ? 1 : 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    // Kind tag.
    ctx.fillStyle = meta.color;
    ctx.font = "700 9px 'DejaVu Sans', sans-serif";
    ctx.fillText(meta.label, row.x + 16, row.y + 17);
    // Title.
    ctx.fillStyle = selected ? '#fff6e2' : '#c9d4e6';
    ctx.font = selected
      ? "700 14px 'DejaVu Sans', sans-serif"
      : "13px 'DejaVu Sans', sans-serif";
    const titleMax = row.w - 28;
    ctx.fillText(truncateText(ctx, entry.title, titleMax), row.x + 16, row.y + 34);
  }
  ctx.restore();
  // List scrollbar.
  if (journal.listMax > 0) {
    const trackX = listRect.x + listRect.w - 5;
    const trackY = listRect.y;
    const trackH = listRect.h;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    roundedRectPath(ctx, trackX, trackY, 3, trackH, 1.5);
    ctx.fill();
    const thumbH = Math.max(26, trackH * (trackH / (trackH + journal.listMax)));
    const thumbY = trackY + (trackH - thumbH) * (journal.listScroll / Math.max(1, journal.listMax));
    ctx.fillStyle = 'rgba(232, 184, 90, 0.55)';
    roundedRectPath(ctx, trackX, thumbY, 3, thumbH, 1.5);
    ctx.fill();
  }

  // Vertical rule between columns.
  ctx.strokeStyle = 'rgba(170, 190, 220, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(listRect.x + listRect.w + colGap / 2, bodyY + 4);
  ctx.lineTo(listRect.x + listRect.w + colGap / 2, bodyY + bodyH - 14);
  ctx.stroke();

  // Right column: selected entry detail.
  const selected = entries.find((e) => e.id === journal.selectedId) || null;
  if (selected) {
    const meta = KIND_META[selected.kind] || KIND_META.clue;
    const textX = detailRect.x + 6;
    const textW = detailRect.w - 24;
    ctx.font = "14.5px 'DejaVu Sans', sans-serif";
    const lines = wrapText(ctx, selected.body, textW);
    const headH = 82;
    const lineH = 21;
    let bodyHgt = 0;
    for (const line of lines) bodyHgt += line ? lineH : 11;
    const totalH = headH + bodyHgt + 18;
    journal.detailMax = Math.max(0, totalH - detailRect.h + 8);
    journal.detailScroll = clampNum(journal.detailScroll || 0, 0, journal.detailMax);

    ctx.save();
    ctx.beginPath();
    ctx.rect(detailRect.x, detailRect.y, detailRect.w, detailRect.h);
    ctx.clip();
    const top = detailRect.y - journal.detailScroll;
    // Kind marker.
    ctx.fillStyle = meta.color;
    ctx.font = "700 10px 'DejaVu Sans', sans-serif";
    ctx.fillText(`${meta.label}  ·  ENTRY ${selectedIndex + 1} OF ${entries.length}`, textX, top + 14);
    // Entry title.
    ctx.fillStyle = '#fff4dd';
    ctx.font = "700 25px 'DejaVu Serif', Georgia, serif";
    ctx.fillText(truncateText(ctx, selected.title, textW), textX, top + 46);
    // Rule under title.
    ctx.strokeStyle = `${meta.color}66`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(textX, top + 60);
    ctx.lineTo(textX + 62, top + 60);
    ctx.stroke();
    // Body text.
    ctx.font = "14.5px 'DejaVu Sans', sans-serif";
    ctx.fillStyle = '#d5deee';
    let y = top + headH;
    for (const line of lines) {
      if (!line) {
        y += 11;
        continue;
      }
      ctx.fillText(line, textX, y);
      y += lineH;
    }
    ctx.restore();

    // Detail scrollbar.
    if (journal.detailMax > 0) {
      const trackX = detailRect.x + detailRect.w - 6;
      const trackY = detailRect.y;
      const trackH = detailRect.h;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      roundedRectPath(ctx, trackX, trackY, 3, trackH, 1.5);
      ctx.fill();
      const thumbH = Math.max(28, trackH * (trackH / (trackH + journal.detailMax)));
      const thumbY = trackY + (trackH - thumbH) * (journal.detailScroll / Math.max(1, journal.detailMax));
      ctx.fillStyle = `${meta.color}99`;
      roundedRectPath(ctx, trackX, thumbY, 3, thumbH, 1.5);
      ctx.fill();
    }
  } else {
    journal.detailMax = 0;
    journal.detailScroll = 0;
  }

  // Footer hints.
  ctx.fillStyle = 'rgba(200, 216, 240, 0.55)';
  ctx.font = "12px 'DejaVu Sans', sans-serif";
  ctx.fillText('Click an entry to read it  ·  ↑ ↓ scroll  ·  ← → or Tab switch  ·  wheel to scroll', px + pad, py + ph - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(232, 184, 90, 0.85)';
  ctx.fillText('J / Esc to close', px + pw - pad, py + ph - 17);
  ctx.textAlign = 'left';
  ctx.restore();
}

export const JOURNAL_MODES = { DEFAULT_WINDOW, KIND_META };
