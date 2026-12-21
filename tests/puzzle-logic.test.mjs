import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createState, addItem, removeItem, hasItem, selectItem, getObjectives, isObjectiveDone,
  countLocksOpen, allLocksOpen, checkAchievements, computeRank, formatTime, MAX_ITEMS, ACHIEVEMENTS,
} from '../game/src/state.js';
import {
  SAFE_CODE, KEYPAD_CODE, SAFE_DIALS, normalizeDial, adjustDial, checkSafe, checkKeypad,
  interact, attemptSafe, attemptKeypad, requestHint, nextStep, getHintTiers,
} from '../game/src/puzzles.js';

function solveTo(stage) {
  const s = createState();
  s.started = true;
  const steps = [
    ['plant', () => interact(s, 'plant')],
    ['drawer', () => interact(s, 'drawer', 'brassKey')],
    ['vent', () => interact(s, 'vent', 'screwdriver')],
    ['clock', () => interact(s, 'clock')],
    ['safe', () => attemptSafe(s, [11, 4, 7])],
    ['power', () => interact(s, 'fusebox', 'fuse')],
    ['uv', () => interact(s, 'painting', 'uvTorch')],
  ];
  for (const [name, fn] of steps) {
    const res = fn();
    assert.equal(res.ok, true, `step ${name} should succeed`);
    if (name === stage) break;
  }
  return s;
}

test('fresh state starts empty with all objectives open', () => {
  const s = createState();
  assert.deepEqual(s.inventory, []);
  assert.equal(s.selectedItem, null);
  assert.equal(countLocksOpen(s), 0);
  assert.equal(allLocksOpen(s), false);
  assert.equal(getObjectives(s).length, 8);
  assert.equal(getObjectives(s).every((o) => !o.done), true);
  assert.equal(ACHIEVEMENTS.length, 8);
});

