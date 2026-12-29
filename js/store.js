import { getWeekDates } from './date.js';

const KEYS = {
  theme: 'valentin.theme',
  sound: 'valentin.workoutSound',
  history: 'valentin.workoutHistory',
  groceryPrefix: 'valentin.groceries.',
  mealPrefix: 'valentin.meal.',
};

const memoryFallback = new Map();

function readRaw(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // Fallback to memory store
  }
  return memoryFallback.has(key) ? memoryFallback.get(key) : null;
}

function writeRaw(key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fallback to memory store
  }
  memoryFallback.set(key, value);
}

function removeRaw(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
      return;
    }
  } catch {
    // Fallback to memory store
  }
  memoryFallback.delete(key);
}

function readJson(key, fallback) {
  const raw = readRaw(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function getSavedTheme() {
  const val = readRaw(KEYS.theme);
  return val === 'light' || val === 'dark' ? val : null;
}

export function saveTheme(theme) {
  if (theme === 'light' || theme === 'dark') {
    writeRaw(KEYS.theme, theme);
  }
}

export function isSoundEnabled() {
  return readRaw(KEYS.sound) !== 'off';
}

export function setSoundEnabled(enabled) {
  writeRaw(KEYS.sound, enabled ? 'on' : 'off');
}

export function getGroceryChecks(dateIso) {
  if (!dateIso) return {};
  const data = readJson(`${KEYS.groceryPrefix}${dateIso}`, {});
  return data && typeof data === 'object' ? data : {};
}

export function setGroceryCheck(dateIso, articleId, checked) {
  if (!dateIso || !articleId) return {};
  const current = getGroceryChecks(dateIso);
  if (checked) {
    current[articleId] = true;
  } else {
    delete current[articleId];
  }
  writeRaw(`${KEYS.groceryPrefix}${dateIso}`, JSON.stringify(current));
  return current;
}

export function clearGroceryChecks(dateIso) {
  if (!dateIso) return;
  removeRaw(`${KEYS.groceryPrefix}${dateIso}`);
}

export function getMealChecks(dateIso) {
  if (!dateIso) return {};
  const data = readJson(`${KEYS.mealPrefix}${dateIso}`, {});
  return data && typeof data === 'object' ? data : {};
}

export function toggleMealIngredient(dateIso, indexKey) {
  if (!dateIso) return {};
  const current = getMealChecks(dateIso);
  if (current[indexKey]) {
    delete current[indexKey];
  } else {
    current[indexKey] = true;
  }
  writeRaw(`${KEYS.mealPrefix}${dateIso}`, JSON.stringify(current));
  return current;
}

export function getWorkoutHistory() {
  const list = readJson(KEYS.history, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.date === 'string')
    .sort((a, b) => (b.termineLe || b.date).localeCompare(a.termineLe || a.date));
}

export function saveWorkoutSession(entry) {
  if (!entry || !entry.date) return getWorkoutHistory();
  const list = getWorkoutHistory();
  const record = {
    id: `${entry.date}-${Date.now()}`,
    date: entry.date,
    titre: entry.titre || 'Séance de sport',
    groupes: Array.isArray(entry.groupes) ? entry.groupes : [],
    dureeSecondes: Math.max(0, Math.round(Number(entry.dureeSecondes) || 0)),
    exercicesFaits: Number(entry.exercicesFaits) || 0,
    exercicesTotal: Number(entry.exercicesTotal) || 0,
    termineLe: entry.termineLe || new Date().toISOString(),
  };

  // Replace previous entry for the exact same date & title if re-logged
  const existingIdx = list.findIndex(
    (item) => item.date === record.date && item.titre === record.titre
  );
  if (existingIdx >= 0) {
    list[existingIdx] = record;
  } else {
    list.unshift(record);
  }

  writeRaw(KEYS.history, JSON.stringify(list.slice(0, 120)));
  return getWorkoutHistory();
}

export function isWorkoutDoneOnDate(dateIso) {
  if (!dateIso) return false;
  return getWorkoutHistory().some((item) => item.date === dateIso);
}

export function computeWeeklyStats(referenceIso, history = getWorkoutHistory()) {
  const weekDates = getWeekDates(referenceIso);
  const doneDateSet = new Set(history.map((item) => item.date));

  const days = weekDates.map((d) => ({
    ...d,
    done: doneDateSet.has(d.iso),
    isToday: d.iso === referenceIso,
  }));

  const countThisWeek = days.filter((d) => d.done).length;
  const totalSessions = history.length;

  // Count distinct active weeks with at least 1 workout in the last 8 weeks
  const uniqueDates = [...doneDateSet].sort().reverse();
  const recentWeeks = new Set();
  for (const iso of uniqueDates) {
    const wk = getWeekDates(iso);
    if (wk[0]) recentWeeks.add(wk[0].iso);
  }

  return {
    days,
    countThisWeek,
    totalSessions,
    activeWeeks: recentWeeks.size,
  };
}
