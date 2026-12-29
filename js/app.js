import {
  buildTimeline,
  DEFAULT_SPORT_START,
  fetchAppData,
  findDayWithCourses,
  findNextWorkoutDay,
  getDayByDate,
  getDefaultDisplayDate,
  getEffectiveSport,
  getLaunchBounds,
  getLaunchWeekDays,
  isFirstWeekMode,
} from './data.js';
import {
  addDays,
  formatDayTitle,
  formatShortDate,
  formatTimeDisplay,
  getNowMinutes,
  parseISODate,
  toLocalISODate,
} from './date.js';
import { renderGroceriesSection, updateGroceriesSummaryUI } from './groceries.js';
import { renderDiscreetHistorySection } from './history.js';
import { renderMealSection } from './meal.js';
import { mountYouTubeEmbed, renderExerciseMedia } from './media.js';
import {
  computeMonthlyRecap,
  getMonthRecapEligibility,
  renderMonthlyRecapModal,
} from './recap.js';
import {
  clearGroceryChecks,
  clearPausedWorkout,
  getGroceryChecks,
  getPausedWorkout,
  getSeenMonthlyRecaps,
  getWorkoutHistory,
  isWorkoutDoneOnDate,
  markMonthlyRecapSeen,
  saveTheme,
  setGroceryCheck,
} from './store.js';
import { renderTimelineCard } from './timeline.js';
import { escapeHtml, ICONS } from './ui.js';
import { createWorkoutPlayer, renderSportCard } from './workout.js';

const viewRoot = document.getElementById('view-root');
const desktopNav = document.getElementById('desktop-nav');
const mobileNav = document.getElementById('mobile-nav');
const statusBar = document.getElementById('status-bar');
const workoutOverlay = document.getElementById('workout-overlay');
const modalOverlay = document.getElementById('modal-overlay');
const toastEl = document.getElementById('app-toast');
const themeBtn = document.getElementById('btn-theme');

let toastTimer = null;

function readQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function readQueryDate(name) {
  const raw = readQueryParam(name);
  return raw && parseISODate(raw) ? raw : null;
}

const appState = {
  tab: 'day', // 'day' | 'training' | 'food' | 'week'
  dayOffset: 0, // 0 = today, 1 = tomorrow (used after 10 Jan)
  planning: null,
  catalog: { map: new Map(), list: [], regleProgression: '', noteHonnete: '' },
  error: null,
  selectedDate: null,
  simulatedToday: readQueryDate('today'),
  initialQueryDate: readQueryDate('date'),
  testRecap: readQueryParam('recap') === 'test',
  selectedLibGroup: 'Tous',
  activeWorkoutDay: null,
  activeWorkoutSport: null,
  offline: !navigator.onLine,
  recapChecked: false,
};

function getRealToday() {
  return appState.simulatedToday || toLocalISODate();
}

function getBaseTodayDate() {
  return getDefaultDisplayDate(appState.planning, getRealToday());
}

function getSportStartDate() {
  return appState.planning?.sportDebut || DEFAULT_SPORT_START;
}

function getActiveDisplayDate() {
  const realToday = getRealToday();
  const baseToday = getBaseTodayDate();

  if (isFirstWeekMode(appState.planning, realToday)) {
    return appState.selectedDate || baseToday;
  }
  return appState.dayOffset === 1 ? addDays(baseToday, 1) : baseToday;
}

