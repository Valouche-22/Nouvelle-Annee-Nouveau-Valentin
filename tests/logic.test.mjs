import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildExerciseCatalog,
  buildTimeline,
  computeGroceryTotals,
  dayHasCourses,
  DEFAULT_SPORT_START,
  filterExercises,
  getDayByDate,
  getDefaultDisplayDate,
  getEffectiveSport,
  getLaunchWeekDays,
  getSwapAlternatives,
  isFirstWeekMode,
  isSportAllowedOnDate,
  STRENGTH_GROUPS,
} from '../js/data.js';
import {
  addDays,
  formatDayTitle,
  formatHourFr,
  formatMonthLabel,
  formatPrice,
  isLastDayOfMonth,
  parseISODate,
  toLocalISODate,
} from '../js/date.js';
import { buildFeedbackExportText, formatFeedbackLine } from '../js/feedback.js';
import { computeMonthlyRecap, getMonthRecapEligibility } from '../js/recap.js';
import {
  clearGroceryChecks,
  clearPausedWorkout,
  computeWeeklyStats,
  getFavoriteExercises,
  getFeedback,
  getGroceryChecks,
  getPausedWorkout,
  getUnsentFeedbacks,
  markFeedbacksSent,
  saveFeedback,
  savePausedWorkout,
  saveWorkoutSession,
  setGroceryCheck,
  toggleFavoriteExercise,
} from '../js/store.js';
import {
  advanceAfterRest,
  completeCurrentSet,
  computeSessionOutcome,
  createWorkoutState,
  goToPreviousStep,
  skipToNextExercise,
  swapCurrentExercise,
} from '../js/workout.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const planning = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/planning.json'), 'utf8'));
const exercisesData = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'data/exercises.json'), 'utf8')
);
const catalog = buildExerciseCatalog(exercisesData);

test('Date helpers and automatic switch-off after 10 January 2027', () => {
  assert.equal(toLocalISODate(new Date(2027, 0, 4, 23, 50)), '2027-01-04');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(parseISODate('2027-02-31'), null);
  assert.equal(formatDayTitle('2027-01-04'), 'Lundi 4 janvier');
  assert.equal(formatHourFr('18:45'), '18 h 45');
  assert.equal(formatMonthLabel('2027-01'), 'janvier 2027');
  assert.equal(isLastDayOfMonth('2027-01-31'), true);
  assert.equal(formatPrice(44.55), '44,55 €');

  // Direct landing on Monday 4 Jan before launch
  assert.equal(getDefaultDisplayDate(planning, '2026-12-29'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-04'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-12'), '2027-01-12');

  // First-week selector active through 10 Jan, off on 11 Jan or with 2-day rolling data
  assert.equal(isFirstWeekMode(planning, '2026-12-29'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-10'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-11'), false);
  assert.equal(
    isFirstWeekMode({ ...planning, jours: planning.jours.slice(0, 2) }, '2027-01-05'),
    false
  );
  assert.equal(getLaunchWeekDays(planning).length, 7);
});

