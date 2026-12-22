// LOCKED AT MIDNIGHT — shared constants, palette, layout rects and hotspot registry.

export const VIEW = { w: 1280, h: 720, roomH: 624 };

export const FONT = {
  serif: "'P052', Georgia, 'DejaVu Serif', serif",
  display: "'C059', 'P052', Georgia, 'DejaVu Serif', serif",
  sans: "'DejaVu Sans', 'Trebuchet MS', sans-serif",
  mono: "'DejaVu Sans Mono', 'Courier New', monospace",
};

export const COLORS = {
  ink: '#0b0d16',
  panel: 'rgba(11, 15, 27, 0.88)',
  panel2: 'rgba(20, 26, 44, 0.92)',
  gold: '#e8b85a',
  goldHi: '#ffe2a0',
  goldLo: '#9a6a26',
  cream: '#f4ead2',
  muted: '#d8cdb4',
  dim: '#a89a80',
  teal: '#5fe0c2',
  cyan: '#7fe7ff',
  violet: '#b78cff',
  danger: '#ff6b6b',
  green: '#7be08a',
  silver: '#d7e1ee',
  wood: '#4a2a18',
  woodDark: '#24130c',
};

export const HUD = {
  objectives: { x: 12, y: 10, w: 262, h: 216 },
  log: { x: 12, y: 234, w: 262, h: 74 },
  titlePlate: { x: 512, y: 8, w: 324, h: 30 },
  stats: { x: 958, y: 10, w: 310, h: 66 },
  statBoxes: [
    { id: 'time', x: 966, y: 15, w: 94, h: 24 },
    { id: 'clicks', x: 1065, y: 15, w: 94, h: 24 },
    { id: 'hints', x: 1164, y: 15, w: 94, h: 24 },
  ],
  buttons: [
    { id: 'hint', x: 966, y: 44, w: 70, h: 26, key: 'H', label: 'HINT' },
    { id: 'reset', x: 1041, y: 44, w: 70, h: 26, key: 'R', label: 'RESET' },
    { id: 'sound', x: 1116, y: 44, w: 70, h: 26, key: 'M', label: 'SOUND' },
    { id: 'help', x: 1191, y: 44, w: 67, h: 26, key: '?', label: 'HELP' },
  ],
  inv: { x: 10, y: 626, w: 1260, h: 88 },
  slotStartX: 308,
  slotY: 634,
  slotStep: 80,
  slotW: 72,
  slotH: 72,
  slotCount: 8,
};

// Geometry shared by room-art.js (drawing) and config.js (hotspots) so hit areas match the art.
export const GEO = {
  floorY: 505,
  window: { cx: 454, top: 30, w: 148, bottom: 262 },
  bookshelf: { x: 18, y: 350, w: 170, h: 214 },
  clock: {
    x: 262, y: 62, w: 82, h: 520,
    face: { x: 303, y: 150, r: 36 },
    drawer: { x: 276, y: 498, w: 54, h: 32 },
  },
  vent: { x: 194, y: 468, w: 54, h: 60 },
  desk: {
    x: 348, y: 388, w: 316, top: 388, frontBottom: 550,
    drawer: { x: 386, y: 416, w: 96, h: 46 },
  },
  lamp: { x: 378, y: 318, w: 92, h: 70 },
  painting: { x: 684, y: 58, w: 268, h: 232 },
  safe: { x: 766, y: 322, w: 104, h: 132, dialX: 818, dialY: 384, dialR: 24 },
  fusebox: { x: 990, y: 128, w: 64, h: 104 },
  globe: { cx: 712, cy: 458, r: 40 },
  telescope: { pivotX: 938, pivotY: 452, tipX: 896, tipY: 331 },
  sconce: { x: 612, y: 206 },
  plant: { x: 1019, y: 520, w: 66, h: 82, cx: 1052 },
  door: { x: 1092, y: 80, w: 178, h: 534, slabX: 1104, slabY: 94, slabW: 156, slabH: 506 },
  doorLocks: {
    silver: { x: 1118, y: 187, w: 84, h: 54, cx: 1160, cy: 214 },
    gold: { x: 1118, y: 253, w: 84, h: 54, cx: 1160, cy: 280 },
    keypad: { x: 1116, y: 308, w: 88, h: 100, cx: 1160, cy: 358 },
  },
  rug: { cx: 620, topY: 546, bottomY: 626, topW: 500, bottomW: 780 },
};

