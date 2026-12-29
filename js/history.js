import { formatDurationSummary, formatShortDate } from './date.js';
import { getWorkoutHistory } from './store.js';
import { escapeHtml, ICONS } from './ui.js';

/**
 * Discreet history block at the bottom of Sport.
 * Zero unlabelled zero-counters, zero decorative graphs.
 */
export function renderDiscreetHistorySection({ firstWorkoutLabel = 'jeudi 7 janvier' } = {}) {
  const history = getWorkoutHistory();

  if (history.length === 0) {
    return `
      <section aria-labelledby="heading-history">
        <h2 id="heading-history" class="section-heading">Historique</h2>
        <div class="card">
          <p class="card-lead" style="margin-top:0">
            Première séance prévue ${escapeHtml(firstWorkoutLabel)}.
          </p>
        </div>
      </section>
    `;
  }

  return `
    <section aria-labelledby="heading-history">
      <div class="section-row-head">
        <h2 id="heading-history" class="section-heading">Historique</h2>
        <span class="pill pill--blush tabular">${history.length} ${history.length > 1 ? 'séances' : 'séance'}</span>
      </div>
      <div class="card">
        ${history
          .slice(0, 12)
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
                  <div class="history-title">
                    <span class="done-tick" aria-hidden="true">${ICONS.check}</span>
                    ${escapeHtml(entry.titre)}
                  </div>
                  <div class="history-sub">${escapeHtml(sub)}</div>
                </div>
                <div class="history-meta tabular">
                  <div>${escapeHtml(formatDurationSummary(entry.dureeSecondes))}</div>
                  ${entry.caloriesEstimees > 0 ? `<div class="history-sub">~${entry.caloriesEstimees} kcal</div>` : ''}
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}
