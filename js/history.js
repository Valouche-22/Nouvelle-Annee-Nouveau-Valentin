import { formatDurationSummary, formatShortDate } from './date.js';
import { computeWeeklyStats, getWorkoutHistory } from './store.js';
import { escapeHtml, ICONS } from './ui.js';

export function renderHistoryView({
  referenceDate,
  exerciseList = [],
  selectedGroup = 'Tous',
  clickableWeekDates = null,
}) {
  const history = getWorkoutHistory();
  const stats = computeWeeklyStats(referenceDate, history);
  const clickableSet = clickableWeekDates ? new Set(clickableWeekDates) : null;

  const weekStripHtml = stats.days
    .map((d) => {
      const canClick = Boolean(clickableSet && clickableSet.has(d.iso));
      const classes = `week-day ${d.done ? 'is-done' : ''} ${d.isToday ? 'is-today' : ''}`;
      const inner = `
        <span class="week-day-label">${escapeHtml(d.label)}</span>
        <span class="week-day-badge tabular">${d.done ? '✓' : d.dayNum}</span>
      `;
      if (canClick) {
        return `
          <button
            type="button"
            class="${classes}"
            data-jump-week-day="${escapeHtml(d.iso)}"
            aria-label="Voir le ${escapeHtml(d.label)} ${d.dayNum}${d.done ? ' (séance faite)' : ''}"
          >
            ${inner}
          </button>
        `;
      }
      return `
        <div class="${classes}" aria-label="${escapeHtml(d.label)} ${d.dayNum}${d.done ? ', séance faite' : ''}">
          ${inner}
        </div>
      `;
    })
    .join('');

  const historyListHtml =
    history.length > 0
      ? `
        <div class="history-list">
          ${history
            .slice(0, 25)
            .map((entry) => {
              const groups = entry.groupes?.length ? entry.groupes.join(' · ') : '';
              const exSummary =
                entry.exercicesTotal > 0
                  ? `${entry.exercicesFaits}/${entry.exercicesTotal} exercices`
                  : '';
              const subParts = [
                formatShortDate(entry.date, { includeYear: true }),
                groups,
                exSummary,
              ].filter(Boolean);
              return `
                <div class="history-row">
                  <div>
                    <div class="history-title">${escapeHtml(entry.titre)}</div>
                    <div class="history-sub">${escapeHtml(subParts.join(' · '))}</div>
                  </div>
                  <div class="history-right tabular">
                    <div class="history-duration">${escapeHtml(formatDurationSummary(entry.dureeSecondes))}</div>
                    ${entry.caloriesEstimees > 0 ? `<div class="history-kcal">~${entry.caloriesEstimees} kcal</div>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      : `
        <p class="section-note">
          Aucune séance terminée pour le moment. Dès que tu valides ta première séance (jeudi 7 janvier), elle apparaît ici automatiquement.
        </p>
      `;

  // Show main training exercises in the browsable library (excluding warm-up / cool-down helpers)
  const mainLibrary = exerciseList.filter(
    (ex) => ex.categorie !== 'echauffement' && ex.categorie !== 'retour'
  );
  const groups = ['Tous', ...new Set(mainLibrary.map((e) => e.groupe).filter(Boolean))];
  const filteredExercises =
    selectedGroup === 'Tous'
      ? mainLibrary
      : mainLibrary.filter((e) => e.groupe === selectedGroup);

  const libraryHtml =
    mainLibrary.length > 0
      ? `
        <section class="day-section" aria-labelledby="heading-library">
          <div class="section-header">
            <h2 id="heading-library" class="section-kicker">Bibliothèque d'exercices</h2>
            <span class="section-meta tabular">${filteredExercises.length} exercices</span>
          </div>
          <p class="section-note">
            Haut du corps et abdos. Touche un exercice pour consulter l'animation et la consigne.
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
                    aria-label="Voir la fiche de ${escapeHtml(ex.nom)}"
                  >
                    <span class="exercise-index tabular">${idx + 1}</span>
                    <span>
                      <span class="exercise-name">${escapeHtml(ex.nom)}</span>
                      <span class="exercise-sub">${escapeHtml(ex.sousGroupe || ex.groupe)}${ex.materiel && ex.materiel !== 'Aucun' ? ` · ${escapeHtml(ex.materiel)}` : ''}</span>
                    </span>
                    <span class="exercise-right">
                      <span class="exercise-spec tabular">${escapeHtml(spec)}</span>
                      ${ICONS.chevronRight}
                    </span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>
      `
      : '';

  return `
    <header class="day-header">
      <div class="day-eyebrow">Stockage local sur cet appareil</div>
      <h1 class="day-title">Suivi</h1>
      <div class="stats-grid">
        <div class="stat-tile">
          <div class="stat-value tabular">${stats.countThisWeek}</div>
          <div class="stat-label">Cette semaine</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value tabular">${stats.totalSessions}</div>
          <div class="stat-label">Au total</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value tabular">~${stats.totalCaloriesEstimees}</div>
          <div class="stat-label">kcal (est.)</div>
        </div>
      </div>
    </header>

    <section class="day-section" aria-labelledby="heading-week-strip">
      <div class="section-header">
        <h2 id="heading-week-strip" class="section-kicker">Semaine</h2>
        ${clickableSet ? '<span class="section-meta">Touche un jour pour l’ouvrir</span>' : ''}
      </div>
      <div class="week-strip">${weekStripHtml}</div>
    </section>

    <section class="day-section" aria-labelledby="heading-history-list">
      <div class="section-header">
        <h2 id="heading-history-list" class="section-kicker">Historique des séances</h2>
      </div>
      ${historyListHtml}
    </section>

    ${libraryHtml}
  `;
}
