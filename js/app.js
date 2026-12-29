import {
  buildTimeline,
  DEFAULT_SPORT_START,
  fetchAppData,
  getAvailableDates,
  getDayByDate,
  getEffectiveSport,
  resolveExercise,
} from './data.js';
import {
  addDays,
  formatDayTitle,
  formatShortDate,
  getNowMinutes,
  parseISODate,
  toLocalISODate,
} from './date.js';
import { renderExerciseVisual } from './exercises-svg.js';
import { renderGroceriesSection, updateGroceriesSummaryUI } from './groceries.js';
import { renderHistoryView } from './history.js';
import { renderMealSection } from './meal.js';
import {
  clearGroceryChecks,
  getGroceryChecks,
  getMealChecks,
  getSavedTheme,
  isWorkoutDoneOnDate,
  saveTheme,
  setGroceryCheck,
  toggleMealIngredient,
} from './store.js';
import { renderTimelineSection } from './timeline.js';
import { escapeHtml, ICONS } from './ui.js';
import { createWorkoutPlayer, renderSportSection } from './workout.js';

const viewRoot = document.getElementById('view-root');
const statusBar = document.getElementById('status-bar');
const workoutOverlay = document.getElementById('workout-overlay');
const modalOverlay = document.getElementById('modal-overlay');
const refreshBtn = document.getElementById('btn-refresh');
const themeBtn = document.getElementById('btn-theme');

const appState = {
  tab: 'today', // 'today' | 'tomorrow' | 'history'
  planning: null,
  libraryMap: new Map(),
  exerciseList: [],
  error: null,
  previewDate: null, // ISO date override via URL ?date= or preview button
  selectedLibGroup: 'Tous',
  currentDaySport: null,
  offline: !navigator.onLine,
};

function readInitialQueryDate() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('date');
  return raw && parseISODate(raw) ? raw : null;
}

function getEffectiveToday() {
  return appState.previewDate || toLocalISODate();
}

function isViewingRealToday() {
  return !appState.previewDate;
}

function getSportStartDate() {
  return appState.planning?.sportDebut || DEFAULT_SPORT_START;
}

function buildDaySummaryLine(day, effectiveSport) {
  const parts = [];
  const coursCount = Array.isArray(day.cours) ? day.cours.length : 0;
  if (coursCount > 0) {
    parts.push(`${coursCount} cours`);
  }
  if (day.courses?.articles?.length > 0) {
    parts.push(
      day.courses.debut ? `Courses à ${day.courses.debut.replace(':', ' h ')}` : 'Courses prévues'
    );
  }
  if (effectiveSport) {
    parts.push(
      effectiveSport.debut
        ? `Sport à ${effectiveSport.debut.replace(':', ' h ')}`
        : 'Séance de sport'
    );
  }
  if (day.repas?.nom) {
    parts.push(
      day.repas.heure ? `Dîner à ${day.repas.heure.replace(':', ' h ')}` : 'Repas du soir prêt'
    );
  }
  return parts.join(' · ');
}

function renderStatusBar() {
  const messages = [];

  if (appState.previewDate) {
    messages.push(`
      <span class="status-bar-text">
        <span class="status-dot" aria-hidden="true"></span>
        <span>Aperçu · ${escapeHtml(formatDayTitle(appState.previewDate, { includeYear: true }))}</span>
      </span>
      <button type="button" class="status-bar-action" data-exit-preview>
        Revenir à aujourd'hui
      </button>
    `);
  } else if (appState.offline) {
    messages.push(`
      <span class="status-bar-text">
        <span class="status-dot" aria-hidden="true"></span>
        <span>Mode hors ligne · données enregistrées localement</span>
      </span>
    `);
  }

  if (messages.length === 0) {
    statusBar.hidden = true;
    statusBar.innerHTML = '';
    return;
  }

  statusBar.hidden = false;
  statusBar.innerHTML = `<div class="status-bar-inner">${messages.join('')}</div>`;
}