function showToast(message) {
  if (!toastEl || !message) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

function renderStatusBar() {
  if (!appState.offline) {
    statusBar.hidden = true;
    statusBar.innerHTML = '';
    return;
  }
  statusBar.hidden = false;
  statusBar.innerHTML = `
    <div class="status-bar-inner">
      Mode hors ligne — affichage de la dernière version enregistrée.
    </div>
  `;
}

function renderNavigation() {
  const realToday = getRealToday();
  const { debut } = getLaunchBounds(appState.planning);
  const firstWeek = isFirstWeekMode(appState.planning, realToday);
  const beforeLaunch = realToday < debut;

  const tabs = [
    { id: 'day', label: beforeLaunch ? 'Accueil' : "Aujourd'hui" },
    { id: 'training', label: 'Entraînement' },
    { id: 'food', label: 'Repas & courses' },
  ];
  if (firstWeek) {
    tabs.push({ id: 'week', label: 'Semaine' });
  } else if (appState.tab === 'week') {
    appState.tab = 'day';
  }

  desktopNav.innerHTML = tabs
    .map(
      (t) => `
        <button
          type="button"
          class="nav-pill"
          data-nav="${t.id}"
          ${appState.tab === t.id ? 'aria-current="page"' : ''}
        >
          ${escapeHtml(t.label)}
        </button>
      `
    )
    .join('');

  mobileNav.innerHTML = tabs
    .map(
      (t) => `
        <button
          type="button"
          class="mobile-nav-btn"
          data-nav="${t.id}"
          ${appState.tab === t.id ? 'aria-current="page"' : ''}
        >
          ${escapeHtml(t.label)}
        </button>
      `
    )
    .join('');
}

function renderWeekSwitcher(selectedIso) {
  const realToday = getRealToday();
  if (!isFirstWeekMode(appState.planning, realToday)) {
    return '';
  }

  const days = getLaunchWeekDays(appState.planning);
  if (days.length === 0) return '';

  return `
    <nav class="week-switcher" aria-label="Jours de la première semaine">
      ${days
        .map((d) => {
          const isSelected = d.date === selectedIso;
          // Only mark real current date when realToday is actually this day (never Dec 29!)
          const isRealToday = d.date === realToday;
          const hasEvent = d.hasSport || d.hasCourses;
          return `
            <button
              type="button"
              class="week-switch-btn ${isSelected ? 'is-selected' : ''} ${isRealToday ? 'is-today' : ''}"
              data-select-week-day="${escapeHtml(d.date)}"
              aria-pressed="${isSelected ? 'true' : 'false'}"
              aria-label="${escapeHtml(formatDayTitle(d.date))}"
            >
              <span class="week-switch-day">${escapeHtml(d.shortDay)}</span>
              <span class="week-switch-num tabular">${d.dayNum}</span>
              <span class="week-switch-dot ${hasEvent ? '' : 'week-switch-dot--empty'}" aria-hidden="true"></span>
            </button>
          `;
        })
        .join('')}
    </nav>
  `;
}

function renderTodayTomorrowToggle() {
  const realToday = getRealToday();
  if (isFirstWeekMode(appState.planning, realToday)) {
    return '';
  }
  return `
    <div class="segmented" role="group" aria-label="Choisir aujourd'hui ou demain">
      <button
        type="button"
        class="segmented-btn"
        data-day-offset="0"
        aria-pressed="${appState.dayOffset === 0 ? 'true' : 'false'}"
      >
        Aujourd'hui
      </button>
      <button
        type="button"
        class="segmented-btn"
        data-day-offset="1"
        aria-pressed="${appState.dayOffset === 1 ? 'true' : 'false'}"
      >
        Demain
      </button>
    </div>
  `;
}

function buildDaySummaryLine(day, effectiveSport) {
  if (day.typeJour === 'chez-parents') {
    return day.noteJour || 'Week-end à Pordic — rien à prévoir.';
  }
  const parts = [];
  const coursCount = Array.isArray(day.cours) ? day.cours.length : 0;
  if (coursCount > 0) parts.push(`${coursCount} cours`);
  if (day.courses?.articles?.length > 0) {
    parts.push(day.courses.debut ? `Courses à ${formatTimeDisplay(day.courses.debut)}` : 'Courses');
  }
  if (effectiveSport) {
    parts.push(
      effectiveSport.debut
        ? `Séance à ${formatTimeDisplay(effectiveSport.debut)}`
        : 'Séance de sport'
    );
  }
  if (day.repas?.nom) {
    parts.push(day.repas.heure ? `Dîner à ${formatTimeDisplay(day.repas.heure)}` : 'Dîner');
  }
  if (day.typeJour === 'retour-parents') {
    parts.push('Retour à Pordic après les cours');
  }
  return parts.join(' · ');
}

function renderEnergySummary(day, effectiveSport) {
  const hasMeal = Number(day?.repas?.calories) > 0 || Number(day?.repas?.proteines) > 0;
  const hasSport = Boolean(effectiveSport && effectiveSport.caloriesEstimees > 0);
  if (!hasMeal && !hasSport) return '';

  const parts = [];
  if (hasMeal) {
    const m = [
      Number(day.repas.calories) > 0 ? `~${day.repas.calories} kcal` : '',
      Number(day.repas.proteines) > 0 ? `~${day.repas.proteines} g protéines` : '',
    ]
      .filter(Boolean)
      .join(', ');
    parts.push(`<span>Dîner : <strong class="tabular">${escapeHtml(m)}</strong></span>`);
  }
  if (hasSport) {
    parts.push(
      `<span>Séance : <strong class="tabular">~${effectiveSport.caloriesEstimees} kcal dépensées</strong></span>`
    );
  }

  return `
    <div class="section-block">
      <div class="energy-summary">
        ${parts.join('')}
        <span class="energy-footnote">Estimations indicatives (repas du midi hors application).</span>
      </div>
    </div>
  `;
}

function renderMissingDay(targetDate) {
  return `
    <div class="card card--calm">
      <h1 class="card-title">Journée non disponible</h1>
      <p class="card-desc" style="margin-top:8px">
        Aucune donnée n'est encore renseignée pour le ${escapeHtml(formatDayTitle(targetDate, { includeYear: true }).toLowerCase())}.
      </p>
    </div>
  `;
}

/* TAB 1: ACCUEIL / AUJOURD'HUI */
function renderDayTab() {
  if (appState.error) {
    return `<div class="card card--calm"><h1 class="card-title">Planning indisponible</h1><p class="card-desc">${escapeHtml(appState.error)}</p></div>`;
  }

  const realToday = getRealToday();
  const targetDate = getActiveDisplayDate();
  const { debut } = getLaunchBounds(appState.planning);
  const firstWeek = isFirstWeekMode(appState.planning, realToday);

  const navTop = firstWeek ? renderWeekSwitcher(targetDate) : renderTodayTomorrowToggle();
  const day = getDayByDate(appState.planning, targetDate);

  if (!day) {
    return `${navTop}${renderMissingDay(targetDate)}`;
  }

  const sportDebut = getSportStartDate();
  const effectiveSport = getEffectiveSport(day, sportDebut, appState.catalog.map);
  appState.activeWorkoutDay = day;
  appState.activeWorkoutSport = effectiveSport;

  const isDone = isWorkoutDoneOnDate(day.date);
  const paused = getPausedWorkout(day.date);
  const isActuallyToday = day.date === realToday;

  const eyebrowParts = [];
  if (realToday < debut && day.date === debut) {
    eyebrowParts.push('Début lundi 4 janvier');
  } else if (isActuallyToday) {
    eyebrowParts.push("Aujourd'hui");
  } else if (day.date === addDays(realToday, 1)) {
    eyebrowParts.push('Demain');
  }
  if (day.lieu) eyebrowParts.push(day.lieu);

  const showReturnToday =
    firstWeek &&
    realToday >= debut &&
    day.date !== realToday &&
    Boolean(getDayByDate(appState.planning, realToday));

  const showObjective =
    day.date === debut && appState.planning?.objectif;

  // Calm parent-weekend day: minimal, zero counters, zero guilt
  if (day.typeJour === 'chez-parents' && !effectiveSport && !day.repas && (!day.cours || day.cours.length === 0)) {
    return `
      ${navTop}
      <header class="page-header">
        <div class="page-header-top">
          <div class="page-eyebrow">${escapeHtml(eyebrowParts.join(' · ') || 'Pordic')}</div>
          ${showReturnToday ? '<button type="button" class="link-btn" data-return-today>Revenir à aujourd’hui</button>' : ''}
        </div>
        <h1 class="page-title">${escapeHtml(formatDayTitle(day.date))}</h1>
      </header>
      <div class="card card--calm">
        <p class="card-title">${escapeHtml(day.noteJour || 'Week-end à Pordic — rien à prévoir.')}</p>
        <p class="card-desc">Profite de ton week-end, aucun repas ni séance au programme.</p>
      </div>
    `;
  }

  const timelineItems = buildTimeline(day, {
    sportDebut,
    libraryMap: appState.catalog.map,
    isRealToday: isActuallyToday,
    nowMinutes: getNowMinutes(),
    workoutDone: isDone,
  });

  const summaryLine = buildDaySummaryLine(day, effectiveSport);
  const checkedGroceries = getGroceryChecks(day.date);

  const returnNotice =
    day.typeJour === 'retour-parents' && day.noteJour
      ? `
        <section class="section-block">
          <div class="card">
            <p class="card-desc" style="margin-top:0;color:var(--ink)">${escapeHtml(day.noteJour)}</p>
          </div>
        </section>
      `
      : '';

  const blocks = [
    renderTimelineCard(timelineItems),
    renderEnergySummary(day, effectiveSport),
    renderSportCard(day, effectiveSport, { isDone, paused, detailed: false }),
    renderMealSection(day, { compact: true }),
    renderGroceriesSection(day, checkedGroceries),
    returnNotice,
  ]
    .filter(Boolean)
    .join('');

  return `
    ${navTop}
    <header class="page-header">
      <div class="page-header-top">
        <div class="page-eyebrow">${escapeHtml(eyebrowParts.join(' · '))}</div>
        ${showReturnToday ? '<button type="button" class="link-btn" data-return-today>Revenir à aujourd’hui</button>' : ''}
      </div>
      <h1 class="page-title">${escapeHtml(formatDayTitle(day.date))}</h1>
      ${summaryLine ? `<p class="page-subtitle">${escapeHtml(summaryLine)}</p>` : ''}
      ${showObjective ? `<p class="page-goal">Nouvelle Année, Nouveau Valentin — ${escapeHtml(appState.planning.objectif)}</p>` : ''}
    </header>
    ${blocks}
  `;
}

/* TAB 2: ENTRAÎNEMENT (next/active workout + video library + discreet history) */
function renderTrainingTab() {
  const activeDate = getActiveDisplayDate();
  const sportDebut = getSportStartDate();

  let targetDay = getDayByDate(appState.planning, activeDate);
  let targetSport = getEffectiveSport(targetDay, sportDebut, appState.catalog.map);
  let isUpcoming = false;

  if (!targetSport) {
    targetDay = findNextWorkoutDay(appState.planning, activeDate, appState.catalog.map);
    targetSport = getEffectiveSport(targetDay, sportDebut, appState.catalog.map);
    isUpcoming = Boolean(targetDay && targetDay.date !== activeDate);
  }

  appState.activeWorkoutDay = targetDay;
  appState.activeWorkoutSport = targetSport;

  const sportBlock = targetSport
    ? renderSportCard(targetDay, targetSport, {
        isDone: isWorkoutDoneOnDate(targetDay.date),
        paused: getPausedWorkout(targetDay.date),
        showDatePrefix: isUpcoming,
        detailed: true,
      })
    : `
      <section class="section-block">
        <div class="card card--calm">
          <p class="card-title">Repos</p>
          <p class="card-desc">Aucune séance programmée sur les jours chargés.</p>
        </div>
      </section>
    `;

  const mainLibrary = appState.catalog.list.filter(
    (ex) => ex.categorie !== 'echauffement' && ex.categorie !== 'retour'
  );
  const groups = ['Tous', ...new Set(mainLibrary.map((e) => e.groupe).filter(Boolean))];
  const filtered =
    appState.selectedLibGroup === 'Tous'
      ? mainLibrary
      : mainLibrary.filter((e) => e.groupe === appState.selectedLibGroup);

  const libraryBlock = `
    <section class="section-block" aria-labelledby="heading-lib">
      <h2 id="heading-lib" class="section-label">Bibliothèque d'exercices</h2>
      <div class="card">
        <p class="card-desc" style="margin-top:0">
          Haut du corps et abdos. Sélectionne un exercice pour voir sa vidéo et ses consignes.
        </p>

        <div class="filter-row" role="group" aria-label="Filtrer par groupe musculaire">
          ${groups
            .map(
              (g) => `
                <button
                  type="button"
                  class="filter-chip"
                  data-lib-group="${escapeHtml(g)}"
                  aria-pressed="${g === appState.selectedLibGroup ? 'true' : 'false'}"
                >
                  ${escapeHtml(g)}
                </button>
              `
            )
            .join('')}
        </div>

        <div class="row-list">
          ${filtered
            .map(
              (ex) => `
                <button
                  type="button"
                  class="ex-line"
                  data-preview-lib-exercise="${escapeHtml(ex.id)}"
                >
                  <span>
                    <span class="ex-line-name">${escapeHtml(ex.nom)}</span>
                    <span class="ex-line-sub">${escapeHtml(ex.sousGroupe || ex.groupe)}${ex.materiel ? ` · ${escapeHtml(ex.materiel)}` : ''}</span>
                  </span>
                  <span class="ex-line-right tabular">
                    <span>${escapeHtml(ex.formatHabituel || '')}</span>
                    <span class="arrow-cue" aria-hidden="true">→</span>
                  </span>
                </button>
              `
            )
            .join('')}
        </div>

        ${
          appState.catalog.regleProgression
            ? `<div class="callout-tip"><strong>Progression :</strong> ${escapeHtml(appState.catalog.regleProgression)}</div>`
            : ''
        }
        ${
          appState.catalog.noteHonnete
            ? `<p class="card-desc" style="margin-top:12px;font-size:0.875rem">${escapeHtml(appState.catalog.noteHonnete)}</p>`
            : ''
        }
      </div>
    </section>
  `;

  const historyBlock = renderDiscreetHistorySection({
    referenceDate: getBaseTodayDate(),
    firstWorkoutLabel: 'jeudi 7 janvier',
  });

  return `
    <header class="page-header">
      <div class="page-eyebrow">Haut du corps et abdos</div>
      <h1 class="page-title">Entraînement</h1>
    </header>
    ${sportBlock}
    ${libraryBlock}
    ${historyBlock}
  `;
}

/* TAB 3: REPAS & COURSES */
function renderFoodTab() {
  const activeDate = getActiveDisplayDate();
  const day = getDayByDate(appState.planning, activeDate);
  const coursesDay = findDayWithCourses(appState.planning, activeDate);

  const mealHtml = day?.repas
    ? renderMealSection(day, { compact: false })
    : `
      <section id="section-repas" class="section-block">
        <h2 class="section-label">Dîner — ${escapeHtml(formatDayTitle(activeDate))}</h2>
        <div class="card">
          <p class="card-desc" style="margin-top:0">
            ${escapeHtml(day?.noteJour || 'Aucun dîner à préparer pour cette journée.')}
          </p>
        </div>
      </section>
    `;

  const groceriesHtml = coursesDay
    ? renderGroceriesSection(coursesDay, getGroceryChecks(coursesDay.date), {
        showDayContext: coursesDay.date !== activeDate,
      })
    : '';

  return `
    <header class="page-header">
      <div class="page-eyebrow">${escapeHtml(formatDayTitle(activeDate))}${day?.lieu ? ` · ${escapeHtml(day.lieu)}` : ''}</div>
      <h1 class="page-title">Repas &amp; courses</h1>
      <p class="page-subtitle">Dîner végétarien rapide (10–15 min) et liste Super U de la semaine.</p>
    </header>
    ${mealHtml}
    ${groceriesHtml}
  `;
}

/* TAB 4: SEMAINE (temporaire — première semaine du 4 au 10 janvier uniquement) */
function renderWeekTab() {
  const days = getLaunchWeekDays(appState.planning);
  const sportDebut = getSportStartDate();

  const rowsHtml = days
    .map((entry) => {
      const day = entry.day;
      const sport = getEffectiveSport(day, sportDebut, appState.catalog.map);
      const summary = buildDaySummaryLine(day, sport);
      const isDone = isWorkoutDoneOnDate(day.date);

      return `
        <button
          type="button"
          class="week-overview-row"
          data-open-week-day="${escapeHtml(day.date)}"
        >
          <div>
            <div class="week-overview-title">
              ${escapeHtml(formatDayTitle(day.date))}${day.lieu ? ` · ${escapeHtml(day.lieu)}` : ''}
            </div>
            <div class="week-overview-sub">${escapeHtml(summary)}</div>
          </div>
          <span class="ex-line-right">
            ${isDone ? '<span class="callout-done">Fait</span>' : ''}
            <span class="arrow-cue" aria-hidden="true">→</span>
          </span>
        </button>
      `;
    })
    .join('');

  return `
    <header class="page-header">
      <div class="page-eyebrow">Semaine de lancement · 4 au 10 janvier 2027</div>
      <h1 class="page-title">Vue de la semaine</h1>
      <p class="page-subtitle">Sélectionne un jour pour consulter ses cours, ses courses, sa séance ou son dîner.</p>
    </header>
    <div class="card">
      <div class="row-list row-list--flush">
        ${rowsHtml}
      </div>
    </div>
  `;
}

function renderApp() {
  renderNavigation();
  renderStatusBar();

  if (appState.tab === 'day') {
    viewRoot.innerHTML = renderDayTab();
  } else if (appState.tab === 'training') {
    viewRoot.innerHTML = renderTrainingTab();
  } else if (appState.tab === 'food') {
    viewRoot.innerHTML = renderFoodTab();
  } else {
    viewRoot.innerHTML = renderWeekTab();
  }
}

/* Exercise Detail Modal (with real video & structured points) */
function openExerciseModal(exercise) {
  if (!exercise) return;
  const formatText =
    exercise.formatHabituel ||
    (exercise.type === 'duree'
      ? `${exercise.series || exercise.seriesDefaut || 1} × ${exercise.duree || exercise.dureeDefaut || 30} s`
      : `${exercise.series || exercise.seriesDefaut || 3} × ${exercise.fourchette || `${exercise.reps || exercise.repsDefaut || 10} rép.`}`);

  const pointsHtml =
    Array.isArray(exercise.points) && exercise.points.length > 0
      ? `<ul class="cue-list">${exercise.points
          .map((p) => `<li class="cue-item">${escapeHtml(p)}</li>`)
          .join('')}</ul>`
      : `<p class="card-desc" style="margin-top:12px">${escapeHtml(exercise.consigne)}</p>`;

  const metaLines = [];
  if (formatText) metaLines.push(`<div><strong>Format :</strong> ${escapeHtml(formatText)}</div>`);
  if (exercise.materiel) metaLines.push(`<div><strong>Matériel :</strong> ${escapeHtml(exercise.materiel)}</div>`);
  if (exercise.varianteFacile) metaLines.push(`<div><strong>Plus facile :</strong> ${escapeHtml(exercise.varianteFacile)}</div>`);
  if (exercise.varianteDifficile) metaLines.push(`<div><strong>Plus difficile :</strong> ${escapeHtml(exercise.varianteDifficile)}</div>`);

  modalOverlay.innerHTML = `
    <div class="modal-sheet" role="document" aria-labelledby="ex-modal-title">
      <div class="modal-head">
        <div>
          <h2 id="ex-modal-title" class="modal-title">${escapeHtml(exercise.nom)}</h2>
          <div class="modal-sub">${escapeHtml(exercise.sousGroupe || exercise.groupe)}</div>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Fermer la fiche">
          ${ICONS.close}
        </button>
      </div>

      ${renderExerciseMedia(exercise, { showSource: true })}
      ${pointsHtml}
      ${metaLines.length > 0 ? `<div class="variant-block">${metaLines.join('')}</div>` : ''}
    </div>
  `;
  modalOverlay.hidden = false;
  document.body.classList.add('no-scroll');
}

function maybeOpenMonthlyRecap() {
  if (appState.recapChecked || !modalOverlay.hidden || !workoutOverlay.hidden) {
    return;
  }
  appState.recapChecked = true;

  // Optional hidden verification hook (?recap=test) — zero visible UI trigger
  if (appState.testRecap) {
    const recap = computeMonthlyRecap('2027-01', getWorkoutHistory());
    modalOverlay.innerHTML = renderMonthlyRecapModal(recap, { markSeen: false });
    modalOverlay.hidden = false;
    document.body.classList.add('no-scroll');
    return;
  }

  const eligible = getMonthRecapEligibility(getRealToday(), getSeenMonthlyRecaps());
  if (!eligible) return;

  const recap = computeMonthlyRecap(eligible.monthKey, getWorkoutHistory());
  modalOverlay.innerHTML = renderMonthlyRecapModal(recap, { markSeen: true });
  modalOverlay.hidden = false;
  document.body.classList.add('no-scroll');
}

function closeModal(recapMonthKey = null) {
  if (recapMonthKey) {
    markMonthlyRecapSeen(recapMonthKey);
  }
  modalOverlay.hidden = true;
  modalOverlay.innerHTML = '';
  document.body.classList.remove('no-scroll');
}

const workoutPlayer = createWorkoutPlayer(workoutOverlay, {
  getCatalog: () => appState.catalog,
  onSaved: () => {
    renderApp();
    showToast('Séance enregistrée');
  },
  onPaused: () => {
    renderApp();
    if (getPausedWorkout()) {
      showToast('Séance mise en pause');
    }
  },
});

function toggleTheme() {
  const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  saveTheme(next);
}

async function loadData() {
  const result = await fetchAppData();
  appState.planning = result.planning;
  appState.catalog = result.catalog;
  appState.error = result.error;

  if (!appState.selectedDate && appState.planning) {
    if (appState.initialQueryDate && getDayByDate(appState.planning, appState.initialQueryDate)) {
      appState.selectedDate = appState.initialQueryDate;
    } else {
      appState.selectedDate = getBaseTodayDate();
    }
  }

  renderApp();
  maybeOpenMonthlyRecap();
}

/* Global Event Delegation */
document.addEventListener('click', (event) => {
  const ytBtn = event.target.closest('[data-load-youtube]');
  if (ytBtn && !workoutOverlay.contains(ytBtn)) {
    mountYouTubeEmbed(ytBtn);
    return;
  }

  const navBtn = event.target.closest('[data-nav]');
  if (navBtn) {
    appState.tab = navBtn.dataset.nav;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const weekBtn = event.target.closest('[data-select-week-day]');
  if (weekBtn) {
    appState.tab = 'day';
    appState.selectedDate = weekBtn.dataset.selectWeekDay;
    renderApp();
    return;
  }

  const openWeekDayBtn = event.target.closest('[data-open-week-day]');
  if (openWeekDayBtn) {
    appState.tab = 'day';
    appState.selectedDate = openWeekDayBtn.dataset.openWeekDay;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const offsetBtn = event.target.closest('[data-day-offset]');
  if (offsetBtn) {
    appState.dayOffset = Number(offsetBtn.dataset.dayOffset) === 1 ? 1 : 0;
    renderApp();
    return;
  }

  if (event.target.closest('[data-return-today]')) {
    appState.tab = 'day';
    appState.selectedDate = getBaseTodayDate();
    appState.dayOffset = 0;
    renderApp();
    return;
  }

  if (event.target.closest('[data-open-food-recipe]')) {
    appState.tab = 'food';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const scrollBtn = event.target.closest('[data-scroll-to]');
  if (scrollBtn) {
    const targetId = scrollBtn.dataset.scrollTo;
    const fallbackTab = scrollBtn.dataset.fallbackTab;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (fallbackTab) {
      appState.tab = fallbackTab;
      renderApp();
      const targetAfter = document.getElementById(targetId);
      if (targetAfter) targetAfter.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'auto' });
    }
    return;
  }

  const resetGroceriesBtn = event.target.closest('[data-grocery-reset]');
  if (resetGroceriesBtn) {
    clearGroceryChecks(resetGroceriesBtn.dataset.groceryReset);
    renderApp();
    return;
  }

  const launchWorkoutBtn = event.target.closest('[data-launch-workout]');
  if (launchWorkoutBtn && appState.activeWorkoutSport) {
    workoutPlayer.open(appState.activeWorkoutSport, {
      date: launchWorkoutBtn.dataset.launchWorkout,
      resume: false,
    });
    return;
  }

  const resumeWorkoutBtn = event.target.closest('[data-resume-workout]');
  if (resumeWorkoutBtn && appState.activeWorkoutSport) {
    workoutPlayer.open(appState.activeWorkoutSport, {
      date: resumeWorkoutBtn.dataset.resumeWorkout,
      resume: true,
    });
    return;
  }

  if (event.target.closest('[data-discard-paused]')) {
    clearPausedWorkout();
    renderApp();
    return;
  }

  const previewDayExBtn = event.target.closest('[data-preview-day-exercise]');
  if (previewDayExBtn && appState.activeWorkoutSport) {
    const idx = Number(previewDayExBtn.dataset.previewDayExercise);
    openExerciseModal(appState.activeWorkoutSport.sequence[idx]);
    return;
  }

  const previewLibExBtn = event.target.closest('[data-preview-lib-exercise]');
  if (previewLibExBtn) {
    openExerciseModal(appState.catalog.map.get(previewLibExBtn.dataset.previewLibExercise));
    return;
  }

  const libFilterBtn = event.target.closest('[data-lib-group]');
  if (libFilterBtn) {
    appState.selectedLibGroup = libFilterBtn.dataset.libGroup;
    renderApp();
    return;
  }

  const closeRecapBtn = event.target.closest('[data-close-recap]');
  if (closeRecapBtn) {
    closeModal(closeRecapBtn.dataset.closeRecap);
    return;
  }

  if (event.target.closest('[data-close-modal]') || event.target === modalOverlay) {
    const recapBtn = modalOverlay.querySelector('[data-close-recap]');
    closeModal(recapBtn ? recapBtn.dataset.closeRecap : null);
    return;
  }
});

viewRoot.addEventListener('change', (event) => {
  const checkbox = event.target.closest('[data-grocery-toggle]');
  if (!checkbox) return;
  const articleId = checkbox.dataset.groceryToggle;
  const dateIso = checkbox.dataset.groceryDate;
  const nextChecks = setGroceryCheck(dateIso, articleId, checkbox.checked);

  const row = checkbox.closest('[data-grocery-row]');
  if (row) row.classList.toggle('is-checked', checkbox.checked);

  const day = getDayByDate(appState.planning, dateIso);
  const section = document.getElementById('section-courses');
  if (day?.courses && section) {
    updateGroceriesSummaryUI(section, day.courses, nextChecks);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modalOverlay.hidden) {
    const recapBtn = modalOverlay.querySelector('[data-close-recap]');
    closeModal(recapBtn ? recapBtn.dataset.closeRecap : null);
  }
});

themeBtn.addEventListener('click', toggleTheme);

window.addEventListener('online', () => {
  appState.offline = false;
  renderStatusBar();
  loadData();
});

window.addEventListener('offline', () => {
  appState.offline = true;
  renderStatusBar();
});

setInterval(() => {
  if (appState.tab === 'day' && workoutOverlay.hidden) {
    renderApp();
  }
}, 60_000);

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

loadData();
