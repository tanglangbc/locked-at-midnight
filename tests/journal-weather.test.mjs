// Pure-logic tests for the clue journal and the seeded weather/ambience simulation.
// No DOM, no canvas, no WebAudio — only the state and simulation layers.

import test from 'node:test';
import assert from 'node:assert/strict';

import { createState, addItem } from '../game/src/state.js';
import {
  createJournal,
  journalEntries,
  handleJournalKey,
  hitJournal,
  scrollJournal,
} from '../game/src/journal.js';
import {
  createWeather,
  updateWeather,
  cycleWeather,
  weatherLabel,
  WEATHER_MODES,
} from '../game/src/weather.js';

const ids = (list) => list.map((e) => e.id);

test('journal: fresh state has no entries until the game starts', () => {
  const state = createState();
  assert.deepEqual(journalEntries(state), []);
  state.started = true;
  const entries = journalEntries(state);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, 'intro');
  assert.equal(entries[0].kind, 'clue');
  assert.ok(entries[0].title.length > 0);
  assert.ok(entries[0].body.length > 0);
});

test('journal: entries unlock from flags, inventory and objectives', () => {
  const state = createState();
  state.started = true;

  assert.ok(!ids(journalEntries(state)).includes('item_brassKey'));
  state.flags.plantSearched = true;
  let got = ids(journalEntries(state));
  assert.ok(got.includes('item_brassKey'));
  assert.ok(got.includes('objective_plant'));
  assert.ok(!got.includes('objective_drawer'));

  state.flags.drawerUnlocked = true;
  addItem(state, 'screwdriver');
  addItem(state, 'tornNote');
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_note'));
  assert.ok(got.includes('item_screwdriver'));
  assert.ok(got.includes('item_tornNote'));
  assert.ok(got.includes('objective_drawer'));

  state.flags.ventOpened = true;
  addItem(state, 'silverKey');
  addItem(state, 'brassGear');
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_vent'));
  assert.ok(got.includes('item_silverKey'));
  assert.ok(got.includes('item_brassGear'));
  assert.ok(got.includes('objective_vent'));

  state.flags.clockWound = true;
  addItem(state, 'fuse');
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_clock'));
  assert.ok(got.includes('item_fuse'));
  assert.ok(got.includes('objective_clock'));

  state.flags.safeOpened = true;
  addItem(state, 'goldenKey');
  addItem(state, 'uvTorch');
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_safe'));
  assert.ok(got.includes('item_goldenKey'));
  assert.ok(got.includes('item_uvTorch'));
  assert.ok(got.includes('objective_safe'));

  state.flags.powerOn = true;
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_power'));
  assert.ok(got.includes('clue_keypad'));
  assert.ok(got.includes('objective_power'));

  state.flags.uvRevealed = true;
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_uv'));
  assert.ok(got.includes('objective_uv'));

  state.locks.silver = true;
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_locks'));
  assert.ok(!got.includes('clue_escape'));

  state.locks.gold = true;
  state.locks.keypad = true;
  state.hintsUsed = 1;
  got = ids(journalEntries(state));
  assert.ok(got.includes('clue_escape'));
  assert.ok(got.includes('objective_escape'));
  assert.ok(got.includes('clue_hint'));
});

test('journal: every clue, item and objective is reachable and entries are unique', () => {
  const state = createState();
  state.started = true;
  state.flags = {
    plantSearched: true,
    drawerUnlocked: true,
    ventOpened: true,
    clockWound: true,
    safeOpened: true,
    powerOn: true,
    uvRevealed: true,
  };
  state.locks = { silver: true, gold: true, keypad: true };
  state.hintsUsed = 1;
  for (const item of ['brassKey', 'screwdriver', 'tornNote', 'silverKey', 'brassGear', 'fuse', 'goldenKey', 'uvTorch']) {
    addItem(state, item);
  }
  const entries = journalEntries(state);
  const entryIds = ids(entries);
  assert.equal(new Set(entryIds).size, entryIds.length);
  assert.equal(entries.length, 27); // 11 clues + 8 items + 8 objectives
  assert.equal(entries.filter((e) => e.kind === 'item').length, 8);
  assert.equal(entries.filter((e) => e.kind === 'objective').length, 8);
  assert.equal(entries.filter((e) => e.kind === 'clue').length, 11);
  for (const entry of entries) {
    assert.ok(typeof entry.title === 'string' && entry.title.length > 0);
    assert.ok(typeof entry.body === 'string' && entry.body.length > 0);
    assert.ok(['clue', 'item', 'objective'].includes(entry.kind));
  }
});

