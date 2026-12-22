// Boot, game loop, state transitions and wiring between input, audio, particles, room art and HUD.

import { VIEW, HOTSPOTS, clamp, easeInOut, easeOutCubic } from './config.js'; import { RNG, parseSeed } from './random.js';
import { createState, selectItem, addLog, getObjectives, allLocksOpen, computeRank, checkAchievements, countLocksOpen } from './state.js';
import { interact, attemptSafe, attemptKeypad, requestHint, adjustDial, normalizeDial, KEYPAD_LENGTH } from './puzzles.js'; import { createSceneData, drawRoom } from './room-art.js';
import { drawHud, hitHud, drawHotspotHighlight, drawHotspotTooltip } from './hud.js'; import { drawModal, hitModalCircle } from './modals.js'; import { SoundEngine } from './audio.js';
import { ParticleSystem } from './particles.js'; import { attachInput, hitHotspot, getHotspot, cycleHotspot, arrowHotspot } from './input.js';
import { loadSave, recordRun, recordAchievements } from './save.js'; import { applyShot, isShotName } from './shots.js';
import { createJournal, journalEntries, drawJournal, handleJournalKey, hitJournal, scrollJournal } from './journal.js';
import { createWeather, updateWeather, drawWeather, cycleWeather, weatherLabel } from './weather.js';
import { Soundscape } from './soundscape.js';

const canvas = document.getElementById('game'); const ctx = canvas.getContext('2d'); const params = new URLSearchParams(window.location.search); const shotParam = params.get('shot');
const shot = isShotName(shotParam) ? shotParam : null; const seed = parseSeed(params.get('seed') ?? 1);
const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); const DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

canvas.width = Math.round(VIEW.w * DPR); canvas.height = Math.round(VIEW.h * DPR); window.__shotReady = false;

const audio = new SoundEngine(); const rng = new RNG(seed); const particles = new ParticleSystem(rng.fork(77), reduced); const scene = createSceneData(seed); let state = createState(); let ui = null;
const journal = createJournal(); const weather = createWeather(seed); weather.reduced = reduced; const soundscape = new Soundscape(); let soundStarted = false;
const windowHotspot = HOTSPOTS.find((h) => h.id === 'window');
const weatherView = { w: VIEW.w, h: VIEW.h, window: windowHotspot ? { x: windowHotspot.rect.x, y: windowHotspot.rect.y, w: windowHotspot.rect.w, h: windowHotspot.rect.h } : { x: 96, y: 70, w: 292, h: 286 } };
let lastNow = performance.now(); let prevNow = lastNow; let frameCount = 0; let tickAcc = 0;

function makeUi(saved) {
  return {
    modal: 'title', hover: null, focusHotspot: null, hoverRegion: null, pointer: { x: -1, y: -1 },
    toasts: [], toastSeq: 0, nowMs: lastNow, t: lastNow / 1000, objectives: [],
    objDoneAt: {}, lockDoneAt: {}, pickupAt: {},
    drawerOpenedAt: 0, ventOpenedAt: 0, clockWoundAt: 0, safeOpenedAt: 0, powerAt: 0, uvAt: 0,
    dial: { values: [0, 0, 0], active: 0, msg: '', msgTone: 'info', shake: 0 }, dialDrag: null,
    keypad: { input: '', msg: '', msgTone: 'info', shake: 0 },
    resetConfirmUntil: 0, escaping: false, escapeStart: 0, doorOpen: 0,
    savedBest: saved.bestTime ?? null, savedAchievements: (saved.achievements || []).slice(),
    bestTime: saved.bestTime ?? null, newBest: false, soundOn: !audio.muted,
    shotMode: false, frozenElapsed: null, menuReturn: null,
  };
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h); canvas.style.width = `${Math.max(320, Math.floor(VIEW.w * scale))}px`;
  canvas.style.height = `${Math.max(180, Math.floor(VIEW.h * scale))}px`;
}

function pushToast(text, tone = 'info', duration = 3.2, wide = false) {
  if (!text) return; ui.toasts.push({ id: ++ui.toastSeq, text, tone, created: ui.nowMs, duration, wide }); if (ui.toasts.length > 6) ui.toasts.splice(0, ui.toasts.length - 6);
}

