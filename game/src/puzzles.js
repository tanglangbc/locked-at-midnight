// The puzzle chain: codes, dial arithmetic, every interaction the room
// offers, and the tiered hint engine. Pure logic over state.js — no DOM, no
// drawing — so the whole solution path can be unit-tested headlessly.
//
// Chain: plant -> brass key -> drawer -> screwdriver + note -> vent ->
// silver key + gear -> clock (gear auto-fits) -> fuse; safe dialled to the
// clock's stopped time 11:47 -> golden key + UV torch; fuse -> fuse box ->
// power; UV on the portrait -> 7291; then silver, gold and keypad locks.

import {
  addItem, addLog, allLocksOpen, checkAchievements, countLocksOpen,
  hasItem, ITEM_DEFS, removeItem,
} from './state.js';

// The safe's first wheel is an hour wheel (0-11) so the stopped-clock clue
// dials in directly as 11 . 4 . 7.
export const SAFE_DIALS = [
  { label: 'HOUR', min: 0, max: 11 },
  { label: 'MIN', min: 0, max: 9 },
  { label: 'MIN', min: 0, max: 9 },
];
export const SAFE_CODE = [11, 4, 7];
export const KEYPAD_CODE = '7291';
export const KEYPAD_LENGTH = 4;

export function normalizeDial(value, index) {
  const dial = SAFE_DIALS[index] || SAFE_DIALS[0];
  const span = dial.max - dial.min + 1;
  const v = Math.round(Number(value) || 0);
  return dial.min + (((v - dial.min) % span) + span) % span;
}
export function adjustDial(values, index, delta) {
  const next = [0, 1, 2].map((i) => normalizeDial(values?.[i] ?? 0, i));
  next[index] = normalizeDial(next[index] + delta, index);
  return next;
}
export function checkSafe(values) {
  if (!Array.isArray(values) || values.length !== 3) return false;
  return SAFE_CODE.every((code, i) => normalizeDial(values[i], i) === code);
}
export function checkKeypad(input) {
  return String(input ?? '').trim() === KEYPAD_CODE;
}

// The next thing the chain wants, as a step name. Steps are checked in chain
// order, so finishing something early (say, a door lock) is skipped over
// when its turn comes.
export function nextStep(state) {
  if (state.won) return 'done';
  const f = state.flags;
  if (!f.plantSearched) return 'plant';
  if (!f.drawerUnlocked) return 'drawer';
  if (!f.ventOpened) return 'vent';
  if (!f.clockWound) return 'clock';
  if (!f.safeOpened) return 'safe';
  if (!f.powerOn) return 'fuse';
  if (!f.uvRevealed) return 'painting';
  if (!state.locks.silver) return 'lockSilver';
  if (!state.locks.gold) return 'lockGold';
  if (!state.locks.keypad) return 'lockKeypad';
  return 'door';
}

// ---------- result plumbing ----------

// Every interaction answers with the same shape so main.js can react (toast,
// particles, sound, modal, escape) without knowing the details.
function result(state, fields) {
  const res = {
    ok: false, message: '', sound: 'click', tone: 'info',
    added: [], removed: [], modal: null, chime: false,
    doorOpening: false, unlocked: [], ...fields,
  };
  if (res.message) addLog(state, res.message, res.ok ? res.tone : 'bad');
  return res;
}
function gain(state, ids) { return ids.filter((id) => addItem(state, id)); }
function nameOf(id) { return ITEM_DEFS[id]?.name || id; }
// "You have the thing, you just haven't picked it up" — the commonest
// point-and-click stall, answered with the item's name in shouty capitals.
function unselected(state, itemId, verb) {
  return result(state, {
    message: `Select the ${nameOf(itemId).toUpperCase()} in your satchel, then ${verb}.`,
    sound: 'deny',
  });
}
function wrongItem(state, selected, what) {
  return result(state, {
    message: `The ${nameOf(selected).toLowerCase()} won't help with ${what}.`,
    sound: 'error',
  });
}

// ---------- the eight chain interactions ----------

function searchPlant(state) {
  if (state.flags.plantSearched) {
    return result(state, { ok: true, message: 'Just soil and roots now. The glint is gone.' });
  }
  state.flags.plantSearched = true;
  return result(state, {
    ok: true, sound: 'pickup', added: gain(state, ['brassKey']),
    message: 'Buried in the soil: a BRASS KEY!',
    unlocked: checkAchievements(state),
  });
}

