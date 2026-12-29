import {
  buildTimeline,
  computeGroceryTotals,
  dayHasCourses,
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
  formatHourFr,
  formatPrice,
  getNowMinutes,
  parseISODate,
  toLocalISODate,
} from './date.js';
import { renderFeedbackBlock, sendFeedbacksToMuse } from './feedback.js';
import { renderGroceriesSection, updateGroceriesSummaryUI } from './groceries.js';
import { renderDiscreetHistorySection } from './history.js';
import {
  renderExerciseDetailModal,
  renderLibraryResultsHtml,
  renderLibraryView,
} from './library.js';
import { renderHomeMealCard, renderRepasDetail } from './meal.js';
import {
  handleVideoControlClick,
  mountYouTubeEmbed,
  pauseAllVideos,
  playVideoSafely,
} from './media.js';
import {
  computeMonthlyRecap,
  getMonthRecapEligibility,
  renderMonthlyRecapModal,
} from './recap.js';
import {
  clearGroceryChecks,
  clearPausedWorkout,
  getAllFeedbacks,
  getFavoriteExercises,
  getGroceryChecks,
  getPausedWorkout,
  getSeenMonthlyRecaps,
  getUnsentFeedbacks,
  getWorkoutHistory,
  isWorkoutDoneOnDate,
  markMonthlyRecapSeen,
  saveFeedback,
  setGroceryCheck,
  toggleFavoriteExercise,
} from './store.js';
import { escapeHtml, ICONS } from './ui.js';
import { createWorkoutPlayer, renderSportSessionSubView } from './workout.js';

const viewRoot = document.getElementById('view-root');
const desktopNav = document.getElementById('desktop-nav');
const mobileNav = document.getElementById('mobile-nav');
const statusBar = document.getElementById('status-bar');
const workoutOverlay = document.getElementById('workout-overlay');
const modalOverlay = document.getElementById('modal-overlay');
const toastEl = document.getElementById('app-toast');

let toastTimer = null;

function readQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function readQueryDate(name) {
  const raw = readQueryParam(name);
  return raw && parseISODate(raw) ? raw : null;
}

/**
 * Static-safe hash deep-linking:
 *   #accueil/2027-01-04
 *   #sport/2027-01-07
 *   #sport/2027-01-07/exercices
 *   #repas/2027-01-04
 */