function renderEmptyDay({ isTomorrow, targetDate }) {
  const available = getAvailableDates(appState.planning);
  const firstAvailable = available[0] || null;
  const dateLabel = formatDayTitle(targetDate, { includeYear: true });

  if (isTomorrow) {
    return `
      <div class="empty-state">
        <div class="day-eyebrow">Demain · ${escapeHtml(formatShortDate(targetDate, { includeYear: true }))}</div>
        <h1 class="empty-title">Planning de demain pas encore disponible</h1>
        <p class="empty-text">
          Aucune donnée pour le ${escapeHtml(dateLabel.toLowerCase())}. Muse met le planning à jour chaque matin à 6 h.
        </p>
        <div class="empty-actions">
          <button type="button" class="btn btn--secondary" data-action="reload">
            Actualiser
          </button>
        </div>
      </div>
    `;
  }

  const previewBtnHtml =
    firstAvailable && firstAvailable !== targetDate
      ? `
        <button type="button" class="btn btn--primary" data-preview-date="${escapeHtml(firstAvailable)}">
          Ouvrir l'aperçu du ${escapeHtml(formatShortDate(firstAvailable, { includeYear: true }))}
        </button>
      `
      : '';

  const nextHint =
    firstAvailable && firstAvailable > targetDate
      ? ` Le prochain jour présent dans le fichier est le ${formatDayTitle(firstAvailable, { includeYear: true }).toLowerCase()}.`
      : '';

  return `
    <div class="empty-state">
      <div class="day-eyebrow">Aujourd'hui · ${escapeHtml(formatShortDate(targetDate, { includeYear: true }))}</div>
      <h1 class="empty-title">Planning pas encore à jour</h1>
      <p class="empty-text">
        Aucune journée n'est encore renseignée pour aujourd'hui.${escapeHtml(nextHint)}
      </p>
      <div class="empty-actions">
        ${previewBtnHtml}
        <button type="button" class="btn btn--secondary" data-action="reload">
          Actualiser
        </button>
      </div>
    </div>
  `;
}

function renderErrorState(message) {
  return `
    <div class="empty-state">
      <div class="day-eyebrow">Chargement</div>
      <h1 class="empty-title">Impossible de lire le planning</h1>
      <p class="empty-text">${escapeHtml(message)}</p>
      <div class="empty-actions">
        <button type="button" class="btn btn--primary" data-action="reload">
          Réessayer
        </button>
      </div>
    </div>
  `;
}

function renderDayView(targetDate, { isTomorrow = false } = {}) {
  appState.currentDaySport = null;

  if (appState.error) {
    return renderErrorState(appState.error);
  }

  const day = getDayByDate(appState.planning, targetDate);
  if (!day) {
    return renderEmptyDay({ isTomorrow, targetDate });
  }

  const sportDebut = getSportStartDate();
  const effectiveSport = getEffectiveSport(day, sportDebut, appState.libraryMap);
  appState.currentDaySport = effectiveSport;

  const isDone = isWorkoutDoneOnDate(day.date);
  const timelineItems = buildTimeline(day, {
    sportDebut,
    libraryMap: appState.libraryMap,
    isRealToday: !isTomorrow && isViewingRealToday(),
    nowMinutes: getNowMinutes(),
    workoutDone: isDone,
  });

  const eyebrowParts = [isTomorrow ? 'Demain' : "Aujourd'hui"];
  if (day.lieu) eyebrowParts.push(day.lieu);

  const summary = buildDaySummaryLine(day, effectiveSport);
  const checkedGroceries = getGroceryChecks(day.date);
  const mealChecks = getMealChecks(day.date);

  const sections = [
    renderTimelineSection(timelineItems),
    renderSportSection(day, effectiveSport, { isDone }),
    renderGroceriesSection(day, checkedGroceries),
    renderMealSection(day, mealChecks),
  ]
    .filter(Boolean)
    .join('');

  return `
    <header class="day-header">
      <div class="day-eyebrow">${escapeHtml(eyebrowParts.join(' · '))}</div>
      <h1 class="day-title">${escapeHtml(formatDayTitle(day.date))}</h1>
      ${summary ? `<p class="day-summary">${escapeHtml(summary)}</p>` : ''}
    </header>
    ${sections || '<div class="empty-state"><p class="empty-text">Rien de prévu pour cette journée.</p></div>'}
  `;
}

