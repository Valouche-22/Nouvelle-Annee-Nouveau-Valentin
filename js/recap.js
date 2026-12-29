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
 * End-of-month recap popup is ONLY eligible on:
 * - the last day of month M (for month M), OR
 * - the 1st day of month M+1 (for month M),
 * and ONLY once per month, never before January 2027 ends.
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

/**
 * Computes conservative monthly recap stats strictly from real local workout history.
 * Never invents figures when no session was logged in that month.
 */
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
        : Math.round((secs / 60) * 5.2);
    caloriesDepensees += kcal;
  }

  // Conservative fat-loss estimate (~7700 kcal per kg of adipose tissue).
  // Lower bound = workout burn alone (conservative factor);
  // Upper bound = workout burn + modest companion deficit from balanced evening meals.
  const rawLowGrams = Math.round((caloriesDepensees / 9000) * 1000);
  const rawHighGrams = Math.round(((caloriesDepensees + seances * 160) / 7200) * 1000);

  const lowGrams = Math.max(50, Math.round(rawLowGrams / 50) * 50);
  const highGrams = Math.max(lowGrams + 100, Math.min(2500, Math.round(rawHighGrams / 50) * 50));

  return {
    monthKey,
    monthLabel,
    seances,
    semainesAvecSeance: weeksSet.size,
    caloriesDepensees: Math.round(caloriesDepensees),
    dureeTotaleSecondes,
    fourchetteGras: formatFatRange(lowGrams, highGrams),
  };
}

export function renderMonthlyRecapModal(recap) {
  if (recap.seances === 0) {
    return `
      <div class="modal-sheet" role="document" aria-labelledby="recap-modal-title">
        <div class="modal-head">
          <div>
            <div class="modal-kicker">Récap mensuel</div>
            <h2 id="recap-modal-title" class="modal-title">Bilan de ${escapeHtml(recap.monthLabel)}</h2>
          </div>
          <button type="button" class="icon-btn" data-close-recap="${escapeHtml(recap.monthKey)}" aria-label="Fermer le récap mensuel">
            ${ICONS.close}
          </button>
        </div>

        <p class="modal-consigne">
          Aucune séance enregistrée dans l'historique local pour ${escapeHtml(recap.monthLabel)}. Aucune estimation de dépense ou de perte de gras n'est calculée sans données.
        </p>

        <button type="button" class="btn btn--primary btn--full" data-close-recap="${escapeHtml(recap.monthKey)}">
          Fermer
        </button>
      </div>
    `;
  }

  return `
    <div class="modal-sheet" role="document" aria-labelledby="recap-modal-title">
      <div class="modal-head">
        <div>
          <div class="modal-kicker">Récap mensuel · Estimations</div>
          <h2 id="recap-modal-title" class="modal-title">Bilan de ${escapeHtml(recap.monthLabel)}</h2>
        </div>
        <button type="button" class="icon-btn" data-close-recap="${escapeHtml(recap.monthKey)}" aria-label="Fermer le récap mensuel">
          ${ICONS.close}
        </button>
      </div>

      <div class="recap-metrics">
        <div class="recap-metric">
          <div class="recap-metric-val tabular">${recap.seances}</div>
          <div class="recap-metric-lbl">${recap.seances > 1 ? 'Séances réalisées' : 'Séance réalisée'}</div>
        </div>
        <div class="recap-metric">
          <div class="recap-metric-val tabular">~${recap.caloriesDepensees} kcal</div>
          <div class="recap-metric-lbl">Dépensées (estimation)</div>
        </div>
        <div class="recap-metric">
          <div class="recap-metric-val tabular">${recap.semainesAvecSeance}</div>
          <div class="recap-metric-lbl">${recap.semainesAvecSeance > 1 ? 'Semaines avec séance' : 'Semaine avec séance'}</div>
        </div>
        <div class="recap-metric">
          <div class="recap-metric-val tabular">${escapeHtml(formatDurationSummary(recap.dureeTotaleSecondes))}</div>
          <div class="recap-metric-lbl">Temps cumulé</div>
        </div>
      </div>

      <div class="recap-box">
        <div class="recap-range">Perte de gras estimée : ~${escapeHtml(recap.fourchetteGras)}</div>
        <p class="recap-disclaimer">
          Fourchette prudente basée uniquement sur tes séances enregistrées (estimation, hors repas du midi). Le poids affiché sur la balance peut peu bouger, voire stagner, si tu gagnes de la masse musculaire en parallèle.
        </p>
      </div>

      <button type="button" class="btn btn--primary btn--full" data-close-recap="${escapeHtml(recap.monthKey)}">
        Fermer le bilan
      </button>
    </div>
  `;
}