function updateCursor() {
  if (journal.open) { canvas.style.cursor = journal.hoverId || journal.hoverClose ? 'pointer' : 'default'; return; }
  let c = 'default'; if (ui.hover || ui.hoverRegion || ui.focusHotspot) c = 'pointer'; if (ui.dialDrag) c = 'ns-resize';
  if (ui.modal === 'dial' && ui.hoverRegion && ui.hoverRegion.startsWith('m:dialArea')) c = 'ns-resize'; canvas.style.cursor = c;
}

function ensureSoundscape() {
  if (soundStarted) return; soundStarted = true;
  try {
    soundscape.start(); soundscape.setMuted(audio.muted);
    soundscape.setTension(countLocksOpen(state)); soundscape.setWeather(weather.mode);
  } catch { /* ambience must never break the game */ }
}

function openJournal() {
  if (ui.modal || !state.started || state.won || ui.escaping) return;
  journal.open = true; journal.entries = journalEntries(state);
  journal.selectedId = journal.entries.length ? journal.entries[0].id : null;
  journal.detailScroll = 0; journal.listScroll = 0; journal.hoverId = null; journal.hoverClose = false;
  journal.openedAt = ui.nowMs || performance.now(); journal.t = ui.t;
  ui.hover = null; ui.hoverRegion = null; ui.focusHotspot = null; audio.play('click'); updateCursor();
}

function closeJournal() {
  journal.open = false; journal.hoverId = null; journal.hoverClose = false; audio.play('click'); updateCursor();
}

// ---------- Game flow ----------
function awardFresh(fresh, opts = {}) {
  if (!fresh || !fresh.length) return; const save = recordAchievements(fresh.map((a) => a.id)); ui.savedAchievements = (save.achievements || []).slice();
  if (save.bestTime != null && ui.savedBest == null) ui.savedBest = save.bestTime; for (const a of fresh) pushToast(`Achievement unlocked — ${a.name}`, 'gold', 4.6, true);
  if (!opts.silentSound) audio.play('achievement');
}

function openModal(name) {
  if (!name) return; ui.modal = name; ui.hover = null; ui.focusHotspot = null; ui.hoverRegion = null; ui.dialDrag = null;
  if (name === 'dial') ui.dial = { values: [0, 0, 0], active: 0, msg: '', msgTone: 'info', shake: 0 }; if (name === 'keypad') ui.keypad = { input: '', msg: '', msgTone: 'info', shake: 0 }; updateCursor();
}

function closeModal() {
  if (!ui.modal || ui.modal === 'title' || ui.modal === 'win') return; ui.modal = ui.menuReturn === 'title' ? 'title' : null; ui.menuReturn = null;
  ui.dialDrag = null; ui.hoverRegion = null; ui.hover = null; ui.focusHotspot = null; audio.play('click'); updateCursor();
}

function startGame() {
  if (state.started && !ui.shotMode) return; audio.unlock(); state.started = true; state.startedAt = performance.now(); ui.shotMode = false; ui.frozenElapsed = null;
  ui.modal = null; ui.hover = null; ui.hoverRegion = null; ui.focusHotspot = null; ui.resetConfirmUntil = 0; addLog(state, 'Locked in! Three locks bar the door. J: journal · W: weather.', 'info');
  pushToast('The door clicks shut behind you. Find a way out before midnight. Press J for the clue journal, W to change the weather.', 'info', 4.8, true); audio.play('unlock'); updateCursor();
}

function resetGame(start) {
  const saved = loadSave(); const t0 = lastNow; state = createState(); ui = makeUi(saved); ui.nowMs = t0; ui.t = t0 / 1000; particles.sparks.length = 0; particles.rays = null; particles.flash = 0;
  journal.open = false; journal.selectedId = null; journal.hoverId = null; journal.hoverClose = false; journal.detailScroll = 0; journal.listScroll = 0;
  soundscape.setTension(0);
  tickAcc = 0; if (start) {
    state.started = true; state.startedAt = performance.now(); ui.modal = null; addLog(state, 'A fresh midnight. The clock is stopped at 11:47.', 'info');
    pushToast('Room reset. The clock is stopped at 11:47 again.', 'info', 2.6);
  } else {
    ui.modal = 'title';
  }
  canvas.style.cursor = 'default';
}