function syncNavState() {
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    if (btn.dataset.nav === appState.tab) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
}

function renderApp() {
  syncNavState();
  renderStatusBar();

  const todayIso = getEffectiveToday();
  if (appState.tab === 'today') {
    viewRoot.innerHTML = renderDayView(todayIso, { isTomorrow: false });
  } else if (appState.tab === 'tomorrow') {
    const tomorrowIso = addDays(todayIso, 1);
    viewRoot.innerHTML = renderDayView(tomorrowIso, { isTomorrow: true });
  } else {
    viewRoot.innerHTML = renderHistoryView({
      referenceDate: todayIso,
      exerciseList: appState.exerciseList,
      selectedGroup: appState.selectedLibGroup,
    });
  }
}

/* Exercise Preview Modal */
function openExerciseModal(exercise) {
  if (!exercise) return;
  const spec =
    exercise.type === 'duree'
      ? `${exercise.series || exercise.seriesDefaut || 3} séries × ${exercise.duree || exercise.dureeDefaut || 30} s`
      : `${exercise.series || exercise.seriesDefaut || 3} séries × ${exercise.reps || exercise.repsDefaut || 12} répétitions`;
  const rest = exercise.repos ?? exercise.reposDefaut;
  const metaParts = [spec];
  if (rest > 0) metaParts.push(`Repos ${rest} s`);
  if (exercise.materiel) metaParts.push(`Matériel : ${exercise.materiel}`);

  modalOverlay.innerHTML = `
    <div class="modal-sheet" role="document">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">${escapeHtml(exercise.nom)}</h2>
          <div class="modal-sub">${escapeHtml(exercise.sousGroupe || exercise.groupe)}</div>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Fermer">
          ${ICONS.close}
        </button>
      </div>

      <div class="modal-stage">
        ${renderExerciseVisual(exercise)}
      </div>

      <p class="modal-consigne">${escapeHtml(exercise.consigne)}</p>
      <div class="modal-meta tabular">${escapeHtml(metaParts.join(' · '))}</div>
    </div>
  `;
  modalOverlay.hidden = false;
  document.body.classList.add('no-scroll');
}

function closeExerciseModal() {
  modalOverlay.hidden = true;
  modalOverlay.innerHTML = '';
  document.body.classList.remove('no-scroll');
}

const workoutPlayer = createWorkoutPlayer(workoutOverlay, {
  onSaved: () => {
    renderApp();
  },
});

function launchDemoWorkout() {
  const demoIds = [
    { id: 'pompes', series: 2, reps: 10, repos: 20 },
    { id: 'rowing-sac', series: 2, reps: 10, repos: 20 },
    { id: 'gainage', series: 1, duree: 20, repos: 15 },
  ];
  const exercices = demoIds
    .map((item) => resolveExercise(item, appState.libraryMap))
    .filter(Boolean);

  workoutPlayer.open(
    {
      titre: 'Haut du corps',
      groupes: ['Pectoraux', 'Dos', 'Abdos'],
      exercices,
    },
    { date: getEffectiveToday(), isDemo: true }
  );
}

/* Theme Handling */
function toggleTheme() {
  const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  saveTheme(next);
}

/* Data Loading */
async function loadData({ forceNetwork = false } = {}) {
  refreshBtn.classList.add('is-spinning');
  try {
    const result = await fetchAppData({ forceNetwork });
    appState.planning = result.planning;
    appState.libraryMap = result.libraryMap;
    appState.exerciseList = result.exerciseList;
    appState.error = result.error;
  } finally {
    refreshBtn.classList.remove('is-spinning');
    renderApp();
  }
}