test('Exercise library contains >= 100 real distinct upper-body exercises, ZERO legs, search/filters & same-group swap', () => {
  assert.ok(
    catalog.strengthList.length >= 100,
    `Expected >= 100 real strength exercises, got ${catalog.strengthList.length}`
  );
  assert.equal(catalog.strengthList.length, 120);

  // Balanced distribution across all 6 upper-body/core groups
  for (const g of STRENGTH_GROUPS) {
    assert.ok(catalog.groupCounts[g] >= 15, `Group ${g} too small: ${catalog.groupCounts[g]}`);
  }

  // Unique IDs & names, zero leg exercises, verified local assets & documented video licenses
  const ids = new Set();
  const names = new Set();
  const forbiddenLegs = ['squat', 'fente bulgare', 'mollet', 'fessier', 'quadriceps', 'ischio', 'hip thrust', 'presse à cuisses'];

  for (const ex of catalog.list) {
    assert.equal(ids.has(ex.id), false, `Duplicate id ${ex.id}`);
    assert.equal(names.has(ex.nom), false, `Duplicate nom ${ex.nom}`);
    ids.add(ex.id);
    names.add(ex.nom);

    assert.notEqual(ex.groupe.toLowerCase(), 'jambes');
    const hay = `${ex.id} ${ex.nom} ${ex.groupe} ${(ex.synonymes || []).join(' ')}`.toLowerCase();
    for (const term of forbiddenLegs) {
      assert.equal(hay.includes(term), false, `Forbidden leg term "${term}" in ${ex.id}`);
    }

    assert.ok(Array.isArray(ex.consignes) && ex.consignes.length === 3, `${ex.id} must have 3 execution points`);
    assert.ok(ex.erreurFrequente, `${ex.id} must document erreurFrequente`);

    if (ex.video) {
      assert.ok(ex.videoSource && ex.videoLicence, `${ex.id} video must document source & licence`);
      const vp = path.join(rootDir, ex.video.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(vp), `Missing video ${ex.video}`);
      assert.ok(fs.statSync(vp).size < 4 * 1024 * 1024, `Video ${ex.video} exceeds 4 MB`);
    }
    if (ex.poster) {
      const pp = path.join(rootDir, ex.poster.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(pp), `Missing poster ${ex.poster}`);
    }
    if (ex.youtubeId) {
      assert.ok(ex.videoSource && ex.videoLicence, `${ex.id} YouTube embed must document source & licence`);
    }
  }

  // Search by synonym / muscle (accent-insensitive)
  const pecsRes = filterExercises(catalog.strengthList, { query: 'pecs' });
  assert.ok(pecsRes.length >= 20, 'Searching "pecs" must match pectoraux');
  const bicepsRes = filterExercises(catalog.strengthList, { query: 'biceps' });
  assert.ok(bicepsRes.some((e) => e.nom.toLowerCase().includes('curl')), 'Searching "biceps" must find curls');
  const studioRes = filterExercises(catalog.strengthList, { equipment: 'Studio' });
  assert.ok(studioRes.length >= 60, 'Studio filter must return plentiful studio exercises');

  // Favorites filter & persistence
  const favs = toggleFavoriteExercise('pompes');
  assert.equal(favs.has('pompes'), true);
  assert.equal(filterExercises(catalog.strengthList, { onlyFavorites: true, favoritesSet: getFavoriteExercises() }).length, 1);
  toggleFavoriteExercise('pompes');

  // Same-group swap works cleanly with plentiful alternatives!
  const pompes = catalog.map.get('pompes');
  const alts = getSwapAlternatives(pompes, catalog.strengthList, ['pompes']);
  assert.equal(alts.length, 23, 'Pompes should have 23 distinct Pectoraux replacements');
  assert.equal(alts.every((a) => a.groupe === 'Pectoraux'), true, 'Every replacement must share primary muscle group');
});