test('journal: consumed gear and fuse remain recorded through flags', () => {
  const state = createState();
  state.started = true;
  state.flags.clockWound = true;
  state.flags.powerOn = true;
  const entryIds = ids(journalEntries(state));
  assert.ok(entryIds.includes('item_brassGear'));
  assert.ok(entryIds.includes('item_fuse'));
  assert.equal(state.inventory.length, 0);
});

test('journal: keyboard navigation, scrolling and hit testing', () => {
  const state = createState();
  state.started = true;
  state.flags.plantSearched = true;
  state.flags.drawerUnlocked = true;
  const journal = createJournal(state);
  journal.open = true;
  journal.detailMax = 200;
  journal.listMax = 120;
  journal.listViewH = 200;
  const first = journal.selectedId;

  assert.equal(handleJournalKey(journal, 'ArrowDown'), 'scroll');
  assert.equal(journal.detailScroll, 38);
  assert.equal(handleJournalKey(journal, 'End'), 'scroll');
  assert.equal(journal.detailScroll, 200);
  assert.equal(handleJournalKey(journal, 'ArrowLeft'), 'select');
  assert.notEqual(journal.selectedId, first);
  assert.equal(journal.detailScroll, 0);

  assert.equal(scrollJournal(journal, 60, 0, 0), true);
  assert.ok(journal.detailScroll > 0);

  journal.listRect = { x: 100, y: 100, w: 200, h: 200 };
  journal.panelRect = { x: 90, y: 80, w: 600, h: 400 };
  journal.closeRect = { x: 650, y: 90, w: 30, h: 30 };
  journal.rows = [{ x: 110, y: 120, w: 170, h: 40, id: 'row-a' }];
  assert.deepEqual(hitJournal(journal, 150, 130), { type: 'entry', id: 'row-a' });
  assert.deepEqual(hitJournal(journal, 660, 100), { type: 'close' });
  assert.deepEqual(hitJournal(journal, 10, 10), { type: 'backdrop' });
  assert.deepEqual(hitJournal(journal, 400, 300), { type: 'panel' });

  assert.equal(handleJournalKey(journal, 'j'), 'close');
  assert.equal(journal.open, false);

  journal.open = true;
  assert.equal(handleJournalKey(journal, 'Escape'), 'close');
  assert.equal(journal.open, false);
  assert.equal(handleJournalKey(journal, 'Escape'), 'none');
});

test('weather: same seed produces identical deterministic particles', () => {
  const a = createWeather(1234);
  const b = createWeather(1234);
  const c = createWeather(99);
  assert.deepEqual(a.rain, b.rain);
  assert.deepEqual(a.snow, b.snow);
  assert.deepEqual(a.dust, b.dust);
  assert.deepEqual(a.stars, b.stars);
  assert.deepEqual(a.moonPhase, b.moonPhase);
  assert.deepEqual(a.lightning, b.lightning);
  assert.notDeepEqual(a.rain, c.rain);
  assert.equal(a.rain.length, b.rain.length);
  assert.equal(a.snow.length, b.snow.length);
  assert.equal(a.dust.length, b.dust.length);
});

test('weather: update simulation is deterministic for the same seed and dt sequence', () => {
  const a = createWeather(7);
  const b = createWeather(7);
  for (let i = 0; i < 240; i++) {
    updateWeather(a, 1 / 30);
    updateWeather(b, 1 / 30);
  }
  assert.deepEqual(a.rain, b.rain);
  assert.deepEqual(a.snow, b.snow);
  assert.deepEqual(a.dust, b.dust);
  assert.equal(a.moonGlow, b.moonGlow);
  assert.equal(a.dustDensity, b.dustDensity);
  assert.equal(a.wind, b.wind);
  assert.deepEqual(a.candle, b.candle);
  assert.deepEqual(a.lightning, b.lightning);
  assert.equal(a.time, b.time);

  for (const p of a.rain) {
    assert.ok(p.x >= 0 && p.x <= 1);
    assert.ok(p.y >= 0 && p.y <= 1);
  }
  for (const p of a.dust) {
    assert.ok(p.x >= 0 && p.x <= 1);
    assert.ok(p.y >= 0 && p.y <= 1);
  }
});

