// Puzzle chain rules, codes, hint tiers and every interaction. Pure logic: safe to unit test in Node.

import {
  ITEM_DEFS, addItem, removeItem, hasItem, addLog, allLocksOpen, countLocksOpen, checkAchievements,
} from './state.js';

// Three rotary dials make the safe code 11 · 4 · 7: hour (0–11), minute tens (0–9), minute ones (0–9).
export const SAFE_DIALS = [
  { label: 'HOUR', min: 0, max: 11, ticks: 12 },
  { label: 'MIN', min: 0, max: 9, ticks: 10 },
  { label: 'MIN', min: 0, max: 9, ticks: 10 },
]; export const SAFE_CODE = [11, 4, 7]; export const KEYPAD_CODE = '7291'; export const KEYPAD_LENGTH = 4;

export function normalizeDial(value, dialIndex) {
  const d = SAFE_DIALS[dialIndex] || SAFE_DIALS[0]; const span = d.max - d.min + 1; let v = Math.round(Number(value) || 0); v = ((v - d.min) % span + span) % span + d.min; return v;
}

export function adjustDial(values, dialIndex, delta) {
  const next = [0, 1, 2].map((i) => normalizeDial(values[i] ?? SAFE_DIALS[i].min, i)); next[dialIndex] = normalizeDial(next[dialIndex] + delta, dialIndex); return next;
}

export function checkSafe(values) {
  if (!values || values.length < 3) return false; return [0, 1, 2].every((i) => normalizeDial(values[i], i) === SAFE_CODE[i]);
}

export function checkKeypad(input) {
  return String(input ?? '').trim() === KEYPAD_CODE;
}

function hashText(str) {
  let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return Math.abs(h);
}

const WRONG_LINES = {
  drawer: [
    'The {item} jiggles the keyhole. Nothing. The drawer has standards.',
    'You try the {item}. The drawer would sooner stay shut than be seen with it.',
    'The {item} is not a key — and this drawer is very particular about that.',
  ],
  vent: [
    'You attack the screws with the {item}. The screws win on points.',
    'The {item} is no match for four screws and a metal grille.',
    'The vent rattles politely. It needs a screwdriver, not a {item}.',
  ],
  clock: [
    'The {item} is not a gear. The clock would tut, if it were ticking.',
    'You poke the stopped clock with the {item}. Time remains unimpressed.',
    'The movement wants something toothed and brass. The {item} does not qualify.',
  ],
  safe: [
    'The {item} has no combination. The safe taps its dial meaningfully.',
    'You press the {item} against the safe. Nothing clicks, except your hopes.',
    'The safe only listens to dials — the {item} is wasting its time.',
  ],
  fusebox: [
    'You offer the {item} to the fuse box. It asked for electricity, not friendship.',
    'The fuse box rejects the {item}. It has a very specific socket.',
    'The {item} is not a fuse. The dark lamp sighs.',
  ],
  painting: [
    'The {item} reveals nothing but a stern old man and his excellent beard.',
    'You examine the painting with the {item}. The clockmaker looks unimpressed.',
    'The {item} finds no hidden ink. Perhaps something with a violet light would.',
  ],
  lockSilver: [
    'The {item} is not the silver key. The silver lock can tell.',
    'You poke the silver keyhole with the {item}. It rattles, unmoved.',
    'Silver lock, silver key — the {item} is neither.',
  ],
  lockGold: [
    'The {item} is not the golden key. The gold lock is heartbroken.',
    'The golden keyhole declines the {item} with a silent, metallic no.',
    'Gold lock, golden key — the {item} does not make the cut.',
  ],
  keypad: [
    'You press the {item} against the keypad. It wants digits, not props.',
    'The {item} is not a four-digit code. The keypad beeps judgmentally.',
    'The keypad has numbers. The {item} is not numbers.',
  ],
  door: [
    'You wave the {item} at the heavy door. It remains a door.',
    'The door regards the {item} with three locked opinions.',
    'The {item} is not a key, a code, or a locksmith.',
  ],
  window: ['{item} does nothing to the moon. The moon is used to it.'],
  telescope: ['You hold up the {item}. The telescope declines to comment.'],
  globe: ['The {item} is not a compass. The globe keeps turning to 1847.'],
  bookshelf: ['The {item} belongs in your satchel, not between Gears & Their Grudges.'],
  sconce: ['{item} plus open flame equals a story you would rather not tell.'],
  lamp: ['The {item} is not a light bulb. The lamp sulks in the dark.'],
  rug: ['You show the {item} to the rug. The rug is unmoved — unlike you.'],
};