/* Event Delegation */
document.addEventListener('click', (event) => {
  const navBtn = event.target.closest('[data-nav]');
  if (navBtn) {
    appState.tab = navBtn.dataset.nav;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const scrollBtn = event.target.closest('[data-scroll-to]');
  if (scrollBtn) {
    const target = document.getElementById(scrollBtn.dataset.scrollTo);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const previewDateBtn = event.target.closest('[data-preview-date]');
  if (previewDateBtn) {
    appState.previewDate = previewDateBtn.dataset.previewDate;
    appState.tab = 'today';
    renderApp();
    return;
  }

  if (event.target.closest('[data-exit-preview]')) {
    appState.previewDate = null;
    if (window.location.search.includes('date=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('date');
      window.history.replaceState({}, '', url);
    }
    renderApp();
    return;
  }

  if (event.target.closest('[data-action="reload"]')) {
    loadData({ forceNetwork: true });
    return;
  }

  const resetGroceriesBtn = event.target.closest('[data-grocery-reset]');
  if (resetGroceriesBtn) {
    const dateIso = resetGroceriesBtn.dataset.groceryReset;
    clearGroceryChecks(dateIso);
    renderApp();
    return;
  }

  const mealIngBtn = event.target.closest('[data-meal-ingredient]');
  if (mealIngBtn) {
    const key = mealIngBtn.dataset.mealIngredient;
    const dateIso = mealIngBtn.dataset.mealDate;
    const nextChecks = toggleMealIngredient(dateIso, key);
    const used = Boolean(nextChecks[key]);
    mealIngBtn.classList.toggle('is-used', used);
    mealIngBtn.setAttribute('aria-pressed', used ? 'true' : 'false');
    return;
  }

  const launchWorkoutBtn = event.target.closest('[data-launch-workout]');
  if (launchWorkoutBtn && appState.currentDaySport) {
    workoutPlayer.open(appState.currentDaySport, {
      date: launchWorkoutBtn.dataset.launchWorkout,
      isDemo: false,
    });
    return;
  }

  if (event.target.closest('[data-launch-demo-workout]')) {
    launchDemoWorkout();
    return;
  }

  const previewDayExBtn = event.target.closest('[data-preview-day-exercise]');
  if (previewDayExBtn && appState.currentDaySport) {
    const idx = Number(previewDayExBtn.dataset.previewDayExercise);
    openExerciseModal(appState.currentDaySport.exercices[idx]);
    return;
  }

  const previewLibExBtn = event.target.closest('[data-preview-lib-exercise]');
  if (previewLibExBtn) {
    const ex = appState.libraryMap.get(previewLibExBtn.dataset.previewLibExercise);
    openExerciseModal(ex);
    return;
  }

  const libFilterBtn = event.target.closest('[data-lib-group]');
  if (libFilterBtn) {
    appState.selectedLibGroup = libFilterBtn.dataset.libGroup;
    renderApp();
    return;
  }

  if (event.target.closest('[data-close-modal]') || event.target === modalOverlay) {
    closeExerciseModal();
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
    closeExerciseModal();
  }
});

themeBtn.addEventListener('click', toggleTheme);
refreshBtn.addEventListener('click', () => loadData({ forceNetwork: true }));

window.addEventListener('online', () => {
  appState.offline = false;
  renderStatusBar();
  loadData({ forceNetwork: true });
});

window.addEventListener('offline', () => {
  appState.offline = true;
  renderStatusBar();
});

// Keep system theme synced only if user hasn't manually overridden it
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!getSavedTheme()) {
    document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
  }
});

// Refresh live timeline highlights every minute when viewing real today
setInterval(() => {
  if (appState.tab === 'today' && isViewingRealToday() && workoutOverlay.hidden) {
    renderApp();
  }
}, 60_000);

// Register lightweight offline Service Worker
if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Bootstrap
appState.previewDate = readInitialQueryDate();
loadData();
