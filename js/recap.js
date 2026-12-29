import {
  formatMonthLabel,
  getPreviousMonthKey,
  isLastDayOfMonth,
  parseISODate,
} from './date.js';
import { escapeHtml, ICONS } from './ui.js';

const FIRST_ACTIVE_MONTH = '2027-01';

/**
 * End-of-month recap popup opens ONLY on:
 * - the last day of month M (for month M), OR
 * - the 1st day of month M+1 (for month M),
 * once per month, never before January 2027 ends.
 */
export function getMonthRecapEligibility(realTodayIso, seenMonthsMap = {}) {
  const dt = parseISODate(realTodayIso);
  if (!dt) return null;

  let targetMonth = null;
  if (isLastDayOfMonth(realTodayIso)) {
    targetMonth = realTodayIso.slice(0, 7);
  } else if (dt.getDate() === 1) {
    targetMonth = getPreviousMonthKey(realTodayIso);
  }

  if (!targetMonth || targetMonth < FIRST_ACTIVE_MONTH) {
    return null;
  }

  if (seenMonthsMap && seenMonthsMap[targetMonth]) {
    return null;
  }

  return {
    monthKey: targetMonth,
    monthLabel: formatMonthLabel(targetMonth),
  };
}

/**
 * Computes the monthly nutrition recap strictly from real local meal feedbacks.
 */
export function computeMonthlyRecap(monthKey, feedbacksMap = {}) {
  const entries = Object.values(feedbacksMap || {}).filter(
    (item) =>
      item &&
      item.type === 'repas' &&
      typeof item.date === 'string' &&
      item.date.startsWith(monthKey) &&
      item.note
  );

  const monthLabel = formatMonthLabel(monthKey);
  const repasSuivis = entries.length;

  if (repasSuivis === 0) {
    return {
      monthKey,
      monthLabel,
      repasSuivis: 0,
      aimes: 0,
      moyens: 0,
      pasAimes: 0,
      platsPreferes: [],
      tendanceEstimee: null,
    };
  }

  const aimes = entries.filter((e) => e.note === 'aime').length;
  const moyens = entries.filter((e) => e.note === 'moyen').length;
  const pasAimes = entries.filter((e) => e.note === 'pas-aime').length;

  const platsPreferes = [
    ...new Set(entries.filter((e) => e.note === 'aime' && e.titre).map((e) => e.titre)),
  ].slice(0, 4);

  const lowKg = Math.max(0.2, Math.round(repasSuivis * 0.04 * 10) / 10);
  const highKg = Math.min(2.0, Math.round((lowKg + 0.5) * 10) / 10);
  const tendanceEstimee = `${lowKg.toFixed(1).replace('.', ',')} à ${highKg.toFixed(1).replace('.', ',')} kg`;

  return {
    monthKey,
    monthLabel,
    repasSuivis,
    aimes,
    moyens,
    pasAimes,
    platsPreferes,
    tendanceEstimee,
  };
}

export function renderMonthlyRecapModal(recap, { markSeen = true } = {}) {
  const closeAttr = markSeen ? `data-close-recap="${escapeHtml(recap.monthKey)}"` : 'data-close-modal';

  if (recap.repasSuivis === 0) {
    return `
      <div class="modal-sheet" role="document" aria-labelledby="recap-modal-title">
        <div class="modal-head">
          <div>
            <span class="pill pill--yellow">Bilan mensuel</span>
            <h2 id="recap-modal-title" class="modal-title" style="margin-top:8px">${escapeHtml(recap.monthLabel)}</h2>
          </div>
          <button type="button" class="icon-btn" ${closeAttr} aria-label="Fermer le bilan mensuel">
            ${ICONS.close}
          </button>
        </div>

        <p class="card-lead" style="margin-bottom:20px">
          Aucun retour de repas enregistré en ${escapeHtml(recap.monthLabel)}. Aucune estimation calculée sans données.
        </p>

        <button type="button" class="btn btn--primary btn--full" ${closeAttr}>
          Fermer
        </button>
      </div>
    `;
  }

  const favListHtml =
    recap.platsPreferes.length > 0
      ? `
        <div class="meta-grid" style="margin-bottom:16px">
          <strong>Plats préférés :</strong>
          <span>${escapeHtml(recap.platsPreferes.join(' · '))}</span>
        </div>
      `
      : '';

  return `
    <div class="modal-sheet" role="document" aria-labelledby="recap-modal-title">
      <div class="modal-head">
        <div>
          <span class="pill pill--yellow">Bilan · Estimations</span>
          <h2 id="recap-modal-title" class="modal-title" style="margin-top:8px">${escapeHtml(recap.monthLabel)}</h2>
        </div>
        <button type="button" class="icon-btn" ${closeAttr} aria-label="Fermer le bilan mensuel">
          ${ICONS.close}
        </button>
      </div>

      <div class="recap-grid">
        <div class="recap-cell">
          <div class="recap-val tabular">${recap.repasSuivis}</div>
          <div class="recap-lbl">${recap.repasSuivis > 1 ? 'Repas suivis' : 'Repas suivi'}</div>
        </div>
        <div class="recap-cell">
          <div class="recap-val tabular">${recap.aimes}</div>
          <div class="recap-lbl">Aimés</div>
        </div>
        <div class="recap-cell">
          <div class="recap-val tabular">${recap.moyens}</div>
          <div class="recap-lbl">Moyens</div>
        </div>
        <div class="recap-cell">
          <div class="recap-val tabular">${recap.pasAimes}</div>
          <div class="recap-lbl">Pas aimés</div>
        </div>
      </div>

      ${favListHtml}

      <div class="recap-range-box">
        <div class="recap-range-title">Tendance estimée : ~${escapeHtml(recap.tendanceEstimee)}</div>
        <p class="recap-note">
          Estimation indicative basée sur les repas suivis (repas du midi hors application). Le poids sur la balance peut peu bouger si la masse musculaire augmente en parallèle.
        </p>
      </div>

      <button type="button" class="btn btn--primary btn--full" ${closeAttr}>
        Fermer
      </button>
    </div>
  `;
}