const WRONG_SAFE = [
  'Wrong! The dials spring back. Remember 11:47.',
  'Clunk. Wrong. The safe listens for a secret.',
  'Wrong. The safe has waited patiently since 1847.',
]; const WRONG_KEYPAD = [
  'ACCESS DENIED. The keypad flashes red.',
  'WRONG CODE. Four glowing digits, remember?',
  'BZZT. Incorrect. Check the painting.',
];

function reply(state, opts) {
  const res = {
    ok: false, sound: 'click', message: null, tone: 'info', added: [], removed: [],
    modal: null, doorOpening: false, chime: false, unlocked: [], target: null, ...opts,
  }; if (res.message && !res.silent) addLog(state, res.message, res.tone); res.unlocked = checkAchievements(state); delete res.silent; return res;
}

function wrong(state, target, itemId) {
  const item = ITEM_DEFS[itemId]?.name || 'that'; const lines = WRONG_LINES[target] || ['The {item} is no help here at all.'];
  const text = lines[hashText(itemId + ':' + target + ':' + state.logSeq) % lines.length].replace(/\{item\}/g, item); return reply(state, { ok: false, sound: 'error', tone: 'bad', message: text, target });
}

function progressed(state) {
  state.hintTier = 0; state.hintStep = '';
}

const SAFE_OPEN_TEXT = 'Safe open: GOLDEN KEY + UV TORCH!'; const DOOR_OPEN_TEXT = 'Lock 3/3 open — 7291 accepted!';