function openDrawer(state, selected) {
  if (state.flags.drawerUnlocked) {
    return result(state, { ok: true, message: 'The drawer stands open and empty.' });
  }
  if (selected !== 'brassKey') {
    if (selected) return wrongItem(state, selected, 'this lock');
    if (hasItem(state, 'brassKey')) return unselected(state, 'brassKey', 'click the drawer');
    return result(state, {
      message: 'Locked. The keyhole is small and brass-coloured — it wants a brass key.',
      sound: 'deny',
    });
  }
  state.flags.drawerUnlocked = true;
  return result(state, {
    ok: true, sound: 'unlock', added: gain(state, ['screwdriver', 'tornNote']),
    message: 'Inside: a SCREWDRIVER and a TORN NOTE. “The clock remembers 11:47. The safe listens.”',
    tone: 'clue', unlocked: checkAchievements(state),
  });
}

function openVent(state, selected) {
  if (state.flags.ventOpened) {
    return result(state, { ok: true, message: 'The vent gapes open; nothing else hides inside.' });
  }
  if (selected !== 'screwdriver') {
    if (selected) return wrongItem(state, selected, 'four slotted screws');
    if (hasItem(state, 'screwdriver')) return unselected(state, 'screwdriver', 'click the vent');
    return result(state, {
      message: 'Four slotted screws hold the vent shut. You need a screwdriver.',
      sound: 'deny',
    });
  }
  state.flags.ventOpened = true;
  return result(state, {
    ok: true, sound: 'unlock', added: gain(state, ['silverKey', 'brassGear']),
    message: 'Behind the grille: a SILVER KEY and a heavy BRASS GEAR!',
    unlocked: checkAchievements(state),
  });
}

function touchClock(state) {
  if (state.flags.clockWound) {
    return result(state, {
      ok: true, modal: 'clock',
      message: 'The pendulum swings steadily. The hands still rest at 11:47.',
    });
  }
  // The gear knows where it lives: holding it is enough, no need to select
  // it first — clicking the clock fits it even mid-selection of something else.
  if (!hasItem(state, 'brassGear')) {
    return result(state, {
      ok: true, modal: 'clock', tone: 'clue',
      message: 'Stopped at 11:47. Through the glass, a gear is missing from the movement.',
    });
  }
  state.flags.clockWound = true;
  const removed = removeItem(state, 'brassGear') ? ['brassGear'] : [];
  return result(state, {
    ok: true, sound: 'chime', chime: true, modal: 'clock',
    added: gain(state, ['fuse']), removed,
    message: 'The gear seats itself, the clock chimes — and its base drawer pops open with a FUSE. Still 11:47.',
    tone: 'clue', unlocked: checkAchievements(state),
  });
}

function touchSafe(state) {
  if (state.flags.safeOpened) {
    return result(state, { ok: true, message: 'The safe hangs open, thoroughly looted.' });
  }
  return result(state, {
    ok: true, modal: 'dial',
    message: 'Three brass wheels: an hour and two minutes. The safe is listening…',
  });
}

function touchFuseBox(state, selected) {
  if (state.flags.powerOn) {
    return result(state, { ok: true, message: 'The fuse hums contentedly. Power is on.' });
  }
  if (selected !== 'fuse') {
    if (selected) return wrongItem(state, selected, 'an empty fuse socket');
    if (hasItem(state, 'fuse')) return unselected(state, 'fuse', 'click the fuse box');
    return result(state, {
      message: 'An empty socket where a fuse should be. No wonder the keypad is dead.',
      sound: 'deny',
    });
  }
  state.flags.powerOn = true;
  return result(state, {
    ok: true, sound: 'power',
    removed: removeItem(state, 'fuse') ? ['fuse'] : [],
    message: 'Power surges back — the lamp flares and the door keypad lights up!',
    unlocked: checkAchievements(state),
  });
}

function touchPainting(state, selected) {
  if (state.flags.uvRevealed) {
    return result(state, {
      ok: true, modal: 'painting', tone: 'clue',
      message: 'Under UV the portrait still confesses: 7 2 9 1.',
    });
  }
  if (selected !== 'uvTorch') {
    if (selected) return wrongItem(state, selected, 'the portrait');
    if (hasItem(state, 'uvTorch')) return unselected(state, 'uvTorch', 'click the painting');
    return result(state, {
      message: 'E. Voss glares down, hiding something. Ordinary light won\'t show it.',
      sound: 'deny',
    });
  }
  state.flags.uvRevealed = true;
  return result(state, {
    ok: true, sound: 'sparkle', modal: 'painting', tone: 'clue',
    message: 'Hidden ink blazes under the UV beam: 7 2 9 1!',
    unlocked: checkAchievements(state),
  });
}