function playAgain() { resetGame(true); audio.play('unlock'); }
function goMenu() { resetGame(false); audio.play('click'); }

function doMute() {
  audio.unlock(); ensureSoundscape(); audio.toggle(); ui.soundOn = !audio.muted; soundscape.setMuted(audio.muted); pushToast(ui.soundOn ? 'Sound on' : 'Sound muted', 'info', 1.5); if (ui.soundOn) audio.play('beep');
}

function doHint() {
  if (ui.modal || !state.started || state.won || ui.escaping) return; audio.unlock(); const h = requestHint(state); pushToast(`Hint ${h.tier}/${h.maxTier} · ${h.text}`, 'clue', 6.5, true);
  audio.play('beep');
}

function doResetRequest() {
  if (ui.modal || !state.started || state.won || ui.escaping) return; const now = ui.nowMs || performance.now(); if (ui.resetConfirmUntil && now < ui.resetConfirmUntil) {
    ui.resetConfirmUntil = 0; resetGame(true); audio.play('unlock'); return;
  }
  ui.resetConfirmUntil = now + 3000; pushToast('Press RESET again (or R) to confirm. Your progress will be lost.', 'bad', 3.0, true); audio.play('deny');
}

function doHelp() {
  if (ui.modal === 'title') {
    ui.menuReturn = 'title'; openModal('help'); audio.play('click');
  } else if (!ui.modal) {
    ui.menuReturn = null; openModal('help'); audio.play('click');
  }
}

function pickSlot(idx) {
  const id = state.inventory[idx]; if (!id || ui.escaping || state.won) return; selectItem(state, id); audio.play('click'); if (state.selectedItem === 'tornNote') openModal('note'); updateCursor();
}

function handleInteractResult(res, h) {
  const now = ui.nowMs || performance.now(); const cx = h ? h.rect.x + h.rect.w / 2 : 640; const cy = h ? h.rect.y + h.rect.h / 2 : 360; if (res.ok) {
    const f = state.flags; if (f.plantSearched && !ui.objDoneAt.plant) ui.objDoneAt.plant = now; if (f.drawerUnlocked && !ui.drawerOpenedAt) { ui.drawerOpenedAt = now; ui.objDoneAt.drawer = now; }
    if (f.ventOpened && !ui.ventOpenedAt) { ui.ventOpenedAt = now; ui.objDoneAt.vent = now; }
    if (f.clockWound && !ui.clockWoundAt) { ui.clockWoundAt = now; ui.objDoneAt.clock = now; }
    if (f.safeOpened && !ui.safeOpenedAt) { ui.safeOpenedAt = now; ui.objDoneAt.safe = now; }
    if (f.powerOn && !ui.powerAt) { ui.powerAt = now; ui.objDoneAt.power = now; }
    if (f.uvRevealed && !ui.uvAt) { ui.uvAt = now; ui.objDoneAt.uv = now; }
    for (const k of ['silver', 'gold', 'keypad']) if (state.locks[k] && !ui.lockDoneAt[k]) ui.lockDoneAt[k] = now; if (allLocksOpen(state) && !ui.objDoneAt.escape) ui.objDoneAt.escape = now;
    for (const id of res.added || []) ui.pickupAt[id] = now; state.selectedItem = null;
  }
  audio.play(res.sound || 'click'); if (res.ok) {
    const gold = ['#ffe2a0', '#fff3cf', '#e8b85a'];
    if (res.added && res.added.length) particles.burst(cx, cy, { count: 16 + res.added.length * 6, colors: gold, speed: 175, gravity: 130, up: 36, size: 3.6, life: 0.95 });
    if (res.chime) particles.ring(cx, cy, { colors: ['#ffe2a0', '#8ceaff', '#ffffff'], speed: 235, size: 3 });
    if (res.sound === 'unlock') particles.burst(cx, cy, { count: 14, colors: ['#fff3cf', '#ffe2a0', '#9fe6ff'], speed: 145, gravity: 150, up: 20, size: 2.8, life: 0.75 });
    if (res.sound === 'sparkle') particles.burst(cx, cy, { count: 30, colors: ['#b78cff', '#8ceaff', '#ffffff', '#7dffd8'], speed: 215, gravity: 20, up: 30, size: 3.4, life: 1.25 });
    if (res.sound === 'power') particles.burst(cx, cy, { count: 22, colors: ['#7be08a', '#8ceaff', '#fff6da'], speed: 165, gravity: 90, up: 40, size: 3, life: 0.95 });
    if (res.message && ((res.added && res.added.length) || ['unlock', 'chime', 'power', 'sparkle'].includes(res.sound))) {
      pushToast(res.message, res.tone === 'clue' ? 'clue' : 'gold', res.tone === 'clue' ? 4.2 : 3.2, res.message.length > 46);
    }
    if (res.unlocked && res.unlocked.length) awardFresh(res.unlocked, { silentSound: res.sound === 'chime' || res.sound === 'power' || res.sound === 'unlock' });
  }
  if (!res.ok && res.message) pushToast(res.message, 'bad', 3.4, true); if (res.modal) openModal(res.modal); if (res.doorOpening || (allLocksOpen(state) && !ui.escaping && !state.won)) beginEscape();
  updateCursor();
}

