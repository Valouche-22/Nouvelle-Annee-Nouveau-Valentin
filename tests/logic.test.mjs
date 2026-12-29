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
  getEffectiveSport,
  isSportAllowedOnDate,
  resolveExercise,
} from '../js/data.js';
import {
  addDays,
  addMinutesToTime,
  formatCountdown,
  formatDayTitle,
  formatPrice,
  getWeekDates,
  parseISODate,
  timeToMinutes,
  toLocalISODate,
} from '../js/date.js';
import {
  clearGroceryChecks,
  computeWeeklyStats,
  getGroceryChecks,
  saveWorkoutSession,
  setGroceryCheck,
} from '../js/store.js';
import {
  advanceAfterRest,
  completeCurrentSet,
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

test('Date helpers handle local ISO dates, boundaries, and invalid dates cleanly', () => {
  assert.equal(toLocalISODate(new Date(2027, 0, 4, 23, 55)), '2027-01-04');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-01-04', 1), '2027-01-05');
  assert.equal(parseISODate('2027-02-31'), null);
  assert.equal(parseISODate('not-a-date'), null);
  assert.equal(formatDayTitle('2027-01-04'), 'Lundi 4 janvier');
  assert.equal(formatDayTitle('2027-01-01'), 'Vendredi 1er janvier');
  assert.equal(timeToMinutes('08:30'), 510);
  assert.equal(addMinutesToTime('18:30', 35), '19:05');
  assert.equal(formatCountdown(95), '01:35');
  assert.equal(formatPrice(47), '47,00 €');

  const week = getWeekDates('2027-01-07'); // Thursday
  assert.equal(week.length, 7);
  assert.equal(week[0].iso, '2027-01-04');
  assert.equal(week[6].iso, '2027-01-10');
});

test('Sample planning.json has realistic Jan 4 & Jan 5 2027 data with no sport and valid grocery budget', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  const day5 = getDayByDate(planning, '2027-01-05');
  assert.ok(day4, '2027-01-04 must exist');
  assert.ok(day5, '2027-01-05 must exist');

  // No sport before Jan 7
  assert.equal(getEffectiveSport(day4, planning.sportDebut, libraryMap), null);
  assert.equal(getEffectiveSport(day5, planning.sportDebut, libraryMap), null);

  // Courses on Jan 4 must stay within 40-50 EUR target
  const totals = computeGroceryTotals(day4.courses, {});
  assert.ok(totals.totalArticles >= 10);
  assert.ok(
    totals.totalEstime >= 40 && totals.totalEstime <= 50,
    `Expected grocery total in 40..50 EUR, got ${totals.totalEstime}`
  );
  assert.equal(totals.estAuDessusBudget, false);

  // Both days have evening meal
  assert.ok(day4.repas?.nom);
  assert.ok(day5.repas?.nom);
});

test('Exercise library contains upper-body & core only (zero leg exercises)', () => {
  assert.ok(exerciseList.length >= 16);
  const forbiddenLegTerms = ['squat', 'fente', 'mollet', 'chaise murale', 'glute', 'hip thrust'];
  for (const ex of exerciseList) {
    assert.ok(ex.id && ex.nom && ex.consigne && ex.animation);
    const hay = `${ex.id} ${ex.nom} ${ex.groupe}`.toLowerCase();
    for (const term of forbiddenLegTerms) {
      assert.equal(hay.includes(term), false, `Unexpected leg exercise: ${ex.id}`);
    }
    assert.notEqual(ex.groupe.toLowerCase(), 'jambes');
  }
});

test('Sport date gate blocks sport before 2027-01-07 and allows from 2027-01-07 onward', () => {
  assert.equal(isSportAllowedOnDate('2027-01-04', DEFAULT_SPORT_START), false);
  assert.equal(isSportAllowedOnDate('2027-01-06', DEFAULT_SPORT_START), false);
  assert.equal(isSportAllowedOnDate('2027-01-07', DEFAULT_SPORT_START), true);

  const syntheticWorkout = {
    debut: '18:30',
    dureeEstimee: 30,
    exercices: [
      { id: 'pompes', series: 4, reps: 12, repos: 60 },
      { id: 'gainage', series: 3, duree: 40, repos: 45 },
      { nom: 'Exercice libre', type: 'reps', series: 2, reps: 10, repos: 30 },
      { id: 'exercice-inconnu-muse', series: 2, reps: 8 },
    ],
  };

  assert.equal(
    getEffectiveSport({ date: '2027-01-06', sport: syntheticWorkout }, DEFAULT_SPORT_START, libraryMap),
    null
  );

  const allowed = getEffectiveSport(
    { date: '2027-01-07', sport: syntheticWorkout },
    DEFAULT_SPORT_START,
    libraryMap
  );
  assert.ok(allowed);
  assert.equal(allowed.fin, '19:00');
  assert.equal(allowed.exercices.length, 4);
  assert.equal(allowed.exercices[0].nom, 'Pompes classiques');
  assert.equal(allowed.exercices[1].type, 'duree');
  assert.equal(allowed.exercices[2].nom, 'Exercice libre');
  assert.equal(allowed.exercices[2].animation, 'generic');
  assert.equal(allowed.exercices[3].nom, 'Exercice inconnu muse');
});

