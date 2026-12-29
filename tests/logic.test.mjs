import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildExerciseCatalog,
  buildTimeline,
  computeGroceryTotals,
  DEFAULT_SPORT_START,
  getDayByDate,
  getDefaultDisplayDate,
  getEffectiveSport,
  getLaunchWeekDays,
  getSwapAlternatives,
  isFirstWeekMode,
  isSportAllowedOnDate,
} from '../js/data.js';
import {
  addDays,
  formatDayTitle,
  formatMonthLabel,
  formatPrice,
  isLastDayOfMonth,
  parseISODate,
  timeToMinutes,
  toLocalISODate,
} from '../js/date.js';
import { computeMonthlyRecap, getMonthRecapEligibility } from '../js/recap.js';
import {
  clearGroceryChecks,
  clearPausedWorkout,
  computeWeeklyStats,
  getGroceryChecks,
  getPausedWorkout,
  savePausedWorkout,
  saveWorkoutSession,
  setGroceryCheck,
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

test('Date helpers and launch-week switch-off after 10 January 2027', () => {
  assert.equal(toLocalISODate(new Date(2027, 0, 4, 23, 50)), '2027-01-04');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(parseISODate('2027-02-31'), null);
  assert.equal(formatDayTitle('2027-01-04'), 'Lundi 4 janvier');
  assert.equal(formatMonthLabel('2027-01'), 'janvier 2027');
  assert.equal(isLastDayOfMonth('2027-01-31'), true);
  assert.equal(formatPrice(43.5), '43,50 €');

  // Before 4 Jan -> direct landing on Monday 4 Jan (never empty)
  assert.equal(getDefaultDisplayDate(planning, '2026-12-29'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-03'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-04'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-12'), '2027-01-12');

  // Temporary 7-day navigation active through 10 Jan, automatically off on 11 Jan
  assert.equal(isFirstWeekMode(planning, '2026-12-29'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-10'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-11'), false);

  // Also off when Muse switches to a 2-day rolling file
  assert.equal(isFirstWeekMode({ ...planning, jours: planning.jours.slice(0, 2) }, '2027-01-05'), false);
  assert.equal(getLaunchWeekDays(planning).length, 7);
});

test('Week 1 enforces exact authentic schedule, Friday return, empty Pordic weekend, and ZERO forbidden content', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  const day5 = getDayByDate(planning, '2027-01-05');
  const day6 = getDayByDate(planning, '2027-01-06');
  const day7 = getDayByDate(planning, '2027-01-07');
  const day8 = getDayByDate(planning, '2027-01-08');
  const day9 = getDayByDate(planning, '2027-01-09');
  const day10 = getDayByDate(planning, '2027-01-10');

  // Exact schedule & zero invented rooms
  assert.equal(day4.cours.length, 1);
  assert.equal(day4.cours[0].enseignant, 'E. Verre');
  assert.equal(day5.cours.length, 2);
  assert.equal(day6.cours.length, 2);
  assert.equal(day7.cours.length, 3);
  assert.equal(day8.cours.length, 3);
  assert.equal(day9.cours.length, 0);
  assert.equal(day10.cours.length, 0);

  for (const j of planning.jours) {
    for (const c of j.cours || []) {
      assert.equal(c.lieu, undefined, `Must never invent room for ${c.titre}`);
    }
    assert.equal(j.trajets, undefined, 'No transport blocks allowed');
  }

  // Friday evening & Pordic weekend must have ZERO sport & ZERO dinner
  assert.equal(day8.typeJour, 'retour-parents');
  assert.equal(day8.sport, null);
  assert.equal(day8.repas, null);
  for (const d of [day9, day10]) {
    assert.equal(d.lieu, 'Pordic');
    assert.equal(d.typeJour, 'chez-parents');
    assert.equal(d.sport, null);
    assert.equal(d.repas, null);
    assert.equal(d.courses, null);
  }

  // Sport ONLY on Thursday Jan 7 in Week 1
  for (const d of [day4, day5, day6, day8, day9, day10]) {
    assert.equal(getEffectiveSport(d, planning.sportDebut, catalog.map), null);
  }
  const thuSport = getEffectiveSport(day7, planning.sportDebut, catalog.map);
  assert.ok(thuSport);
  assert.equal(thuSport.exercices.length, 4);
  // Zero duplicate exercise families (no multiple pushups or multiple rows)
  const exIds = thuSport.exercices.map((e) => e.id);
  assert.equal(new Set(exIds).size, exIds.length);
  assert.equal(exIds.filter((id) => id.includes('pompe')).length <= 1, true);
  assert.equal(exIds.filter((id) => id.includes('rowing')).length <= 1, true);

  // Strict zero-violation scan of data/planning.json
  const rawPlan = JSON.stringify(planning).toLowerCase();
  const forbidden = [
    'poulet', 'dinde', 'boeuf', 'bœuf', 'porc', 'jambon', 'lardon', 'viande', 'boucherie', 'charcuterie',
    'thon', 'saumon', 'colin', 'poisson', 'crevette',
    'petit-déjeuner', 'petit déjeuner', 'déjeuner', 'collation', 'midi',
    'bus', 'kicéo', 'kiceo', 'arrêt', 'la brèche', 'ligne 4', 'trajet',
    'squat', 'fente', 'mollet', 'pont fessier', 'presse',
  ];
  for (const term of forbidden) {
    assert.equal(rawPlan.includes(term), false, `Forbidden term "${term}" in planning.json`);
  }
});

test('100% bijective coherence between Monday grocery list and Mon–Thu dinners + 40–50 EUR budget', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  const totals = computeGroceryTotals(day4.courses, {});
  assert.ok(
    totals.totalEstime >= 40 && totals.totalEstime <= 50,
    `Grocery total ${totals.totalEstime} EUR must be in 40..50 EUR`
  );
  assert.equal(totals.estAuDessusBudget, false);
  assert.ok(day4.courses.articles.some((a) => a.basique === true), 'First-week basics must be flagged');

  const boughtIds = new Set(day4.courses.articles.map((a) => a.id));
  const usedIds = new Set();

  for (const iso of ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']) {
    const day = getDayByDate(planning, iso);
    assert.ok(day.repas?.nom, `Missing dinner on ${iso}`);
    const totalTime = (day.repas.tempsPreparation || 0) + (day.repas.tempsCuisson || 0);
    assert.ok(totalTime >= 8 && totalTime <= 15, `Dinner time ${totalTime} min on ${iso} must be 10–15 min`);
    assert.ok(day.repas.calories > 0 && day.repas.calories % 10 === 0, 'Calories rounded to tens');
    assert.ok(day.repas.proteines > 0, 'Dinner proteins required');

    for (const ing of day.repas.ingredients) {
      assert.ok(ing.articleId, `Ingredient "${ing.nom}" on ${iso} missing articleId`);
      assert.ok(
        boughtIds.has(ing.articleId),
        `Ingredient "${ing.nom}" (${ing.articleId}) on ${iso} missing from Monday grocery list!`
      );
      usedIds.add(ing.articleId);
    }
  }

  for (const id of boughtIds) {
    assert.ok(usedIds.has(id), `Purchased grocery item "${id}" is unused in Mon–Thu dinners!`);
  }

  // Persistence & reset check
  clearGroceryChecks('2027-01-04');
  let checks = setGroceryCheck('2027-01-04', 'oeufs-6', true);
  checks = setGroceryCheck('2027-01-04', 'feta-150', true);
  assert.deepEqual(getGroceryChecks('2027-01-04'), checks);
  assert.equal(computeGroceryTotals(day4.courses, checks).panierEstime, 4.75);
  clearGroceryChecks('2027-01-04');
});

test('Exercise library has ZERO leg exercises, ZERO stick-figure files, and all local video/poster assets exist', () => {
  assert.equal(fs.existsSync(path.join(rootDir, 'js/exercises-svg.js')), false, 'Stick-figure JS must be deleted');
  assert.equal(fs.existsSync(path.join(rootDir, 'css/animations.css')), false, 'Stick-figure CSS must be deleted');

  const forbiddenLegs = ['squat', 'fente', 'mollet', 'glute', 'hip thrust', 'presse'];
  for (const ex of catalog.list) {
    assert.notEqual(ex.groupe.toLowerCase(), 'jambes');
    const hay = `${ex.id} ${ex.nom} ${ex.groupe}`.toLowerCase();
    for (const term of forbiddenLegs) {
      assert.equal(hay.includes(term), false, `Forbidden leg term "${term}" in ${ex.id}`);
    }
    assert.ok(ex.video || ex.youtubeId, `Exercise ${ex.id} must have a real video or YouTube embed`);
    assert.ok(ex.poster, `Exercise ${ex.id} must have a poster image`);
    assert.ok(fs.existsSync(path.join(rootDir, ex.poster.replace(/^\.\//, ''))), `Missing poster ${ex.poster}`);
    if (ex.video) {
      const vp = path.join(rootDir, ex.video.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(vp), `Missing video ${ex.video}`);
      assert.ok(fs.statSync(vp).size < 4 * 1024 * 1024, `Video ${ex.video} exceeds 4 MB`);
    }
  }
});

test('Timeline handles missing optional fields cleanly without crashing', () => {
  const minimalDay = { date: '2027-01-20', cours: [{ debut: '10:00', titre: 'Cours test' }] };
  const items = buildTimeline(minimalDay, { sportDebut: DEFAULT_SPORT_START, libraryMap: catalog.map });
  assert.equal(items.length, 1);
  assert.equal(items[0].titre, 'Cours test');
  assert.equal(items[0].actionLabel, null);

  assert.deepEqual(buildTimeline({ date: '2027-01-21' }), []);
  assert.equal(isSportAllowedOnDate('2027-01-06', DEFAULT_SPORT_START), false);
  assert.equal(isSportAllowedOnDate('2027-01-07', DEFAULT_SPORT_START), true);
});

test('Workout state machine supports warm-up, exercise swap, pause/resume, and outcome logging', () => {
  const sport = getEffectiveSport(getDayByDate(planning, '2027-01-07'), planning.sportDebut, catalog.map);
  let st = createWorkoutState(sport, { date: '2027-01-07' });
  assert.equal(st.sequence[0].phaseType, 'echauffement');

  st = completeCurrentSet(st);
  assert.equal(st.phase, 'rest');
  st = advanceAfterRest(st);
  assert.equal(st.sequence[st.exIndex].id, 'pompes');

  // Exercise swap works cleanly with alternatives from the library
  const alts = getSwapAlternatives(st.sequence[st.exIndex], catalog.list, st.sequence.map((s) => s.id));
  assert.ok(alts.length > 0);
  st = swapCurrentExercise(st, alts[0], catalog.map);
  assert.equal(st.sequence[st.exIndex].id, alts[0].id);

  // Pause & resume preserves exact position
  savePausedWorkout({
    date: '2027-01-07',
    titre: st.titre,
    exIndex: st.exIndex,
    setIndex: st.setIndex,
    remainingSeconds: 0,
    completedSetsByEx: st.completedSetsByEx,
    elapsedBeforePauseSeconds: 120,
  });
  const resumed = createWorkoutState(sport, { date: '2027-01-07', resumeSnapshot: getPausedWorkout('2027-01-07') });
  assert.equal(resumed.exIndex, 1);
  assert.equal(resumed.elapsedBeforePauseSeconds, 120);
  clearPausedWorkout();

  // Back + skip to end
  let walk = goToPreviousStep(resumed);
  assert.equal(walk.exIndex, 0);
  while (walk.phase !== 'done') {
    walk = skipToNextExercise(walk);
  }
  const outcome = computeSessionOutcome(walk);
  assert.equal(outcome.mainTotal, 4);
  assert.ok(outcome.caloriesEstimees > 0);
});

test('End-of-month recap triggers strictly once at month end and handles empty/active history', () => {
  assert.equal(getMonthRecapEligibility('2026-12-29', {}), null);
  assert.equal(getMonthRecapEligibility('2026-12-31', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-01', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-18', {}), null);

  assert.deepEqual(getMonthRecapEligibility('2027-01-31', {}), {
    monthKey: '2027-01',
    monthLabel: 'janvier 2027',
  });
  assert.equal(getMonthRecapEligibility('2027-01-31', { '2027-01': true }), null);
  assert.equal(getMonthRecapEligibility('2027-02-01', { '2027-01': true }), null);
  assert.deepEqual(getMonthRecapEligibility('2027-02-01', {}), {
    monthKey: '2027-01',
    monthLabel: 'janvier 2027',
  });

  const empty = computeMonthlyRecap('2027-01', []);
  assert.equal(empty.seances, 0);
  assert.equal(empty.fourchetteGras, null);

  saveWorkoutSession({
    date: '2027-01-07',
    titre: 'Reprise — Haut du corps et abdos',
    groupes: ['Pectoraux', 'Dos', 'Bras', 'Abdos'],
    dureeSecondes: 1800,
    exercicesFaits: 4,
    exercicesTotal: 4,
    caloriesEstimees: 150,
  });
  const stats = computeWeeklyStats('2027-01-08');
  assert.equal(stats.countThisWeek, 1);
  assert.equal(stats.totalCaloriesEstimees, 150);

  const filled = computeMonthlyRecap('2027-01', [
    { date: '2027-01-07', dureeSecondes: 1800, caloriesEstimees: 150 },
    { date: '2027-01-11', dureeSecondes: 1800, caloriesEstimees: 160 },
    { date: '2027-01-14', dureeSecondes: 1800, caloriesEstimees: 150 },
  ]);
  assert.equal(filled.seances, 3);
  assert.equal(filled.caloriesDepensees, 460);
  assert.ok(filled.fourchetteGras.includes('à'));
});
