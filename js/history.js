import { formatDurationSummary, formatShortDate } from './date.js';
import { computeWeeklyStats, getWorkoutHistory } from './store.js';
import { escapeHtml } from './ui.js';

export function renderHistoryView({ referenceDate, exerciseList = [], selectedGroup = 'Tous' }) {
  const history = getWorkoutHistory();
  const stats = computeWeeklyStats(referenceDate, history);

  const weekStripHtml = stats.days
    .map(
      (d) => `
        <div class="week-day ${d.done ? 'is-done' : ''} ${d.isToday ? 'is-today' : ''}">
          <span class="week-day-label">${escapeHtml(d.label)}</span>
          <span class="week-day-dot tabular" aria-label="${escapeHtml(d.label)} ${d.dayNum}${d.done ? ', séance effectuée' : ''}">
            ${d.done ? '✓' : d.dayNum}
          </span>
        </div>
      `
    )
    .join('');

  const historyListHtml =
    history.length > 0
      ? `
        <div class="history-list">
          ${history
            .slice(0, 20)
            .map((entry) => {
              const groups = entry.groupes?.length ? entry.groupes.join(' · ') : '';
              const exSummary =
                entry.exercicesTotal > 0
                  ? `${entry.exercicesFaits}/${entry.exercicesTotal} exercices`
                  : '';
              const subParts = [formatShortDate(entry.date, { includeYear: true }), groups, exSummary].filter(Boolean);
              return `
                <div class="history-row">
                  <div>
                    <div class="history-title">${escapeHtml(entry.titre)}</div>
                    <div class="history-sub">${escapeHtml(subParts.join(' · '))}</div>
                  </div>
                  <div class="history-duration tabular">${escapeHtml(formatDurationSummary(entry.dureeSecondes))}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      : `
        <p class="section-note">
          Aucune séance enregistrée pour le moment. Les séances commencent le jeudi 7 janvier 2027 et s'enregistrent automatiquement ici.
        </p>
      `;

  const groups = ['Tous', ...new Set(exerciseList.map((e) => e.groupe).filter(Boolean))];
  const filteredExercises =
    selectedGroup === 'Tous'
      ? exerciseList
      : exerciseList.filter((e) => e.groupe === selectedGroup);

  const libraryHtml =
    exerciseList.length > 0
      ? `
        <section class="day-section" aria-labelledby="heading-library">
          <div class="section-header">
            <h2 id="heading-library" class="section-kicker">Bibliothèque d'exercices</h2>
            <span class="section-meta tabular">${filteredExercises.length} exercices</span>
          </div>
          <p class="section-note">
            Haut du corps et abdos uniquement. Touche un exercice pour voir l'animation et la consigne.
          </p>

          <div class="library-filter-row" role="group" aria-label="Filtrer par groupe musculaire">
            ${groups
              .map(
                (g) => `
                  <button
                    type="button"
                    class="filter-chip"
                    data-lib-group="${escapeHtml(g)}"
                    aria-pressed="${g === selectedGroup ? 'true' : 'false'}"
                  >
                    ${escapeHtml(g)}
                  </button>
                `
              )
              .join('')}
          </div>

          <div class="exercise-list">
            ${filteredExercises
              .map((ex, idx) => {
                const spec =
                  ex.type === 'duree'
                    ? `${ex.seriesDefaut} × ${ex.dureeDefaut} s`
                    : `${ex.seriesDefaut} × ${ex.repsDefaut}`;
                return `
                  <button
                    type="button"
                    class="exercise-row"
                    data-preview-lib-exercise="${escapeHtml(ex.id)}"
                  >
                    <span class="exercise-index tabular">${idx + 1}</span>
                    <span>
                      <span class="exercise-name">${escapeHtml(ex.nom)}</span>
                      <span class="exercise-sub">${escapeHtml(ex.sousGroupe || ex.groupe)}${ex.materiel && ex.materiel !== 'Aucun' ? ` · ${escapeHtml(ex.materiel)}` : ''}</span>
                    </span>
                    <span class="exercise-spec tabular">${escapeHtml(spec)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>

          <button type="button" class="btn btn--secondary btn--full" data-launch-demo-workout>
            Tester le lecteur de séance (aperçu rapide)
          </button>
        </section>
      `
      : '';

  return `
    <header class="day-header">
      <div class="day-eyebrow">Régularité · Stockage local</div>
      <h1 class="day-title">Suivi des séances</h1>
      <div class="stats-row">
        <div>
          <div class="stat-value tabular">${stats.countThisWeek}</div>
          <div class="stat-label">Cette semaine</div>
        </div>
        <div>
          <div class="stat-value tabular">${stats.totalSessions}</div>
          <div class="stat-label">Au total</div>
        </div>
        <div>
          <div class="stat-value tabular">${stats.activeWeeks}</div>
          <div class="stat-label">${stats.activeWeeks > 1 ? 'Semaines actives' : 'Semaine active'}</div>
        </div>
      </div>
    </header>

    <section class="day-section" aria-label="Semaine en cours">
      <div class="section-header">
        <h2 class="section-kicker">Cette semaine</h2>
      </div>
      <div class="week-strip">${weekStripHtml}</div>

      <div class="section-header">
        <h2 class="section-kicker">Historique récent</h2>
      </div>
      ${historyListHtml}
    </section>

    ${libraryHtml}
  `;
}
