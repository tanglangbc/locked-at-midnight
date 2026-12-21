// Seeded RNG (mulberry32) so stars, dust, books and flavour picks are deterministic per seed.

export function mulberry32(seed) {
  let a = (seed >>> 0) || 0x9e3779b9; return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261; for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i); h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class RNG {
  constructor(seed = 1) {
    this.seed = (typeof seed === 'number' ? seed : hashString(String(seed))) >>> 0; this._next = mulberry32(this.seed);
  }
  next() { return this._next(); }
  range(a, b) { return a + (b - a) * this._next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this._next() * arr.length) % arr.length]; }
  chance(p) { return this._next() < p; }
  fork(salt = 0) { return new RNG((this.seed ^ Math.imul((salt | 0) + 1, 0x85ebca6b)) >>> 0); }
}

export function parseSeed(value) {
  if (value == null || value === '') return 1; const n = Number(value); if (Number.isFinite(n)) return Math.abs(Math.floor(n)) >>> 0; return hashString(String(value));
}
