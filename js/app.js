import {
  buildTimeline,
  dayHasCourses,
  dayHasSportSlot,
  fetchAppData,
  getActiveGrocerySource,
  getDayByDate,
  getDefaultDisplayDate,
  getWeekDays,
} from './data.js';
import {
  formatDayTitle,
  formatHourFr,
  getNowMinutes,
  parseISODate,
  toLocalISODate,
} from './date.js';
import { renderMealFeedbackBlock, sendFeedbacksToMuse } from './feedback.js';
import { renderGroceriesSection, updateGroceriesSummaryUI } from './groceries.js';
import {
  renderPlanningMealCard,
  renderRecipeScreen,
  renderTodayMealHero,
} from './meal.js';
import {
  computeMonthlyRecap,
  getMonthRecapEligibility,
  renderMonthlyRecapModal,
} from './recap.js';
import {
  clearGroceryChecks,
  getAllFeedbacks,
  getGroceryChecks,
  getSeenMonthlyRecaps,
  getUnsentFeedbacks,
  markMonthlyRecapSeen,
  saveMealFeedback,
  setGroceryCheck,
} from './store.js';
import { escapeHtml, ICONS } from './ui.js';

const viewRoot = document.getElementById('view-root');
const desktopNav = document.getElementById('desktop-nav');
const mobileNav = document.getElementById('mobile-nav');
const statusBar = document.getElementById('status-bar');
const toastEl = document.getElementById('app-toast');
const modalOverlay = document.getElementById('modal-overlay');

const params = new URLSearchParams(window.location.search);
const todayOverride =
  params.get('today') && parseISODate(params.get('today')) ? params.get('today') : null;
const testRecap = params.get('recap') === '1';

