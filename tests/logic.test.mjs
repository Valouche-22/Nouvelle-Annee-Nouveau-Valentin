import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildExerciseMap,
  buildTimeline,
  computeGroceryTotals,
  DEFAULT_SPORT_START,
  getDayByDate,
  getDefaultDisplayDate,
  getEffectiveSport,
  getLaunchWeekDays,
  isFirstWeekMode,
  isSportAllowedOnDate,
  resolveExercise,
} from '../js/data.js';
import {
  addDays,
  addMinutesToTime,
  formatCountdown,
  formatDayTitle,
  formatMonthLabel,
  formatPrice,
  getWeekDates,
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
} from '../js/workout.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const planning = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/planning.json'), 'utf8'));
const exercisesData = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'data/exercises.json'), 'utf8')
);
const { map: libraryMap, list: exerciseList } = buildExerciseMap(exercisesData);

test('Date helpers handle local ISO dates, month boundaries, and invalid dates cleanly', () => {
  assert.equal(toLocalISODate(new Date(2027, 0, 4, 23, 55)), '2027-01-04');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(parseISODate('2027-02-31'), null);
  assert.equal(formatDayTitle('2027-01-04'), 'Lundi 4 janvier');
  assert.equal(formatDayTitle('2027-01-01'), 'Vendredi 1er janvier');
  assert.equal(formatMonthLabel('2027-01'), 'janvier 2027');
  assert.equal(isLastDayOfMonth('2027-01-31'), true);
  assert.equal(isLastDayOfMonth('2027-01-30'), false);
  assert.equal(isLastDayOfMonth('2027-02-28'), true);
  assert.equal(timeToMinutes('08:15'), 495);
  assert.equal(addMinutesToTime('18:30', 30), '19:00');
  assert.equal(formatCountdown(95), '01:35');
  assert.equal(formatPrice(46.15), '46,15 €');

  const week = getWeekDates('2027-01-07');
  assert.equal(week.length, 7);
  assert.equal(week[0].iso, '2027-01-04');
  assert.equal(week[6].iso, '2027-01-10');
});