test('Week 1 schedule, contextual groceries with brands, bijective meals, and ZERO forbidden mentions/gradients/green fills', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  const day5 = getDayByDate(planning, '2027-01-05');
  const day6 = getDayByDate(planning, '2027-01-06');
  const day7 = getDayByDate(planning, '2027-01-07');
  const day8 = getDayByDate(planning, '2027-01-08');
  const day9 = getDayByDate(planning, '2027-01-09');
  const day10 = getDayByDate(planning, '2027-01-10');

  assert.equal(day4.cours.length, 1);
  assert.equal(day5.cours.length, 2);
  assert.equal(day6.cours.length, 2);
  assert.equal(day7.cours.length, 3);
  assert.equal(day8.cours.length, 3);
  assert.equal(day9.cours.length, 0);
  assert.equal(day10.cours.length, 0);

  // Courses strictly Monday only
  assert.equal(dayHasCourses(day4), true);
  for (const d of [day5, day6, day7, day8, day9, day10]) {
    assert.equal(dayHasCourses(d), false);
  }

  // Every grocery item has brand, format, quantity, realistic price, clean aisle
  const totals = computeGroceryTotals(day4.courses, {});
  assert.ok(totals.totalEstime >= 40 && totals.totalEstime <= 50, `Grocery total ${totals.totalEstime} EUR must be 40..50`);
  for (const a of day4.courses.articles) {
    assert.ok(a.marque, `Missing brand for ${a.id}`);
    assert.ok(a.format, `Missing format for ${a.id}`);
    assert.ok(a.quantite, `Missing quantity for ${a.id}`);
    assert.equal(a.rayon.toLowerCase().includes('studio vide'), false);
  }

  // 100% bijective meal <-> grocery coherence (+ breakfast items in groceries, ZERO coffee/tea!)
  const boughtIds = new Set(day4.courses.articles.map((a) => a.id));
  const breakfastIds = new Set(
    day4.courses.articles.filter((a) => a.usage === 'petit-dejeuner').map((a) => a.id)
  );
  assert.ok(breakfastIds.size >= 2, 'Breakfast products must be included in Monday groceries');
  assert.equal(boughtIds.has('lait-chocolat'), true, 'Lait chocolaté included in groceries');
  for (const a of day4.courses.articles) {
    const low = a.nom.toLowerCase();
    assert.equal(low.includes('café') || low.includes('cafe') || low.includes('thé'), false, `Forbidden drink in ${a.id}`);
  }

  const usedIds = new Set();
  for (const iso of ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']) {
    const day = getDayByDate(planning, iso);
    const totalTime = (day.repas.tempsPreparation || 0) + (day.repas.tempsCuisson || 0);
    assert.ok(totalTime >= 8 && totalTime <= 15);
    for (const ing of day.repas.ingredients) {
      assert.ok(boughtIds.has(ing.articleId), `Missing ${ing.articleId} in Monday groceries`);
      usedIds.add(ing.articleId);
    }
  }
  for (const id of boughtIds) {
    assert.ok(usedIds.has(id) || breakfastIds.has(id), `Unused grocery item ${id}`);
  }

  // Friday evening & weekend completely empty of dinner & sport
  for (const d of [day8, day9, day10]) {
    assert.equal(d.sport, null);
    assert.equal(d.repas, null);
  }

  // Scan UI & CSS files for banned mentions & gradients, and verify restored green palette hexes
  const uiFiles = [
    'index.html',
    'js/app.js',
    'js/feedback.js',
    'js/groceries.js',
    'js/meal.js',
    'js/workout.js',
    'js/library.js',
    'css/tokens.css',
    'css/layout.css',
    'css/components.css',
    'css/workout.css',
  ];
  const combinedUi = uiFiles.map((f) => fs.readFileSync(path.join(rootDir, f), 'utf8')).join('\n');
  const bannedStrings = [
    'Nouveau Valentin',
    'Début 4 janv',
    'Début lundi 4',
    'Super U Arradon',
    'grand sac',
    'Rien à prévoir',
    'Week-end à Pordic',
    'Basiques (studio vide)',
    'linear-gradient',
  ];
  for (const banned of bannedStrings) {
    assert.equal(
      combinedUi.toLowerCase().includes(banned.toLowerCase()),
      false,
      `Forbidden string/token "${banned}" still found in UI/CSS!`
    );
  }
  const tokensCss = fs.readFileSync(path.join(rootDir, 'css/tokens.css'), 'utf8').toLowerCase();
  for (const hex of ['#f6f3ec', '#1e5b45', '#2fa36b', '#ff6b4a', '#ffc53d', '#dce8df']) {
    assert.equal(tokensCss.includes(hex), true, `Missing required V5 palette hex ${hex}`);
  }

  // Persistence check
  clearGroceryChecks('2027-01-04');
  let checks = setGroceryCheck('2027-01-04', 'oeufs-6', true);
  checks = setGroceryCheck('2027-01-04', 'feta-150', true);
  assert.deepEqual(getGroceryChecks('2027-01-04'), checks);
  assert.equal(computeGroceryTotals(day4.courses, checks).panierEstime, 4.75);
  clearGroceryChecks('2027-01-04');
});

