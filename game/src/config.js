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
  muted: '#b9ae98',
  dim: '#7f7667',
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
  objectives: { x: 12, y: 10, w: 246, h: 228 },
  log: { x: 12, y: 246, w: 246, h: 98 },
  titlePlate: { x: 512, y: 8, w: 324, h: 30 },
  stats: { x: 950, y: 10, w: 320, h: 72 },
  statBoxes: [
    { id: 'time', x: 958, y: 16, w: 98, h: 26 },
    { id: 'clicks', x: 1061, y: 16, w: 98, h: 26 },
    { id: 'hints', x: 1164, y: 16, w: 98, h: 26 },
  ],
  buttons: [
    { id: 'hint', x: 958, y: 47, w: 73, h: 29, key: 'H', label: 'HINT' },
    { id: 'reset', x: 1036, y: 47, w: 73, h: 29, key: 'R', label: 'RESET' },
    { id: 'sound', x: 1114, y: 47, w: 73, h: 29, key: 'M', label: 'SOUND' },
    { id: 'help', x: 1192, y: 47, w: 73, h: 29, key: '?', label: 'HELP' },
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
  safe: { x: 778, y: 322, w: 110, h: 132, dialX: 833, dialY: 384, dialR: 24 },
  fusebox: { x: 990, y: 128, w: 64, h: 104 },
  globe: { cx: 712, cy: 458, r: 40 },
  telescope: { pivotX: 960, pivotY: 452, tipX: 918, tipY: 331 },
  sconce: { x: 612, y: 206 },
  plant: { x: 1012, y: 520, w: 66, h: 82, cx: 1045 },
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
  { id: 'plant', target: 'plant', rect: { x: 1000, y: 386, w: 92, h: 218 }, label: 'Potted Plant' },
  { id: 'fusebox', target: 'fusebox', rect: { x: 984, y: 122, w: 76, h: 116 }, label: 'Fuse Box' },
  { id: 'safe', target: 'safe', rect: { x: 770, y: 314, w: 126, h: 148 }, label: 'Wall Safe' },
  { id: 'painting', target: 'painting', rect: GEO.painting, label: 'Painting · Est. 1847' },
  { id: 'drawer', target: 'drawer', rect: { x: 380, y: 412, w: 108, h: 56 }, label: 'Desk Drawer' },
  { id: 'lamp', target: 'lamp', rect: GEO.lamp, label: 'Desk Lamp' },
  { id: 'vent', target: 'vent', rect: GEO.vent, label: 'Vent Panel' },
  { id: 'clock', target: 'clock', rect: { x: 258, y: 60, w: 90, h: 524 }, label: 'Grandfather Clock' },
  { id: 'telescope', target: 'telescope', rect: { x: 904, y: 322, w: 106, h: 280 }, label: 'Telescope' },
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