function activateHotspot(h) {
  if (!h || ui.escaping || state.won || !state.started) return; ui.resetConfirmUntil = 0; const res = interact(state, h.target, state.selectedItem); handleInteractResult(res, h);
}

function dialDelta(i, delta) {
  ui.dial.values = adjustDial(ui.dial.values, i, delta); ui.dial.active = i; ui.dial.msg = ''; ui.dial.msgTone = 'info'; audio.play('dial');
}

function submitSafe() {
  if (ui.modal !== 'dial') return; const res = attemptSafe(state, ui.dial.values); if (res.ok) {
    const now = ui.nowMs; ui.safeOpenedAt = now; ui.objDoneAt.safe = now; for (const id of res.added || []) ui.pickupAt[id] = now;
    ui.modal = null; ui.hoverRegion = null; ui.dialDrag = null; state.selectedItem = null; audio.play(res.sound);
    particles.burst(833, 388, { count: 34, colors: ['#ffe2a0', '#fff3cf', '#9fe6ff'], speed: 205, gravity: 130, up: 40, size: 3.8, life: 1.0 }); pushToast(res.message, 'gold', 3.6, true);
    awardFresh(res.unlocked, { silentSound: true }); updateCursor();
  } else {
    ui.dial.shake = 1; ui.dial.msg = res.message; ui.dial.msgTone = 'bad'; audio.play('error');
  }
}

function keypadInput(k) {
  if (ui.modal !== 'keypad') return; const kp = ui.keypad; if (k === 'back') {
    if (kp.input.length) { kp.input = kp.input.slice(0, -1); audio.play('click'); }
    kp.msg = ''; kp.msgTone = 'info'; return;
  }
  if (k === 'enter') { submitKeypad(); return; }
  if (k.length === 1 && k >= '0' && k <= '9') {
    if (kp.input.length < KEYPAD_LENGTH) {
      kp.input += k; kp.msg = ''; kp.msgTone = 'info'; audio.play('beep');
    } else {
      kp.msg = 'Four digits only — press ENTER or DEL.'; kp.msgTone = 'bad'; kp.shake = 0.5; audio.play('deny');
    }
  }
}

function keypadClear() {
  if (ui.modal !== 'keypad') return; ui.keypad.input = ''; ui.keypad.msg = ''; ui.keypad.msgTone = 'info'; audio.play('click');
}

