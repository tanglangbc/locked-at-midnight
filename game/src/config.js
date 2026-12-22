// Shared layout, palette and geometry for the study.
//
// The canvas is a fixed logical stage (1280x720): the room occupies the top
// 624 pixels, the bottom 96 are the satchel/button bar. Every clickable
// object is registered once in HOTSPOTS, and the art, input layer and HUD
// badges all read positions from that table, so a hotspot can never drift
// away from the thing it is drawn on.

export const VIEW = { w: 1280, h: 720, roomH: 624 };

export const FONT = {
  serif: "'Palatino Linotype', 'Book Antiqua', Georgia, 'Times New Roman', serif",
  sans: "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif",
  mono: "'Consolas', 'DejaVu Sans Mono', monospace",
};

// Brass, walnut and midnight-blue: the whole room is mixed from these.
export const COLORS = {
  ink: '#0b0f1c', panel: 'rgba(13, 17, 30, 0.92)',
  panelSoft: 'rgba(20, 26, 44, 0.88)', panelEdge: 'rgba(232, 184, 90, 0.55)',
  parchment: '#f4ead2', parchmentDim: '#cbbd9c',
  brass: '#e8b85a', brassBright: '#ffe2a0', brassDeep: '#9a6a26',
  gold: '#f4c34e', silver: '#c3d0dd',
  green: '#57d977', greenDeep: '#1e7a3c',
  red: '#ff6b5e', redDeep: '#8a1f24',
  violet: '#b78cff', cyan: '#8ceaff', grey: '#8b93a7',
  wallTop: '#2b3350', wallBottom: '#1a2138',
  floorTop: '#4a3220', floorBottom: '#2a1c10',
  wood: '#6b4423', woodDark: '#402812', woodLight: '#8a5a30',
};

// Bottom bar + objectives panel geometry, laid out by hud.js.
export const HUD = {
  barY: VIEW.roomH, barH: VIEW.h - VIEW.roomH,
  log: { x: 14, y: VIEW.roomH + 8, w: 302, h: 80 },
  slotSize: 62, slotGap: 7, slotY: VIEW.roomH + 17, slotX0: 332,
  buttonW: 88, buttonH: 62, buttonGap: 8, buttonY: VIEW.roomH + 17, buttonX0: 884,
  objectives: { x: 14, y: 14, w: 254, rowH: 30, headH: 44, footH: 90 },
};

// Room furniture rectangles, shared by room-art.js (drawing) and HOTSPOTS.
export const GEO = {
  window: { x: 292, y: 46, w: 124, h: 216 },
  bookshelf: { x: 434, y: 62, w: 130, h: 368 },
  sconce: { x: 580, y: 96, w: 44, h: 76 },
  clock: { x: 640, y: 48, w: 106, h: 528 },
  painting: { x: 748, y: 54, w: 170, h: 202 },
  safe: { x: 764, y: 296, w: 138, h: 140 },
  fusebox: { x: 966, y: 132, w: 62, h: 92 },
  desk: { x: 286, y: 442, w: 292, h: 142 },
  drawer: { x: 378, y: 472, w: 146, h: 58 },
  lamp: { x: 296, y: 344, w: 66, h: 104 },
  candles: { x: 436, y: 396, w: 58, h: 52 },
  globe: { x: 508, y: 360, w: 64, h: 88 },
  vent: { x: 574, y: 452, w: 60, h: 74 },
  telescope: { x: 892, y: 336, w: 104, h: 238 },
  plant: { x: 1000, y: 420, w: 82, h: 158 },
  rug: { x: 356, y: 540, w: 560, h: 72 },
  door: { x: 1094, y: 42, w: 164, h: 540 },
  lockSilver: { x: 1128, y: 178, w: 64, h: 64 },
  lockGold: { x: 1128, y: 254, w: 64, h: 64 },
  lockKeypad: { x: 1128, y: 330, w: 64, h: 64 },
  floorY: 492,
};

