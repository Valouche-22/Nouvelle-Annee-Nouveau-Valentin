import { getWeekDates } from './date.js';

const KEYS = {
  sound: 'valentin.workoutSound',
  history: 'valentin.workoutHistory',
  pausedWorkout: 'valentin.pausedWorkout',
  seenRecaps: 'valentin.seenMonthlyRecaps',
  favorites: 'valentin.favoriteExercises',
  feedbacks: 'valentin.feedbacks',
  groceryPrefix: 'valentin.groceries.',
};

const memoryFallback = new Map();

function readRaw(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {}
  return memoryFallback.has(key) ? memoryFallback.get(key) : null;
}

function writeRaw(key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {}
  memoryFallback.set(key, value);
}

function removeRaw(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
      return;
    }
  } catch {}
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

export function isSoundEnabled() {
  return readRaw(KEYS.sound) !== 'off';
}

export function setSoundEnabled(enabled) {
  writeRaw(KEYS.sound, enabled ? 'on' : 'off');
}

export function getFavoriteExercises() {
  const list = readJson(KEYS.favorites, []);
  return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
}

export function toggleFavoriteExercise(exerciseId) {
  if (!exerciseId) return getFavoriteExercises();
  const favs = getFavoriteExercises();
  if (favs.has(exerciseId)) favs.delete(exerciseId);
  else favs.add(exerciseId);
  writeRaw(KEYS.favorites, JSON.stringify([...favs]));
  return favs;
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
    titre: entry.titre || 'Séance',
    groupes: Array.isArray(entry.groupes) ? entry.groupes : [],
    dureeSecondes: Math.max(0, Math.round(Number(entry.dureeSecondes) || 0)),
    exercicesFaits: Number(entry.exercicesFaits) || 0,
    exercicesTotal: Number(entry.exercicesTotal) || 0,
    caloriesEstimees: Math.max(0, Math.round(Number(entry.caloriesEstimees) || 0)),
    termineLe: entry.termineLe || new Date().toISOString(),
  };

  const existingIdx = list.findIndex(
    (item) => item.date === record.date && item.titre === record.titre
  );
  if (existingIdx >= 0) {
    list[existingIdx] = record;
  } else {
    list.unshift(record);
  }

  writeRaw(KEYS.history, JSON.stringify(list.slice(0, 180)));
  return getWorkoutHistory();
}

export function isWorkoutDoneOnDate(dateIso) {
  if (!dateIso) return false;
  return getWorkoutHistory().some((item) => item.date === dateIso);
}

export function getPausedWorkout(dateIso = null) {
  const saved = readJson(KEYS.pausedWorkout, null);
  if (!saved || typeof saved !== 'object' || !saved.date) return null;
  if (dateIso && saved.date !== dateIso) return null;
  return saved;
}

export function savePausedWorkout(snapshot) {
  if (!snapshot || !snapshot.date) return;
  writeRaw(KEYS.pausedWorkout, JSON.stringify(snapshot));
}

export function clearPausedWorkout() {
  removeRaw(KEYS.pausedWorkout);
}

export function getSeenMonthlyRecaps() {
  const data = readJson(KEYS.seenRecaps, {});
  return data && typeof data === 'object' ? data : {};
}

export function markMonthlyRecapSeen(monthKey) {
  if (!monthKey) return;
  const current = getSeenMonthlyRecaps();
  current[monthKey] = true;
  writeRaw(KEYS.seenRecaps, JSON.stringify(current));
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
  const totalCaloriesEstimees = history.reduce((sum, entry) => {
    const kcal =
      Number(entry.caloriesEstimees) > 0
        ? Number(entry.caloriesEstimees)
        : Math.round(((Number(entry.dureeSecondes) || 0) / 60) * 5.2);
    return sum + kcal;
  }, 0);

  return {
    days,
    countThisWeek,
    totalSessions,
    totalCaloriesEstimees,
  };
}

/* ==========================================================================
   Feedbacks (7.6 — Repas aimé/moyen/pas aimé, Séance trop facile/bien/trop dur)
   ========================================================================== */
export function feedbackKey(type, dateIso) {
  return `${type}:${dateIso}`;
}

export function getAllFeedbacks() {
  const data = readJson(KEYS.feedbacks, {});
  return data && typeof data === 'object' ? data : {};
}

export function getFeedback(type, dateIso) {
  if (!type || !dateIso) return null;
  const all = getAllFeedbacks();
  return all[feedbackKey(type, dateIso)] || null;
}

export function saveFeedback({ type, date, titre, note, commentaire }) {
  if (!type || !date) return null;
  const all = getAllFeedbacks();
  const key = feedbackKey(type, date);
  const existing = all[key] || null;

  const cleanNote = note !== undefined ? note : existing?.note || '';
  const cleanComment =
    commentaire !== undefined
      ? String(commentaire).trim().slice(0, 240)
      : existing?.commentaire || '';
  const cleanTitre = titre || existing?.titre || (type === 'sport' ? 'Séance' : 'Dîner');

  const signature = `${cleanNote}|${cleanComment}`;
  const unchangedSinceSend = Boolean(
    existing?.sentAt && existing?.sentSignature === signature
  );

  const entry = {
    key,
    type,
    date,
    titre: cleanTitre,
    note: cleanNote,
    commentaire: cleanComment,
    updatedAt: new Date().toISOString(),
    sentAt: unchangedSinceSend ? existing.sentAt : null,
    sentSignature: unchangedSinceSend ? existing.sentSignature : null,
  };

  all[key] = entry;
  writeRaw(KEYS.feedbacks, JSON.stringify(all));
  return entry;
}

export function getUnsentFeedbacks() {
  const all = getAllFeedbacks();
  return Object.values(all)
    .filter((entry) => entry && entry.note && !entry.sentAt)
    .sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
}

export function markFeedbacksSent(keys) {
  if (!Array.isArray(keys) || keys.length === 0) return;
  const all = getAllFeedbacks();
  const now = new Date().toISOString();
  let changed = false;
  for (const key of keys) {
    const item = all[key];
    if (item && item.note) {
      item.sentAt = now;
      item.sentSignature = `${item.note}|${item.commentaire || ''}`;
      changed = true;
    }
  }
  if (changed) {
    writeRaw(KEYS.feedbacks, JSON.stringify(all));
  }
}
