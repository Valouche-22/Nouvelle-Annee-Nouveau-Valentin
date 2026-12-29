import { addMinutesToTime, formatTimeDisplay, timeToMinutes } from './date.js';

export const DEFAULT_SPORT_START = '2027-01-07';

export function buildExerciseMap(exerciseData) {
  const map = new Map();
  const list = Array.isArray(exerciseData?.exercices) ? exerciseData.exercices : [];
  for (const ex of list) {
    if (ex && typeof ex.id === 'string') {
      map.set(ex.id, ex);
    }
  }
  return { map, list };
}

export function isSportAllowedOnDate(dateIso, sportDebut = DEFAULT_SPORT_START) {
  if (!dateIso) return false;
  const gate = typeof sportDebut === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sportDebut)
    ? sportDebut
    : DEFAULT_SPORT_START;
  return dateIso >= gate;
}

function formatFallbackName(id) {
  if (!id || typeof id !== 'string') return 'Exercice';
  const spaced = id.replace(/[-_]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function resolveExercise(raw, libraryMap) {
  if (!raw || typeof raw !== 'object') return null;
  const base = raw.id && libraryMap?.has(raw.id) ? libraryMap.get(raw.id) : null;

  const inferredType =
    raw.type === 'duree' || raw.type === 'reps'
      ? raw.type
      : raw.duree != null
        ? 'duree'
        : raw.reps != null
          ? 'reps'
          : base?.type || 'reps';

  const series = Math.max(1, Number(raw.series ?? base?.seriesDefaut ?? 3) || 3);
  const repos = Math.max(0, Number(raw.repos ?? base?.reposDefaut ?? 45) || 0);

  const reps =
    inferredType === 'reps'
      ? Math.max(1, Number(raw.reps ?? base?.repsDefaut ?? 12) || 12)
      : null;

  const duree =
    inferredType === 'duree'
      ? Math.max(5, Number(raw.duree ?? base?.dureeDefaut ?? 30) || 30)
      : null;

  return {
    id: raw.id || base?.id || `custom-${Math.random().toString(36).slice(2, 8)}`,
    nom: raw.nom || base?.nom || formatFallbackName(raw.id),
    groupe: raw.groupe || base?.groupe || 'Haut du corps',
    sousGroupe: raw.sousGroupe || base?.sousGroupe || '',
    type: inferredType,
    series,
    reps,
    duree,
    repos,
    charge: raw.charge || '',
    materiel: raw.materiel || base?.materiel || '',
    animation: raw.animation || base?.animation || 'generic',
    illustration: raw.illustration || base?.illustration || '',
    consigne:
      raw.consigne ||
      base?.consigne ||
      'Garde un mouvement propre, contrôlé et respire régulièrement.',
  };
}

export function getEffectiveSport(day, sportDebut, libraryMap) {
  if (!day || !day.sport || typeof day.sport !== 'object') return null;
  if (!isSportAllowedOnDate(day.date, sportDebut)) return null;

  const rawExercises = Array.isArray(day.sport.exercices) ? day.sport.exercices : [];
  const exercices = rawExercises
    .map((item) => resolveExercise(item, libraryMap))
    .filter(Boolean);

  if (exercices.length === 0) return null;

  const groupes = Array.isArray(day.sport.groupes) && day.sport.groupes.length > 0
    ? day.sport.groupes
    : [...new Set(exercices.map((e) => e.groupe).filter(Boolean))];

  const debut = day.sport.debut || '';
  const dureeEstimee = Number(day.sport.dureeEstimee) || 30;
  const fin = day.sport.fin || (debut ? addMinutesToTime(debut, dureeEstimee) : '');

  return {
    debut,
    fin,
    dureeEstimee,
    titre: day.sport.titre || groupes.join(' · ') || 'Séance de sport',
    groupes,
    note: day.sport.note || '',
    exercices,
  };
}

export function getDayByDate(planning, dateIso) {
  if (!planning || !Array.isArray(planning.jours) || !dateIso) return null;
  return planning.jours.find((j) => j && j.date === dateIso) || null;
}

export function getAvailableDates(planning) {
  if (!planning || !Array.isArray(planning.jours)) return [];
  return planning.jours
    .map((j) => j?.date)
    .filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
}

export function buildTimeline(day, { sportDebut, libraryMap, isRealToday = false, nowMinutes = null, workoutDone = false } = {}) {
  if (!day) return [];
  const items = [];
  let order = 0;

  if (Array.isArray(day.cours)) {
    for (const c of day.cours) {
      if (!c || !c.titre) continue;
      items.push({
        order: order++,
        kind: 'cours',
        tag: c.type || 'Cours',
        debut: c.debut || '',
        fin: c.fin || '',
        titre: c.titre,
        sub: c.lieu || '',
        targetId: null,
      });
    }
  }

  if (Array.isArray(day.trajets)) {
    for (const t of day.trajets) {
      if (!t || !t.titre) continue;
      items.push({
        order: order++,
        kind: 'trajet',
        tag: 'Trajet',
        debut: t.debut || '',
        fin: t.fin || '',
        titre: t.titre,
        sub: t.lieu || '',
        targetId: null,
      });
    }
  }

  if (day.courses && Array.isArray(day.courses.articles) && day.courses.articles.length > 0) {
    const subParts = [day.courses.magasin, day.courses.arret].filter(Boolean);
    items.push({
      order: order++,
      kind: 'courses',
      tag: 'Courses',
      debut: day.courses.debut || '',
      fin: day.courses.fin || '',
      titre: `Courses · ${day.courses.articles.length} articles`,
      sub: subParts.join(' · '),
      targetId: 'section-courses',
    });
  }

  const effectiveSport = getEffectiveSport(day, sportDebut, libraryMap);
  if (effectiveSport) {
    items.push({
      order: order++,
      kind: 'sport',
      tag: workoutDone ? 'Terminé' : 'Sport',
      debut: effectiveSport.debut,
      fin: effectiveSport.fin,
      titre: effectiveSport.titre,
      sub: `${effectiveSport.dureeEstimee} min · ${effectiveSport.exercices.length} exercices`,
      targetId: 'section-sport',
      done: workoutDone,
    });
  }

  if (day.repas && day.repas.nom) {
    const totalPrep =
      (Number(day.repas.tempsPreparation) || 0) + (Number(day.repas.tempsCuisson) || 0);
    const subParts = [];
    if (totalPrep > 0) subParts.push(`${totalPrep} min`);
    if (Number(day.repas.proteines) > 0) subParts.push(`~${day.repas.proteines} g protéines`);
    items.push({
      order: order++,
      kind: 'repas',
      tag: 'Dîner',
      debut: day.repas.heure || '19:30',
      fin: '',
      titre: day.repas.nom,
      sub: subParts.join(' · '),
      targetId: 'section-repas',
    });
  }

  items.sort((a, b) => {
    const ma = timeToMinutes(a.debut);
    const mb = timeToMinutes(b.debut);
    if (ma === null && mb === null) return a.order - b.order;
    if (ma === null) return 1;
    if (mb === null) return -1;
    if (ma !== mb) return ma - mb;
    return a.order - b.order;
  });

  // Compute live status when viewing real current day
  if (isRealToday && Number.isFinite(nowMinutes)) {
    let foundCurrent = false;
    let foundNext = false;

    for (const item of items) {
      const start = timeToMinutes(item.debut);
      const end = timeToMinutes(item.fin) ?? (start !== null ? start + 45 : null);

      if (start === null) {
        item.status = 'upcoming';
        continue;
      }

      if (!foundCurrent && nowMinutes >= start && nowMinutes < end) {
        item.status = 'current';
        foundCurrent = true;
      } else if (nowMinutes >= end) {
        item.status = 'past';
      } else if (!foundCurrent && !foundNext && start > nowMinutes) {
        item.status = 'next';
        foundNext = true;
      } else {
        item.status = 'upcoming';
      }
    }
  } else {
    for (const item of items) {
      item.status = 'upcoming';
    }
  }

  return items.map((item) => ({
    ...item,
    debutDisplay: formatTimeDisplay(item.debut),
    finDisplay: item.fin ? formatTimeDisplay(item.fin) : '',
  }));
}

export function computeGroceryTotals(courses, checkedMap = {}) {
  const articles = Array.isArray(courses?.articles) ? courses.articles : [];
  let totalEstime = 0;
  let panierEstime = 0;
  let articlesCoches = 0;

  for (let i = 0; i < articles.length; i++) {
    const art = articles[i];
    const key = art.id || `article-${i}`;
    const price = Number(art.prix);
    const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
    totalEstime += safePrice;
    if (checkedMap[key]) {
      panierEstime += safePrice;
      articlesCoches += 1;
    }
  }

  const totalArticles = articles.length;
  const progressPct = totalArticles > 0 ? Math.round((articlesCoches / totalArticles) * 100) : 0;
  const budgetMax = Number(courses?.budgetMax) || 50;

  return {
    totalEstime: Math.round(totalEstime * 100) / 100,
    panierEstime: Math.round(panierEstime * 100) / 100,
    totalArticles,
    articlesCoches,
    progressPct,
    budgetMax,
    estAuDessusBudget: totalEstime > budgetMax,
  };
}

export async function fetchAppData({ forceNetwork = false } = {}) {
  const fetchOpts = forceNetwork ? { cache: 'no-store' } : { cache: 'no-cache' };

  const [planningRes, exercisesRes] = await Promise.allSettled([
    fetch('./data/planning.json', fetchOpts),
    fetch('./data/exercises.json'),
  ]);

  let exerciseData = { exercices: [] };
  if (exercisesRes.status === 'fulfilled' && exercisesRes.value.ok) {
    try {
      exerciseData = await exercisesRes.value.json();
    } catch {
      exerciseData = { exercices: [] };
    }
  }

  const { map: libraryMap, list: exerciseList } = buildExerciseMap(exerciseData);

  if (planningRes.status !== 'fulfilled' || !planningRes.value.ok) {
    return {
      planning: null,
      libraryMap,
      exerciseList,
      error: 'Impossible de charger le fichier de planning.',
    };
  }

  try {
    const planning = await planningRes.value.json();
    if (!planning || !Array.isArray(planning.jours)) {
      return {
        planning: null,
        libraryMap,
        exerciseList,
        error: 'Le format du fichier de planning est invalide.',
      };
    }
    return {
      planning,
      libraryMap,
      exerciseList,
      error: null,
    };
  } catch {
    return {
      planning: null,
      libraryMap,
      exerciseList,
      error: 'Le fichier de planning contient une erreur de syntaxe JSON.',
    };
  }
}