test('Launch date opens directly on Monday 4 Jan before launch and switches off week nav after 10 Jan', () => {
  // Before 4 Jan 2027 -> default display date is 2027-01-04 (no empty screen)
  assert.equal(getDefaultDisplayDate(planning, '2026-12-29'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-03'), '2027-01-04');
  // On and after 4 Jan -> displays real current day
  assert.equal(getDefaultDisplayDate(planning, '2027-01-04'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-07'), '2027-01-07');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-12'), '2027-01-12');

  // Temporary 7-day navigation active up to 2027-01-10, disabled automatically on 2027-01-11
  assert.equal(isFirstWeekMode(planning, '2026-12-29'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-04'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-10'), true);
  assert.equal(isFirstWeekMode(planning, '2027-01-11'), false);

  // Also disabled automatically if Muse replaces planning.json with 2-day rolling data
  const twoDayPlanning = {
    ...planning,
    jours: planning.jours.slice(0, 2),
  };
  assert.equal(isFirstWeekMode(twoDayPlanning, '2027-01-04'), false);

  const launchDays = getLaunchWeekDays(planning);
  assert.equal(launchDays.length, 7);
  assert.equal(launchDays[0].date, '2027-01-04');
  assert.equal(launchDays[6].date, '2027-01-10');
});

test('Week 1 (Jan 4–10 2027) has exact authentic classes, zero invented rooms, and zero meat/fish', () => {
  const expectedDates = [
    '2027-01-04',
    '2027-01-05',
    '2027-01-06',
    '2027-01-07',
    '2027-01-08',
    '2027-01-09',
    '2027-01-10',
  ];
  for (const iso of expectedDates) {
    const day = getDayByDate(planning, iso);
    assert.ok(day, `Missing day ${iso}`);
    assert.ok(day.repas?.nom, `Missing dinner on ${iso}`);
    assert.ok(day.repas.calories > 0, `Missing dinner calories on ${iso}`);
    assert.ok(day.repas.proteines > 0, `Missing dinner proteins on ${iso}`);
    // Never invent university rooms/buildings
    for (const c of day.cours || []) {
      assert.equal(c.lieu, undefined, `Must not invent room on ${iso}: ${c.titre}`);
    }
  }

  // Exact schedule checks
  assert.equal(getDayByDate(planning, '2027-01-04').cours[0].titre, 'Français (Grammaire)');
  assert.equal(getDayByDate(planning, '2027-01-04').cours[0].enseignant, 'E. Verre');
  assert.equal(getDayByDate(planning, '2027-01-05').cours.length, 2);
  assert.equal(getDayByDate(planning, '2027-01-06').cours.length, 2);
  assert.equal(getDayByDate(planning, '2027-01-07').cours.length, 3);
  assert.equal(getDayByDate(planning, '2027-01-08').cours.length, 3);
  assert.equal(getDayByDate(planning, '2027-01-09').lieu, 'Pordic');
  assert.equal(getDayByDate(planning, '2027-01-10').lieu, 'Pordic');

  // Strict zero meat / zero fish / zero boucherie audit across all JSON content
  const serialized = JSON.stringify(planning).toLowerCase();
  const forbiddenFoodTerms = [
    'poulet',
    'dinde',
    'boeuf',
    'bœuf',
    'porc',
    'jambon',
    'lardon',
    'sauciss',
    'steak',
    'viande',
    'boucherie',
    'charcuterie',
    'thon',
    'saumon',
    'colin',
    'cabillaud',
    'poisson',
    'crevette',
    'midi',
  ];
  for (const term of forbiddenFoodTerms) {
    assert.equal(
      serialized.includes(term),
      false,
      `Forbidden meat/fish/lunch term "${term}" found in data/planning.json`
    );
  }
  assert.equal(/(?<!petit-)(?<!petits-)déjeuner/i.test(serialized), false, 'Must not contain lunch (déjeuner)');
});

test('Monday Jan 4 Super U grocery list fits 40–50 EUR budget and toggles persist cleanly', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  const totals = computeGroceryTotals(day4.courses, {});
  assert.ok(totals.totalArticles >= 12);
  assert.ok(
    totals.totalEstime >= 40 && totals.totalEstime <= 50,
    `Grocery total ${totals.totalEstime} EUR must be between 40 and 50 EUR`
  );
  assert.equal(totals.estAuDessusBudget, false);

  clearGroceryChecks('2027-01-04');
  let checks = setGroceryCheck('2027-01-04', 'oeufs-12', true);
  checks = setGroceryCheck('2027-01-04', 'tofu-ferme', true);
  assert.deepEqual(getGroceryChecks('2027-01-04'), checks);

  const after = computeGroceryTotals(day4.courses, checks);
  assert.equal(after.articlesCoches, 2);
  assert.equal(after.panierEstime, 6.55);

  clearGroceryChecks('2027-01-04');
  assert.deepEqual(getGroceryChecks('2027-01-04'), {});
});

test('Exercise library and workouts contain ZERO leg exercises and include warm-up/cool-down & calories', () => {
  const forbiddenLegTerms = ['squat', 'fente', 'mollet', 'glute', 'hip thrust', 'jambes'];
  for (const ex of exerciseList) {
    assert.ok(ex.id && ex.nom && ex.consigne && ex.animation);
    const hay = `${ex.id} ${ex.nom} ${ex.groupe} ${ex.sousGroupe || ''}`.toLowerCase();
    for (const term of forbiddenLegTerms) {
      assert.equal(hay.includes(term), false, `Unexpected leg term "${term}" in ${ex.id}`);
    }
  }

  // Sport blocked before Jan 7
  assert.equal(isSportAllowedOnDate('2027-01-06', DEFAULT_SPORT_START), false);
  assert.equal(isSportAllowedOnDate('2027-01-07', DEFAULT_SPORT_START), true);
  assert.equal(getEffectiveSport(getDayByDate(planning, '2027-01-04'), planning.sportDebut, libraryMap), null);
  assert.equal(getEffectiveSport(getDayByDate(planning, '2027-01-05'), planning.sportDebut, libraryMap), null);
  assert.equal(getEffectiveSport(getDayByDate(planning, '2027-01-06'), planning.sportDebut, libraryMap), null);

  // Thursday Jan 7 and Saturday Jan 9 workouts resolve with warm-up, main exercises, cool-down, and kcal
  for (const iso of ['2027-01-07', '2027-01-09']) {
    const sport = getEffectiveSport(getDayByDate(planning, iso), planning.sportDebut, libraryMap);
    assert.ok(sport, `Expected workout on ${iso}`);
    assert.ok(sport.caloriesEstimees > 100);
    assert.ok(sport.echauffement.length >= 1);
    assert.ok(sport.exercices.length >= 4);
    assert.ok(sport.retourAuCalme.length >= 1);
    assert.equal(
      sport.sequence.length,
      sport.echauffement.length + sport.exercices.length + sport.retourAuCalme.length
    );
  }
});

test('Timeline merges items chronologically with clear action labels only on navigable blocks', () => {
  const day7 = getDayByDate(planning, '2027-01-07');
  const items = buildTimeline(day7, {
    sportDebut: planning.sportDebut,
    libraryMap,
    isRealToday: true,
    nowMinutes: timeToMinutes('14:00'), // During Anglais 13:30-15:30
  });

  for (let i = 1; i < items.length; i++) {
    assert.ok(timeToMinutes(items[i - 1].debut) <= timeToMinutes(items[i].debut));
  }

  const current = items.find((i) => i.status === 'current');
  assert.equal(current?.titre, 'Anglais');
  assert.equal(current?.actionLabel, null); // Static class not falsely clickable

  const sportRow = items.find((i) => i.kind === 'sport');
  assert.equal(sportRow?.targetId, 'section-sport');
  assert.ok(sportRow?.actionLabel);
});

test('Workout state machine supports warm-up, rest, prev, skip, pause/resume, and calorie outcome', () => {
  const sport = getEffectiveSport(getDayByDate(planning, '2027-01-07'), planning.sportDebut, libraryMap);
  let st = createWorkoutState(sport, { date: '2027-01-07' });
  assert.equal(st.sequence[0].phaseType, 'echauffement');

  // Complete warm-up -> enters 15s rest
  st = completeCurrentSet(st);
  assert.equal(st.phase, 'rest');
  st = advanceAfterRest(st);
  assert.equal(st.exIndex, 1);
  assert.equal(st.sequence[st.exIndex].nom, 'Pompes inclinées');

  // Pause & resume snapshot preserves exact position
  savePausedWorkout({
    date: '2027-01-07',
    titre: st.titre,
    exIndex: st.exIndex,
    setIndex: st.setIndex,
    remainingSeconds: 0,
    completedSetsByEx: st.completedSetsByEx,
    elapsedBeforePauseSeconds: 90,
  });
  const paused = getPausedWorkout('2027-01-07');
  assert.equal(paused.exIndex, 1);
  const resumed = createWorkoutState(sport, { date: '2027-01-07', resumeSnapshot: paused });
  assert.equal(resumed.exIndex, 1);
  assert.equal(resumed.elapsedBeforePauseSeconds, 90);
  clearPausedWorkout();

  // Go back & skip through to end
  let walk = goToPreviousStep(resumed);
  assert.equal(walk.exIndex, 0);
  while (walk.phase !== 'done') {
    walk = skipToNextExercise(walk);
  }
  const outcome = computeSessionOutcome(walk);
  assert.ok(outcome.caloriesEstimees > 0);
  assert.equal(outcome.mainTotal, 5);
});

test('End-of-month recap triggers strictly on last day or 1st of next month, once per month, with cautious estimates', () => {
  // Never eligible before first active month ends (Jan 31, 2027) or mid-month
  assert.equal(getMonthRecapEligibility('2026-12-29', {}), null);
  assert.equal(getMonthRecapEligibility('2026-12-31', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-01', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-15', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-30', {}), null);

  // Eligible on Jan 31, 2027 for 2027-01
  const janEnd = getMonthRecapEligibility('2027-01-31', {});
  assert.deepEqual(janEnd, { monthKey: '2027-01', monthLabel: 'janvier 2027' });

  // Not eligible again once seen
  assert.equal(getMonthRecapEligibility('2027-01-31', { '2027-01': true }), null);
  assert.equal(getMonthRecapEligibility('2027-02-01', { '2027-01': true }), null);

  // Eligible on Feb 1, 2027 if Jan 31 was missed
  const febFirst = getMonthRecapEligibility('2027-02-01', {});
  assert.deepEqual(febFirst, { monthKey: '2027-01', monthLabel: 'janvier 2027' });

  // Empty month produces zero invented numbers
  const emptyRecap = computeMonthlyRecap('2027-01', []);
  assert.equal(emptyRecap.seances, 0);
  assert.equal(emptyRecap.caloriesDepensees, 0);
  assert.equal(emptyRecap.fourchetteGras, null);

  // Real sessions produce cumulative calories and prudent fat-loss range
  const sampleHistory = [
    { date: '2027-01-07', dureeSecondes: 1800, caloriesEstimees: 165 },
    { date: '2027-01-09', dureeSecondes: 1800, caloriesEstimees: 170 },
    { date: '2027-01-12', dureeSecondes: 1900, caloriesEstimees: 180 },
    { date: '2027-01-15', dureeSecondes: 1900, caloriesEstimees: 185 },
  ];
  const fullRecap = computeMonthlyRecap('2027-01', sampleHistory);
  assert.equal(fullRecap.seances, 4);
  assert.equal(fullRecap.caloriesDepensees, 700);
  assert.equal(fullRecap.semainesAvecSeance, 2);
  assert.ok(fullRecap.fourchetteGras && fullRecap.fourchetteGras.includes('à'));
});

test('History & weekly stats record workouts including estimated calories', () => {
  saveWorkoutSession({
    date: '2027-01-07',
    titre: 'Reprise · Pectoraux, bras et abdos',
    groupes: ['Pectoraux', 'Bras', 'Abdos'],
    dureeSecondes: 1750,
    exercicesFaits: 5,
    exercicesTotal: 5,
    caloriesEstimees: 165,
  });

  const stats = computeWeeklyStats('2027-01-08');
  assert.equal(stats.countThisWeek, 1);
  assert.equal(stats.totalSessions, 1);
  assert.equal(stats.totalCaloriesEstimees, 165);
});