// Hotspots are listed in hit-test priority: locks before their door, plant before telescope.
export const HOTSPOTS = [
  { id: 'lockSilver', target: 'lockSilver', rect: GEO.doorLocks.silver, label: 'Door Lock · Silver' },
  { id: 'lockGold', target: 'lockGold', rect: GEO.doorLocks.gold, label: 'Door Lock · Gold' },
  { id: 'lockKeypad', target: 'lockKeypad', rect: GEO.doorLocks.keypad, label: 'Door Lock · Keypad' },
  { id: 'plant', target: 'plant', rect: { x: 1004, y: 400, w: 84, h: 204 }, label: 'Potted Plant' },
  { id: 'fusebox', target: 'fusebox', rect: { x: 984, y: 122, w: 76, h: 116 }, label: 'Fuse Box' },
  { id: 'safe', target: 'safe', rect: { x: 758, y: 314, w: 120, h: 148 }, label: 'Wall Safe' },
  { id: 'painting', target: 'painting', rect: GEO.painting, label: 'Painting · Est. 1847' },
  { id: 'drawer', target: 'drawer', rect: { x: 380, y: 412, w: 108, h: 56 }, label: 'Desk Drawer' },
  { id: 'lamp', target: 'lamp', rect: GEO.lamp, label: 'Desk Lamp' },
  { id: 'vent', target: 'vent', rect: GEO.vent, label: 'Vent Panel' },
  { id: 'clock', target: 'clock', rect: { x: 258, y: 60, w: 90, h: 524 }, label: 'Grandfather Clock' },
  { id: 'telescope', target: 'telescope', rect: { x: 884, y: 322, w: 100, h: 280 }, label: 'Telescope' },
  { id: 'globe', target: 'globe', rect: { x: 660, y: 404, w: 104, h: 176 }, label: 'Globe' },
  { id: 'bookshelf', target: 'bookshelf', rect: GEO.bookshelf, label: 'Bookshelf' },
  { id: 'sconce', target: 'sconce', rect: { x: 586, y: 160, w: 54, h: 92 }, label: 'Wall Candles' },
  { id: 'window', target: 'window', rect: { x: 378, y: 28, w: 152, h: 238 }, label: 'Moonlit Window' },
  { id: 'rug', target: 'rug', rect: { x: 300, y: 566, w: 660, h: 58 }, label: 'Worn Rug' },
  { id: 'door', target: 'door', rect: { x: 1092, y: 80, w: 178, h: 534 }, label: 'Heavy Door' },
];

export const SEED_DEFAULT = 1;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function easeOutCubic(t) { const u = 1 - clamp(t, 0, 1); return 1 - u * u * u; }
export function easeInOut(t) { const x = clamp(t, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
export function hexA(hex, a) {
  const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
export function pointInRect(x, y, r) {
  return !!r && x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;
}

// Unified interaction badges: every clickable hotspot carries the same brass
// disc. The eight puzzle-chain hotspots are numbered 1-8 to match the
// objective list; flavour hotspots carry a plain dot in the same disc.
export const OBJECTIVE_NUM = { plant: 1, drawer: 2, vent: 3, clock: 4, safe: 5, power: 6, uv: 7, escape: 8 };
export const OBJECTIVE_HOTSPOT = { plant: 'plant', drawer: 'drawer', vent: 'vent', clock: 'clock', safe: 'safe', power: 'fusebox', uv: 'painting', escape: 'door' };
// puzzles.nextStep() speaks in step ids; the HUD speaks in objective ids.
export const STEP_TO_OBJECTIVE = { plant: 'plant', drawer: 'drawer', vent: 'vent', clock: 'clock', safe: 'safe', fuse: 'power', painting: 'uv', lockSilver: 'escape', lockGold: 'escape', lockKeypad: 'escape', door: 'escape', done: null };
// Which numbered scene badge each satchel item is used on (chip + arrow).
export const ITEM_TARGET_NUM = { brassKey: 2, screwdriver: 3, tornNote: 5, silverKey: 8, brassGear: 4, fuse: 6, goldenKey: 8, uvTorch: 7 };
export const ITEM_TARGET_HOTSPOT = { brassKey: 'drawer', screwdriver: 'vent', tornNote: 'safe', silverKey: 'lockSilver', brassGear: 'clock', fuse: 'fusebox', goldenKey: 'lockGold', uvTorch: 'painting' };
// Badge centre per hotspot, placed on a corner of the object it marks.
export const BADGE_POS = {
  plant: [1032, 466], drawer: [388, 420], vent: [200, 474], clock: [338, 76],
  safe: [772, 328], fusebox: [1022, 116], painting: [692, 66], door: [1102, 90],
  lockSilver: [1126, 194], lockGold: [1126, 260], lockKeypad: [1124, 316],
  lamp: [386, 326], telescope: [896, 340], globe: [670, 414], bookshelf: [28, 360],
  sconce: [594, 170], window: [388, 38], rug: [312, 576],
};
export const HOTSPOT_NUM = { plant: 1, drawer: 2, vent: 3, clock: 4, safe: 5, fusebox: 6, painting: 7, door: 8 };