test('weather: manual cycle walks all modes, wraps and resets elapsed time', () => {
  const w = createWeather(5);
  assert.equal(w.mode, 'clear');
  assert.equal(weatherLabel(w), WEATHER_MODES[0].label);
  const sequence = [cycleWeather(w)];
  sequence.push(cycleWeather(w), cycleWeather(w), cycleWeather(w));
  assert.deepEqual(sequence, ['rain', 'snow', 'storm', 'clear']);
  assert.equal(w.mode, 'clear');
  assert.equal(w.modeIndex, 0);
  assert.equal(w.modeElapsed, 0);
  assert.equal(weatherLabel(w), 'Moonlit Clear');
  assert.equal(weatherLabel('storm'), 'Distant Storm');
  assert.ok(weatherLabel('rain').length > 0);
  assert.ok(weatherLabel('snow').length > 0);
});

test('weather: modes auto-cycle every 45 seconds', () => {
  const w = createWeather(11);
  updateWeather(w, 44.9);
  assert.equal(w.mode, 'clear');
  updateWeather(w, 0.2);
  assert.equal(w.mode, 'rain');
  assert.ok(w.modeElapsed > 0 && w.modeElapsed < 0.2);
  for (let i = 0; i < 44; i++) updateWeather(w, 1);
  assert.equal(w.mode, 'rain');
  updateWeather(w, 1.5);
  assert.equal(w.mode, 'snow');
  updateWeather(w, 45);
  assert.equal(w.mode, 'storm');
  updateWeather(w, 45);
  assert.equal(w.mode, 'clear');
});

test('weather: dust density changes over time and stays bounded; candle sway varies', () => {
  const w = createWeather(21);
  const d0 = w.dustDensity;
  const sway0 = w.candle.sway;
  updateWeather(w, 30);
  const d1 = w.dustDensity;
  updateWeather(w, 30);
  assert.notEqual(d0, d1);
  assert.ok(w.dustDensity >= 0 && w.dustDensity <= 1);
  assert.ok(w.candle.sway >= -1.4 && w.candle.sway <= 1.4);
  assert.ok(w.candle.tilt >= -1 && w.candle.tilt <= 1);
  assert.ok(w.candle.flicker >= 0.35 && w.candle.flicker <= 1);
  assert.ok(w.candle.sway !== sway0 || w.candle.flicker !== 1);
  assert.ok(w.moonGlow >= 0 && w.moonGlow <= 1);
});

test('weather: distant lightning waits for its scheduled delay, flashes, then decays', () => {
  const w = createWeather(3);
  // Switch to storm mode and arm the timer for immediate scheduling.
  while (w.mode !== 'storm') cycleWeather(w);
  w.lightning.timer = 0;
  w.lightning.pending = 0;
  w.lightning.flash = 0;
  w.lightning.strikes = 0;

  updateWeather(w, 0.01);
  assert.ok(w.lightning.pending > 0, 'a delayed strike should be scheduled');
  assert.ok(w.lightning.pending >= 0.32);
  assert.equal(w.lightning.strikes, 0, 'no strike before the delay elapses');
  assert.equal(w.lightning.flash, 0);
  const delay = w.lightning.pending;

  let elapsed = 0;
  let guard = 0;
  while (w.lightning.strikes === 0 && guard < 200) {
    updateWeather(w, 0.03);
    elapsed += 0.03;
    guard++;
  }
  assert.equal(w.lightning.strikes, 1);
  assert.ok(elapsed >= delay - 0.031, 'flash must respect the scheduled delay');
  assert.ok(w.lightning.flash > 0);
  assert.ok(w.lightningFlash > 0);
  assert.ok(w.lightning.delay > 0);

  updateWeather(w, 2.5);
  assert.equal(w.lightning.flash, 0);
  assert.equal(w.lightningFlash, 0);
  assert.equal(w.lightning.strikes, 1);
});
