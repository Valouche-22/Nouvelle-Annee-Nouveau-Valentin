import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildTimeline,
  computeGroceryTotals,
  dayHasCourses,
  dayHasSportSlot,
  getActiveGrocerySource,
  getDayByDate,
  getDefaultDisplayDate,
  getWeekDays,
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
  getAllFeedbacks,
  getGroceryChecks,
  getMealFeedback,
  getUnsentFeedbacks,
  markFeedbacksSent,
  saveMealFeedback,
  setGroceryCheck,
} from '../js/store.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const planning = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/planning.json'), 'utf8'));

test('Date helpers and permanent 7-day Monday-to-Sunday weekly organization', () => {
  assert.equal(toLocalISODate(new Date(2027, 0, 4, 23, 50)), '2027-01-04');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(parseISODate('2027-02-31'), null);
  assert.equal(formatDayTitle('2027-01-04'), 'Lundi 4 janvier');
  assert.equal(formatHourFr('18:30'), '18 h 30');
  assert.equal(formatMonthLabel('2027-01'), 'janvier 2027');
  assert.equal(isLastDayOfMonth('2027-01-31'), true);
  assert.equal(formatPrice(47.25), '47,25 €');

  // Direct landing on Monday 4 Jan before launch
  assert.equal(getDefaultDisplayDate(planning, '2026-12-29'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-04'), '2027-01-04');
  assert.equal(getDefaultDisplayDate(planning, '2027-01-12'), '2027-01-12');

  // Always 7 days Monday..Sunday (both Week 1 and any future week!)
  const w1 = getWeekDays(planning, '2027-01-04');
  assert.equal(w1.length, 7);
  assert.equal(w1[0].date, '2027-01-04');
  assert.equal(w1[6].date, '2027-01-10');

  const w2 = getWeekDays(planning, '2027-01-14');
  assert.equal(w2.length, 7);
  assert.equal(w2[0].date, '2027-01-11');
  assert.equal(w2[6].date, '2027-01-17');
});

test('ZERO sport workouts, exercises, videos, or Sport tab remain anywhere in repo', () => {
  const removedPaths = [
    'data/exercises.json',
    'js/workout.js',
    'js/library.js',
    'js/media.js',
    'js/history.js',
    'css/workout.css',
    'assets/videos',
    'assets/images/exercises',
  ];
  for (const rel of removedPaths) {
    assert.equal(fs.existsSync(path.join(rootDir, rel)), false, `${rel} must be deleted in V8!`);
  }

  for (const day of planning.jours) {
    assert.equal('sport' in day, false, `Legacy workout "sport" field must not exist on ${day.date}`);
  }
});

test('Week 1 schedule, Thursday-only recommended sport slot, bijective meals, and groceries', () => {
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

  // Recommended sport slot ONLY on Thursday evening
  assert.equal(dayHasSportSlot(day7), true);
  assert.equal(day7.sportRecommande.debut, '18:30');
  for (const d of [day4, day5, day6, day8, day9, day10]) {
    assert.equal(dayHasSportSlot(d), false, `No sport slot allowed on ${d.date}`);
  }

  // Timeline strictly chronological for Thursday (3 classes -> 18:30 sport slot -> 19:45 dinner)
  const thuTimeline = buildTimeline(day7);
  assert.deepEqual(
    thuTimeline.map((t) => t.kind),
    ['cours', 'cours', 'cours', 'sport-slot', 'repas']
  );

  // Dedicated Courses tab always finds Monday's week list
  const grocerySource = getActiveGrocerySource(planning, '2027-01-07');
  assert.ok(grocerySource);
  assert.equal(grocerySource.date, '2027-01-04');
  assert.equal(dayHasCourses(day4), true);

  const totals = computeGroceryTotals(day4.courses, {});
  assert.ok(totals.totalEstime >= 40 && totals.totalEstime <= 50, `Total ${totals.totalEstime} must be 40..50`);

  // Breakfast items included (lait chocolaté, zero coffee/tea), 100% bijective with Mon-Thu dinners
  const boughtIds = new Set(day4.courses.articles.map((a) => a.id));
  const breakfastIds = new Set(
    day4.courses.articles.filter((a) => a.usage === 'petit-dejeuner').map((a) => a.id)
  );
  assert.ok(breakfastIds.size >= 2);
  assert.equal(boughtIds.has('lait-chocolat'), true);
  for (const a of day4.courses.articles) {
    assert.ok(a.marque && a.format && a.quantite);
    const low = a.nom.toLowerCase();
    assert.equal(low.includes('café') || low.includes('cafe') || low.includes('thé'), false);
  }

  const usedIds = new Set();
  for (const iso of ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']) {
    const day = getDayByDate(planning, iso);
    const totalTime = (day.repas.tempsPreparation || 0) + (day.repas.tempsCuisson || 0);
    assert.ok(totalTime >= 8 && totalTime <= 15);
    for (const ing of day.repas.ingredients) {
      assert.ok(boughtIds.has(ing.articleId), `Missing ${ing.articleId} in groceries`);
      usedIds.add(ing.articleId);
    }
  }
  for (const id of boughtIds) {
    assert.ok(usedIds.has(id) || breakfastIds.has(id), `Unused grocery item ${id}`);
  }

  // Friday evening & weekend completely empty
  for (const d of [day8, day9, day10]) {
    assert.equal(d.sportRecommande, null);
    assert.equal(d.repas, null);
  }

  // Persistence check
  clearGroceryChecks('2027-01-04');
  let checks = setGroceryCheck('2027-01-04', 'oeufs-6', true);
  checks = setGroceryCheck('2027-01-04', 'feta-150', true);
  assert.deepEqual(getGroceryChecks('2027-01-04'), checks);
  assert.equal(computeGroceryTotals(day4.courses, checks).panierEstime, 4.75);
  clearGroceryChecks('2027-01-04');
});

test('UI & CSS contain zero banned mentions, zero gradients, and restored green palette hexes', () => {
  const uiFiles = [
    'index.html',
    'js/app.js',
    'js/feedback.js',
    'js/groceries.js',
    'js/meal.js',
    'js/recap.js',
    'css/tokens.css',
    'css/layout.css',
    'css/components.css',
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
    'Médiathèque',
    'Commencer la séance',
  ];
  for (const banned of bannedStrings) {
    assert.equal(
      combinedUi.toLowerCase().includes(banned.toLowerCase()),
      false,
      `Forbidden string "${banned}" found in UI/CSS!`
    );
  }
  const tokensCss = fs.readFileSync(path.join(rootDir, 'css/tokens.css'), 'utf8').toLowerCase();
  for (const hex of ['#f6f3ec', '#1e5b45', '#2fa36b', '#ff6b4a', '#ffc53d', '#dce8df']) {
    assert.equal(tokensCss.includes(hex), true, `Missing required palette hex ${hex}`);
  }
});

test('Meal feedback storage, deduplicated Muse export text, and meal-based monthly recap', () => {
  const f1 = saveMealFeedback({
    date: '2027-01-05',
    titre: 'Wraps au thon, fromage frais et crudités',
    note: 'aime',
    commentaire: 'Super bon et rapide',
  });
  const f2 = saveMealFeedback({
    date: '2027-01-06',
    titre: "Wraps chauds à l'omelette, fromage frais et crudités",
    note: 'moyen',
    commentaire: '',
  });
  assert.equal(getMealFeedback('2027-01-05').note, 'aime');
  assert.equal(getUnsentFeedbacks().length, 2);

  assert.equal(
    formatFeedbackLine(f1),
    "Repas du mardi 5 janvier — Wraps au thon, fromage frais et crudités : j'ai aimé. Commentaire : Super bon et rapide"
  );

  // Deduplication
  assert.equal(buildFeedbackExportText([f1, f1, f2]).split('\n').length, 2);

  // Mark sent then edit -> unsent again
  markFeedbacksSent([f1.key, f2.key]);
  assert.equal(getUnsentFeedbacks().length, 0);
  saveMealFeedback({ date: '2027-01-05', note: 'aime', commentaire: 'Encore meilleur' });
  assert.equal(getUnsentFeedbacks().length, 1);

  // End-of-month recap eligibility & meal computation
  assert.equal(getMonthRecapEligibility('2026-12-29', {}), null);
  assert.equal(getMonthRecapEligibility('2027-01-18', {}), null);
  assert.deepEqual(getMonthRecapEligibility('2027-01-31', {}), {
    monthKey: '2027-01',
    monthLabel: 'janvier 2027',
  });
  assert.equal(getMonthRecapEligibility('2027-01-31', { '2027-01': true }), null);

  const empty = computeMonthlyRecap('2027-01', {});
  assert.equal(empty.repasSuivis, 0);
  assert.equal(empty.tendanceEstimee, null);

  const filled = computeMonthlyRecap('2027-01', getAllFeedbacks());
  assert.equal(filled.repasSuivis, 2);
  assert.equal(filled.aimes, 1);
  assert.equal(filled.moyens, 1);
  assert.ok(filled.platsPreferes.includes('Wraps au thon, fromage frais et crudités'));
  assert.ok(filled.tendanceEstimee.includes('à'));
});