export function parseAppHash(hashStr) {
  const cleaned = String(hashStr || '').replace(/^#\/?/, '').trim();
  if (!cleaned) return {};
  const parts = cleaned.split('/').filter(Boolean);
  const tabMap = { accueil: 'home', home: 'home', sport: 'sport', repas: 'food', food: 'food' };
  const out = {};
  if (parts[0] && tabMap[parts[0].toLowerCase()]) {
    out.tab = tabMap[parts[0].toLowerCase()];
  }
  for (const p of parts.slice(1)) {
    if (parseISODate(p)) out.date = p;
    else if (p === 'exercices' || p === 'library') out.sportSub = 'library';
    else if (p === 'seance' || p === 'session') out.sportSub = 'session';
  }
  return out;
}

function buildAppHash({ tab, date, sportSub }) {
  const slug = tab === 'sport' ? 'sport' : tab === 'food' ? 'repas' : 'accueil';
  const segments = [slug];
  if (date) segments.push(date);
  if (tab === 'sport' && sportSub === 'library') segments.push('exercices');
  return `#${segments.join('/')}`;
}

const initialHash = parseAppHash(window.location.hash);

const appState = {
  tab: initialHash.tab || 'home', // Strictly 3 tabs: 'home' | 'sport' | 'food'
  sportSub: initialHash.sportSub || 'session', // 'session' | 'library'
  dayOffset: 0, // 0 = today, 1 = tomorrow (automatically active after 10 Jan)
  planning: null,
  catalog: { map: new Map(), list: [], strengthList: [], mobilityList: [], groupCounts: { Tous: 0 } },
  error: null,
  selectedDate: initialHash.date || null,
  simulatedToday: readQueryDate('today'),
  initialQueryDate: readQueryDate('date'),
  testRecap: readQueryParam('recap') === 'test',
  libFilters: {
    query: '',
    group: 'Tous',
    equipment: 'Tous',
    level: 'Tous',
    moveType: 'Tous',
    onlyFavorites: false,
  },
  confirmGroceryResetDate: null,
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

function syncUrlHash() {
  if (typeof history === 'undefined' || !appState.planning) return;
  const nextHash = buildAppHash({
    tab: appState.tab,
    date: getActiveDisplayDate(),
    sportSub: appState.sportSub,
  });
  if (window.location.hash !== nextHash) {
    try {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
    } catch {}
  }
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
      Mode hors ligne — dernière version enregistrée affichée.
    </div>
  `;
}

/**
 * Strictly 3 navigation items: Accueil, Sport, Repas. Zero logo, zero Semaine tab.
 */
function renderNavigation() {
  const tabs = [
    { id: 'home', label: 'Accueil', icon: ICONS.home },
    { id: 'sport', label: 'Sport', icon: ICONS.sport },
    { id: 'food', label: 'Repas', icon: ICONS.food },
  ];

  desktopNav.innerHTML = `
    <div class="desktop-nav-inner">
      ${tabs
        .map(
          (t) => `
            <button
              type="button"
              class="nav-pill"
              data-nav="${t.id}"
              ${appState.tab === t.id ? 'aria-current="page"' : ''}
            >
              ${t.icon}
              <span>${t.label}</span>
            </button>
          `
        )
        .join('')}
    </div>
  `;

  mobileNav.innerHTML = tabs
    .map(
      (t) => `
        <button
          type="button"
          class="mobile-nav-btn"
          data-nav="${t.id}"
          ${appState.tab === t.id ? 'aria-current="page"' : ''}
        >
          ${t.icon}
          <span>${t.label}</span>
        </button>
      `
    )
    .join('');
}

/**
 * Unified top Date + discreet Day Selector shared across ALL THREE tabs.
 * Date is ALWAYS the very first visible element, displayed ONCE, with zero badges before it.
 */
function renderTopDateAndSelector(selectedIso) {
  const realToday = getRealToday();
  const { debut } = getLaunchBounds(appState.planning);
  const firstWeek = isFirstWeekMode(appState.planning, realToday);

  const showReturnToday =
    firstWeek &&
    realToday >= debut &&
    selectedIso !== realToday &&
    Boolean(getDayByDate(appState.planning, realToday));

  let selectorHtml = '';
  if (firstWeek) {
    const days = getLaunchWeekDays(appState.planning);
    if (days.length > 0) {
      selectorHtml = `
        <nav class="week-switcher" aria-label="Jours de la première semaine">
          ${days
            .map((d) => {
              const isSelected = d.date === selectedIso;
              const isRealToday = d.date === realToday;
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
                  <span class="week-switch-dots" aria-hidden="true">
                    ${d.hasSport ? '<span class="week-dot week-dot--sport"></span>' : ''}
                    ${d.hasCourses ? '<span class="week-dot week-dot--courses"></span>' : ''}
                  </span>
                </button>
              `;
            })
            .join('')}
        </nav>
      `;
    }
  } else {
    selectorHtml = `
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

  return `
    <div class="top-date-block">
      <div class="top-date-row">
        <h1 class="date-heading">${escapeHtml(formatDayTitle(selectedIso))}</h1>
        ${showReturnToday ? '<button type="button" class="btn-return-today" data-return-today>Aujourd’hui</button>' : ''}
      </div>
      ${selectorHtml}
    </div>
  `;
}

function renderMissingDay(targetDate) {
  return `
    ${renderTopDateAndSelector(targetDate)}
    <div class="card--calm">
      <p class="card-title">Journée non disponible</p>
      <p class="card-lead">Aucune donnée pour ce jour.</p>
    </div>
  `;
}

/* ==========================================================================
   TAB 1: ACCUEIL — Date first, primary colored hero, concise programme, zero duplication
   ========================================================================== */
function renderHomeHero(day, effectiveSport, { isDone = false, paused = null } = {}) {
  // 1. Workout Day -> Big Signature Deep Green Hero + Coral CTA
  if (effectiveSport) {
    const leadEx = effectiveSport.exercices[0] || effectiveSport.sequence[0];
    const hasPaused = Boolean(
      paused && paused.date === day.date && paused.titre === effectiveSport.titre
    );

    const ctaHtml = hasPaused
      ? `<button type="button" class="btn btn--coral btn--full" data-resume-workout="${escapeHtml(day.date)}">Reprendre la séance →</button>`
      : `<button type="button" class="btn btn--coral btn--full" data-launch-workout="${escapeHtml(day.date)}">${isDone ? 'Refaire la séance →' : 'Commencer la séance →'}</button>`;

    return `
      <section class="hero-card" aria-labelledby="hero-title">
        <div class="hero-top">
          <span class="pill pill--yellow">Séance</span>
          ${
            isDone
              ? `<span class="pill pill--white"><span class="done-tick">${ICONS.check}</span> Terminée</span>`
              : `<span class="pill pill--on-green tabular">${effectiveSport.dureeEstimee} min · ${effectiveSport.exercices.length} exercices</span>`
          }
        </div>

        <div class="hero-main">
          <div>
            ${effectiveSport.debut ? `<div class="hero-big-num display-num">${escapeHtml(formatHourFr(effectiveSport.debut))}</div>` : ''}
            <h2 id="hero-title" class="hero-heading">${escapeHtml(effectiveSport.titre)}</h2>
            <div class="hero-meta">${escapeHtml(effectiveSport.groupes.join(' · '))}</div>
            ${effectiveSport.materiel ? `<div class="hero-meta">${escapeHtml(effectiveSport.materiel)}</div>` : ''}
          </div>
          ${
            leadEx?.poster
              ? `<div class="hero-poster-thumb" aria-hidden="true"><img src="${escapeHtml(leadEx.poster)}" alt="" /></div>`
              : ''
          }
        </div>

        <div class="hero-actions">${ctaHtml}</div>
      </section>
    `;
  }

  // 2. Grocery Day -> Deep Green Hero with articles count, estimated total & Coral CTA
  if (dayHasCourses(day)) {
    const checkedMap = getGroceryChecks(day.date);
    const stats = computeGroceryTotals(day.courses, checkedMap);

    return `
      <section class="hero-card" aria-labelledby="hero-title">
        <div class="hero-top">
          <span class="pill pill--yellow">Courses</span>
          <span class="pill pill--on-green tabular">${stats.totalArticles} articles</span>
        </div>

        <div class="hero-figures">
          ${
            day.courses.debut
              ? `
                <div>
                  <div class="hero-big-num display-num">${escapeHtml(formatHourFr(day.courses.debut))}</div>
                  <div class="hero-sub">Créneau prévu</div>
                </div>
              `
              : ''
          }
          <div>
            <div class="hero-big-yellow display-num">${escapeHtml(formatPrice(stats.totalEstime))}</div>
            <div class="hero-sub">Total estimé</div>
          </div>
        </div>

        <h2 id="hero-title" class="sr-only">Courses</h2>

        ${
          stats.articlesCoches > 0
            ? `
              <div class="hero-progress">
                <div class="hero-progress-bar" aria-hidden="true">
                  <div class="hero-progress-fill" style="width:${stats.progressPct}%"></div>
                </div>
                <div class="hero-progress-label tabular">${stats.articlesCoches} / ${stats.totalArticles} cochés · ${escapeHtml(formatPrice(stats.panierEstime))}</div>
              </div>
            `
            : ''
        }

        <div class="hero-actions">
          <button type="button" class="btn btn--coral btn--full" data-open-food-courses>
            Ouvrir la liste →
          </button>
        </div>
      </section>
    `;
  }

  // 3. Regular day with dinner -> Soft Green #DCE8DF Dinner Hero + Deep Green CTA
  if (day.repas?.nom) {
    const totalMin =
      (Number(day.repas.tempsPreparation) || 0) + (Number(day.repas.tempsCuisson) || 0);
    return `
      <section class="hero-card hero-card--soft" aria-labelledby="hero-title">
        <div class="hero-top">
          <span class="pill pill--yellow">${day.repas.heure ? `Dîner · ${escapeHtml(formatHourFr(day.repas.heure))}` : 'Dîner'}</span>
          ${day.repas.decouverte ? '<span class="pill pill--coral">Découverte</span>' : ''}
          ${totalMin > 0 ? `<span class="pill pill--white display-num">${totalMin} min</span>` : ''}
        </div>

        <h2 id="hero-title" class="hero-heading">${escapeHtml(day.repas.nom)}</h2>
        ${
          Number(day.repas.proteines) > 0
            ? `<div class="hero-meta tabular">~${day.repas.proteines} g protéines · ~${day.repas.calories} kcal (estimation)</div>`
            : ''
        }

        <div class="hero-actions">
          <button type="button" class="btn btn--primary btn--full" data-open-food-recipe>
            Voir la recette →
          </button>
        </div>
      </section>
    `;
  }

  return '';
}

function renderHomeTab() {
  if (appState.error) {
    return `<div class="card--calm"><h1 class="card-title">Planning indisponible</h1><p class="card-lead">${escapeHtml(appState.error)}</p></div>`;
  }

  const realToday = getRealToday();
  const targetDate = getActiveDisplayDate();
  const day = getDayByDate(appState.planning, targetDate);

  if (!day) return renderMissingDay(targetDate);

  const sportDebut = getSportStartDate();
  const effectiveSport = getEffectiveSport(day, sportDebut, appState.catalog.map);
  appState.activeWorkoutDay = day;
  appState.activeWorkoutSport = effectiveSport;

  const isDone = isWorkoutDoneOnDate(day.date);
  const paused = getPausedWorkout(day.date);
  const isActuallyToday = day.date === realToday;
  const topHtml = renderTopDateAndSelector(day.date);

  const hasClasses = Array.isArray(day.cours) && day.cours.length > 0;
  const hasDinner = Boolean(day.repas?.nom);
  const hasCourses = dayHasCourses(day);

  // Calm parent-weekend day (zero classes, zero workout, zero meal): clean, sober, zero filler!
  if (!hasClasses && !effectiveSport && !hasDinner && !hasCourses) {
    return `
      ${topHtml}
      <div class="section-stack">
        <div class="card--calm">
          <p class="card-title">Repos</p>
          <p class="card-lead">Journée libre.</p>
        </div>
      </div>
    `;
  }

  const heroHtml = renderHomeHero(day, effectiveSport, { isDone, paused });
  const heroIsMeal = !effectiveSport && !hasCourses && hasDinner;

  // Build concise Programme card — ONLY events of THIS day (never mix days!)
  const programmeRows = [];

  if (hasClasses) {
    const classTimeline = buildTimeline(
      { date: day.date, cours: day.cours },
      { isRealToday: isActuallyToday, nowMinutes: getNowMinutes() }
    );
    for (const item of classTimeline) {
      programmeRows.push(`
        <div class="line-row ${item.status === 'past' ? 'is-past' : ''}">
          <div class="line-time tabular">
            <span class="line-time-start">${escapeHtml(formatHourFr(item.debut))}</span>
            ${item.fin ? `<span class="line-time-end">${escapeHtml(formatHourFr(item.fin))}</span>` : ''}
          </div>
          <div>
            <div class="line-title">${escapeHtml(item.titre)}</div>
            ${item.sub ? `<div class="line-sub">${escapeHtml(item.sub)}</div>` : ''}
          </div>
          <span></span>
        </div>
      `);
    }
  }

  const programmeCard =
    programmeRows.length > 0
      ? `
        <section aria-labelledby="heading-programme">
          <h2 id="heading-programme" class="section-heading">Programme</h2>
          <div class="card">
            <div class="line-list">${programmeRows.join('')}</div>
          </div>
        </section>
      `
      : '';

  // Dinner summary card ONLY when Hero is Workout or Courses (never duplicate!)
  const dinnerCard = !heroIsMeal && hasDinner ? renderHomeMealCard(day) : '';

  // Discreet single-line energy estimate (ONLY when dinner or workout exists, never duplicated if meal hero already shows it)
  const energyParts = [];
  if (hasDinner && !heroIsMeal && Number(day.repas.calories) > 0) {
    energyParts.push(
      `Dîner ~${day.repas.calories} kcal${Number(day.repas.proteines) > 0 ? ` · ~${day.repas.proteines} g protéines` : ''}`
    );
  }
  if (effectiveSport && effectiveSport.caloriesEstimees > 0) {
    energyParts.push(`Séance ~${effectiveSport.caloriesEstimees} kcal`);
  }
  const energyStrip =
    energyParts.length > 0
      ? `<div class="energy-strip tabular"><span>${escapeHtml(energyParts.join(' · '))}</span><span class="energy-strip-note">(estimations)</span></div>`
      : '';

  return `
    ${topHtml}
    <div class="section-stack">
      ${heroHtml}
      ${programmeCard}
      ${dinnerCard}
      ${energyStrip}
    </div>
  `;
}

/* ==========================================================================
   TAB 2: SPORT — Date first + synced selector + sub-views "Mes séances" & "Exercices (120)"
   Never mixes days: if the selected day has no workout, show ONLY that day's rest state.
   ========================================================================== */
function renderSportTab() {
  const activeDate = getActiveDisplayDate();
  const sportDebut = getSportStartDate();
  const selectedDay = getDayByDate(appState.planning, activeDate);
  const selectedDaySport = getEffectiveSport(selectedDay, sportDebut, appState.catalog.map);

  appState.activeWorkoutDay = selectedDaySport ? selectedDay : null;
  appState.activeWorkoutSport = selectedDaySport;

  const strengthCount = appState.catalog.strengthList.length;

  const subToggle = `
    <div class="segmented segmented--full" role="group" aria-label="Sous-sections Sport">
      <button
        type="button"
        class="segmented-btn"
        data-sport-sub="session"
        aria-pressed="${appState.sportSub === 'session' ? 'true' : 'false'}"
      >
        Mes séances
      </button>
      <button
        type="button"
        class="segmented-btn"
        data-sport-sub="library"
        aria-pressed="${appState.sportSub === 'library' ? 'true' : 'false'}"
      >
        <span>Exercices</span>
        <span class="count-tag tabular">${strengthCount}</span>
      </button>
    </div>
  `;

  let bodyHtml = '';
  if (appState.sportSub === 'library') {
    bodyHtml = renderLibraryView(appState.catalog, appState.libFilters, getFavoriteExercises());
  } else {
    const weekDays = isFirstWeekMode(appState.planning, getRealToday())
      ? getLaunchWeekDays(appState.planning)
      : [];
    const historyHtml = renderDiscreetHistorySection({ firstWorkoutLabel: 'jeudi 7 janvier' });
    bodyHtml = renderSportSessionSubView(selectedDay, selectedDaySport, {
      isDone: selectedDay ? isWorkoutDoneOnDate(selectedDay.date) : false,
      paused: selectedDay ? getPausedWorkout(selectedDay.date) : null,
      weekDays,
      strengthCount,
      historyHtml,
    });
  }

  return `
    ${renderTopDateAndSelector(activeDate)}
    <div class="section-stack">
      ${subToggle}
      ${bodyHtml}
    </div>
  `;
}

/* ==========================================================================
   TAB 3: REPAS — Date first + synced selector + Dinner + contextual Courses ONLY on grocery days
   ========================================================================== */
function renderFoodTab() {
  const activeDate = getActiveDisplayDate();
  const day = getDayByDate(appState.planning, activeDate);
  const topHtml = renderTopDateAndSelector(activeDate);

  const hasMeal = Boolean(day?.repas?.nom);
  const hasCourses = dayHasCourses(day);

  if (!hasMeal && !hasCourses) {
    return `
      ${topHtml}
      <div class="card--calm">
        <p class="card-lead" style="margin-top:0;color:var(--ink);font-weight:600">
          Pas de repas à préparer ce soir.
        </p>
      </div>
    `;
  }

  const mealHtml = hasMeal ? renderRepasDetail(day) : '';
  const coursesHtml = hasCourses
    ? renderGroceriesSection(day, getGroceryChecks(day.date), {
        confirmReset: appState.confirmGroceryResetDate === day.date,
      })
    : '';

  return `
    ${topHtml}
    <div class="section-stack">
      ${mealHtml}
      ${coursesHtml}
    </div>
  `;
}

function renderApp() {
  pauseAllVideos(viewRoot);
  renderNavigation();
  renderStatusBar();

  if (appState.tab === 'home') {
    viewRoot.innerHTML = renderHomeTab();
  } else if (appState.tab === 'sport') {
    viewRoot.innerHTML = renderSportTab();
  } else {
    viewRoot.innerHTML = renderFoodTab();
  }

  syncUrlHash();
}

function updateLibraryResultsInPlace() {
  const region = document.getElementById('lib-results-region');
  if (!region) {
    renderApp();
    return;
  }
  region.innerHTML = renderLibraryResultsHtml(
    appState.catalog,
    appState.libFilters,
    getFavoriteExercises()
  );
}

/* Exercise Detail Modal (works both from Médiathèque/Sport and from inside active workout!) */
function openExerciseModal(exercise, { fromWorkout = false } = {}) {
  if (!exercise) return;
  const favs = getFavoriteExercises();
  modalOverlay.innerHTML = renderExerciseDetailModal(exercise, {
    isFavorite: favs.has(exercise.id),
    allowReplaceInWorkout: false,
  });
  modalOverlay.dataset.openedFromWorkout = fromWorkout ? '1' : '';
  modalOverlay.hidden = false;
  document.body.classList.add('no-scroll');

  const modalVid = modalOverlay.querySelector('video');
  if (modalVid) playVideoSafely(modalVid);
}

function maybeOpenMonthlyRecap() {
  if (appState.recapChecked || !modalOverlay.hidden || !workoutOverlay.hidden) {
    return;
  }
  appState.recapChecked = true;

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
  pauseAllVideos(modalOverlay);
  modalOverlay.hidden = true;
  modalOverlay.innerHTML = '';
  if (!workoutPlayer.isOpen()) {
    document.body.classList.remove('no-scroll');
  }
}

const workoutPlayer = createWorkoutPlayer(workoutOverlay, {
  getCatalog: () => appState.catalog,
  onInspectExercise: (ex) => openExerciseModal(ex, { fromWorkout: true }),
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

async function loadData() {
  const result = await fetchAppData();
  appState.planning = result.planning;
  appState.catalog = result.catalog;
  appState.error = result.error;

  if (appState.planning) {
    const candidate = appState.selectedDate || appState.initialQueryDate;
    if (candidate && getDayByDate(appState.planning, candidate)) {
      appState.selectedDate = candidate;
    } else {
      appState.selectedDate = getBaseTodayDate();
    }
  }

  renderApp();
  maybeOpenMonthlyRecap();
}

/* Global Event Delegation */
document.addEventListener('click', (event) => {
  const vidCtrl = event.target.closest('[data-video-action]');
  if (vidCtrl && !workoutOverlay.contains(vidCtrl)) {
    handleVideoControlClick(vidCtrl);
    return;
  }

  const ytBtn = event.target.closest('[data-load-youtube]');
  if (ytBtn && !workoutOverlay.contains(ytBtn)) {
    mountYouTubeEmbed(ytBtn);
    return;
  }

  const navBtn = event.target.closest('[data-nav]');
  if (navBtn) {
    appState.tab = navBtn.dataset.nav;
    appState.confirmGroceryResetDate = null;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const weekBtn = event.target.closest('[data-select-week-day]');
  if (weekBtn) {
    appState.selectedDate = weekBtn.dataset.selectWeekDay;
    appState.confirmGroceryResetDate = null;
    if (appState.tab === 'sport') appState.sportSub = 'session';
    renderApp();
    return;
  }

  const openWorkoutDayBtn = event.target.closest('[data-open-workout-day]');
  if (openWorkoutDayBtn) {
    appState.selectedDate = openWorkoutDayBtn.dataset.openWorkoutDay;
    appState.tab = 'sport';
    appState.sportSub = 'session';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const offsetBtn = event.target.closest('[data-day-offset]');
  if (offsetBtn) {
    appState.dayOffset = Number(offsetBtn.dataset.dayOffset) === 1 ? 1 : 0;
    appState.confirmGroceryResetDate = null;
    renderApp();
    return;
  }

  if (event.target.closest('[data-return-today]')) {
    appState.selectedDate = getBaseTodayDate();
    appState.dayOffset = 0;
    appState.confirmGroceryResetDate = null;
    renderApp();
    return;
  }

  const sportSubBtn = event.target.closest('[data-sport-sub]');
  if (sportSubBtn) {
    appState.tab = 'sport';
    appState.sportSub = sportSubBtn.dataset.sportSub;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (event.target.closest('[data-open-food-recipe]')) {
    appState.tab = 'food';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (event.target.closest('[data-open-food-courses]')) {
    appState.tab = 'food';
    renderApp();
    const target = document.getElementById('section-courses');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  /* Feedback Rating & Send to Muse (works in Repas, Sport, AND Workout Completion Overlay!) */
  const feedbackRateBtn = event.target.closest('[data-feedback-rate]');
  if (feedbackRateBtn) {
    const type = feedbackRateBtn.dataset.feedbackType;
    const date = feedbackRateBtn.dataset.feedbackDate;
    const titre = feedbackRateBtn.dataset.feedbackTitre;
    const note = feedbackRateBtn.dataset.feedbackRate;
    const box = feedbackRateBtn.closest('[data-feedback-box]');
    const input = box?.querySelector('[data-feedback-comment]');
    saveFeedback({
      type,
      date,
      titre,
      note,
      commentaire: input ? input.value : undefined,
    });
    if (box) {
      box.outerHTML = renderFeedbackBlock({ type, date, titre });
    }
    return;
  }

  const sendOneBtn = event.target.closest('[data-feedback-send-one]');
  if (sendOneBtn) {
    const key = sendOneBtn.dataset.feedbackSendOne;
    const all = getAllFeedbacks();
    const entry = all[key];
    const box = sendOneBtn.closest('[data-feedback-box]');
    if (entry) {
      sendFeedbacksToMuse([entry]).then((res) => {
        if (res.ok) {
          showToast(
            res.method === 'share'
              ? 'Envoyé à Muse'
              : 'Copié, colle-le dans ta conversation avec Muse'
          );
          if (box && box.isConnected) {
            box.outerHTML = renderFeedbackBlock({
              type: entry.type,
              date: entry.date,
              titre: entry.titre,
            });
          }
        } else if (!res.cancelled) {
          showToast('Impossible de copier automatiquement');
        }
      });
    }
    return;
  }

  const sendAllBtn = event.target.closest('[data-feedback-send-all]');
  if (sendAllBtn) {
    const unsent = getUnsentFeedbacks();
    const box = sendAllBtn.closest('[data-feedback-box]');
    const firstBoxAttr = box?.dataset.feedbackBox || '';
    const [bType, bDate] = firstBoxAttr.split(':');
    const bInput = box?.querySelector('[data-feedback-comment]');
    const bTitre = bInput?.dataset.feedbackTitre || '';
    if (unsent.length > 0) {
      sendFeedbacksToMuse(unsent).then((res) => {
        if (res.ok) {
          showToast(
            res.method === 'share'
              ? 'Envoyé à Muse'
              : 'Copié, colle-le dans ta conversation avec Muse'
          );
          if (box && box.isConnected && bType && bDate) {
            box.outerHTML = renderFeedbackBlock({ type: bType, date: bDate, titre: bTitre });
          }
        } else if (!res.cancelled) {
          showToast('Impossible de copier automatiquement');
        }
      });
    }
    return;
  }

  /* Library Filters & Favorites */
  const libFilterBtn = event.target.closest('[data-lib-filter]');
  if (libFilterBtn) {
    const key = libFilterBtn.dataset.libFilter;
    appState.libFilters[key] = libFilterBtn.dataset.libValue;
    renderApp();
    return;
  }

  if (event.target.closest('[data-lib-toggle-favs]')) {
    appState.libFilters.onlyFavorites = !appState.libFilters.onlyFavorites;
    renderApp();
    return;
  }

  if (event.target.closest('[data-lib-clear-search]')) {
    appState.libFilters.query = '';
    renderApp();
    document.getElementById('lib-search-input')?.focus();
    return;
  }

  if (event.target.closest('[data-lib-reset]')) {
    appState.libFilters = {
      query: '',
      group: 'Tous',
      equipment: 'Tous',
      level: 'Tous',
      moveType: 'Tous',
      onlyFavorites: false,
    };
    renderApp();
    return;
  }

  const favCardBtn = event.target.closest('[data-toggle-fav]');
  if (favCardBtn) {
    const exId = favCardBtn.dataset.toggleFav;
    const favs = toggleFavoriteExercise(exId);
    const isFav = favs.has(exId);
    if (appState.libFilters.onlyFavorites) {
      renderApp();
    } else {
      favCardBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      const inner = favCardBtn.querySelector('.fav-btn-inner');
      if (inner) inner.innerHTML = isFav ? ICONS.starFilled : ICONS.star;
      const favCountEl = document.querySelector('[data-lib-toggle-favs] .filter-chip-count');
      if (favCountEl) favCountEl.textContent = String(favs.size);
    }
    return;
  }

  const modalFavBtn = event.target.closest('[data-modal-toggle-fav]');
  if (modalFavBtn) {
    const exId = modalFavBtn.dataset.modalToggleFav;
    const favs = toggleFavoriteExercise(exId);
    const isFav = favs.has(exId);
    modalFavBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
    modalFavBtn.innerHTML = `${isFav ? ICONS.starFilled : ICONS.star}<span>${isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}</span>`;
    if (appState.tab === 'sport' && appState.sportSub === 'library') {
      updateLibraryResultsInPlace();
      const favCountEl = document.querySelector('[data-lib-toggle-favs] .filter-chip-count');
      if (favCountEl) favCountEl.textContent = String(favs.size);
    }
    return;
  }

  /* Two-step Grocery Reset Confirmation */
  const resetAskBtn = event.target.closest('[data-grocery-reset-ask]');
  if (resetAskBtn) {
    appState.confirmGroceryResetDate = resetAskBtn.dataset.groceryResetAsk;
    renderApp();
    return;
  }

  if (event.target.closest('[data-grocery-reset-cancel]')) {
    appState.confirmGroceryResetDate = null;
    renderApp();
    return;
  }

  const resetConfirmBtn = event.target.closest('[data-grocery-reset-confirm]');
  if (resetConfirmBtn) {
    clearGroceryChecks(resetConfirmBtn.dataset.groceryResetConfirm);
    appState.confirmGroceryResetDate = null;
    renderApp();
    showToast('Liste réinitialisée');
    return;
  }

  /* Workout Launch / Resume / Discard */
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

/* Save optional feedback comment live without losing focus (works in #view-root & #workout-overlay) */
document.addEventListener('input', (event) => {
  const commentEl = event.target.closest?.('[data-feedback-comment]');
  if (!commentEl) return;
  saveFeedback({
    type: commentEl.dataset.feedbackType,
    date: commentEl.dataset.feedbackDate,
    titre: commentEl.dataset.feedbackTitre,
    commentaire: commentEl.value,
  });
});

/* Instant Search without losing input focus on mobile */
viewRoot.addEventListener('input', (event) => {
  if (event.target?.id === 'lib-search-input') {
    appState.libFilters.query = event.target.value;
    updateLibraryResultsInPlace();
    const box = event.target.closest('.search-box');
    const existingClear = box?.querySelector('[data-lib-clear-search]');
    if (event.target.value && !existingClear && box) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-clear';
      btn.dataset.libClearSearch = '';
      btn.setAttribute('aria-label', 'Effacer la recherche');
      btn.innerHTML = ICONS.close;
      box.appendChild(btn);
    } else if (!event.target.value && existingClear) {
      existingClear.remove();
    }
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

window.addEventListener('hashchange', () => {
  if (!appState.planning) return;
  const parsed = parseAppHash(window.location.hash);
  if (parsed.tab) appState.tab = parsed.tab;
  if (parsed.sportSub) appState.sportSub = parsed.sportSub;
  if (parsed.date && getDayByDate(appState.planning, parsed.date)) {
    appState.selectedDate = parsed.date;
  }
  renderApp();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modalOverlay.hidden) {
    const recapBtn = modalOverlay.querySelector('[data-close-recap]');
    closeModal(recapBtn ? recapBtn.dataset.closeRecap : null);
  }
});

window.addEventListener('online', () => {
  appState.offline = false;
  renderStatusBar();
  loadData();
});

window.addEventListener('offline', () => {
  appState.offline = true;
  renderStatusBar();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !workoutPlayer.isOpen()) {
    pauseAllVideos(document);
  }
});

setInterval(() => {
  if (appState.tab === 'home' && workoutOverlay.hidden && modalOverlay.hidden) {
    renderApp();
  }
}, 60_000);

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

loadData();