// Main entry point for a click on a hotspot. `selected` is the inventory item currently held.
export function interact(state, target, selected = null) {
  const item = selected && hasItem(state, selected) ? selected : null; const f = state.flags; const L = state.locks;

  switch (target) {
    case 'plant': {
      if (f.plantSearched) {
        return reply(state, { ok: true, message: 'Just soil, leaves, and a slightly ruffled plant.', target });
      }
      if (item) return wrong(state, target, item); f.plantSearched = true; addItem(state, 'brassKey'); progressed(state);
      return reply(state, { ok: true, sound: 'pickup', tone: 'good', added: ['brassKey'], target,
        message: 'Found the BRASS KEY in the plant!' });
    }

    case 'drawer': {
      if (f.drawerUnlocked) {
        return reply(state, { ok: true, message: 'The drawer is open — only sawdust remains.', target });
      }
      if (item === 'brassKey') {
        f.drawerUnlocked = true; addItem(state, 'screwdriver'); addItem(state, 'tornNote'); progressed(state);
        return reply(state, { ok: true, sound: 'unlock', tone: 'good', added: ['screwdriver', 'tornNote'], target,
          message: 'Drawer: SCREWDRIVER + TORN NOTE.' });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, target,
        message: 'Locked tight. A small brass keyhole waits.' });
    }

    case 'vent': {
      if (f.ventOpened) {
        return reply(state, { ok: true, message: 'The vent hangs open. Old brass and dust.', target });
      }
      if (item === 'screwdriver') {
        f.ventOpened = true; addItem(state, 'silverKey'); addItem(state, 'brassGear'); progressed(state);
        return reply(state, { ok: true, sound: 'unlock', tone: 'good', added: ['silverKey', 'brassGear'], target,
          message: 'Vent: SILVER KEY + BRASS GEAR.' });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, target,
        message: 'Four stubborn screws hold this vent shut.' });
    }

    case 'clock': {
      if (!f.clockWound) {
        // The gear is inserted automatically whenever it is in the satchel.
        if (hasItem(state, 'brassGear')) {
          removeItem(state, 'brassGear'); f.clockWound = true; addItem(state, 'fuse'); progressed(state);
          return reply(state, { ok: true, sound: 'chime', tone: 'clue', added: ['fuse'], removed: ['brassGear'],
            modal: 'clock', chime: true, target,
            message: 'Clock chimes! Drawer holds a FUSE.' });
        }
        if (item) return wrong(state, target, item); return reply(state, { ok: true, modal: 'clock', silent: true, target,
          message: 'The grandfather clock is frozen at 11:47. Its gear socket is empty.' });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, modal: 'clock', silent: true, target,
        message: 'The old clock ticks away, remembering 11:47.' });
    }

    case 'safe': {
      if (f.safeOpened) {
        return reply(state, { ok: true, message: 'The safe is open, remembering gold.', target });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, modal: 'dial', silent: true, target,
        message: 'Three dials, one hour and two minutes. The safe listens.' });
    }

    case 'fusebox': {
      if (f.powerOn) {
        return reply(state, { ok: true, message: 'The fuse box hums happily. All powered.', target });
      }
      if (item === 'fuse') {
        removeItem(state, 'fuse'); f.powerOn = true; progressed(state); return reply(state, { ok: true, sound: 'power', tone: 'good', removed: ['fuse'], target,
          message: 'Power on! Lamp + keypad awake.' });
      }
      if (item) return wrong(state, target, item); if (hasItem(state, 'fuse')) {
        return reply(state, { ok: true, target,
          message: 'Select the FUSE, then click the fuse box.' });
      }
      return reply(state, { ok: true, target,
        message: 'An empty fuse socket. It needs a FUSE.' });
    }

    case 'painting': {
      if (item === 'uvTorch') {
        if (!f.uvRevealed) {
          f.uvRevealed = true; progressed(state); return reply(state, { ok: true, sound: 'sparkle', tone: 'clue', modal: 'painting', target,
            message: 'UV reveals hidden digits: 7 2 9 1!' });
        }
        return reply(state, { ok: true, modal: 'painting', target,
          message: 'The hidden digits still glow: 7 2 9 1.' });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, modal: 'painting', silent: true, target,
        message: 'A stern clockmaker watches from the canvas.' });
    }

    case 'lockSilver': {
      if (L.silver) return reply(state, { ok: true, message: 'The silver lock is open and satisfied.', target }); if (item === 'silverKey') {
        L.silver = true; progressed(state); return reply(state, { ok: true, sound: 'unlock', tone: 'good', target, doorOpening: allLocksOpen(state),
          message: 'Lock 1/3 open — silver bolt back.' });
      }
      if (item) return wrong(state, target, item); if (hasItem(state, 'silverKey')) {
        return reply(state, { ok: true, target,
          message: 'A silver keyhole. Select the SILVER KEY.' });
      }
      return reply(state, { ok: true, target, message: 'Top lock: a silver keyhole, polished bright.' });
    }

    case 'lockGold': {
      if (L.gold) return reply(state, { ok: true, message: 'The golden lock is open and gleaming.', target }); if (item === 'goldenKey') {
        L.gold = true; progressed(state); return reply(state, { ok: true, sound: 'unlock', tone: 'good', target, doorOpening: allLocksOpen(state),
          message: 'Lock 2/3 open — golden bolt back.' });
      }
      if (item) return wrong(state, target, item); if (hasItem(state, 'goldenKey')) {
        return reply(state, { ok: true, target,
          message: 'A golden keyhole. Select the GOLDEN KEY.' });
      }
      return reply(state, { ok: true, target, message: 'Middle lock: a golden keyhole, far too grand.' });
    }

    case 'lockKeypad': {
      if (L.keypad) return reply(state, { ok: true, message: 'The keypad glows green. Lock 3 is open.', target }); if (!f.powerOn) {
        return reply(state, { ok: false, sound: 'error', tone: 'bad', target,
          message: 'No power, no PIN pad. The keypad is dead.' });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, modal: 'keypad', silent: true, target,
        message: 'The keypad is awake. Four digits wait.' });
    }

    case 'door': {
      if (allLocksOpen(state)) {
        return reply(state, { ok: true, sound: 'unlock', tone: 'good', target, doorOpening: true,
          message: 'All three locks are open. The door yields!' });
      }
      if (item === 'silverKey' || item === 'goldenKey') {
        const name = item === 'silverKey' ? 'SILVER KEY' : 'GOLDEN KEY'; return reply(state, { ok: false, sound: 'error', tone: 'bad', target,
          message: `The ${name} must go in its own lock — click the matching lock plate on the door.` });
      }
      if (item) return wrong(state, target, item); return reply(state, { ok: true, target,
        message: `Locks open: ${countLocksOpen(state)}/3 — silver, gold, keypad.` });
    }

    case 'window':
      return item ? wrong(state, target, item) : reply(state, { ok: true, target,
        message: 'Moonlight spills over the rooftops outside.' });
    case 'telescope':
      return item ? wrong(state, target, item) : reply(state, { ok: true, target,
        message: 'The telescope aims at the sky — or the painting.' });
    case 'globe':
      return item ? wrong(state, target, item) : reply(state, { ok: true, target,
        message: 'The globe is fixed on 1847. Or maybe it is just a globe.' });
    case 'bookshelf':
      return item ? wrong(state, target, item) : reply(state, { ok: true, target,
        message: 'Spines marked XI, IV, VII... a shelf fond of digits.' });
    case 'sconce':
      return item ? wrong(state, target, item) : reply(state, { ok: true, target,
        message: 'Two candles gutter bravely on. Still 11:47.' });
    case 'lamp':
      if (item) return wrong(state, target, item); return reply(state, { ok: true, target, message: f.powerOn
        ? 'The desk lamp glows a warm green.'
        : 'Click. Nothing. The lamp has no power.' });
    case 'rug':
      return item ? wrong(state, target, item) : reply(state, { ok: true, target,
        message: 'A fine rug. It really ties the trap together.' });
    default:
      return reply(state, { ok: false, tone: 'bad', message: 'Nothing happens.' });
  }
}