test('full solution path succeeds step by step in order', () => {
  const s = createState();
  s.started = true;

  // 1. Plant -> brass key
  let r = interact(s, 'plant');
  assert.equal(r.ok, true);
  assert.equal(r.sound, 'pickup');
  assert.deepEqual(r.added, ['brassKey']);
  assert.equal(hasItem(s, 'brassKey'), true);
  assert.equal(nextStep(s), 'drawer');

  // 2. Brass key on drawer -> screwdriver + torn note (key is kept)
  r = interact(s, 'drawer', 'brassKey');
  assert.equal(r.ok, true);
  assert.equal(r.sound, 'unlock');
  assert.deepEqual(r.added.sort(), ['screwdriver', 'tornNote']);
  assert.equal(s.flags.drawerUnlocked, true);
  assert.equal(hasItem(s, 'screwdriver'), true);
  assert.equal(hasItem(s, 'tornNote'), true);
  assert.equal(hasItem(s, 'brassKey'), true);
  assert.equal(s.inventory.length, 3, 'three items after unlocking the drawer');

  // 3. Screwdriver on vent -> silver key + brass gear
  r = interact(s, 'vent', 'screwdriver');
  assert.equal(r.ok, true);
  assert.deepEqual(r.added.sort(), ['brassGear', 'silverKey']);
  assert.equal(s.flags.ventOpened, true);
  assert.equal(s.inventory.length, 5);
  assert.equal(nextStep(s), 'clock');

  // 4. Clock auto-inserts the held gear, chimes, and yields the fuse
  r = interact(s, 'clock');
  assert.equal(r.ok, true);
  assert.equal(r.sound, 'chime');
  assert.equal(r.chime, true);
  assert.equal(r.modal, 'clock');
  assert.deepEqual(r.added, ['fuse']);
  assert.deepEqual(r.removed, ['brassGear']);
  assert.equal(s.flags.clockWound, true);
  assert.equal(hasItem(s, 'brassGear'), false);
  assert.equal(hasItem(s, 'fuse'), true);
  assert.equal(nextStep(s), 'safe');

  // 5. Safe: wrong code fails, right code 11-4-7 opens it
  r = attemptSafe(s, [11, 4, 8]);
  assert.equal(r.ok, false);
  assert.equal(s.flags.safeOpened, false);
  assert.equal(s.dialAttempts, 1);
  r = attemptSafe(s, SAFE_CODE);
  assert.equal(r.ok, true);
  assert.equal(r.sound, 'unlock');
  assert.deepEqual(r.added.sort(), ['goldenKey', 'uvTorch']);
  assert.equal(s.flags.safeOpened, true);
  assert.equal(s.inventory.length, 7);
  assert.equal(nextStep(s), 'fuse');

  // 6. Fuse box -> power on (fuse consumed)
  r = interact(s, 'fusebox', 'fuse');
  assert.equal(r.ok, true);
  assert.equal(s.flags.powerOn, true);
  assert.equal(hasItem(s, 'fuse'), false);
  assert.equal(s.inventory.length, 6);
  assert.equal(nextStep(s), 'painting');

  // 7. UV torch on painting -> 7291 revealed
  r = interact(s, 'painting', 'uvTorch');
  assert.equal(r.ok, true);
  assert.equal(r.sound, 'sparkle');
  assert.equal(r.modal, 'painting');
  assert.equal(s.flags.uvRevealed, true);
  assert.match(r.message, /7 2 9 1/);
  assert.equal(s.inventory.length, 6);

  // 8. Three door locks
  r = interact(s, 'lockSilver', 'silverKey');
  assert.equal(r.ok, true);
  assert.equal(s.locks.silver, true);
  assert.equal(r.doorOpening, false);
  r = interact(s, 'lockGold', 'goldenKey');
  assert.equal(r.ok, true);
  assert.equal(s.locks.gold, true);
  assert.equal(r.doorOpening, false);
  assert.equal(allLocksOpen(s), false);
  r = attemptKeypad(s, '7291');
  assert.equal(r.ok, true);
  assert.equal(s.locks.keypad, true);
  assert.equal(r.doorOpening, true);
  assert.equal(allLocksOpen(s), true);
  assert.equal(countLocksOpen(s), 3);

  // Finish
  s.won = true;
  s.elapsedSeconds = 150;
  r = interact(s, 'lockSilver', 'silverKey');
  assert.equal(s.won, true);
  checkAchievements(s);
  assert.equal(s.achievements.length, 8, 'all achievements earned with no hints under 3 minutes');
  assert.equal(computeRank(s), 'S');
});

test('safe dials use three wheels: hour 0-11 and two minute wheels 0-9', () => {
  assert.deepEqual(SAFE_DIALS.map((d) => d.max), [11, 9, 9]);
  assert.equal(SAFE_DIALS.length, 3);
  assert.deepEqual(SAFE_CODE, [11, 4, 7]);
  assert.equal(checkSafe([11, 4, 7]), true);
  assert.equal(checkSafe([1, 1, 4]), false);
  assert.equal(checkSafe([11, 4, 8]), false);
  assert.equal(normalizeDial(12, 0), 0);
  assert.equal(normalizeDial(-1, 0), 11);
  assert.equal(normalizeDial(-1, 1), 9);
  assert.equal(normalizeDial(10, 2), 0);
  assert.deepEqual(adjustDial([0, 9, 0], 1, 1), [0, 0, 0]);
  assert.deepEqual(adjustDial([0, 0, 0], 0, -1), [11, 0, 0]);
  assert.deepEqual(adjustDial([11, 4, 7], 2, 1), [11, 4, 8]);
});

test('wrong safe codes fail, count attempts and give witty messages', () => {
  const s = solveTo('clock');
  for (const bad of [[0, 0, 0], [11, 4, 8], [10, 4, 7], [1, 1, 4]]) {
    const r = attemptSafe(s, bad);
    assert.equal(r.ok, false);
    assert.equal(r.sound, 'error');
    assert.equal(s.flags.safeOpened, false);
    assert.equal(hasItem(s, 'goldenKey'), false);
  }
  assert.equal(s.dialAttempts, 4);
  assert.ok(s.log.length <= 3);
  // A correct attempt after failures still works.
  const r = attemptSafe(s, [11, 4, 7]);
  assert.equal(r.ok, true);
  assert.equal(s.flags.safeOpened, true);
});

