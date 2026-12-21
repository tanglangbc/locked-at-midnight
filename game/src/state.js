// Pure game state: items, objectives, inventory rules, achievements and rank. No DOM, no side effects.

export const MAX_ITEMS = 8;

export const ITEM_DEFS = {
  brassKey:     { name: 'Brass Key',   short: 'Brass Key',   desc: 'Small, warm, and recently acquainted with a flowerpot.' },
  screwdriver:  { name: 'Screwdriver', short: 'Screwdriver', desc: 'Flat-head. Good for screws, vents and stubborn ideas.' },
  tornNote:     { name: 'Torn Note',   short: 'Torn Note',   desc: 'Click to reread. "The clock remembers 11:47. The safe listens."' },
  silverKey:    { name: 'Silver Key',  short: 'Silver Key',  desc: 'Cold, slender, and clearly meant for the top lock.' },
  brassGear:    { name: 'Brass Gear',  short: 'Brass Gear',  desc: 'A toothed wheel with a missing-home look about it.' },
  fuse:         { name: 'Fuse',        short: 'Fuse',        desc: 'A ceramic fuse with a healthy filament. The house wants it back.' },
  goldenKey:    { name: 'Golden Key',  short: 'Golden Key',  desc: 'Heavy and gleaming. It belongs in the middle lock.' },
  uvTorch:      { name: 'UV Torch',    short: 'UV Torch',    desc: 'A violet beam that makes hidden ink confess.' },
};

export const ITEM_ORDER = Object.keys(ITEM_DEFS);

export const OBJECTIVES = [
  { id: 'plant',  text: 'Search the potted plant' },
  { id: 'drawer', text: 'Unlock the desk drawer' },
  { id: 'vent',   text: 'Open the wall vent' },
  { id: 'clock',  text: 'Wind the clock & take the fuse' },
  { id: 'safe',   text: 'Crack the wall safe' },
  { id: 'power',  text: 'Restore power at the fuse box' },
  { id: 'uv',     text: 'Scan the painting with UV' },
  { id: 'escape', text: 'Unlock 3 locks & escape' },
];

export const ACHIEVEMENTS = [
  { id: 'first_key',      name: 'First Key',      desc: 'Found the brass key in the plant',    icon: 'key' },
  { id: 'clock_winder',   name: 'Clock Winder',   desc: 'Restarted the grandfather clock',     icon: 'gear' },
  { id: 'safe_cracker',   name: 'Safe Cracker',   desc: 'Opened the safe with 11 · 4 · 7',     icon: 'dial' },
  { id: 'lights_on',      name: 'Lights On',      desc: 'Restored power with the fuse',        icon: 'bolt' },
  { id: 'uv_detective',   name: 'UV Detective',   desc: 'Revealed 7291 on the painting',       icon: 'eye' },
  { id: 'escape_artist',  name: 'Escape Artist',  desc: 'Unlocked all three locks and escaped', icon: 'door' },
  { id: 'no_hints',       name: 'No Hints',       desc: 'Escaped without asking for a hint',   icon: 'feather' },
  { id: 'under_3_min',    name: 'Under 3 Minutes', desc: 'Escaped in less than 3:00',          icon: 'clock' },
];

export function createState() {
  return {
    started: false,
    won: false,
    elapsedSeconds: 0,
    clicks: 0,
    hintsUsed: 0,
    hintTier: 0,
    hintStep: '',
    inventory: [],
    selectedItem: null,
    log: [],
    logSeq: 0,
    flags: {
      plantSearched: false,
      drawerUnlocked: false,
      ventOpened: false,
      clockWound: false,
      safeOpened: false,
      powerOn: false,
      uvRevealed: false,
    },
    locks: { silver: false, gold: false, keypad: false },
    dialAttempts: 0,
    keypadAttempts: 0,
    achievements: [],
    rank: null,
  };
}

export function hasItem(state, id) {
  return state.inventory.includes(id);
}

export function addItem(state, id) {
  if (!ITEM_DEFS[id]) throw new Error(`Unknown item: ${id}`); if (hasItem(state, id)) return false; if (state.inventory.length >= MAX_ITEMS) return false; state.inventory.push(id); return true;
}

export function removeItem(state, id) {
  const i = state.inventory.indexOf(id); if (i < 0) return false; state.inventory.splice(i, 1); if (state.selectedItem === id) state.selectedItem = null; return true;
}

// Clicking the selected item again deselects it. Returns the resulting selection.
export function selectItem(state, id) {
  if (id == null || !hasItem(state, id)) {
    state.selectedItem = null; return null;
  }
  state.selectedItem = state.selectedItem === id ? null : id; return state.selectedItem;
}

export function addLog(state, text, tone = 'info') {
  state.log.unshift({ id: ++state.logSeq, text, tone }); if (state.log.length > 3) state.log.length = 3;
}

export function countLocksOpen(state) {
  return (state.locks.silver ? 1 : 0) + (state.locks.gold ? 1 : 0) + (state.locks.keypad ? 1 : 0);
}

export function allLocksOpen(state) {
  return !!(state.locks.silver && state.locks.gold && state.locks.keypad);
}

export function isObjectiveDone(state, id) {
  switch (id) {
    case 'plant': return state.flags.plantSearched;
    case 'drawer': return state.flags.drawerUnlocked;
    case 'vent': return state.flags.ventOpened;
    case 'clock': return state.flags.clockWound;
    case 'safe': return state.flags.safeOpened;
    case 'power': return state.flags.powerOn;
    case 'uv': return state.flags.uvRevealed;
    case 'escape': return state.won || allLocksOpen(state);
    default: return false;
  }
}

export function getObjectives(state) {
  return OBJECTIVES.map((o) => ({ ...o, done: isObjectiveDone(state, o.id) }));
}

export function countObjectivesDone(state) {
  return OBJECTIVES.reduce((n, o) => n + (isObjectiveDone(state, o.id) ? 1 : 0), 0);
}

// Unlocks any earned achievements on the state and returns the newly unlocked definitions.
export function checkAchievements(state) {
  const earned = {
    first_key: state.flags.plantSearched,
    clock_winder: state.flags.clockWound,
    safe_cracker: state.flags.safeOpened,
    lights_on: state.flags.powerOn,
    uv_detective: state.flags.uvRevealed,
    escape_artist: state.won,
    no_hints: state.won && state.hintsUsed === 0,
    under_3_min: state.won && state.elapsedSeconds < 180,
  }; const fresh = []; for (const a of ACHIEVEMENTS) {
    if (earned[a.id] && !state.achievements.includes(a.id)) {
      state.achievements.push(a.id); fresh.push(a);
    }
  }
  return fresh;
}

export function computeRank(state) {
  if (!state.won) return null; if (state.hintsUsed === 0 && state.elapsedSeconds < 180) return 'S'; if (state.hintsUsed <= 1 && state.elapsedSeconds <= 300) return 'A';
  if (state.hintsUsed <= 4 && state.elapsedSeconds <= 480) return 'B'; return 'C';
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0)); const m = Math.floor(s / 60); return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function inventoryCount(state) {
  return state.inventory.length;
}