export function attemptSafe(state, values) {
  if (state.flags.safeOpened) {
    return reply(state, { ok: true, target: 'safe', message: 'The safe is already open.' });
  }
  if (!checkSafe(values)) {
    state.dialAttempts++; return reply(state, { ok: false, sound: 'error', tone: 'bad', target: 'safe',
      message: WRONG_SAFE[state.dialAttempts % WRONG_SAFE.length] });
  }
  state.flags.safeOpened = true; addItem(state, 'goldenKey'); addItem(state, 'uvTorch'); progressed(state);
  return reply(state, { ok: true, sound: 'unlock', tone: 'good', target: 'safe', added: ['goldenKey', 'uvTorch'],
    message: SAFE_OPEN_TEXT });
}

export function attemptKeypad(state, input) {
  if (!state.flags.powerOn) {
    return reply(state, { ok: false, sound: 'error', tone: 'bad', target: 'lockKeypad',
      message: 'The keypad is dead. Restore power first.' });
  }
  if (state.locks.keypad) {
    return reply(state, { ok: true, target: 'lockKeypad', message: 'The keypad already glows green.' });
  }
  if (!checkKeypad(input)) {
    state.keypadAttempts++; return reply(state, { ok: false, sound: 'error', tone: 'bad', target: 'lockKeypad',
      message: WRONG_KEYPAD[state.keypadAttempts % WRONG_KEYPAD.length] });
  }
  state.locks.keypad = true; progressed(state); return reply(state, { ok: true, sound: 'unlock', tone: 'good', target: 'lockKeypad',
    doorOpening: allLocksOpen(state), message: DOOR_OPEN_TEXT });
}

