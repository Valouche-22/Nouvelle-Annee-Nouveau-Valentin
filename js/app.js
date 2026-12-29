import {
  buildTimeline,
  computeGroceryTotals,
  dayHasCourses,
  DEFAULT_SPORT_START,
  fetchAppData,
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
  formatHourFr,
  formatPrice,
  getNowMinutes,
  parseISODate,
  toLocalISODate,
} from './date.js';
import { renderGroceriesSection, updateGroceriesSummaryUI } from './groceries.js';
import { renderDiscreetHistorySection } from './history.js';
import { renderHomeMealCard, renderRepasDetail } from './meal.js';
import {
  observeAutoplayVideos,
  pauseAllVideos,
  playVideoSafely,
  renderPortraitVideo,
  toggleManagedVideo,
} from './media.js';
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
  setGroceryCheck,
} from './store.js';
import { escapeHtml, ICONS } from './ui.js';
import {
  createWorkoutPlayer,
  formatExerciseSpec,
  renderSportSessionBlock,
} from './workout.js';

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

const appState = {
  tab: 'home', // Strictly 3 tabs: 'home' | 'sport' | 'food'
  dayOffset: 0, // 0 = today, 1 = tomorrow (automatically active after 10 Jan)
  planning: null,
  catalog: { map: new Map(), list: [] },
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

  desktopNav.innerHTML = tabs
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
          ${t.icon}
          <span>${t.label}</span>
        </button>
      `
    )
    .join('');
}

function renderDaySelector(selectedIso) {
  const realToday = getRealToday();

  if (isFirstWeekMode(appState.planning, realToday)) {
    const days = getLaunchWeekDays(appState.planning);
    if (days.length === 0) return '';

    return `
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

function renderClassesCard(day, { isRealToday = false } = {}) {
  if (!Array.isArray(day?.cours) || day.cours.length === 0) return '';

  const timeline = buildTimeline(
    { date: day.date, cours: day.cours },
    { isRealToday, nowMinutes: getNowMinutes() }
  );

  const rows = timeline
    .map((item) => {
      const cls =
        item.status === 'current'
          ? 'is-current'
          : item.status === 'next'
            ? 'is-next'
            : item.status === 'past'
              ? 'is-past'
              : '';
      return `
        <li class="class-row ${cls}">
          <div class="class-time tabular">
            <span class="class-time-start">${escapeHtml(formatHourFr(item.debut))}</span>
            ${item.fin ? `<span class="class-time-end">${escapeHtml(formatHourFr(item.fin))}</span>` : ''}
          </div>
          <div>
            <div class="class-title">${escapeHtml(item.titre)}</div>
            ${item.sub ? `<div class="class-sub">${escapeHtml(item.sub)}</div>` : ''}
          </div>
        </li>
      `;
    })
    .join('');

  return `
    <section class="card" aria-labelledby="heading-classes">
      <h2 id="heading-classes" class="section-heading">Cours</h2>
      <ul class="class-list">${rows}</ul>
    </section>
  `;
}

/**
 * Builds the primary Deep Green Hero card on Accueil.
 * Priority: Workout day -> Grocery day -> Next/first class spotlight.
 */
function renderHomeHero(day, effectiveSport, { isDone = false, paused = null, isRealToday = false } = {}) {
  // 1. Workout Day Hero (e.g. Thursday Jan 7)
  if (effectiveSport) {
    const leadEx = effectiveSport.exercices[0] || effectiveSport.sequence[0];
    const exRows = effectiveSport.exercices
      .map(
        (ex) => `
          <div class="hero-ex-row">
            <span class="hero-ex-name">${escapeHtml(ex.nom)}</span>
            <span class="hero-ex-spec tabular">${escapeHtml(formatExerciseSpec(ex))}</span>
          </div>
        `
      )
      .join('');

    const ctaHtml =
      paused && paused.date === day.date && paused.titre === effectiveSport.titre
        ? `
          <button type="button" class="btn btn--coral btn--full" data-resume-workout="${escapeHtml(day.date)}">
            Reprendre la séance →
          </button>
        `
        : `
          <button type="button" class="btn btn--coral btn--full" data-launch-workout="${escapeHtml(day.date)}">
            ${isDone ? 'Refaire la séance →' : 'Commencer la séance →'}
          </button>
        `;

    return `
      <section class="hero-card" aria-labelledby="hero-title">
        <div class="hero-top">
          <span class="pill pill--yellow">Séance du jour</span>
          ${isDone ? '<span class="pill pill--vivid">Terminée</span>' : `<span class="pill pill--on-dark tabular">${effectiveSport.dureeEstimee} min</span>`}
        </div>

        <div class="hero-main">
          <div>
            ${effectiveSport.debut ? `<div class="hero-big-time display-num">${escapeHtml(formatHourFr(effectiveSport.debut))}</div>` : ''}
            <h2 id="hero-title" class="hero-heading">${escapeHtml(effectiveSport.titre)}</h2>
            <div class="hero-meta">${escapeHtml(effectiveSport.groupes.join(' · '))}</div>
          </div>

          ${
            leadEx?.video
              ? `
                <div class="hero-video-thumb" aria-hidden="true">
                  <video
                    src="${escapeHtml(leadEx.video)}"
                    poster="${escapeHtml(leadEx.poster || '')}"
                    autoplay muted loop playsinline preload="auto" data-managed-video
                  ></video>
                </div>
              `
              : ''
          }
        </div>

        <div class="hero-ex-list">${exRows}</div>

        <div class="hero-actions">
          ${ctaHtml}
          <button type="button" class="btn btn--on-dark btn--full" data-nav="sport">
            Voir les vidéos →
          </button>
        </div>
      </section>
    `;
  }

  // 2. Grocery Day Hero (e.g. Monday Jan 4 — contextual ONLY on grocery days!)
  if (dayHasCourses(day)) {
    const checkedMap = getGroceryChecks(day.date);
    const stats = computeGroceryTotals(day.courses, checkedMap);
    const store = day.courses.magasin || 'Super U Arradon';

    return `
      <section class="hero-card" aria-labelledby="hero-title">
        <div class="hero-top">
          <span class="pill pill--yellow">Courses · ${escapeHtml(store)}</span>
          <span class="pill pill--on-dark tabular">${stats.totalArticles} articles</span>
        </div>

        <div class="hero-figures">
          ${
            day.courses.debut
              ? `
                <div>
                  <div class="hero-big-time display-num">${escapeHtml(formatHourFr(day.courses.debut))}</div>
                  <div class="hero-figure-sub">Créneau prévu</div>
                </div>
              `
              : ''
          }
          <div>
            <div class="hero-big-yellow display-num">${escapeHtml(formatPrice(stats.totalEstime))}</div>
            <div class="hero-figure-sub">40–${escapeHtml(String(stats.budgetMax))} € · 1 grand sac</div>
          </div>
        </div>

        <h2 id="hero-title" class="sr-only">Courses du jour</h2>

        ${
          stats.articlesCoches > 0
            ? `
              <div class="hero-progress">
                <div class="hero-progress-bar" aria-hidden="true">
                  <div class="hero-progress-fill" style="width:${stats.progressPct}%"></div>
                </div>
                <div class="hero-progress-label tabular">${stats.articlesCoches} / ${stats.totalArticles} dans le panier (${escapeHtml(formatPrice(stats.panierEstime))})</div>
              </div>
            `
            : ''
        }

        <div class="hero-actions">
          <button type="button" class="btn btn--coral btn--full" data-open-food-courses>
            Ouvrir la liste de courses →
          </button>
        </div>
      </section>
    `;
  }

  // 3. Standard Class Day Hero (Tue 5, Wed 6, Fri 8)
  if (Array.isArray(day.cours) && day.cours.length > 0) {
    const timeline = buildTimeline(
      { date: day.date, cours: day.cours },
      { isRealToday, nowMinutes: getNowMinutes() }
    );
    const spotlight =
      timeline.find((t) => t.status === 'current' || t.status === 'next') || timeline[0];
    const badgeLabel =
      spotlight.status === 'current'
        ? 'En cours'
        : spotlight.status === 'next'
          ? 'À suivre'
          : day.cours.length > 1
            ? `${day.cours.length} cours`
            : 'Cours';

    return `
      <section class="hero-card" aria-labelledby="hero-title">
        <div class="hero-top">
          <span class="pill pill--yellow">${escapeHtml(badgeLabel)}</span>
          ${spotlight.fin ? `<span class="pill pill--on-dark tabular">Fin ${escapeHtml(formatHourFr(spotlight.fin))}</span>` : ''}
        </div>

        <div class="hero-big-time display-num">${escapeHtml(formatHourFr(spotlight.debut))}</div>
        <h2 id="hero-title" class="hero-heading">${escapeHtml(spotlight.titre)}</h2>
        ${spotlight.sub ? `<div class="hero-meta">${escapeHtml(spotlight.sub)}</div>` : ''}
      </section>
    `;
  }

  return '';
}

function renderMissingDay(targetDate) {
  return `
    <div class="card--calm">
      <h1 class="day-title">${escapeHtml(formatDayTitle(targetDate))}</h1>
      <p class="card-lead">Planning pas encore disponible pour cette journée.</p>
    </div>
  `;
}

/* ==========================================================================
   TAB 1: ACCUEIL
   ========================================================================== */
function renderHomeTab() {
  if (appState.error) {
    return `<div class="card--calm"><h1 class="card-title">Planning indisponible</h1><p class="card-lead">${escapeHtml(appState.error)}</p></div>`;
  }

  const realToday = getRealToday();
  const targetDate = getActiveDisplayDate();
  const { debut } = getLaunchBounds(appState.planning);
  const firstWeek = isFirstWeekMode(appState.planning, realToday);
  const daySelectorHtml = renderDaySelector(targetDate);
  const day = getDayByDate(appState.planning, targetDate);

  if (!day) {
    return `${daySelectorHtml}${renderMissingDay(targetDate)}`;
  }

  const sportDebut = getSportStartDate();
  const effectiveSport = getEffectiveSport(day, sportDebut, appState.catalog.map);
  appState.activeWorkoutDay = day;
  appState.activeWorkoutSport = effectiveSport;

  const isDone = isWorkoutDoneOnDate(day.date);
  const paused = getPausedWorkout(day.date);
  const isActuallyToday = day.date === realToday;

  const showReturnToday =
    firstWeek &&
    realToday >= debut &&
    day.date !== realToday &&
    Boolean(getDayByDate(appState.planning, realToday));

  const placePillClass = day.lieu === 'Pordic' ? 'pill--yellow' : 'pill--mint';
  const contextPill =
    realToday < debut && day.date === debut
      ? '<span class="pill pill--yellow">Début 4 janv.</span>'
      : isActuallyToday
        ? '<span class="pill pill--yellow">Aujourd’hui</span>'
        : day.date === addDays(realToday, 1)
          ? '<span class="pill pill--mint">Demain</span>'
          : '';

  const headerHtml = `
    <header class="day-header">
      <div class="day-header-badges">
        <div class="badge-group">
          ${day.lieu ? `<span class="pill ${placePillClass}">${escapeHtml(day.lieu)}</span>` : ''}
          ${contextPill}
        </div>
        ${showReturnToday ? '<button type="button" class="link-return" data-return-today>Aujourd’hui</button>' : ''}
      </div>
      <h1 class="day-title">${escapeHtml(formatDayTitle(day.date))}</h1>
    </header>
  `;

  // Parents weekend (Pordic): clean, calm, zero empty cards, zero guilt
  if (
    day.typeJour === 'chez-parents' &&
    !effectiveSport &&
    !day.repas &&
    (!day.cours || day.cours.length === 0)
  ) {
    return `
      ${daySelectorHtml}
      ${headerHtml}
      <div class="home-grid home-grid--single">
        <section class="card--calm">
          <h2 class="card-title">${escapeHtml(day.noteJour || 'Week-end à Pordic')}</h2>
          <p class="card-lead">Rien à prévoir.</p>
        </section>
      </div>
    `;
  }

  const heroHtml = renderHomeHero(day, effectiveSport, {
    isDone,
    paused,
    isRealToday: isActuallyToday,
  });

  // Only show full Cours card if there are courses AND (either hero is Sport/Courses, or there are 2+ classes)
  const showClassesCard =
    Array.isArray(day.cours) &&
    day.cours.length > 0 &&
    (Boolean(effectiveSport) || dayHasCourses(day) || day.cours.length > 1);
  const classesHtml = showClassesCard
    ? renderClassesCard(day, { isRealToday: isActuallyToday })
    : '';

  const mealHtml = renderHomeMealCard(day);

  const returnHtml =
    day.typeJour === 'retour-parents' && day.noteJour
      ? `<div class="return-strip"><span>${escapeHtml(day.noteJour)}</span><span class="pill pill--yellow">Pordic</span></div>`
      : '';

  const secondaryBlocks = [classesHtml, mealHtml, returnHtml].filter(Boolean).join('');
  const hasTwoCols = Boolean(secondaryBlocks);

  return `
    ${daySelectorHtml}
    ${headerHtml}
    <div class="home-grid ${hasTwoCols ? '' : 'home-grid--single'}">
      <div class="home-slot-hero">
        ${heroHtml}
      </div>
      ${hasTwoCols ? `<div class="home-slot-secondary">${secondaryBlocks}</div>` : ''}
    </div>
  `;
}

/* ==========================================================================
   TAB 2: SPORT (Zero repeated date/place — portrait autoplay videos + library + history)
   ========================================================================== */
function renderSportTab() {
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

  const sessionHtml = renderSportSessionBlock(targetDay, targetSport, {
    isDone: targetDay ? isWorkoutDoneOnDate(targetDay.date) : false,
    paused: targetDay ? getPausedWorkout(targetDay.date) : null,
    isUpcoming,
  });

  const mainLibrary = appState.catalog.list.filter(
    (ex) => ex.categorie !== 'echauffement' && ex.categorie !== 'retour'
  );
  const groups = ['Tous', ...new Set(mainLibrary.map((e) => e.groupe).filter(Boolean))];
  const filtered =
    appState.selectedLibGroup === 'Tous'
      ? mainLibrary
      : mainLibrary.filter((e) => e.groupe === appState.selectedLibGroup);

  const libraryHtml = `
    <section aria-labelledby="heading-lib">
      <h2 id="heading-lib" class="section-heading">Bibliothèque</h2>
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

      <div class="lib-grid">
        ${filtered
          .map(
            (ex) => `
              <button
                type="button"
                class="lib-card"
                data-preview-lib-exercise="${escapeHtml(ex.id)}"
              >
                ${renderPortraitVideo(ex, { interactive: false })}
                <div class="lib-card-body">
                  <div class="lib-card-group">${escapeHtml(ex.groupe)}</div>
                  <div class="lib-card-name">${escapeHtml(ex.nom)}</div>
                  <div class="lib-card-fmt tabular">${escapeHtml(ex.formatHabituel || '')}</div>
                </div>
              </button>
            `
          )
          .join('')}
      </div>
    </section>
  `;

  const historyHtml = renderDiscreetHistorySection({
    firstWorkoutLabel: 'jeudi 7 janvier',
  });

  return `
    <div class="section-stack">
      ${sessionHtml}
      ${libraryHtml}
      ${historyHtml}
    </div>
  `;
}

/* ==========================================================================
   TAB 3: REPAS (Dinner + contextual Courses ONLY on grocery days)
   ========================================================================== */
function renderFoodTab() {
  const activeDate = getActiveDisplayDate();
  const day = getDayByDate(appState.planning, activeDate);
  const hasMeal = Boolean(day?.repas?.nom);
  const hasCourses = dayHasCourses(day);

  // Strictly contextual: ZERO courses block on non-grocery days!
  if (!hasMeal && !hasCourses) {
    return `
      <div class="food-grid food-grid--single">
        <section class="card--calm">
          <h1 class="card-title">${escapeHtml(day?.noteJour || 'Rien à préparer')}</h1>
          <p class="card-lead">Aucun dîner prévu pour cette journée.</p>
        </section>
      </div>
    `;
  }

  const mealHtml = hasMeal ? renderRepasDetail(day) : '';
  const coursesHtml = hasCourses
    ? renderGroceriesSection(day, getGroceryChecks(day.date))
    : '';

  const gridClass = hasMeal && hasCourses ? 'food-grid food-grid--split' : 'food-grid food-grid--single';

  return `
    <div class="${gridClass}">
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

  observeAutoplayVideos(viewRoot);
}

/* Exercise Detail Modal (Portrait autoplay video + concise form points, zero credits) */
function openExerciseModal(exercise) {
  if (!exercise) return;
  pauseAllVideos(viewRoot);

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
      : `<p class="card-lead">${escapeHtml(exercise.consigne)}</p>`;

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

      <div class="modal-video-frame">
        ${renderPortraitVideo(exercise, { interactive: true, eager: true })}
      </div>

      ${pointsHtml}
      ${metaLines.length > 0 ? `<div class="variant-block">${metaLines.join('')}</div>` : ''}
    </div>
  `;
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
  document.body.classList.remove('no-scroll');
  observeAutoplayVideos(viewRoot);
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
  onClose: () => {
    observeAutoplayVideos(viewRoot);
  },
});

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
  const vidWrap = event.target.closest('[data-toggle-video]');
  if (vidWrap && !event.target.closest('button')) {
    toggleManagedVideo(vidWrap);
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
    appState.tab = 'home';
    appState.selectedDate = weekBtn.dataset.selectWeekDay;
    renderApp();
    return;
  }

  const offsetBtn = event.target.closest('[data-day-offset]');
  if (offsetBtn) {
    appState.dayOffset = Number(offsetBtn.dataset.dayOffset) === 1 ? 1 : 0;
    renderApp();
    return;
  }

  if (event.target.closest('[data-return-today]')) {
    appState.tab = 'home';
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

  if (event.target.closest('[data-open-food-courses]')) {
    appState.tab = 'food';
    renderApp();
    const target = document.getElementById('section-courses');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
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
    return;
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('[data-toggle-video]')) {
    event.preventDefault();
    toggleManagedVideo(event.target);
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
  if (document.hidden) {
    pauseAllVideos(document);
  } else if (workoutOverlay.hidden && modalOverlay.hidden) {
    observeAutoplayVideos(viewRoot);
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