test('door needs all three locks; any missing lock keeps the door shut', () => {
  // Only silver
  let s = solveTo('uv');
  interact(s, 'lockSilver', 'silverKey');
  let r = interact(s, 'door');
  assert.equal(r.doorOpening, false);
  assert.equal(r.ok, true);
  assert.match(r.message, /1\/3/);
  // Silver + gold, no keypad
  s = solveTo('uv');
  interact(s, 'lockSilver', 'silverKey');
  r = interact(s, 'lockGold', 'goldenKey');
  assert.equal(r.doorOpening, false);
  assert.match(interact(s, 'door').message, /2\/3/);
  // Silver + keypad, no gold
  s = solveTo('uv');
  interact(s, 'lockSilver', 'silverKey');
  r = attemptKeypad(s, KEYPAD_CODE);
  assert.equal(r.doorOpening, false);
  assert.match(interact(s, 'door').message, /2\/3/);
  // Gold + keypad, no silver
  s = solveTo('uv');
  interact(s, 'lockGold', 'goldenKey');
  r = attemptKeypad(s, KEYPAD_CODE);
  assert.equal(r.doorOpening, false);
  // All three: keypad last returns doorOpening
  s = solveTo('uv');
  interact(s, 'lockSilver', 'silverKey');
  interact(s, 'lockGold', 'goldenKey');
  r = attemptKeypad(s, KEYPAD_CODE);
  assert.equal(r.doorOpening, true);
  assert.equal(allLocksOpen(s), true);
  // Gold last also triggers doorOpening
  s = solveTo('uv');
  interact(s, 'lockSilver', 'silverKey');
  attemptKeypad(s, KEYPAD_CODE);
  r = interact(s, 'lockGold', 'goldenKey');
  assert.equal(r.doorOpening, true);
});

test('keypad requires power, rejects wrong codes and accepts 7291', () => {
  let s = solveTo('uv');
  s.flags.powerOn = false;
  assert.equal(interact(s, 'lockKeypad').modal, null);
  const dead = attemptKeypad(s, KEYPAD_CODE);
  assert.equal(dead.ok, false);
  assert.equal(s.locks.keypad, false);
  s = solveTo('uv');
  for (const bad of ['', '729', '7290', '72910', '1147', '7292']) {
    const r = attemptKeypad(s, bad);
    assert.equal(r.ok, false, `code ${bad} must fail`);
    assert.equal(r.sound, 'error');
    assert.equal(s.locks.keypad, false);
  }
  assert.equal(s.keypadAttempts, 6);
  const r = attemptKeypad(s, KEYPAD_CODE);
  assert.equal(r.ok, true);
  assert.equal(s.locks.keypad, true);
  assert.equal(r.sound, 'unlock');
  assert.equal(checkKeypad(' 7291 '), true);
  assert.equal(checkKeypad('72910'), false);
});

