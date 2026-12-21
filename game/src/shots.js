// Staged, genuinely reachable game states for deterministic screenshots: ?shot=cover|room|keypad|win&seed=1

import { createState, addItem, checkAchievements, computeRank, getObjectives } from './state.js'; import { interact, attemptSafe, attemptKeypad, SAFE_CODE, KEYPAD_CODE } from './puzzles.js';

export const SHOT_NAMES = ['cover', 'room', 'keypad', 'win']; export function isShotName(name) { return SHOT_NAMES.includes(name); }

function playChain(s, until) {
  const steps = [
    ['plant', () => interact(s, 'plant')],
    ['drawer', () => interact(s, 'drawer', 'brassKey')],
    ['vent', () => interact(s, 'vent', 'screwdriver')],
    ['clock', () => interact(s, 'clock')],
    ['safe', () => attemptSafe(s, SAFE_CODE)],
    ['power', () => interact(s, 'fusebox', 'fuse')],
    ['uv', () => interact(s, 'painting', 'uvTorch')],
    ['silver', () => interact(s, 'lockSilver', 'silverKey')],
    ['gold', () => interact(s, 'lockGold', 'goldenKey')],
  ]; for (const [name, fn] of steps) {
    const res = fn(); if (!res.ok) throw new Error(`Shot chain failed at ${name}: ${res.message}`); if (name === until) break;
  }
}

function markAllDone(ui, state) {
  const past = -100000; for (const o of getObjectives(state)) if (o.done) ui.objDoneAt[o.id] = past; for (const k of ['silver', 'gold', 'keypad']) if (state.locks[k]) ui.lockDoneAt[k] = past;
  ui.drawerOpenedAt = past; ui.ventOpenedAt = past; ui.clockWoundAt = past; ui.safeOpenedAt = past; ui.powerAt = past; ui.uvAt = past;
}

export function applyShot(name, env) {
  const { ui, particles } = env; const s = createState(); s.started = true; ui.shotMode = true; ui.hover = null; ui.focusHotspot = null; ui.hoverRegion = null; ui.toasts = []; ui.resetConfirmUntil = 0;
  ui.objDoneAt = {}; ui.lockDoneAt = {}; ui.pickupAt = {}; ui.escaping = false; ui.doorOpen = 0; ui.escapeStart = 0; ui.dial = { values: [0, 0, 0], active: 0, msg: '', msgTone: 'info', shake: 0 };
  ui.keypad = { input: '', msg: '', msgTone: 'info', shake: 0 };

  if (name === 'cover') {
    playChain(s, 'drawer'); s.elapsedSeconds = 0; s.clicks = 7; s.hintsUsed = 0; markAllDone(ui, s); ui.modal = 'title'; ui.frozenElapsed = 0;
  } else if (name === 'room') {
    playChain(s, 'vent'); s.elapsedSeconds = 64; s.clicks = 17; s.hintsUsed = 0; markAllDone(ui, s); ui.modal = null; ui.hover = 'safe'; ui.frozenElapsed = 64;
  } else if (name === 'keypad') {
    playChain(s, 'gold'); s.elapsedSeconds = 121; s.clicks = 29; s.hintsUsed = 1; markAllDone(ui, s); ui.modal = 'keypad'; ui.keypad = { input: '72', msg: '', msgTone: 'info', shake: 0 };
    ui.frozenElapsed = 121;
  } else if (name === 'win') {
    playChain(s, 'gold'); const r = attemptKeypad(s, KEYPAD_CODE); if (!r.ok) throw new Error('Shot chain failed at keypad'); s.won = true; s.elapsedSeconds = 163; s.clicks = 47; s.hintsUsed = 1;
    s.rank = computeRank(s); checkAchievements(s); markAllDone(ui, s); ui.objDoneAt.escape = -100000; ui.modal = 'win'; ui.escaping = true; ui.escapeStart = -100000; ui.doorOpen = 1;
    ui.newBest = true; ui.bestTime = 163; ui.savedBest = 163; ui.savedAchievements = s.achievements.slice(); ui.frozenElapsed = 163; particles.lightBurst(1182, 330);
  } else {
    ui.modal = 'title';
  }
  return s;
}