function submitKeypad() {
  if (ui.modal !== 'keypad') return; const kp = ui.keypad; if (kp.input.length < KEYPAD_LENGTH) {
    kp.msg = 'Enter all four digits.'; kp.msgTone = 'bad'; kp.shake = 0.8; audio.play('deny'); return;
  }
  const res = attemptKeypad(state, kp.input); if (res.ok) {
    const now = ui.nowMs; ui.lockDoneAt.keypad = now; ui.objDoneAt.escape = now; ui.modal = null; ui.hoverRegion = null; state.selectedItem = null; kp.shake = 0; audio.play(res.sound);
    particles.burst(1160, 358, { count: 30, colors: ['#8ff0b0', '#ffe2a0', '#ffffff'], speed: 195, gravity: 130, up: 30, size: 3.6, life: 0.95 });
    pushToast('Lock 3 of 3 opens — the keypad flashes green!', 'gold', 3.0, true); awardFresh(res.unlocked, { silentSound: true }); if (res.doorOpening || allLocksOpen(state)) beginEscape();
    updateCursor();
  } else {
    kp.msg = res.message; kp.msgTone = 'bad'; kp.shake = 1; kp.input = ''; audio.play('error');
  }
}

function beginEscape() {
  if (ui.escaping || state.won) return; ui.escaping = true; ui.escapeStart = ui.nowMs || performance.now(); ui.doorOpen = 0;
  ui.modal = null; ui.hover = null; ui.hoverRegion = null; ui.focusHotspot = null; ui.dialDrag = null; if (allLocksOpen(state) && !ui.objDoneAt.escape) ui.objDoneAt.escape = ui.nowMs; audio.play('door');
  particles.lightBurst(1182, 330); pushToast('The three locks yield — the door swings open!', 'gold', 3.6, true); updateCursor();
}

function finishWin() {
  if (state.won) return; state.won = true; state.rank = computeRank(state); state.selectedItem = null; checkAchievements(state); const rec = recordRun(state.elapsedSeconds, state.achievements, true);
  ui.bestTime = rec.bestTime; ui.newBest = rec.newBest; ui.savedBest = rec.bestTime; ui.savedAchievements = (rec.save.achievements || state.achievements).slice();
  ui.modal = 'win'; ui.hover = null; ui.hoverRegion = null; ui.focusHotspot = null; ui.dialDrag = null; ui.menuReturn = null;
  particles.burst(1182, 330, { count: 40, colors: ['#fff6da', '#ffe2a0', '#9fe6ff'], speed: 255, gravity: 80, up: 30, size: 3.4, life: 1.3, angle: Math.PI, spread: 2.6 }); audio.play('win');
  updateCursor();
}

// ---------- Pointer & keyboard handlers ----------
function onMove(x, y) {
  ui.pointer = { x, y };
  if (journal.open) {
    const hit = hitJournal(journal, x, y);
    journal.hoverId = hit && hit.type === 'entry' ? hit.id : null;
    journal.hoverClose = !!(hit && hit.type === 'close');
    updateCursor(); return;
  }
  if (ui.modal === 'dial' && ui.dialDrag) {
    const dr = ui.dialDrag; const steps = Math.round((dr.startY - y) / 22); const v = normalizeDial(dr.startVal + steps, dr.dial); if (v !== ui.dial.values[dr.dial]) {
      const next = ui.dial.values.slice(); next[dr.dial] = v; ui.dial.values = next; ui.dial.active = dr.dial; ui.dial.msg = ''; ui.dial.msgTone = 'info'; audio.play('dial');
    }
    ui.hoverRegion = `m:dialArea:${dr.dial}`; updateCursor(); return;
  }
  if (ui.modal) {
    const reg = hitModalCircle(x, y); const deadBackdrop = reg && reg.id === 'm:backdrop' && (ui.modal === 'title' || ui.modal === 'win');
    ui.hoverRegion = reg && reg.action !== 'noop' && !deadBackdrop ? reg.id : null; ui.hover = null;
  } else {
    const hud = hitHud(x, y); if (hud) { ui.hoverRegion = hud.id; ui.hover = null; }
    else { ui.hoverRegion = null; const h = hitHotspot(x, y); ui.hover = h ? h.id : null; }
  }
  updateCursor();
}