const LOCK_RULES = {
  lockSilver: { key: 'silver', item: 'silverKey', label: 'silver lock' },
  lockGold: { key: 'gold', item: 'goldenKey', label: 'golden lock' },
};
function touchKeyLock(state, target, selected) {
  const rule = LOCK_RULES[target];
  if (state.locks[rule.key]) {
    return result(state, { ok: true, message: `The ${rule.label} already stands open.` });
  }
  if (selected !== rule.item) {
    if (selected) return wrongItem(state, selected, `the ${rule.label}`);
    if (hasItem(state, rule.item)) return unselected(state, rule.item, `click the ${rule.label}`);
    return result(state, {
      message: `The ${rule.label} wants its matching key, which you don't have yet.`,
      sound: 'deny',
    });
  }
  state.locks[rule.key] = true;
  return result(state, {
    ok: true, sound: 'unlock', doorOpening: allLocksOpen(state),
    message: `The ${rule.label} clicks open. Locks open: ${countLocksOpen(state)}/3.`,
    unlocked: checkAchievements(state),
  });
}

function touchKeypadLock(state) {
  if (state.locks.keypad) {
    return result(state, { ok: true, message: 'The keypad glows green. This lock is done.' });
  }
  if (!state.flags.powerOn) {
    return result(state, {
      message: 'The keypad is dead — no power. Something in this room must feed it.',
      sound: 'deny',
    });
  }
  return result(state, {
    ok: true, modal: 'keypad', message: 'The keypad wakes, waiting for four digits.',
  });
}

function touchDoor(state) {
  if (allLocksOpen(state)) {
    return result(state, {
      ok: true, sound: 'door', doorOpening: true,
      message: 'All three locks are open — the door swings wide!',
    });
  }
  return result(state, {
    ok: true, sound: 'deny',
    message: `It won't budge. Locks open: ${countLocksOpen(state)}/3 — silver, gold and keypad all have to yield.`,
  });
}

// Scenery answers with flavour; it never blocks the chain and never needs an
// item, so curious clicking is always rewarded with a line or two.
const FLAVOUR = {
  window: 'Midnight presses against the glass. The moon is keeping time better than the clock.',
  telescope: 'A brass telescope, aimed at a sky it can no longer see. Voss watched the stars; tonight they watch back.',
  globe: 'The globe spins with a soft wooden sigh and settles, as always, on nowhere you can go.',
  bookshelf: 'Horology, escapements, gear trains… and one cookbook, heavily annotated. No keys between the pages.',
  sconce: 'The sconce flickers but holds. Whatever feeds it, it isn\'t the fuse box.',
  lamp: 'The desk lamp waits for power like everything else in this room.',
  candles: 'Three candles, burned to different heights. Someone measured time in wax here.',
  rug: 'A deep red rug, worn in a path between desk, clock and door. Voss paced this route often.',
};

export function interact(state, target, selected = null) {
  switch (target) {
    case 'plant': return searchPlant(state);
    case 'drawer': return openDrawer(state, selected);
    case 'vent': return openVent(state, selected);
    case 'clock': return touchClock(state);
    case 'safe': return touchSafe(state);
    case 'fusebox': return touchFuseBox(state, selected);
    case 'painting': return touchPainting(state, selected);
    case 'lockSilver':
    case 'lockGold': return touchKeyLock(state, target, selected);
    case 'lockKeypad': return touchKeypadLock(state);
    case 'door': return touchDoor(state);
    default: {
      const line = FLAVOUR[target];
      if (line) return result(state, { ok: true, message: line });
      return result(state, { message: 'Nothing there but midnight.', sound: 'deny' });
    }
  }
}

// ---------- safe & keypad attempts ----------

const SAFE_WRONG = [
  'The wheels settle and nothing happens. The safe is not impressed.',
  'A dull clunk from inside. Wrong combination.',
  'The handle refuses to turn. The safe keeps its secret.',
  'Somewhere a tumbler laughs at you. Try the time the room keeps repeating.',
];
export function attemptSafe(state, values) {
  if (state.flags.safeOpened) {
    return result(state, { ok: true, message: 'Already open — the safe has given up its treasures.' });
  }
  if (!checkSafe(values)) {
    state.dialAttempts += 1;
    return result(state, {
      message: SAFE_WRONG[(state.dialAttempts - 1) % SAFE_WRONG.length], sound: 'error',
    });
  }
  state.flags.safeOpened = true;
  return result(state, {
    ok: true, sound: 'unlock', added: gain(state, ['goldenKey', 'uvTorch']),
    message: '11 · 4 · 7 — the safe swings open: a GOLDEN KEY and a UV TORCH!',
    unlocked: checkAchievements(state),
  });
}

