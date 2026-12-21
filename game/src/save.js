// localStorage persistence for best time and achievements. Every access is guarded.

const KEY = 'locked-at-midnight.save.v1';

const DEFAULTS = { bestTime: null, achievements: [], wins: 0 };

function storage() {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null; return localStorage;
  } catch { return null; }
}

export function loadSave() {
  const out = { ...DEFAULTS, achievements: [] }; try {
    const st = storage(); if (!st) return out; const raw = st.getItem(KEY); if (!raw) return out; const data = JSON.parse(raw); if (data && typeof data === 'object') {
      out.bestTime = Number.isFinite(data.bestTime) && data.bestTime > 0 ? data.bestTime : null;
      out.achievements = Array.isArray(data.achievements) ? data.achievements.filter((x) => typeof x === 'string') : []; out.wins = Number.isFinite(data.wins) ? data.wins : 0;
    }
  } catch { /* corrupt or unavailable storage: fall back to defaults */ }
  return out;
}

export function writeSave(data) {
  try {
    const st = storage(); if (!st) return false; st.setItem(KEY, JSON.stringify({ bestTime: data.bestTime ?? null, achievements: Array.from(new Set(data.achievements || [])), wins: data.wins || 0 }));
    return true;
  } catch { return false; }
}

// Records a finished run. Returns { newBest, bestTime, save }.
export function recordRun(seconds, achievements, isWin = true) {
  const save = loadSave(); const t = Math.round((Number(seconds) || 0) * 10) / 10; let newBest = false; if (isWin && t > 0) {
    if (save.bestTime == null || t < save.bestTime) { save.bestTime = t; newBest = true; }
    save.wins = (save.wins || 0) + 1;
  }
  save.achievements = Array.from(new Set([...(save.achievements || []), ...(achievements || [])])); writeSave(save); return { newBest, bestTime: save.bestTime, save };
}

export function recordAchievements(achievements) {
  const save = loadSave(); const merged = Array.from(new Set([...(save.achievements || []), ...(achievements || [])])); save.achievements = merged; writeSave(save); return save;
}

export function clearSave() {
  try { const st = storage(); if (st) st.removeItem(KEY); } catch { /* ignore */ }
}