function onDown(x, y, ev) {
  audio.unlock(); ensureSoundscape(); ui.pointer = { x, y };
  if (journal.open) {
    if (ev.button === 0) {
      const hit = hitJournal(journal, x, y);
      if (hit && hit.type === 'entry') { journal.selectedId = hit.id; journal.detailScroll = 0; audio.play('click'); }
      else if (hit && (hit.type === 'close' || hit.type === 'backdrop')) closeJournal();
    }
    updateCursor(); return;
  }
  if (ev.button === 2) return; if (state.started && !state.won && !ui.escaping && ev.button === 0) state.clicks++;
  if (ui.modal) { handleModalDown(x, y); updateCursor(); return; }
  const hud = hitHud(x, y); if (hud) {
    if (hud.id !== 'hud:reset' && ui.resetConfirmUntil) ui.resetConfirmUntil = 0; if (hud.id.startsWith('hud:')) {
      const id = hud.id.slice(4); if (id === 'hint') doHint();
      else if (id === 'reset') doResetRequest();
      else if (id === 'sound') doMute();
      else if (id === 'help') doHelp();
    } else if (hud.id.startsWith('slot:')) pickSlot(Number(hud.id.slice(5))); updateCursor(); return;
  }
  if (ui.resetConfirmUntil) ui.resetConfirmUntil = 0; ui.focusHotspot = null; const h = hitHotspot(x, y); if (h) activateHotspot(h); updateCursor();
}

function onUp() {
  ui.dialDrag = null; if (ui.modal === 'dial') {
    const reg = hitModalCircle(ui.pointer.x, ui.pointer.y); ui.hoverRegion = reg && reg.action !== 'noop' ? reg.id : null;
  }
  updateCursor();
}

function onLeave() {
  if (ui.dialDrag) return; ui.hover = null; if (journal.open) { journal.hoverId = null; journal.hoverClose = false; updateCursor(); return; }
  if (!ui.modal) ui.hoverRegion = null; updateCursor();
}

function onContext() {
  if (ui.modal || journal.open) return; if (ui.resetConfirmUntil) ui.resetConfirmUntil = 0; if (state.selectedItem) {
    state.selectedItem = null; audio.play('click'); updateCursor();
  }
}

function onWheel(x, y, deltaY) {
  if (journal.open) { if (deltaY) scrollJournal(journal, deltaY, x, y); return; }
  if (ui.modal !== 'dial' || !deltaY) return; const reg = hitModalCircle(x, y); let idx = ui.dial.active; if (reg && reg.data && typeof reg.data.dial === 'number') idx = reg.data.dial;
  if (reg && reg.action === 'dialArea') ui.hoverRegion = `m:dialArea:${reg.data.dial}`; dialDelta(idx, deltaY < 0 ? 1 : -1);
}

function handleModalDown(x, y) {
  const reg = hitModalCircle(x, y); if (!reg) return; const act = reg.action, m = ui.modal; if (m === 'title') {
    if (act === 'start') startGame();
    else if (act === 'help') { ui.menuReturn = 'title'; openModal('help'); audio.play('click'); }
    return;
  }
  if (m === 'win') {
    if (act === 'again') playAgain();
    else if (act === 'menu') goMenu(); return;
  }
  if (act === 'backdrop') {
    if (['note', 'painting', 'clock', 'help', 'dial', 'keypad'].includes(m)) closeModal(); return;
  }
  if (act === 'close') {
    if (['note', 'painting', 'clock', 'help', 'dial', 'keypad'].includes(m)) closeModal(); return;
  }
  if (m === 'dial') {
    if (act === 'dialStep') dialDelta(reg.data.dial, reg.data.delta);
    else if (act === 'dialArea') {
      const i = reg.data.dial; ui.dial.active = i; ui.dialDrag = { dial: i, startY: y, startVal: ui.dial.values[i] }; ui.hoverRegion = reg.id;
    } else if (act === 'safeOpen') submitSafe(); return;
  }
  if (m === 'keypad') {
    if (act === 'keypad') keypadInput(reg.data);
    else if (act === 'keyClear') keypadClear();
  }
}