const KEYPAD_WRONG = [
  'Red flash. The keypad rejects that code.',
  'A flat buzz. Four digits, but not those four.',
  'The keypad blinks, unimpressed. The portrait knows the answer.',
];
export function attemptKeypad(state, input) {
  if (state.locks.keypad) {
    return result(state, { ok: true, message: 'The keypad lock is already open.' });
  }
  if (!state.flags.powerOn) {
    return result(state, {
      message: 'Dead keys, dark screen. The keypad needs power before it needs a code.',
      sound: 'deny',
    });
  }
  if (!checkKeypad(input)) {
    state.keypadAttempts += 1;
    return result(state, {
      message: KEYPAD_WRONG[(state.keypadAttempts - 1) % KEYPAD_WRONG.length], sound: 'error',
    });
  }
  state.locks.keypad = true;
  return result(state, {
    ok: true, sound: 'unlock', doorOpening: allLocksOpen(state),
    message: `7291 accepted. Locks open: ${countLocksOpen(state)}/3.`,
    unlocked: checkAchievements(state),
  });
}

// ---------- tiered hints ----------

// Three rungs per step: a nudge, a guide, and the plain answer. Asking again
// climbs a rung; making progress resets the ladder for the next step.
const HINTS = {
  plant: [
    'Something in this room glints where it shouldn\'t. Look low, near the green.',
    'The potted plant by the telescope has been recently disturbed.',
    'Click the potted plant (badge 1) — a brass key is buried in its soil.',
  ],
  drawer: [
    'You are carrying something small and brass. Locks like that.',
    'Select the brass key, then try the desk drawer.',
    'Select BRASS KEY in the satchel, then click the desk drawer (badge 2).',
  ],
  vent: [
    'The note names a time; the room still hides tools. Screws, somewhere low.',
    'Your screwdriver fits the vent panel between the bookshelf and the clock.',
    'Select SCREWDRIVER, then click the wall vent (badge 3).',
  ],
  clock: [
    'The clock is missing a piece, and you are carrying a round one.',
    'The brass gear belongs in the grandfather clock — just click it.',
    'Click the grandfather clock (badge 4). The gear fits itself and the base drawer gives up a fuse.',
  ],
  safe: [
    '“The clock remembers 11:47. The safe listens.”',
    'Dial the stopped time into the safe: hour, then the two minute digits.',
    'Click the wall safe (badge 5) and set HOUR 11, MIN 4, MIN 7, then OPEN SAFE.',
  ],
  fuse: [
    'The keypad is dead for a reason, and you hold the cure.',
    'The fuse belongs in the fuse box between the painting and the door.',
    'Select FUSE, then click the fuse box (badge 6) to restore power.',
  ],
  painting: [
    'Voss is hiding something in plain sight. It needs a different kind of light.',
    'Sweep the portrait with the UV torch from the safe.',
    'Select UV TORCH, then click the painting (badge 7) to reveal 7 2 9 1.',
  ],
  lockSilver: [
    'Three locks, and your satchel holds two of their keys.',
    'The silver key fits the top lock on the door.',
    'Select SILVER KEY, then click the top silver lock on the door (badge 8).',
  ],
  lockGold: [
    'One key lock remains, and it gleams.',
    'The golden key fits the middle lock on the door.',
    'Select GOLDEN KEY, then click the middle golden lock on the door (badge 8).',
  ],
  lockKeypad: [
    'The last lock wants numbers, and the portrait already confessed them.',
    'Click the lit keypad and enter the digits the UV light revealed.',
    'Click the keypad lock (badge 8) and enter 7291, then ENTER.',
  ],
  door: [
    'Everything is open. The way out is right there.',
    'Push the heavy door.',
    'Click the door (badge 8) and walk out into the night.',
  ],
  done: ['You are already out. The study keeps its secrets; you keep the story.'],
};

export function getHintTiers(step) {
  return (HINTS[step] || HINTS.done).slice();
}
export function requestHint(state) {
  const step = nextStep(state);
  const tiers = getHintTiers(step);
  if (state.hintStep !== step) { state.hintStep = step; state.hintTier = 0; }
  state.hintTier = Math.min(state.hintTier + 1, tiers.length);
  state.hintsUsed += 1;
  return { step, tier: state.hintTier, maxTier: tiers.length, text: tiers[state.hintTier - 1] };
}