function parseAppHash(hashStr) {
  const clean = (hashStr || '').replace(/^#\/?/, '').trim();
  if (!clean) return {};
  const parts = clean.split('/').filter(Boolean);
  const rawTab = parts[0];
  if (rawTab === 'aujourdhui') return { tab: 'today' };
  if (rawTab === 'planning') {
    const date = parts[1] && parseISODate(parts[1]) ? parts[1] : null;
    return { tab: 'planning', date };
  }
  if (rawTab === 'courses') return { tab: 'courses' };
  if (rawTab === 'recette') {
    const date = parts[1] && parseISODate(parts[1]) ? parts[1] : null;
    return { recipeDate: date };
  }
  return {};
}

const initialHash = parseAppHash(window.location.hash);

const appState = {
  tab: initialHash.tab || 'today',
  planningDate: initialHash.date || null,
  recipeDate: initialHash.recipeDate || null,
  recipeReturnTab: initialHash.tab || 'today',
  planning: null,
  error: null,
  offline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  confirmGroceryResetDate: null,
  todayOverride,
  testRecap,
  recapChecked: false,
};

let toastTimer = null;

function showToast(message) {
  if (!toastEl || !message) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function getRealToday() {
  return appState.todayOverride || toLocalISODate(new Date());
}

function getTodayDisplayDate() {
  return getDefaultDisplayDate(appState.planning, getRealToday());
}

function getPlanningDisplayDate() {
  if (appState.planningDate && getDayByDate(appState.planning, appState.planningDate)) {
    return appState.planningDate;
  }
  return getTodayDisplayDate();
}

function syncUrlHash() {
  let targetHash = '#aujourdhui';
  if (appState.recipeDate) {
    targetHash = `#recette/${appState.recipeDate}`;
  } else if (appState.tab === 'planning') {
    const pDate = getPlanningDisplayDate();
    targetHash = pDate ? `#planning/${pDate}` : '#planning';
  } else if (appState.tab === 'courses') {
    targetHash = '#courses';
  }
  if (window.location.hash !== targetHash) {
    try {
      history.replaceState(null, '', targetHash);
    } catch {}
  }
}

/* ==========================================================================
   Navigation (3 tabs ONLY: Aujourd'hui / Planning / Courses)
   ========================================================================== */
function renderNavigation() {
  const activeTab = appState.recipeDate ? appState.recipeReturnTab : appState.tab;
  const items = [
    { id: 'today', label: "Aujourd'hui", icon: ICONS.today },
    { id: 'planning', label: 'Planning', icon: ICONS.planning },
    { id: 'courses', label: 'Courses', icon: ICONS.courses },
  ];

  desktopNav.innerHTML = `
    <div class="desktop-nav-inner">
      ${items
        .map(
          (item) => `
            <button
              type="button"
              class="nav-pill"
              data-nav="${item.id}"
              aria-current="${activeTab === item.id ? 'page' : 'false'}"
            >
              ${item.icon}
              <span>${escapeHtml(item.label)}</span>
            </button>
          `
        )
        .join('')}
    </div>
  `;

  mobileNav.innerHTML = items
    .map(
      (item) => `
        <button
          type="button"
          class="mobile-nav-btn"
          data-nav="${item.id}"
          aria-current="${activeTab === item.id ? 'page' : 'false'}"
        >
          ${item.icon}
          <span>${escapeHtml(item.label)}</span>
        </button>
      `
    )
    .join('');
}

function renderStatusBar() {
  if (appState.offline) {
    statusBar.hidden = false;
    statusBar.innerHTML = `<div class="status-bar-inner">Mode hors ligne · données enregistrées</div>`;
  } else {
    statusBar.hidden = true;
    statusBar.innerHTML = '';
  }
}

/* ==========================================================================
   Chronological Programme Card (Strictly ONE day, sorted by hour)
   ========================================================================== */
function renderProgrammeCard(day, { isRealToday = false, excludeDinner = false } = {}) {
  const timeline = buildTimeline(day, {
    isRealToday,
    nowMinutes: getNowMinutes(),
  }).filter((item) => !(excludeDinner && item.kind === 'repas'));

  if (timeline.length === 0) return '';

  const rowsHtml = timeline
    .map((item) => {
      const timeCol = `
        <span class="line-time tabular">
          <span class="line-time-start">${item.debut ? escapeHtml(formatHourFr(item.debut)) : ''}</span>
          ${item.fin ? `<span class="line-time-end">${escapeHtml(formatHourFr(item.fin))}</span>` : ''}
        </span>
      `;

      if (item.kind === 'courses') {
        return `
          <button type="button" class="line-row ${item.status === 'past' ? 'is-past' : ''}" data-nav="courses">
            ${timeCol}
            <span>
              <span class="line-title">${escapeHtml(item.titre)}</span>
              ${item.sub ? `<span class="line-sub">${escapeHtml(item.sub)}</span>` : ''}
            </span>
            <span class="line-action">Liste →</span>
          </button>
        `;
      }

      if (item.kind === 'sport-slot') {
        return `
          <div class="line-row line-row--sport-slot ${item.status === 'past' ? 'is-past' : ''}">
            ${timeCol}
            <div>
              <div class="line-title">${escapeHtml(item.titre)}</div>
              ${item.sub ? `<div class="line-sub">${escapeHtml(item.sub)}</div>` : ''}
            </div>
            <span class="pill pill--soft">Créneau</span>
          </div>
        `;
      }

      if (item.kind === 'repas') {
        return `
          <button type="button" class="line-row ${item.status === 'past' ? 'is-past' : ''}" data-open-recipe="${escapeHtml(day.date)}">
            ${timeCol}
            <span>
              <span class="line-title">${escapeHtml(item.titre)}</span>
            </span>
            <span class="line-action">Recette →</span>
          </button>
        `;
      }

      return `
        <div class="line-row ${item.status === 'past' ? 'is-past' : ''}">
          ${timeCol}
          <div>
            <div class="line-title">${escapeHtml(item.titre)}</div>
            ${item.sub ? `<div class="line-sub">${escapeHtml(item.sub)}</div>` : ''}
          </div>
          <span></span>
        </div>
      `;
    })
    .join('');

  return `
    <section aria-labelledby="heading-programme">
      <h2 id="heading-programme" class="section-heading">Programme</h2>
      <div class="card">
        <div class="line-list">${rowsHtml}</div>
      </div>
    </section>
  `;
}

/* ==========================================================================
   TAB 1: AUJOURD'HUI — Date first, Dinner at the center, Chronological Programme
   ========================================================================== */
function renderTodayTab() {
  if (appState.error) {
    return `<div class="card--calm"><h1 class="card-title">Planning indisponible</h1><p class="card-lead">${escapeHtml(appState.error)}</p></div>`;
  }

  const realToday = getRealToday();
  const targetDate = getTodayDisplayDate();
  const day = getDayByDate(appState.planning, targetDate);

  const dateHeader = `
    <div class="top-date-block">
      <div class="top-date-row">
        <h1 class="date-heading">${escapeHtml(formatDayTitle(targetDate))}</h1>
      </div>
    </div>
  `;

  if (!day) {
    return `
      ${dateHeader}
      <div class="card--calm">
        <p class="card-title">Journée non disponible</p>
        <p class="card-lead">Aucune donnée pour ce jour.</p>
      </div>
    `;
  }

  const hasClasses = Array.isArray(day.cours) && day.cours.length > 0;
  const hasDinner = Boolean(day.repas?.nom);
  const hasCourses = dayHasCourses(day);
  const hasSportSlot = dayHasSportSlot(day);
  const isActuallyToday = day.date === realToday;

  // Sober weekend / empty day
  if (!hasClasses && !hasDinner && !hasCourses && !hasSportSlot) {
    return `
      ${dateHeader}
      <div class="card--calm">
        <p class="card-title">Repos</p>
        <p class="card-lead">Journée libre.</p>
      </div>
    `;
  }

  const mealHeroHtml = hasDinner ? renderTodayMealHero(day) : '';
  const programmeHtml = renderProgrammeCard(day, {
    isRealToday: isActuallyToday,
    excludeDinner: hasDinner,
  });
  const feedbackHtml = hasDinner
    ? renderMealFeedbackBlock({ date: day.date, titre: day.repas.nom })
    : '';

  return `
    ${dateHeader}
    <div class="section-stack">
      ${mealHeroHtml}
      ${programmeHtml}
      ${feedbackHtml}
    </div>
  `;
}

/* ==========================================================================
   TAB 2: PLANNING — Always full 7-day week, day-by-day, zero day mixing
   ========================================================================== */
function renderPlanningTab() {
  if (appState.error) {
    return `<div class="card--calm"><h1 class="card-title">Planning indisponible</h1><p class="card-lead">${escapeHtml(appState.error)}</p></div>`;
  }

  const realToday = getRealToday();
  const todayBase = getTodayDisplayDate();
  const selectedIso = getPlanningDisplayDate();
  const weekDays = getWeekDays(appState.planning, selectedIso);
  const day = getDayByDate(appState.planning, selectedIso);

  const showReturnToday = selectedIso !== todayBase && Boolean(getDayByDate(appState.planning, todayBase));

  const weekSwitcherHtml = `
    <nav class="week-switcher" aria-label="Jours de la semaine">
      ${weekDays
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
                ${d.hasSportSlot ? '<span class="week-dot week-dot--sport"></span>' : ''}
                ${d.hasCourses ? '<span class="week-dot week-dot--courses"></span>' : ''}
              </span>
            </button>
          `;
        })
        .join('')}
    </nav>
  `;

  const topHtml = `
    <div class="top-date-block">
      <div class="top-date-row">
        <h1 class="date-heading">${escapeHtml(formatDayTitle(selectedIso))}</h1>
        ${showReturnToday ? '<button type="button" class="btn-return-today" data-return-today>Aujourd’hui</button>' : ''}
      </div>
      ${weekSwitcherHtml}
    </div>
  `;

  if (!day) {
    return `
      ${topHtml}
      <div class="card--calm">
        <p class="card-title">Journée non disponible</p>
        <p class="card-lead">Aucune donnée pour ce jour.</p>
      </div>
    `;
  }

  const hasClasses = Array.isArray(day.cours) && day.cours.length > 0;
  const hasDinner = Boolean(day.repas?.nom);
  const hasCourses = dayHasCourses(day);
  const hasSportSlot = dayHasSportSlot(day);

  if (!hasClasses && !hasDinner && !hasCourses && !hasSportSlot) {
    return `
      ${topHtml}
      <div class="card--calm">
        <p class="card-title">Repos</p>
        <p class="card-lead">Journée libre.</p>
      </div>
    `;
  }

  const programmeHtml = renderProgrammeCard(day, {
    isRealToday: day.date === realToday,
    excludeDinner: hasDinner,
  });
  const mealCardHtml = hasDinner ? renderPlanningMealCard(day) : '';

  return `
    ${topHtml}
    <div class="section-stack">
      ${programmeHtml}
      ${mealCardHtml}
    </div>
  `;
}

/* ==========================================================================
   TAB 3: COURSES — Dedicated store tool, ALWAYS accessible
   ========================================================================== */
function renderCoursesTab() {
  if (appState.error) {
    return `<div class="card--calm"><h1 class="card-title">Liste indisponible</h1><p class="card-lead">${escapeHtml(appState.error)}</p></div>`;
  }

  const source = getActiveGrocerySource(appState.planning, getTodayDisplayDate());

  if (!source) {
    return `
      <div class="top-date-block">
        <div class="top-date-row">
          <h1 class="date-heading">Courses</h1>
        </div>
      </div>
      <div class="card--calm">
        <p class="card-title">Aucune liste en cours</p>
        <p class="card-lead">La prochaine liste apparaîtra ici dès qu'elle sera prête.</p>
      </div>
    `;
  }

  const pseudoDay = { date: source.date, courses: source.courses };
  const checks = getGroceryChecks(source.date);

  return `
    <div class="section-stack">
      ${renderGroceriesSection(pseudoDay, checks, {
        confirmReset: appState.confirmGroceryResetDate === source.date,
      })}
    </div>
  `;
}

/* ==========================================================================
   Render Root
   ========================================================================== */
function renderApp() {
  renderNavigation();
  renderStatusBar();

  if (appState.recipeDate) {
    const day = getDayByDate(appState.planning, appState.recipeDate);
    const backLabel = appState.recipeReturnTab === 'planning' ? 'Planning' : "Aujourd'hui";
    viewRoot.innerHTML = renderRecipeScreen(day, { backLabel });
  } else if (appState.tab === 'today') {
    viewRoot.innerHTML = renderTodayTab();
  } else if (appState.tab === 'planning') {
    viewRoot.innerHTML = renderPlanningTab();
  } else {
    viewRoot.innerHTML = renderCoursesTab();
  }

  syncUrlHash();
}

/* ==========================================================================
   End-of-Month Recap Modal (strictly month-end, once per month)
   ========================================================================== */
function maybeOpenMonthlyRecap() {
  if (appState.recapChecked || !modalOverlay.hidden) return;
  appState.recapChecked = true;

  if (appState.testRecap) {
    const recap = computeMonthlyRecap('2027-01', getAllFeedbacks());
    modalOverlay.innerHTML = renderMonthlyRecapModal(recap, { markSeen: false });
    modalOverlay.hidden = false;
    document.body.classList.add('no-scroll');
    return;
  }

  const eligible = getMonthRecapEligibility(getRealToday(), getSeenMonthlyRecaps());
  if (!eligible) return;

  const recap = computeMonthlyRecap(eligible.monthKey, getAllFeedbacks());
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

async function loadData() {
  const result = await fetchAppData();
  appState.planning = result.planning;
  appState.error = result.error;

  if (appState.planning && !appState.planningDate) {
    appState.planningDate = getTodayDisplayDate();
  }

  renderApp();
  maybeOpenMonthlyRecap();
}

/* ==========================================================================
   Global Event Delegation
   ========================================================================== */
document.addEventListener('click', (event) => {
  const navBtn = event.target.closest('[data-nav]');
  if (navBtn) {
    appState.tab = navBtn.dataset.nav;
    appState.recipeDate = null;
    appState.confirmGroceryResetDate = null;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const weekBtn = event.target.closest('[data-select-week-day]');
  if (weekBtn) {
    appState.planningDate = weekBtn.dataset.selectWeekDay;
    appState.recipeDate = null;
    renderApp();
    return;
  }

  if (event.target.closest('[data-return-today]')) {
    appState.planningDate = getTodayDisplayDate();
    appState.recipeDate = null;
    renderApp();
    return;
  }

  const openRecipeBtn = event.target.closest('[data-open-recipe]');
  if (openRecipeBtn) {
    appState.recipeReturnTab = appState.tab === 'planning' ? 'planning' : 'today';
    appState.recipeDate = openRecipeBtn.dataset.openRecipe;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (event.target.closest('[data-close-recipe]')) {
    appState.recipeDate = null;
    appState.tab = appState.recipeReturnTab || 'today';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  /* Meal Feedback Rating & Send to Muse */
  const feedbackRateBtn = event.target.closest('[data-feedback-rate]');
  if (feedbackRateBtn) {
    const date = feedbackRateBtn.dataset.feedbackDate;
    const titre = feedbackRateBtn.dataset.feedbackTitre;
    const note = feedbackRateBtn.dataset.feedbackRate;
    const box = feedbackRateBtn.closest('[data-feedback-box]');
    const input = box?.querySelector('[data-feedback-comment]');
    saveMealFeedback({
      date,
      titre,
      note,
      commentaire: input ? input.value : undefined,
    });
    if (box) {
      box.outerHTML = renderMealFeedbackBlock({ date, titre });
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
            box.outerHTML = renderMealFeedbackBlock({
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
    const bDate = box?.dataset.feedbackBox || '';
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
          if (box && box.isConnected && bDate) {
            box.outerHTML = renderMealFeedbackBlock({ date: bDate, titre: bTitre });
          }
        } else if (!res.cancelled) {
          showToast('Impossible de copier automatiquement');
        }
      });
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

  const closeRecapBtn = event.target.closest('[data-close-recap]');
  if (closeRecapBtn) {
    closeModal(closeRecapBtn.dataset.closeRecap);
    return;
  }

  if (event.target.closest('[data-close-modal]') || event.target === modalOverlay) {
    const recapBtn = modalOverlay.querySelector('[data-close-recap]');
    closeModal(recapBtn ? recapBtn.dataset.closeRecap : null);
  }
});

/* Save optional feedback comment live without losing focus */
document.addEventListener('input', (event) => {
  const commentEl = event.target.closest?.('[data-feedback-comment]');
  if (!commentEl) return;
  saveMealFeedback({
    date: commentEl.dataset.feedbackDate,
    titre: commentEl.dataset.feedbackTitre,
    commentaire: commentEl.value,
  });
});

/* Grocery checkbox toggle */
viewRoot.addEventListener('change', (event) => {
  const checkbox = event.target.closest('[data-grocery-toggle]');
  if (!checkbox) return;
  const articleId = checkbox.dataset.groceryToggle;
  const dateIso = checkbox.dataset.groceryDate;
  const nextChecks = setGroceryCheck(dateIso, articleId, checkbox.checked);

  const row = checkbox.closest('[data-grocery-row]');
  if (row) row.classList.toggle('is-checked', checkbox.checked);

  const source = getActiveGrocerySource(appState.planning, getTodayDisplayDate());
  const section = document.getElementById('section-courses');
  if (source?.courses && section) {
    updateGroceriesSummaryUI(section, source.courses, nextChecks);
  }
});

window.addEventListener('hashchange', () => {
  if (!appState.planning) return;
  const parsed = parseAppHash(window.location.hash);
  if (parsed.recipeDate) {
    appState.recipeDate = parsed.recipeDate;
  } else {
    appState.recipeDate = null;
    if (parsed.tab) appState.tab = parsed.tab;
    if (parsed.date && getDayByDate(appState.planning, parsed.date)) {
      appState.planningDate = parsed.date;
    }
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

setInterval(() => {
  if (appState.tab === 'today' && !appState.recipeDate && modalOverlay.hidden) {
    renderApp();
  }
}, 60_000);

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

loadData();
