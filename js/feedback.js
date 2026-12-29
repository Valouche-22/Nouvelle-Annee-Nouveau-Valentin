import { formatDayTitle } from './date.js';
import { getMealFeedback, getUnsentFeedbacks, markFeedbacksSent } from './store.js';
import { escapeHtml } from './ui.js';

export const MEAL_RATINGS = [
  { value: 'aime', label: "J'ai aimé", text: "j'ai aimé", tone: '' },
  { value: 'moyen', label: 'Moyen', text: 'moyen', tone: 'mid' },
  { value: 'pas-aime', label: 'Pas aimé', text: 'pas aimé', tone: 'low' },
];

function ratingText(value) {
  const found = MEAL_RATINGS.find((r) => r.value === value);
  return found ? found.text : value;
}

/**
 * Formats a single meal feedback entry into a short French line for Muse.
 * Example: "Repas du mardi 5 janvier — Wraps au thon : j'ai aimé. Commentaire : super bon"
 */
export function formatFeedbackLine(entry) {
  if (!entry || !entry.date || !entry.note) return '';
  const dayLabel = formatDayTitle(entry.date).toLowerCase();
  const base = `Repas du ${dayLabel} — ${entry.titre} : ${ratingText(entry.note)}.`;
  return entry.commentaire ? `${base} Commentaire : ${entry.commentaire}` : base;
}

/**
 * Formats multiple feedback entries into one grouped message without duplicates.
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

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      markFeedbacksSent(valid.map((e) => e.key));
      return { ok: true, method: 'share', count: valid.length, text };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, cancelled: true };
      }
    }
  }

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
 * Renders the discreet, optional meal feedback block (Aimé / Moyen / Pas aimé + Envoyer à Muse).
 */
export function renderMealFeedbackBlock({ date, titre }) {
  if (!date) return '';
  const saved = getMealFeedback(date);
  const unsent = getUnsentFeedbacks();

  const statusHtml = saved?.sentAt
    ? '<span class="feedback-status">Envoyé à Muse</span>'
    : saved?.note
      ? '<span class="feedback-status">Enregistré</span>'
      : '';

  const buttonsHtml = MEAL_RATINGS.map((r) => {
    const active = saved?.note === r.value;
    const toneClass = r.tone ? `feedback-rate-btn--${r.tone}` : '';
    return `
      <button
        type="button"
        class="feedback-rate-btn ${toneClass}"
        data-feedback-rate="${escapeHtml(r.value)}"
        data-feedback-date="${escapeHtml(date)}"
        data-feedback-titre="${escapeHtml(titre || '')}"
        aria-pressed="${active ? 'true' : 'false'}"
      >
        ${escapeHtml(r.label)}
      </button>
    `;
  }).join('');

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
    <section class="feedback-card" data-feedback-box="${escapeHtml(date)}" aria-label="Ton avis sur ce repas">
      <div class="feedback-head">
        <h3 class="feedback-title">Ton avis sur ce repas</h3>
        ${statusHtml}
      </div>

      <div class="feedback-rating-row" role="group" aria-label="Noter ce repas">
        ${buttonsHtml}
      </div>

      <input
        type="text"
        class="feedback-input"
        maxlength="240"
        placeholder="Ce que j'ai aimé / pas aimé (optionnel)"
        value="${escapeHtml(saved?.commentaire || '')}"
        data-feedback-comment
        data-feedback-date="${escapeHtml(date)}"
        data-feedback-titre="${escapeHtml(titre || '')}"
        aria-label="Ce que j'ai aimé / pas aimé"
      />

      ${actionsHtml}
    </section>
  `;
}
