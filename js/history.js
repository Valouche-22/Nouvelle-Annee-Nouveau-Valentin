import { formatDurationSummary, formatShortDate } from './date.js';
import { computeWeeklyStats, getWorkoutHistory } from './store.js';
import { escapeHtml } from './ui.js';

/**
 * Discreet history block embedded at the bottom of the Entraînement tab.
 * Never shows meaningless zero counters when no session has been done yet.
 */
export function renderDiscreetHistorySection({ referenceDate, firstWorkoutLabel = 'jeudi 7 janvier' }) {
  const history = getWorkoutHistory();

  if (history.length === 0) {
    return `
      <section class="section-block" aria-labelledby="heading-history">
        <h2 id="heading-history" class="section-label">Historique</h2>
        <div class="card">
          <p class="card-desc">
            Ta première séance est prévue ${escapeHtml(firstWorkoutLabel)}. Tes séances terminées s'afficheront ici.
          </p>
        </div>
      </section>
    `;
  }

  const stats = computeWeeklyStats(referenceDate, history);
  const weekLabel =
    stats.countThisWeek > 1
      ? `${stats.countThisWeek} séances cette semaine`
      : `${stats.countThisWeek} séance cette semaine`;
  const totalLabel =
    stats.totalSessions > 1
      ? `${stats.totalSessions} séances au total`
      : `${stats.totalSessions} séance au total`;

  return `
    <section class="section-block" aria-labelledby="heading-history">
      <h2 id="heading-history" class="section-label">Historique</h2>
      <div class="card">
        <div class="history-summary tabular">
          <span><strong>${escapeHtml(weekLabel)}</strong></span>
          <span>${escapeHtml(totalLabel)}</span>
          <span>~${stats.totalCaloriesEstimees} kcal dépensées au total (estimation)</span>
        </div>

        <div class="row-list">
          ${history
            .slice(0, 15)
            .map((entry) => {
              const sub = [
                formatShortDate(entry.date, { includeYear: true }),
                entry.groupes?.join(' · '),
              ]
                .filter(Boolean)
                .join(' · ');
              return `
                <div class="history-row">
                  <div>
                    <div><strong>${escapeHtml(entry.titre)}</strong></div>
                    <div class="history-sub">${escapeHtml(sub)}</div>
                  </div>
                  <div class="history-meta tabular">
                    <div>${escapeHtml(formatDurationSummary(entry.dureeSecondes))}</div>
                    ${entry.caloriesEstimees > 0 ? `<div class="history-sub">~${entry.caloriesEstimees} kcal (est.)</div>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    </section>
  `;
}