test('Timeline merges courses, trips, groceries, sport, and dinner in chronological order with live highlight', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  const items = buildTimeline(day4, {
    sportDebut: planning.sportDebut,
    libraryMap,
    isRealToday: true,
    nowMinutes: timeToMinutes('11:00'), // During 10:45-12:15 Didactique du français
  });

  // Verify chronological ordering
  for (let i = 1; i < items.length; i++) {
    const prev = timeToMinutes(items[i - 1].debut);
    const cur = timeToMinutes(items[i].debut);
    assert.ok(prev <= cur, `Timeline out of order: ${items[i - 1].debut} > ${items[i].debut}`);
  }

  const currentItem = items.find((it) => it.status === 'current');
  assert.ok(currentItem);
  assert.equal(currentItem.titre, 'Didactique du français');

  // Between classes -> highlights next item
  const betweenItems = buildTimeline(day4, {
    sportDebut: planning.sportDebut,
    libraryMap,
    isRealToday: true,
    nowMinutes: timeToMinutes('12:30'),
  });
  const nextItem = betweenItems.find((it) => it.status === 'next');
  assert.ok(nextItem);
  assert.equal(nextItem.titre, 'Didactique des mathématiques');
});

test('Grocery checklist toggles and resets totals accurately', () => {
  const day4 = getDayByDate(planning, '2027-01-04');
  clearGroceryChecks('2027-01-04');
  let checks = setGroceryCheck('2027-01-04', 'filets-poulet', true);
  checks = setGroceryCheck('2027-01-04', 'thon-naturel', true);
  assert.deepEqual(getGroceryChecks('2027-01-04'), checks);

  const totals = computeGroceryTotals(day4.courses, checks);
  assert.equal(totals.articlesCoches, 2);
  assert.equal(totals.panierEstime, 12.7);

  clearGroceryChecks('2027-01-04');
  assert.deepEqual(getGroceryChecks('2027-01-04'), {});
});

test('Workout player state machine progresses sets, rest, prev, next-ex, and completion', () => {
  const sport = {
    titre: 'Test séance',
    groupes: ['Pectoraux', 'Abdos'],
    exercices: [
      resolveExercise({ id: 'pompes', series: 2, reps: 10, repos: 45 }, libraryMap),
      resolveExercise({ id: 'gainage', series: 1, duree: 30, repos: 30 }, libraryMap),
    ],
  };

  let st = createWorkoutState(sport, { date: '2027-01-07' });
  assert.equal(st.phase, 'active');
  assert.equal(st.exIndex, 0);
  assert.equal(st.setIndex, 0);

  // Complete set 1 -> enters rest
  st = completeCurrentSet(st);
  assert.equal(st.phase, 'rest');
  assert.equal(st.restSeconds, 45);
  assert.equal(st.completedSetsByEx[0], 1);

  // Go back from rest -> returns to set 1 active
  st = goToPreviousStep(st);
  assert.equal(st.phase, 'active');
  assert.equal(st.exIndex, 0);
  assert.equal(st.setIndex, 0);

  // Complete set 1 again, then skip rest -> set 2 active
  st = completeCurrentSet(st);
  st = advanceAfterRest(st);
  assert.equal(st.phase, 'active');
  assert.equal(st.exIndex, 0);
  assert.equal(st.setIndex, 1);

  // Skip forward to next exercise -> gainage timed exercise
  st = skipToNextExercise(st);
  assert.equal(st.phase, 'active');
  assert.equal(st.exIndex, 1);
  assert.equal(st.remainingSeconds, 30);

  // Complete final set -> done immediately (no trailing rest)
  st = completeCurrentSet(st);
  assert.equal(st.phase, 'done');
  assert.ok(st.finishedAtMs);
});

test('History & weekly stats record sessions cleanly', () => {
  saveWorkoutSession({
    date: '2027-01-07',
    titre: 'Pectoraux et bras',
    groupes: ['Pectoraux', 'Bras'],
    dureeSecondes: 1620,
    exercicesFaits: 5,
    exercicesTotal: 5,
  });

  const stats = computeWeeklyStats('2027-01-08');
  assert.equal(stats.countThisWeek, 1);
  assert.equal(stats.totalSessions, 1);
  assert.equal(stats.days.find((d) => d.iso === '2027-01-07')?.done, true);
});
