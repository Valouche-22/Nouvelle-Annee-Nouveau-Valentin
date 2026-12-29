import {
  buildTimeline,
  DEFAULT_SPORT_START,
  fetchAppData,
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
import { renderExerciseVisual } from './exercises-svg.js';
import { renderGroceriesSection, updateGroceriesSummaryUI } from './groceries.js';
import { renderHistoryView } from './history.js';
import { renderMealSection } from './meal.js';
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
  getSavedTheme,
  getSeenMonthlyRecaps,
  getWorkoutHistory,
  isWorkoutDoneOnDate,
  markMonthlyRecapSeen,
  saveTheme,
  setGroceryCheck,
} from './store.js';
import { renderTimelineSection } from './timeline.js';
import { escapeHtml, ICONS } from './ui.js';
import { createWorkoutPlayer, renderSportSection } from './workout.js';

const viewRoot = document.getElementById('view-root');
const statusBar = document.getElementById('status-bar');
const workoutOverlay = document.getElementById('workout-overlay');
const modalOverlay = document.getElementById('modal-overlay');
const toastEl = document.getElementById('app-toast');
const refreshBtn = document.getElementById('btn-refresh');
const themeBtn = document.getElementById('btn-theme');

let toastTimer = null;

function readQueryParamDate(name) {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get(name);
  return raw && parseISODate(raw) ? raw : null;
}

