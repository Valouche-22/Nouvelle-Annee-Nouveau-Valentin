import {
  formatDurationSummary,
  formatMonthLabel,
  getPreviousMonthKey,
  getWeekDates,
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

function formatFatRange(lowGrams, highGrams) {
  if (highGrams < 1000) {
    return `${lowGrams} à ${highGrams} g`;
  }
  const lowKg = (lowGrams / 1000).toFixed(1).replace('.', ',');
  const highKg = (highGrams / 1000).toFixed(1).replace('.', ',');
  return `${lowKg} à ${highKg} kg`;
}

export function computeMonthlyRecap(monthKey, history = []) {
  const entries = Array.isArray(history)
    ? history.filter((item) => item && typeof item.date === 'string' && item.date.startsWith(monthKey))
    : [];

  const seances = entries.length;
  const monthLabel = formatMonthLabel(monthKey);

  if (seances === 0) {
    return {
      monthKey,
      monthLabel,
      seances: 0,
      semainesAvecSeance: 0,
      caloriesDepensees: 0,
      dureeTotaleSecondes: 0,
      fourchetteGras: null,
    };
  }

  const weeksSet = new Set();
  let caloriesDepensees = 0;
  let dureeTotaleSecondes = 0;

  for (const item of entries) {
    const wk = getWeekDates(item.date);
    if (wk[0]) weeksSet.add(wk[0].iso);
    const secs = Math.max(0, Number(item.dureeSecondes) || 0);
    dureeTotaleSecondes += secs;
    const kcal =
      Number(item.caloriesEstimees) > 0
        ? Number(item.caloriesEstimees)
        : Math.round((secs / 60) * 5);
    caloriesDepensees += kcal;
  }

  const rawLowGrams = Math.round((caloriesDepensees / 9000) * 1000);
  const rawHighGrams = Math.round(((caloriesDepensees + seances * 160) / 7200) * 1000);

  const lowGrams = Math.max(50, Math.round(rawLowGrams / 50) * 50);
  const highGrams = Math.max(lowGrams + 100, Math.min(2500, Math.round(rawHighGrams / 50) * 50));

  return {
    monthKey,
    monthLabel,
    seances,
    semainesAvecSeance: weeksSet.size,
    caloriesDepensees: Math.round(caloriesDepensees / 10) * 10,
    dureeTotaleSecondes,
    fourchetteGras: formatFatRange(lowGrams, highGrams),
  };
}

export function renderMonthlyRecapModal(recap, { markSeen = true } = {}) {
  const closeAttr = markSeen ? `data-close-recap="${escapeHtml(recap.monthKey)}"` : 'data-close-modal';

  if (recap.seances === 0) {
    return `
      <div class="modal-sheet" role="document" aria-labelledby="recap-modal-title">
        <div class="modal-head">
          <div>
            <div class="section-label" style="margin-bottom:4px">Bilan mensuel</div>
            <h2 id="recap-modal-title" class="modal-title">Bilan de ${escapeHtml(recap.monthLabel)}</h2>
          </div>
          <button type="button" class="icon-btn" ${closeAttr} aria-label="Fermer le bilan mensuel">
            ${ICONS.close}
          </button>
        </div>

        <p class="card-desc" style="margin-bottom:18px">
          Aucune séance n'a été enregistrée en ${escapeHtml(recap.monthLabel)}. Aucune estimation de dépense ni de perte de gras n'est calculée sans données.
        </p>

        <button type="button" class="btn btn--primary btn--full" ${closeAttr}>
          Fermer
        </button>
      </div>
    `;
  }

  return `
    <div class="modal-sheet" role="document" aria-labelledby="recap-modal-title">
      <div class="modal-head">
        <div>
          <div class="section-label" style="margin-bottom:4px">Bilan mensuel · Estimations</div>
          <h2 id="recap-modal-title" class="modal-title">Bilan de ${escapeHtml(recap.monthLabel)}</h2>
        </div>
        <button type="button" class="icon-btn" ${closeAttr} aria-label="Fermer le bilan mensuel">
          ${ICONS.close}
        </button>
      </div>

      <div class="recap-grid">
        <div class="recap-cell">
          <div class="recap-val tabular">${recap.seances}</div>
          <div class="recap-lbl">${recap.seances > 1 ? 'Séances faites' : 'Séance faite'}</div>
        </div>
        <div class="recap-cell">
          <div class="recap-val tabular">~${recap.caloriesDepensees} kcal</div>
          <div class="recap-lbl">Dépensées (estimation)</div>
        </div>
        <div class="recap-cell">
          <div class="recap-val tabular">${recap.semainesAvecSeance}</div>
          <div class="recap-lbl">${recap.semainesAvecSeance > 1 ? 'Semaines régulières' : 'Semaine active'}</div>
        </div>
        <div class="recap-cell">
          <div class="recap-val tabular">${escapeHtml(formatDurationSummary(recap.dureeTotaleSecondes))}</div>
          <div class="recap-lbl">Temps cumulé</div>
        </div>
      </div>

      <div class="recap-range-box">
        <div class="recap-range-title">Perte de gras estimée : ~${escapeHtml(recap.fourchetteGras)}</div>
        <p class="recap-note">
          Estimation prudente basée sur tes séances (hors repas du midi). Le poids sur la balance peut peu bouger si tu prends du muscle en parallèle — c'est normal. On ne choisit pas non plus où l'on perd du gras en premier.
        </p>
      </div>

      <button type="button" class="btn btn--primary btn--full" ${closeAttr}>
        Fermer
      </button>
    </div>
  `;
}
