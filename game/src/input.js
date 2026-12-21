// Pointer and keyboard plumbing: logical-coordinate mapping, hotspot hit testing and focus navigation.

import { VIEW, HOTSPOTS, pointInRect } from './config.js';

export function toLogical(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect(); const x = ((clientX - r.left) / Math.max(1, r.width)) * VIEW.w; const y = ((clientY - r.top) / Math.max(1, r.height)) * VIEW.h; return { x, y };
}

// Hotspots are checked in priority order (locks before door, plant before telescope).
export function hitHotspot(x, y) {
  for (const h of HOTSPOTS) {
    if (pointInRect(x, y, h.rect)) return h;
  }
  return null;
}

export function getHotspot(id) {
  return HOTSPOTS.find((h) => h.id === id) || null;
}

export function hotspotCenter(h) {
  return { x: h.rect.x + h.rect.w / 2, y: h.rect.y + h.rect.h / 2 };
}

// Tab order — gameplay objects first, scenery second.
const FOCUS_ORDER = [
  'plant', 'drawer', 'vent', 'clock', 'safe', 'fusebox', 'painting',
  'lockSilver', 'lockGold', 'lockKeypad', 'door', 'lamp', 'telescope', 'globe',
  'bookshelf', 'window', 'sconce', 'rug',
];

export function cycleHotspot(currentId, dir = 1) {
  const idx = FOCUS_ORDER.indexOf(currentId); const next = idx < 0 ? (dir > 0 ? 0 : FOCUS_ORDER.length - 1) : (idx + dir + FOCUS_ORDER.length) % FOCUS_ORDER.length; return getHotspot(FOCUS_ORDER[next]);
}

// Spatial arrow-key focus: pick the nearest hotspot in the pressed direction.
export function arrowHotspot(currentId, key) {
  const cur = getHotspot(currentId); if (!cur) return cycleHotspot(null, 1); const c0 = hotspotCenter(cur); const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const d = dirs[key]; if (!d) return cur; let best = null, bestScore = Infinity; for (const id of FOCUS_ORDER) {
    if (id === cur.id) continue; const h = getHotspot(id); const c = hotspotCenter(h); const dx = c.x - c0.x, dy = c.y - c0.y; const primary = dx * d[0] + dy * d[1]; if (primary <= 12) continue;
    const perp = Math.abs(dx * d[1] - dy * d[0]); const score = primary + perp * 1.7; if (score < bestScore) { bestScore = score; best = h; }
  }
  return best || cur;
}

export function attachInput(canvas, handlers) {
  const move = (e) => {
    const p = toLogical(canvas, e.clientX, e.clientY); handlers.move?.(p.x, p.y, e);
  }; const down = (e) => {
    const p = toLogical(canvas, e.clientX, e.clientY); try { canvas.focus({ preventScroll: true }); } catch { /* ignore */ }
    handlers.down?.(p.x, p.y, e); try { canvas.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
  }; const up = (e) => {
    const p = toLogical(canvas, e.clientX, e.clientY); handlers.up?.(p.x, p.y, e); try { canvas.releasePointerCapture?.(e.pointerId); } catch { /* ignore */ }
  }; const leave = () => handlers.leave?.(); const wheel = (e) => {
    e.preventDefault(); const p = toLogical(canvas, e.clientX, e.clientY); handlers.wheel?.(p.x, p.y, e.deltaY, e);
  }; const context = (e) => {
    e.preventDefault(); const p = toLogical(canvas, e.clientX, e.clientY); handlers.context?.(p.x, p.y, e);
  }; const key = (e) => handlers.key?.(e);

  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', leave); canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('contextmenu', context); window.addEventListener('keydown', key);
  return () => {
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('contextmenu', context); window.removeEventListener('keydown', key);
  };
}