const appState = {
  tab: 'today', // 'today' | 'tomorrow' | 'history'
  planning: null,
  libraryMap: new Map(),
  exerciseList: [],
  error: null,
  selectedDate: null, // Used during first-week navigation (4-10 Jan 2027)
  simulatedToday: readQueryParamDate('today'), // Optional testing hook (?today=YYYY-MM-DD)
  initialQueryDate: readQueryParamDate('date'),
  selectedLibGroup: 'Tous',
  currentDaySport: null,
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

function showToast(message) {
  if (!toastEl || !message) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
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
      <span class="status-bar-text">
        <span class="status-dot" aria-hidden="true"></span>
        <span>Hors ligne · affichage des données enregistrées localement</span>
      </span>
    </div>
  `;
}

function buildDaySummaryLine(day, effectiveSport) {
  const parts = [];
  const coursCount = Array.isArray(day.cours) ? day.cours.length : 0;
  if (coursCount > 0) {
    parts.push(`${coursCount} cours`);
  }
  if (day.courses?.articles?.length > 0) {
    parts.push(
      day.courses.debut ? `Courses ${formatTimeDisplay(day.courses.debut)}` : 'Courses prévues'
    );
  }
  if (effectiveSport) {
    parts.push(
      effectiveSport.debut ? `Sport ${formatTimeDisplay(effectiveSport.debut)}` : 'Séance de sport'
    );
  }
  if (day.repas?.nom) {
    parts.push(
      day.repas.heure ? `Dîner ${formatTimeDisplay(day.repas.heure)}` : 'Repas du soir'
    );
  }
  return parts.join(' · ');
}

function renderEnergyPanel(day, effectiveSport) {
  const hasMealCal = Number(day?.repas?.calories) > 0;
  const hasMealProt = Number(day?.repas?.proteines) > 0;
  const hasSportCal = Boolean(effectiveSport && effectiveSport.caloriesEstimees > 0);

  if (!hasMealCal && !hasMealProt && !hasSportCal) {
    return '';
  }

  const cells = [];
  if (hasMealCal || hasMealProt) {
    const mealText = [
      hasMealCal ? `~${day.repas.calories} kcal` : '',
      hasMealProt ? `${day.repas.proteines} g prot.` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    cells.push(`
      <div>
        <div class="energy-label">Dîner (estimation)</div>
        <div class="energy-value energy-value--meal tabular">${escapeHtml(mealText)}</div>
      </div>
    `);
  }

  if (hasSportCal) {
    cells.push(`
      <div>
        <div class="energy-label">Séance (estimation)</div>
        <div class="energy-value energy-value--sport tabular">~${effectiveSport.caloriesEstimees} kcal dépensées</div>
      </div>
    `);
  }

  return `
    <div class="energy-panel" aria-label="Estimations énergie du jour">
      <div class="energy-grid">${cells.join('')}</div>
      <div class="energy-note">Estimations indicatives uniquement · repas du midi hors application.</div>
    </div>
  `;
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
          const isReal = d.date === realToday;
          const dots = [];
          if (d.hasSport) dots.push('<span class="week-switch-dot" aria-hidden="true"></span>');
          if (d.hasCourses) {
            dots.push('<span class="week-switch-dot week-switch-dot--courses" aria-hidden="true"></span>');
          }
          return `
            <button
              type="button"
              class="week-switch-btn ${isSelected ? 'is-selected' : ''} ${isReal ? 'is-today' : ''}"
              data-select-week-day="${escapeHtml(d.date)}"
              aria-pressed="${isSelected ? 'true' : 'false'}"
              aria-label="${escapeHtml(formatDayTitle(d.date))}${d.hasSport ? ', séance de sport' : ''}${d.hasCourses ? ', courses' : ''}"
            >
              <span class="week-switch-day">${escapeHtml(d.shortDay)}</span>
              <span class="week-switch-num tabular">${d.dayNum}</span>
              <span class="week-switch-dots">${dots.join('')}</span>
            </button>
          `;
        })
        .join('')}
    </nav>
  `;
}

function renderEmptyDay({ isTomorrow, targetDate }) {
  const dateLabel = formatDayTitle(targetDate, { includeYear: true });
  return `
    <div class="empty-state">
      <div class="day-eyebrow">${isTomorrow ? 'Demain' : "Aujourd'hui"} · ${escapeHtml(formatShortDate(targetDate, { includeYear: true }))}</div>
      <h1 class="empty-title">${isTomorrow ? 'Journée de demain pas encore publiée' : 'Planning du jour pas encore disponible'}</h1>
      <p class="empty-text">
        Aucune donnée enregistrée pour le ${escapeHtml(dateLabel.toLowerCase())}. Muse met le planning à jour chaque matin à 6 h.
      </p>
      <div class="empty-actions">
        <button type="button" class="btn btn--primary" data-action="reload">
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

  const realToday = getRealToday();
  const firstWeekActive = isFirstWeekMode(appState.planning, realToday);
  const weekSwitcherHtml = firstWeekActive ? renderWeekSwitcher(targetDate) : '';

  const day = getDayByDate(appState.planning, targetDate);
  if (!day) {
    return `${weekSwitcherHtml}${renderEmptyDay({ isTomorrow, targetDate })}`;
  }

  const sportDebut = getSportStartDate();
  const effectiveSport = getEffectiveSport(day, sportDebut, appState.libraryMap);
  appState.currentDaySport = effectiveSport;

  const isDone = isWorkoutDoneOnDate(day.date);
  const paused = getPausedWorkout(day.date);
  const isActuallyToday = day.date === realToday;
  const { debut: launchDate } = getLaunchBounds(appState.planning);

  const timelineItems = buildTimeline(day, {
    sportDebut,
    libraryMap: appState.libraryMap,
    isRealToday: isActuallyToday,
    nowMinutes: getNowMinutes(),
    workoutDone: isDone,
  });

  const eyebrowParts = [];
  if (realToday < launchDate && day.date === launchDate) {
    eyebrowParts.push('Début lundi 4 janvier');
  } else if (isActuallyToday) {
    eyebrowParts.push("Aujourd'hui");
  } else if (day.date === addDays(realToday, 1)) {
    eyebrowParts.push('Demain');
  } else if (isTomorrow) {
    eyebrowParts.push('Jour suivant');
  } else {
    eyebrowParts.push('Semaine de reprise');
  }
  if (day.lieu) eyebrowParts.push(day.lieu);

  const showReturnToToday =
    firstWeekActive &&
    realToday >= launchDate &&
    day.date !== realToday &&
    Boolean(getDayByDate(appState.planning, realToday));

  const summary = buildDaySummaryLine(day, effectiveSport);
  const checkedGroceries = getGroceryChecks(day.date);

  const sections = [
    renderEnergyPanel(day, effectiveSport),
    renderTimelineSection(timelineItems),
    renderSportSection(day, effectiveSport, { isDone, paused }),
    renderGroceriesSection(day, checkedGroceries),
    renderMealSection(day),
  ]
    .filter(Boolean)
    .join('');

  return `
    ${weekSwitcherHtml}
    <header class="day-header">
      <div class="day-header-top">
        <div class="day-eyebrow">${eyebrowParts.map(escapeHtml).join('<span class="day-eyebrow-sep">·</span>')}</div>
        ${
          showReturnToToday
            ? `<button type="button" class="day-return-btn" data-return-today>Revenir à aujourd'hui</button>`
            : ''
        }
      </div>
      <h1 class="day-title">${escapeHtml(formatDayTitle(day.date))}</h1>
      ${summary ? `<p class="day-summary">${escapeHtml(summary)}</p>` : ''}
    </header>
    ${sections || '<div class="empty-state"><p class="empty-text">Rien de prévu pour cette journée.</p></div>'}
  `;
}

function getActiveDisplayDate() {
  const baseToday = getBaseTodayDate();
  if (appState.tab === 'tomorrow') {
    return addDays(baseToday, 1);
  }
  if (appState.selectedDate && isFirstWeekMode(appState.planning, getRealToday())) {
    return appState.selectedDate;
  }
  return baseToday;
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

  const realToday = getRealToday();
  const baseToday = getBaseTodayDate();

  if (appState.tab === 'today') {
    const dateToShow = getActiveDisplayDate();
    viewRoot.innerHTML = renderDayView(dateToShow, { isTomorrow: false });
  } else if (appState.tab === 'tomorrow') {
    const tomorrowIso = addDays(baseToday, 1);
    viewRoot.innerHTML = renderDayView(tomorrowIso, { isTomorrow: true });
  } else {
    const weekDates = isFirstWeekMode(appState.planning, realToday)
      ? getLaunchWeekDays(appState.planning).map((d) => d.date)
      : null;
    viewRoot.innerHTML = renderHistoryView({
      referenceDate: baseToday,
      exerciseList: appState.exerciseList,
      selectedGroup: appState.selectedLibGroup,
      clickableWeekDates: weekDates,
    });
  }
}

/* Modals (Exercise Preview + End-of-Month Recap) */
function openExerciseModal(exercise) {
  if (!exercise) return;
  const target =
    exercise.type === 'duree'
      ? `${exercise.duree || exercise.dureeDefaut || 30} s`
      : `${exercise.reps || exercise.repsDefaut || 12} répétitions`;
  const series = exercise.series || exercise.seriesDefaut || 3;
  const spec = series > 1 ? `${series} séries × ${target}` : target;
  const rest = exercise.repos ?? exercise.reposDefaut;
  const metaParts = [spec];
  if (rest > 0) metaParts.push(`Repos ${rest} s`);
  if (exercise.materiel) metaParts.push(`Matériel : ${exercise.materiel}`);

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

function maybeOpenMonthlyRecap() {
  if (appState.recapChecked || !modalOverlay.hidden || !workoutOverlay.hidden) {
    return;
  }
  appState.recapChecked = true;
  const eligible = getMonthRecapEligibility(getRealToday(), getSeenMonthlyRecaps());
  if (!eligible) return;

  const recap = computeMonthlyRecap(eligible.monthKey, getWorkoutHistory());
  modalOverlay.innerHTML = renderMonthlyRecapModal(recap);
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

/* Full-screen Workout Player */
const workoutPlayer = createWorkoutPlayer(workoutOverlay, {
  onSaved: () => {
    renderApp();
    showToast('Séance enregistrée dans le suivi');
  },
  onPaused: () => {
    renderApp();
    if (getPausedWorkout()) {
      showToast('Séance mise en pause');
    }
  },
});

/* Theme Toggle */
function toggleTheme() {
  const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  saveTheme(next);
}

/* Data Loading */
async function loadData({ forceNetwork = false, notifyUser = false } = {}) {
  refreshBtn.classList.add('is-spinning');
  try {
    const result = await fetchAppData({ forceNetwork });
    appState.planning = result.planning;
    appState.libraryMap = result.libraryMap;
    appState.exerciseList = result.exerciseList;
    appState.error = result.error;

    if (!appState.selectedDate && appState.planning) {
      if (
        appState.initialQueryDate &&
        getDayByDate(appState.planning, appState.initialQueryDate)
      ) {
        appState.selectedDate = appState.initialQueryDate;
      } else {
        appState.selectedDate = getBaseTodayDate();
      }
    }

    if (notifyUser) {
      if (result.error) {
        showToast('Impossible d’actualiser le planning');
      } else {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        showToast(
          appState.offline
            ? 'Hors ligne · copie locale affichée'
            : `Planning à jour · ${hh}:${mm}`
        );
      }
    }
  } finally {
    refreshBtn.classList.remove('is-spinning');
    renderApp();
    maybeOpenMonthlyRecap();
  }
}

/* Event Delegation */
document.addEventListener('click', (event) => {
  const navBtn = event.target.closest('[data-nav]');
  if (navBtn) {
    appState.tab = navBtn.dataset.nav;
    if (appState.tab === 'today') {
      appState.selectedDate = getBaseTodayDate();
    }
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const weekBtn = event.target.closest('[data-select-week-day]');
  if (weekBtn) {
    appState.tab = 'today';
    appState.selectedDate = weekBtn.dataset.selectWeekDay;
    renderApp();
    return;
  }

  const jumpBtn = event.target.closest('[data-jump-week-day]');
  if (jumpBtn) {
    appState.tab = 'today';
    appState.selectedDate = jumpBtn.dataset.jumpWeekDay;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (event.target.closest('[data-return-today]')) {
    appState.tab = 'today';
    appState.selectedDate = getBaseTodayDate();
    renderApp();
    return;
  }

  const scrollBtn = event.target.closest('[data-scroll-to]');
  if (scrollBtn) {
    const target = document.getElementById(scrollBtn.dataset.scrollTo);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (event.target.closest('[data-action="reload"]')) {
    loadData({ forceNetwork: true, notifyUser: true });
    return;
  }

  const resetGroceriesBtn = event.target.closest('[data-grocery-reset]');
  if (resetGroceriesBtn) {
    const dateIso = resetGroceriesBtn.dataset.groceryReset;
    clearGroceryChecks(dateIso);
    renderApp();
    showToast('Liste de courses réinitialisée');
    return;
  }

  const launchWorkoutBtn = event.target.closest('[data-launch-workout]');
  if (launchWorkoutBtn && appState.currentDaySport) {
    workoutPlayer.open(appState.currentDaySport, {
      date: launchWorkoutBtn.dataset.launchWorkout,
      resume: false,
    });
    return;
  }

  const resumeWorkoutBtn = event.target.closest('[data-resume-workout]');
  if (resumeWorkoutBtn && appState.currentDaySport) {
    workoutPlayer.open(appState.currentDaySport, {
      date: resumeWorkoutBtn.dataset.resumeWorkout,
      resume: true,
    });
    return;
  }

  if (event.target.closest('[data-discard-paused]')) {
    clearPausedWorkout();
    renderApp();
    showToast('Séance en pause annulée');
    return;
  }

  const previewDayExBtn = event.target.closest('[data-preview-day-exercise]');
  if (previewDayExBtn && appState.currentDaySport) {
    const idx = Number(previewDayExBtn.dataset.previewDayExercise);
    openExerciseModal(appState.currentDaySport.sequence[idx]);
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
refreshBtn.addEventListener('click', () => loadData({ forceNetwork: true, notifyUser: true }));

window.addEventListener('online', () => {
  appState.offline = false;
  renderStatusBar();
  loadData({ forceNetwork: true });
});

window.addEventListener('offline', () => {
  appState.offline = true;
  renderStatusBar();
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!getSavedTheme()) {
    document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
  }
});

setInterval(() => {
  if (appState.tab === 'today' && workoutOverlay.hidden) {
    renderApp();
  }
}, 60_000);

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

loadData();