test('Workout state machine supports auto-timed start, same-group swap, pause/resume, and completion outcome', () => {
  assert.equal(isSportAllowedOnDate('2027-01-06', DEFAULT_SPORT_START), false);
  assert.equal(isSportAllowedOnDate('2027-01-07', DEFAULT_SPORT_START), true);
  assert.equal(buildTimeline({ date: '2027-01-20', cours: [{ debut: '10:00', titre: 'Cours' }] }).length, 1);

  const sport = getEffectiveSport(getDayByDate(planning, '2027-01-07'), planning.sportDebut, catalog.map);
  let st = createWorkoutState(sport, { date: '2027-01-07' });
  assert.equal(st.sequence[0].phaseType, 'echauffement');
  assert.equal(st.timerRunning, true);

  st = completeCurrentSet(st);
  assert.equal(st.phase, 'rest');
  st = advanceAfterRest(st);
  assert.equal(st.sequence[st.exIndex].id, 'pompes');

  const alts = getSwapAlternatives(st.sequence[st.exIndex], catalog.strengthList, st.sequence.map((s) => s.id));
  assert.ok(alts.length >= 20);
  assert.equal(alts[0].groupe, 'Pectoraux');
  st = swapCurrentExercise(st, alts[0], catalog.map);
  assert.equal(st.sequence[st.exIndex].id, alts[0].id);

  savePausedWorkout({
    date: '2027-01-07',
    titre: st.titre,
    exIndex: st.exIndex,
    setIndex: st.setIndex,
    remainingSeconds: 0,
    completedSetsByEx: st.completedSetsByEx,
    elapsedBeforePauseSeconds: 120,
  });
  const resumed = createWorkoutState(sport, {
    date: '2027-01-07',
    resumeSnapshot: getPausedWorkout('2027-01-07'),
  });
  assert.equal(resumed.exIndex, 1);
  assert.equal(resumed.elapsedBeforePauseSeconds, 120);
  clearPausedWorkout();

  let walk = goToPreviousStep(resumed);
  assert.equal(walk.exIndex, 0);
  while (walk.phase !== 'done') {
    walk = skipToNextExercise(walk);
  }
  const outcome = computeSessionOutcome(walk);
  assert.equal(outcome.mainTotal, 4);
  assert.ok(outcome.caloriesEstimees > 0);
});

test('End-of-month recap triggers strictly once at month end and stays hidden before', () => {
  assert.equal(getMonthRecapEligibility('2026-12-29', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-18', {}), null);
  assert.deepEqual(getMonthRecapEligibility('2027-01-31', {}), {
    monthKey: '2027-01',
    monthLabel: 'janvier 2027',
  });
  assert.equal(getMonthRecapEligibility('2027-01-31', { '2027-01': true }), null);

  const empty = computeMonthlyRecap('2027-01', []);
  assert.equal(empty.seances, 0);
  assert.equal(empty.fourchetteGras, null);

  saveWorkoutSession({
    date: '2027-01-07',
    titre: 'Haut du corps et abdos',
    groupes: ['Pectoraux', 'Dos', 'Biceps', 'Abdos'],
    dureeSecondes: 1800,
    exercicesFaits: 4,
    exercicesTotal: 4,
    caloriesEstimees: 150,
  });
  assert.equal(computeWeeklyStats('2027-01-08').countThisWeek, 1);

  const filled = computeMonthlyRecap('2027-01', [
    { date: '2027-01-07', dureeSecondes: 1800, caloriesEstimees: 150 },
    { date: '2027-01-11', dureeSecondes: 1800, caloriesEstimees: 160 },
    { date: '2027-01-14', dureeSecondes: 1800, caloriesEstimees: 150 },
  ]);
  assert.equal(filled.seances, 3);
  assert.equal(filled.caloriesDepensees, 460);
  assert.ok(filled.fourchetteGras.includes('à'));
});

test('Feedback storage, deduplicated Muse export text, and sent-state tracking', () => {
  const f1 = saveFeedback({
    type: 'repas',
    date: '2027-01-05',
    titre: 'Wraps au thon, fromage frais et crudités',
    note: 'aime',
    commentaire: 'Super bon et rapide',
  });
  const f2 = saveFeedback({
    type: 'sport',
    date: '2027-01-07',
    titre: 'Haut du corps et abdos',
    note: 'bien',
    commentaire: '',
  });
  assert.equal(getFeedback('repas', '2027-01-05').note, 'aime');
  assert.equal(getUnsentFeedbacks().length, 2);

  assert.equal(
    formatFeedbackLine(f1),
    "Repas du mardi 5 janvier — Wraps au thon, fromage frais et crudités : j'ai aimé. Commentaire : Super bon et rapide"
  );
  assert.equal(
    formatFeedbackLine(f2),
    'Séance du jeudi 7 janvier — Haut du corps et abdos : bien.'
  );

  // Deduplication if same item passed twice
  const grouped = buildFeedbackExportText([f1, f1, f2]);
  assert.equal(grouped.split('\n').length, 2);

  // Mark sent, then edit -> becomes unsent again
  markFeedbacksSent([f1.key, f2.key]);
  assert.equal(getUnsentFeedbacks().length, 0);
  saveFeedback({ type: 'repas', date: '2027-01-05', note: 'moyen' });
  assert.equal(getUnsentFeedbacks().length, 1);
});