test('wrong items give witty messages and never advance the chain', () => {
  const s = createState();
  s.started = true;
  // Drawer without key / with wrong item
  let r = interact(s, 'drawer');
  assert.equal(s.flags.drawerUnlocked, false);
  assert.match(r.message, /brass key/i);
  interact(s, 'plant');
  addItem(s, 'goldenKey');
  r = interact(s, 'drawer', 'goldenKey');
  assert.equal(r.ok, false);
  assert.equal(r.sound, 'error');
  assert.equal(s.flags.drawerUnlocked, false);
  // Vent with brass key
  r = interact(s, 'vent', 'brassKey');
  assert.equal(r.ok, false);
  assert.equal(s.flags.ventOpened, false);
  // Clock before gear: opens close-up, does not wind
  r = interact(s, 'clock');
  assert.equal(r.modal, 'clock');
  assert.equal(s.flags.clockWound, false);
  // Fuse box with wrong item
  r = interact(s, 'fusebox', 'brassKey');
  assert.equal(r.ok, false);
  assert.equal(s.flags.powerOn, false);
  // Painting with wrong item
  r = interact(s, 'painting', 'brassKey');
  assert.equal(r.ok, false);
  assert.equal(s.flags.uvRevealed, false);
  // Locks with wrong keys
  r = interact(s, 'lockSilver', 'brassKey');
  assert.equal(r.ok, false);
  assert.equal(s.locks.silver, false);
  // Key hints when the right item is owned but not selected
  const s2 = solveTo('safe');
  r = interact(s2, 'lockSilver');
  assert.match(r.message, /SILVER KEY/);
  r = interact(s2, 'fusebox');
  assert.match(r.message, /FUSE/);
  // Flavour hotspots work with no item
  for (const target of ['window', 'telescope', 'globe', 'bookshelf', 'sconce', 'lamp', 'rug']) {
    const res = interact(s2, target);
    assert.equal(res.ok, true);
    assert.ok(res.message.length > 5);
  }
});

test('gear is inserted automatically even while holding another selection', () => {
  const s = solveTo('vent');
  interact(s, 'plant');
  const before = s.inventory.length;
  const r = interact(s, 'clock', 'screwdriver');
  assert.equal(r.ok, true);
  assert.equal(r.chime, true);
  assert.equal(s.flags.clockWound, true);
  assert.equal(hasItem(s, 'fuse'), true);
  assert.equal(hasItem(s, 'brassGear'), false);
  assert.equal(s.inventory.length, before);
});

test('objectives check off in order and locks counter tracks progress', () => {
  const s = createState();
  assert.equal(nextStep(s), 'plant');
  interact(s, 'plant');
  assert.equal(isObjectiveDone(s, 'plant'), true);
  assert.equal(isObjectiveDone(s, 'drawer'), false);
  interact(s, 'drawer', 'brassKey');
  interact(s, 'vent', 'screwdriver');
  assert.equal(getObjectives(s).filter((o) => o.done).length, 3);
  assert.equal(nextStep(s), 'clock');
  interact(s, 'clock');
  assert.equal(nextStep(s), 'safe');
  attemptSafe(s, SAFE_CODE);
  assert.equal(nextStep(s), 'fuse');
  interact(s, 'fusebox', 'fuse');
  assert.equal(nextStep(s), 'painting');
  interact(s, 'painting', 'uvTorch');
  assert.equal(getObjectives(s).filter((o) => o.done).length, 7);
  assert.equal(nextStep(s), 'lockSilver');
  interact(s, 'lockSilver', 'silverKey');
  assert.equal(countLocksOpen(s), 1);
  assert.equal(nextStep(s), 'lockGold');
  interact(s, 'lockGold', 'goldenKey');
  assert.equal(countLocksOpen(s), 2);
  assert.equal(nextStep(s), 'lockKeypad');
  attemptKeypad(s, KEYPAD_CODE);
  assert.equal(countLocksOpen(s), 3);
  assert.equal(isObjectiveDone(s, 'escape'), true);
  assert.equal(nextStep(s), 'door');
  s.won = true;
  assert.equal(nextStep(s), 'done');
});

