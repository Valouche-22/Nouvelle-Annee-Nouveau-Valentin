const KEYS = {
  seenRecaps: 'valentin.seenMonthlyRecaps',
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

/* ==========================================================================
   Grocery Checkboxes
   ========================================================================== */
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

/* ==========================================================================
   Monthly Recap Seen Flags
   ========================================================================== */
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

/* ==========================================================================
   Meal Feedbacks (Aimé / Moyen / Pas aimé + optional comment + Muse export)
   ========================================================================== */
export function feedbackKey(dateIso) {
  return `repas:${dateIso}`;
}

export function getAllFeedbacks() {
  const data = readJson(KEYS.feedbacks, {});
  return data && typeof data === 'object' ? data : {};
}

export function getMealFeedback(dateIso) {
  if (!dateIso) return null;
  const all = getAllFeedbacks();
  return all[feedbackKey(dateIso)] || null;
}

export function saveMealFeedback({ date, titre, note, commentaire }) {
  if (!date) return null;
  const all = getAllFeedbacks();
  const key = feedbackKey(date);
  const existing = all[key] || null;

  const cleanNote = note !== undefined ? note : existing?.note || '';
  const cleanComment =
    commentaire !== undefined
      ? String(commentaire).trim().slice(0, 240)
      : existing?.commentaire || '';
  const cleanTitre = titre || existing?.titre || 'Dîner';

  const signature = `${cleanNote}|${cleanComment}`;
  const unchangedSinceSend = Boolean(
    existing?.sentAt && existing?.sentSignature === signature
  );

  const entry = {
    key,
    type: 'repas',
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
    .filter((entry) => entry && entry.type === 'repas' && entry.note && !entry.sentAt)
    .sort((a, b) => a.date.localeCompare(b.date));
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