// Clickable objects in hit-test priority order: door locks before the door,
// small desk objects before the rug. `target` is the verb puzzles.js speaks;
// `label` is the hover tooltip.
function spot(id, rect, label) {
  return { id, target: id, label, rect: { ...rect }, x: rect.x, y: rect.y, w: rect.w, h: rect.h };
}
export const HOTSPOTS = [
  spot('lockSilver', GEO.lockSilver, 'Silver lock — top'),
  spot('lockGold', GEO.lockGold, 'Golden lock — middle'),
  spot('lockKeypad', GEO.lockKeypad, 'Keypad lock — bottom'),
  spot('plant', GEO.plant, 'Potted plant'),
  spot('drawer', GEO.drawer, 'Desk drawer'),
  spot('vent', GEO.vent, 'Wall vent'),
  spot('clock', GEO.clock, 'Grandfather clock — 11:47'),
  spot('safe', GEO.safe, 'Wall safe'),
  spot('fusebox', GEO.fusebox, 'Fuse box'),
  spot('painting', GEO.painting, 'Portrait of E. Voss'),
  spot('door', GEO.door, 'Heavy door — three locks'),
  spot('lamp', GEO.lamp, 'Desk lamp'),
  spot('candles', GEO.candles, 'Candles'),
  spot('globe', GEO.globe, 'Globe'),
  spot('telescope', GEO.telescope, 'Telescope'),
  spot('bookshelf', GEO.bookshelf, 'Bookshelf'),
  spot('window', GEO.window, 'Window — midnight'),
  spot('sconce', GEO.sconce, 'Wall sconce'),
  spot('rug', GEO.rug, 'Rug'),
];

// The eight chain objects carry numbered brass badges matching the objective
// list: "objective 4" and the disc stamped 4 are visibly the same thing.
export const OBJECTIVE_NUM = {
  plant: 1, drawer: 2, vent: 3, clock: 4, safe: 5, power: 6, uv: 7, escape: 8,
};
export const OBJECTIVE_HOTSPOT = {
  plant: 'plant', drawer: 'drawer', vent: 'vent', clock: 'clock',
  safe: 'safe', power: 'fusebox', uv: 'painting', escape: 'door',
};
// puzzles.js speaks in steps; the checklist speaks in objectives.
export const STEP_TO_OBJECTIVE = {
  plant: 'plant', drawer: 'drawer', vent: 'vent', clock: 'clock', safe: 'safe',
  fuse: 'power', painting: 'uv', lockSilver: 'escape', lockGold: 'escape',
  lockKeypad: 'escape', door: 'escape', done: 'escape',
};
export const HOTSPOT_NUM = {
  plant: 1, drawer: 2, vent: 3, clock: 4, safe: 5, fusebox: 6, painting: 7,
  door: 8, lockSilver: 8, lockGold: 8, lockKeypad: 8,
};
// Badge discs tucked onto a corner of their object, clear of its details.
export const BADGE_POS = {
  plant: { x: 1006, y: 436 }, drawer: { x: 386, y: 466 },
  vent: { x: 580, y: 446 }, clock: { x: 648, y: 62 },
  safe: { x: 772, y: 304 }, fusebox: { x: 972, y: 140 },
  painting: { x: 756, y: 62 }, door: { x: 1102, y: 56 },
};
// Each satchel item advertises the badge it belongs to; selecting it draws a
// dashed arrow from its slot to that badge.
export const ITEM_TARGET_HOTSPOT = {
  brassKey: 'drawer', screwdriver: 'vent', tornNote: 'clock',
  silverKey: 'door', brassGear: 'clock', fuse: 'fusebox',
  goldenKey: 'door', uvTorch: 'painting',
};
export const ITEM_TARGET_NUM = Object.fromEntries(
  Object.entries(ITEM_TARGET_HOTSPOT).map(([item, hs]) => [item, HOTSPOT_NUM[hs]]),
);

// ---------- small numeric / colour helpers ----------

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function easeOutCubic(t) {
  const u = clamp(t, 0, 1);
  return 1 - (1 - u) ** 3;
}
export function easeInOut(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2;
}
// '#e8b85a' + alpha -> 'rgba(232,184,90,a)'. Accepts #rgb and #rrggbb.
export function hexA(hex, alpha) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(alpha, 0, 1)})`;
}
export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