function onKey(e) {
  const k = e.key; const lower = k.length === 1 ? k.toLowerCase() : k; if (e.ctrlKey || e.metaKey || e.altKey) return; audio.unlock(); ensureSoundscape();

  if (journal.open) {
    const act = handleJournalKey(journal, k);
    if (act !== 'none') e.preventDefault();
    if (act === 'close') { journal.hoverId = null; journal.hoverClose = false; audio.play('click'); updateCursor(); }
    return;
  }

  if (ui.modal === 'title') {
    if (k === 'Enter' || k === ' ') { e.preventDefault(); startGame(); }
    else if (k === '?' || k === 'F1') { e.preventDefault(); ui.menuReturn = 'title'; openModal('help'); audio.play('click'); }
    else if (lower === 'm') { e.preventDefault(); doMute(); }
    return;
  }
  if (ui.modal === 'win') {
    if (k === 'Enter') { e.preventDefault(); playAgain(); }
    else if (k === 'Escape') { e.preventDefault(); goMenu(); }
    else if (lower === 'm') { e.preventDefault(); doMute(); }
    return;
  }
  if (ui.modal === 'keypad') {
    if (k.length === 1 && k >= '0' && k <= '9') { e.preventDefault(); keypadInput(k); }
    else if (k === 'Backspace') { e.preventDefault(); keypadInput('back'); }
    else if (k === 'Enter') { e.preventDefault(); submitKeypad(); }
    else if (k === 'Delete' || lower === 'c') { e.preventDefault(); keypadClear(); }
    else if (k === 'Escape') { e.preventDefault(); closeModal(); }
    else if (k === 'Tab') e.preventDefault();
    else if (lower === 'm') { e.preventDefault(); doMute(); }
    return;
  }
  if (ui.modal === 'dial') {
    if (k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey)) { e.preventDefault(); ui.dial.active = (ui.dial.active + 2) % 3; ui.dial.msg = ''; apiTick(); }
    else if (k === 'ArrowRight' || k === 'Tab') { e.preventDefault(); ui.dial.active = (ui.dial.active + 1) % 3; ui.dial.msg = ''; apiTick(); }
    else if (k === 'ArrowUp') { e.preventDefault(); dialDelta(ui.dial.active, 1); }
    else if (k === 'ArrowDown') { e.preventDefault(); dialDelta(ui.dial.active, -1); }
    else if (k === 'Enter') { e.preventDefault(); submitSafe(); }
    else if (k === 'Escape') { e.preventDefault(); closeModal(); }
    else if (lower === 'm') { e.preventDefault(); doMute(); }
    return;
  }
  if (ui.modal) {
    if (k === 'Escape' || k === 'Enter' || k === ' ' || (k === '?' && ui.modal === 'help')) { e.preventDefault(); closeModal(); }
    return;
  }

  // World navigation.
  if (k === 'Tab') {
    e.preventDefault(); const h = cycleHotspot(ui.focusHotspot, e.shiftKey ? -1 : 1); ui.focusHotspot = h ? h.id : null; ui.hover = null; ui.hoverRegion = null; audio.play('click'); updateCursor(); return;
  }
  if (k.startsWith('Arrow')) {
    e.preventDefault(); const h = arrowHotspot(ui.focusHotspot, k); ui.focusHotspot = h.id; ui.hover = null; ui.hoverRegion = null; audio.play('click'); updateCursor(); return;
  }
  if (k === 'Enter' || k === ' ') {
    if (ui.focusHotspot) { e.preventDefault(); activateHotspot(getHotspot(ui.focusHotspot)); }
    return;
  }
  if (k === 'Escape') {
    if (ui.resetConfirmUntil) ui.resetConfirmUntil = 0;
    else if (state.selectedItem) state.selectedItem = null;
    else if (ui.focusHotspot) ui.focusHotspot = null; updateCursor(); return;
  }
  if (lower === 'j') { e.preventDefault(); openJournal(); return; }
  if (lower === 'w') {
    e.preventDefault(); cycleWeather(weather); soundscape.setWeather(weather.mode);
    pushToast(`Weather shifts — ${weatherLabel(weather)}`, 'info', 2.5); audio.play('beep'); return;
  }
  if (lower === 'h') { e.preventDefault(); doHint(); return; }
  if (lower === 'r') { e.preventDefault(); doResetRequest(); return; }
  if (lower === 'm') { e.preventDefault(); doMute(); return; }
  if (k === '?' || k === 'F1') { e.preventDefault(); doHelp(); return; }
  if (k.length === 1 && k >= '1' && k <= '8') { e.preventDefault(); pickSlot(Number(k) - 1); return; }
}