test('tiered hints escalate, count usage and reset on progress', () => {
  const s = createState();
  const h1 = requestHint(s);
  assert.equal(h1.step, 'plant');
  assert.equal(h1.tier, 1);
  assert.equal(h1.maxTier, 3);
  const h2 = requestHint(s);
  assert.equal(h2.tier, 2);
  const h3 = requestHint(s);
  assert.equal(h3.tier, 3);
  const h4 = requestHint(s);
  assert.equal(h4.tier, 3, 'stays at the most explicit tier');
  assert.equal(s.hintsUsed, 4);
  assert.notEqual(h1.text, h2.text);
  assert.notEqual(h2.text, h3.text);
  // Progress resets the tier ladder for the next step.
  interact(s, 'plant');
  const next = requestHint(s);
  assert.equal(next.step, 'drawer');
  assert.equal(next.tier, 1);
  assert.equal(s.hintsUsed, 5);
  for (const step of ['plant', 'drawer', 'vent', 'clock', 'safe', 'fuse', 'painting', 'lockSilver', 'lockGold', 'lockKeypad', 'door']) {
    const tiers = getHintTiers(step);
    assert.equal(tiers.length, 3, `${step} has three hint tiers`);
    assert.equal(new Set(tiers).size, 3);
  }
  assert.equal(getHintTiers('done').length, 1);
});

test('inventory rules: 8 slots, toggling selection, consumption only removes gear and fuse', () => {
  const s = createState();
  for (const id of ['brassKey', 'screwdriver', 'tornNote', 'silverKey', 'brassGear', 'fuse', 'goldenKey', 'uvTorch']) {
    assert.equal(addItem(s, id), true);
  }
  assert.equal(s.inventory.length, MAX_ITEMS);
  assert.equal(addItem(s, 'brassKey'), false, 'no duplicates');
  assert.equal(selectItem(s, 'fuse'), 'fuse');
  assert.equal(selectItem(s, 'fuse'), null, 'clicking again deselects');
  assert.equal(selectItem(s, 'goldenKey'), 'goldenKey');
  assert.equal(removeItem(s, 'goldenKey'), true);
  assert.equal(s.selectedItem, null, 'removing the selected item clears selection');
  assert.equal(selectItem(s, 'uvTorch'), 'uvTorch');
  assert.equal(selectItem(s, 'notAnItem'), null);

  const p = solveTo('power');
  assert.equal(p.inventory.length, 6);
  assert.deepEqual([...p.inventory].sort(), ['brassKey', 'goldenKey', 'screwdriver', 'silverKey', 'tornNote', 'uvTorch']);
  assert.equal(interact(p, 'lockSilver', 'silverKey').ok, true);
  assert.equal(interact(p, 'lockGold', 'goldenKey').ok, true);
  assert.equal(p.inventory.length, 6, 'keys remain in the satchel after opening locks');
});

test('achievements, ranks, time formatting and log cap', () => {
  const s = solveTo('uv');
  checkAchievements(s);
  assert.deepEqual(s.achievements.sort(), ['clock_winder', 'first_key', 'lights_on', 'safe_cracker', 'uv_detective']);
  // Not won yet: no escape achievements.
  s.elapsedSeconds = 100;
  s.hintsUsed = 0;
  s.won = true;
  const fresh = checkAchievements(s);
  assert.deepEqual(fresh.map((a) => a.id).sort(), ['escape_artist', 'no_hints', 'under_3_min']);
  assert.equal(computeRank(s), 'S');

  const a = createState(); a.won = true; a.elapsedSeconds = 240; a.hintsUsed = 1;
  assert.equal(computeRank(a), 'A');
  const b = createState(); b.won = true; b.elapsedSeconds = 400; b.hintsUsed = 3;
  assert.equal(computeRank(b), 'B');
  const c = createState(); c.won = true; c.elapsedSeconds = 400; c.hintsUsed = 9;
  assert.equal(computeRank(c), 'C');
  const noHintsSlow = createState(); noHintsSlow.won = true; noHintsSlow.elapsedSeconds = 400; noHintsSlow.hintsUsed = 0;
  assert.equal(computeRank(noHintsSlow), 'B');
  checkAchievements(noHintsSlow);
  assert.equal(noHintsSlow.achievements.includes('under_3_min'), false);
  assert.equal(noHintsSlow.achievements.includes('no_hints'), true);

  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(163.9), '02:43');
  assert.equal(formatTime(3599), '59:59');

  for (let i = 0; i < 10; i++) interact(s, 'rug');
  assert.equal(s.log.length, 3, 'log keeps only the last 3 messages');
});