// ---------- Tiered hints ----------
const HINT_TIERS = {
  plant: [
    'Start small: something in this room is hiding a key. Green things have pockets too.',
    'Walk your eyes to the far right, beside the telescope. That potted plant looks unusually smug.',
    'Click the POTTED PLANT to the right of the telescope. The BRASS KEY is in the soil.',
  ],
  drawer: [
    'A locked drawer wants the small key you just found. Check your satchel along the bottom.',
    'Select the BRASS KEY (click it or press its number key), then click the desk drawer.',
    'Click the BRASS KEY in your satchel, then click the DRAWER in the desk. It yields a SCREWDRIVER and a TORN NOTE.',
  ],
  vent: [
    'Four screws hold a metal grille. You just found the tool that turns screws.',
    'Select the SCREWDRIVER, then look low on the wall between the bookshelf and the grandfather clock.',
    'Click the SCREWDRIVER, then click the VENT PANEL beside the clock’s base. Take the SILVER KEY and BRASS GEAR.',
  ],
  clock: [
    'The torn note says the clock remembers 11:47. The grandfather clock is missing something mechanical.',
    'You own a BRASS GEAR. Select it if you like — the clock will take it automatically when clicked.',
    'Click the GRANDFATHER CLOCK. The gear fits itself, the clock chimes, and its little drawer gives up the FUSE.',
  ],
  safe: [
    'The torn note said: “The clock remembers 11:47. The safe listens.” Read the stopped clock in plain sight.',
    'Click the wall safe under the painting to open its three dials. Dial one is the HOUR, then two MINUTE dials: 11 · 4 · 7.',
    'Set the safe dials to 11, 4, 7 and press OPEN SAFE. Inside: the GOLDEN KEY and the UV TORCH.',
  ],
  fuse: [
    'The fuse box between the painting and the door is empty — and you happen to own a FUSE.',
    'Select the FUSE in your satchel (or press its number key), then click the fuse box on the wall.',
    'Click the FUSE, then click the FUSE BOX above the plant. Power returns, the lamp glows, and the keypad wakes.',
  ],
  painting: [
    'The UV TORCH reveals what ordinary light hides. The large painting looks suspiciously smug.',
    'Select the UV TORCH, then click the painting with the “Est. 1847” plaque.',
    'Click the UV TORCH, then click the PAINTING. Four glowing digits appear: 7291.',
  ],
  lockSilver: [
    'Three locks bar the heavy door. Start with the top one — it looks like silver.',
    'Select the SILVER KEY in your satchel, then click the top silver lock plate on the door at right.',
    'Click the SILVER KEY, then click the top lock (silver keyhole) on the heavy door.',
  ],
  lockGold: [
    'Two locks to go. The middle keyhole is golden, and so is one of your keys.',
    'Select the GOLDEN KEY in your satchel, then click the middle golden lock plate on the door.',
    'Click the GOLDEN KEY, then click the middle lock (golden keyhole) on the heavy door.',
  ],
  lockKeypad: [
    'Just the keypad left. It is powered now, and you uncovered four glowing digits on the painting.',
    'Click the glowing keypad on the door, type 7291 on the keypad (or your keyboard), then press Enter / ✓.',
    'Open the keypad lock, enter 7 · 2 · 9 · 1, and press the green ✓ key (or Enter). The door will swing open.',
  ],
  door: [
    'All three locks are open — the heavy door is ready to swing.',
    'Click the heavy door on the right, or simply wait a heartbeat.',
    'The door opens on its own. Walk toward the light!',
  ],
  done: ['You are free! The night air is lovely. Press R to reset and chase a better rank.'],
};

export function nextStep(state) {
  const f = state.flags; if (state.won) return 'done'; if (!f.plantSearched) return 'plant'; if (!f.drawerUnlocked) return 'drawer'; if (!f.ventOpened) return 'vent'; if (!f.clockWound) return 'clock';
  if (!f.safeOpened) return 'safe'; if (!f.powerOn) return 'fuse'; if (!f.uvRevealed) return 'painting'; if (!state.locks.silver) return 'lockSilver'; if (!state.locks.gold) return 'lockGold';
  if (!state.locks.keypad) return 'lockKeypad'; return 'door';
}

// Tiered hint: tier 1 nudges, tier 2 guides, tier 3 spells it out. Each call counts as a hint used.
export function requestHint(state) {
  const step = nextStep(state); if (state.hintStep !== step) {
    state.hintStep = step; state.hintTier = 0;
  }
  const tiers = HINT_TIERS[step] || HINT_TIERS.done; const idx = Math.min(state.hintTier, tiers.length - 1); state.hintTier = Math.min(state.hintTier + 1, tiers.length); state.hintsUsed++;
  return { step, tier: idx + 1, maxTier: tiers.length, text: tiers[idx] };
}

export function getHintTiers(step) {
  return (HINT_TIERS[step] || HINT_TIERS.done).slice();
}