function apiTick() { audio.play('click'); }

// ---------- Render loop ----------
function render(now) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, VIEW.w, VIEW.h); const ramp = (start, dur) => (start ? easeOutCubic(clamp((now - start) / (dur * 1000), 0, 1)) : 0);
  const rampIO = (start, dur) => (start ? easeInOut(clamp((now - start) / (dur * 1000), 0, 1)) : 0); const env = {
    t: ui.t, reduced, scene,
    drawerOpen: ramp(ui.drawerOpenedAt, 0.5),
    ventOpen: rampIO(ui.ventOpenedAt, 0.55),
    clockDrawer: ramp(ui.clockWoundAt, 0.75),
    safeOpen: rampIO(ui.safeOpenedAt, 0.7),
    doorOpen: ui.doorOpen || 0,
  }; drawRoom(ctx, state, env); particles.draw(ctx, ui.t);
  drawWeather(ctx, weather, { ...weatherView, t: ui.t, reduced });
  drawHotspotHighlight(ctx, state, ui, ui.t); drawHud(ctx, state, ui, { objectives: getObjectives(state) });
  if (ui.modal) drawModal(ctx, state, ui, { t: ui.t, nowMs: now }); drawHotspotTooltip(ctx, state, ui); particles.drawFlash(ctx);
  if (journal.open) { journal.t = ui.t; drawJournal(ctx, state, journal); }
}

function frame(now) {
  requestAnimationFrame(frame); lastNow = now; const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000)); prevNow = now; ui.nowMs = now; ui.t = now / 1000;

  if (state.started && !state.won) {
    if (ui.shotMode && ui.frozenElapsed != null) state.elapsedSeconds = ui.frozenElapsed;
    else state.elapsedSeconds = Math.max(0, (now - state.startedAt) / 1000);
  }
  if (ui.escaping && !state.won) {
    const p = clamp((now - ui.escapeStart - 150) / 1200, 0, 1); ui.doorOpen = easeInOut(p); if (now - ui.escapeStart > 1600) finishWin();
  } else if (!ui.escaping) {
    ui.doorOpen = 0;
  }
  if (ui.dial.shake > 0) ui.dial.shake = Math.max(0, ui.dial.shake - dt * 3.2); if (ui.keypad.shake > 0) ui.keypad.shake = Math.max(0, ui.keypad.shake - dt * 3.2);
  if (state.started && !state.won && !ui.escaping && !ui.modal && ui.soundOn) {
    tickAcc += dt; if (tickAcc >= 1) { tickAcc %= 1; audio.play('tick'); }
  } else tickAcc = 0;
  updateWeather(weather, dt); soundscape.setTension(countLocksOpen(state)); soundscape.setWeather(weather.mode);
  particles.update(dt, ui.t); render(now);

  frameCount++; if (shot && frameCount >= 2) window.__shotReady = true;
}

// ---------- Boot ----------
const saved0 = loadSave(); ui = makeUi(saved0); if (shot) {
  state = applyShot(shot, { ui, particles, seed, saved: saved0 }); ui.frozenElapsed = state.elapsedSeconds; if (shot === 'room') canvas.style.cursor = 'pointer';
} else {
  state = createState();
}

attachInput(canvas, { move: onMove, down: onDown, up: onUp, leave: onLeave, wheel: onWheel, context: onContext, key: onKey }); window.addEventListener('resize', resize); resize();
prevNow = performance.now(); lastNow = prevNow; requestAnimationFrame((t) => { prevNow = t; lastNow = t; frame(t); });

// Read-only hooks for automated smoke tests and curious players (the canvas remains the only interface).
window.__gameDebug = {
  get state() { return state; },
  get ui() { return ui; },
  get journal() { return journal; },
  get weather() { return weather; },
  hotspotPoint(id) {
    const h = HOTSPOTS.find((x) => x.id === id);
    return h ? { x: h.rect.x + Math.min(24, h.rect.w / 2), y: h.rect.y + Math.min(24, h.rect.h / 2), cx: h.rect.x + h.rect.w / 2, cy: h.rect.y + h.rect.h / 2 } : null;
  },
};
