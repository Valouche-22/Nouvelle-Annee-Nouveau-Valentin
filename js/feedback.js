import { formatDayTitle } from './date.js';
import { getFeedback, getUnsentFeedbacks, markFeedbacksSent } from './store.js';
import { escapeHtml } from './ui.js';

export const MEAL_RATINGS = [
  { value: 'aime', label: "J'ai aimé", text: "j'ai aimé", tone: '' },
  { value: 'moyen', label: 'Moyen', text: 'moyen', tone: 'mid' },
  { value: 'pas-aime', label: 'Pas aimé', text: 'pas aimé', tone: 'low' },
];

export const SPORT_RATINGS = [
  { value: 'trop-facile', label: 'Trop facile', text: 'trop facile', tone: 'mid' },
  { value: 'bien', label: 'Bien', text: 'bien', tone: '' },
  { value: 'trop-dur', label: 'Trop dur', text: 'trop dur', tone: 'low' },
];

function ratingText(type, value) {
  const list = type === 'sport' ? SPORT_RATINGS : MEAL_RATINGS;
  const found = list.find((r) => r.value === value);
  return found ? found.text : value;
}

/**
 * Formats a single feedback entry into a short, readable French line for Muse.
 * Example: "Repas du lundi 4 janvier — Wraps au thon : j'ai aimé. Commentaire : super bon"
 */
export function formatFeedbackLine(entry) {
  if (!entry || !entry.date || !entry.note) return '';
  const dayLabel = formatDayTitle(entry.date).toLowerCase();
  const prefix = entry.type === 'sport' ? 'Séance du' : 'Repas du';
  const noteStr = ratingText(entry.type, entry.note);
  const base = `${prefix} ${dayLabel} — ${entry.titre} : ${noteStr}.`;
  return entry.commentaire ? `${base} Commentaire : ${entry.commentaire}` : base;
}

/**
 * Formats multiple feedback entries into one clean grouped message without duplicates.
 */
export function buildFeedbackExportText(entries) {
  const seen = new Set();
  const lines = [];
  for (const entry of entries || []) {
    if (!entry || !entry.key || !entry.note || seen.has(entry.key)) continue;
    seen.add(entry.key);
    const line = formatFeedbackLine(entry);
    if (line) lines.push(line);
  }
  return lines.join('\n');
}

/**
 * Sends feedback text via Web Share API when available, otherwise copies to clipboard.
 * Marks entries as sent ONLY after share or clipboard copy succeeds.
 */
export async function sendFeedbacksToMuse(entries) {
  const valid = [];
  const seen = new Set();
  for (const entry of entries || []) {
    if (entry && entry.key && entry.note && !seen.has(entry.key)) {
      seen.add(entry.key);
      valid.push(entry);
    }
  }
  if (valid.length === 0) return { ok: false, empty: true };

  const text = buildFeedbackExportText(valid);

  // 1. Native mobile share sheet
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      markFeedbacksSent(valid.map((e) => e.key));
      return { ok: true, method: 'share', count: valid.length, text };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, cancelled: true };
      }
      // Fall through to clipboard copy if share fails for non-abort reasons
    }
  }

  // 2. Clipboard copy fallback
  let copied = false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {}
  }

  if (!copied && typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {}
  }

  if (copied) {
    markFeedbacksSent(valid.map((e) => e.key));
    return { ok: true, method: 'copy', count: valid.length, text };
  }

  return { ok: false, text };
}

/**
 * Renders the discreet, optional feedback block for a meal or a workout.
 */
export function renderFeedbackBlock({ type, date, titre }) {
  if (!type || !date) return '';
  const ratings = type === 'sport' ? SPORT_RATINGS : MEAL_RATINGS;
  const saved = getFeedback(type, date);
  const unsent = getUnsentFeedbacks();

  const heading = type === 'sport' ? 'Ressenti de la séance' : 'Ton avis sur ce repas';
  const placeholder =
    type === 'sport'
      ? 'Commentaire optionnel (exercice, fatigue, charge…)'
      : "Ce que j'ai aimé / pas aimé (optionnel)";

  const statusHtml = saved?.sentAt
    ? '<span class="feedback-status">Envoyé à Muse</span>'
    : saved?.note
      ? '<span class="feedback-status">Enregistré</span>'
      : '';

  const buttonsHtml = ratings
    .map((r) => {
      const active = saved?.note === r.value;
      const toneClass = r.tone ? `feedback-rate-btn--${r.tone}` : '';
      return `
        <button
          type="button"
          class="feedback-rate-btn ${toneClass}"
          data-feedback-rate="${escapeHtml(r.value)}"
          data-feedback-type="${escapeHtml(type)}"
          data-feedback-date="${escapeHtml(date)}"
          data-feedback-titre="${escapeHtml(titre || '')}"
          aria-pressed="${active ? 'true' : 'false'}"
        >
          ${escapeHtml(r.label)}
        </button>
      `;
    })
    .join('');

  const hasNote = Boolean(saved?.note);
  const unsentCount = unsent.length;

  let actionsHtml = '';
  if (hasNote || unsentCount > 0) {
    const singleBtn = hasNote
      ? `
        <button
          type="button"
          class="btn btn--coral btn--pill"
          data-feedback-send-one="${escapeHtml(saved.key)}"
        >
          ${saved.sentAt ? 'Renvoyer à Muse' : 'Envoyer à Muse'}
        </button>
      `
      : '';

    const groupBtn =
      unsentCount > 1 || (!hasNote && unsentCount > 0)
        ? `
          <button
            type="button"
            class="btn btn--secondary btn--pill"
            data-feedback-send-all
          >
            Envoyer ${unsentCount > 1 ? `les ${unsentCount} retours` : 'le retour en attente'} à Muse
          </button>
        `
        : '';

    actionsHtml = `<div class="feedback-actions">${singleBtn}${groupBtn}</div>`;
  }

  return `
    <section class="feedback-card" data-feedback-box="${escapeHtml(`${type}:${date}`)}" aria-label="${escapeHtml(heading)}">
      <div class="feedback-head">
        <h3 class="feedback-title">${escapeHtml(heading)}</h3>
        ${statusHtml}
      </div>

      <div class="feedback-rating-row" role="group" aria-label="${escapeHtml(heading)}">
        ${buttonsHtml}
      </div>

      <input
        type="text"
        class="feedback-input"
        maxlength="240"
        placeholder="${escapeHtml(placeholder)}"
        value="${escapeHtml(saved?.commentaire || '')}"
        data-feedback-comment
        data-feedback-type="${escapeHtml(type)}"
        data-feedback-date="${escapeHtml(date)}"
        data-feedback-titre="${escapeHtml(titre || '')}"
        aria-label="${escapeHtml(placeholder)}"
      />

      ${actionsHtml}
    </section>
  `;
}
