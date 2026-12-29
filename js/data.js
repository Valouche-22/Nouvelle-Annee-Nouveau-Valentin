import {
  addMinutesToTime,
  formatTimeDisplay,
  getDayNumber,
  getShortDayLabel,
  timeToMinutes,
} from './date.js';
import { normalizeSearch } from './ui.js';

export const DEFAULT_LAUNCH_DATE = '2027-01-04';
export const DEFAULT_LAUNCH_WEEK_END = '2027-01-10';
export const DEFAULT_SPORT_START = '2027-01-07';

export const STRENGTH_GROUPS = ['Pectoraux', 'Dos', 'Biceps', 'Triceps', 'Épaules', 'Abdos'];

export function buildExerciseCatalog(exerciseData) {
  const map = new Map();
  const list = Array.isArray(exerciseData?.exercices) ? exerciseData.exercices : [];
  for (const ex of list) {
    if (ex && typeof ex.id === 'string') {
      map.set(ex.id, ex);
    }
  }
  const strengthList = list.filter((ex) => ex.categorie === 'musculation' || (!ex.categorie && ex.groupe !== 'Échauffement' && ex.groupe !== 'Retour au calme'));
  const mobilityList = list.filter((ex) => ex.categorie === 'echauffement' || ex.categorie === 'retour');

  const groupCounts = { Tous: strengthList.length };
  for (const g of STRENGTH_GROUPS) {
    groupCounts[g] = strengthList.filter((ex) => ex.groupe === g).length;
  }

  return { map, list, strengthList, mobilityList, groupCounts };
}

/**
 * Pure client-side search & multi-facet filtering for the 120+ exercise library.
 * Matches French name, synonyms, primary/secondary groups, and equipment.
 */
export function filterExercises(
  strengthList,
  {
    query = '',
    group = 'Tous',
    equipment = 'Tous',
    level = 'Tous',
    moveType = 'Tous',
    onlyFavorites = false,
    favoritesSet = new Set(),
  } = {}
) {
  const q = normalizeSearch(query);
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  return (Array.isArray(strengthList) ? strengthList : []).filter((ex) => {
    if (group !== 'Tous' && ex.groupe !== group) return false;

    if (equipment === 'Studio') {
      if (!ex.studioCompatible) return false;
    } else if (equipment !== 'Tous' && ex.materielCategorie !== equipment) {
      return false;
    }

    if (level !== 'Tous' && ex.niveau !== level) return false;
    if (moveType !== 'Tous' && ex.typeMouvement !== moveType) return false;
    if (onlyFavorites && !favoritesSet.has(ex.id)) return false;

    if (tokens.length > 0) {
      const hay = normalizeSearch(
        [
          ex.nom,
          ex.groupe,
          ...(ex.groupesSecondaires || []),
          ...(ex.synonymes || []),
          ex.materiel,
          ex.materielCategorie,
        ].join(' ')
      );
      if (!tokens.every((t) => hay.includes(t))) return false;
    }

    return true;
  });
}

export function getLaunchBounds(planning) {
  const debut =
    typeof planning?.debutApplication === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(planning.debutApplication)
      ? planning.debutApplication
      : DEFAULT_LAUNCH_DATE;
  const finSemaine =
    typeof planning?.finSemaineLancement === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(planning.finSemaineLancement)
      ? planning.finSemaineLancement
      : DEFAULT_LAUNCH_WEEK_END;
  return { debut, finSemaine };
}

export function getDefaultDisplayDate(planning, realTodayIso) {
  const { debut } = getLaunchBounds(planning);
  if (realTodayIso && realTodayIso < debut) {
    return debut;
  }
  return realTodayIso || debut;
}

export function isFirstWeekMode(planning, realTodayIso) {
  const { debut, finSemaine } = getLaunchBounds(planning);
  if (!realTodayIso || realTodayIso > finSemaine) {
    return false;
  }
  const days = getLaunchWeekDays(planning);
  return days.length >= 3 && days.some((d) => d.date >= debut && d.date <= finSemaine);
}

export function getLaunchWeekDays(planning) {
  const { debut, finSemaine } = getLaunchBounds(planning);
  const sportDebut = planning?.sportDebut || DEFAULT_SPORT_START;
  if (!planning || !Array.isArray(planning.jours)) return [];
  return planning.jours
    .filter((j) => j && typeof j.date === 'string' && j.date >= debut && j.date <= finSemaine)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((j) => ({
      date: j.date,
      typeJour: j.typeJour || 'arradon',
      shortDay: getShortDayLabel(j.date),
      dayNum: getDayNumber(j.date),
      hasSport: Boolean(j.sport && isSportAllowedOnDate(j.date, sportDebut)),
      hasCourses: dayHasCourses(j),
      hasRepas: Boolean(j.repas?.nom),
      coursCount: Array.isArray(j.cours) ? j.cours.length : 0,
      day: j,
    }));
}

export function isSportAllowedOnDate(dateIso, sportDebut = DEFAULT_SPORT_START) {
  if (!dateIso) return false;
  const gate =
    typeof sportDebut === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sportDebut)
      ? sportDebut
      : DEFAULT_SPORT_START;
  return dateIso >= gate;
}

function formatFallbackName(id) {
  if (!id || typeof id !== 'string') return 'Exercice';
  const spaced = id.replace(/[-_]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function resolveExercise(raw, libraryMap, phaseType = 'exercice') {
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

  const defaultSeries = phaseType === 'exercice' ? (base?.seriesDefaut ?? 3) : 1;
  const series = Math.max(1, Number(raw.series ?? defaultSeries) || 1);
  const defaultRepos = phaseType === 'retour' ? 0 : (base?.reposDefaut ?? 45);
  const repos = Math.max(0, Number(raw.repos ?? defaultRepos) || 0);

  const reps =
    inferredType === 'reps'
      ? Math.max(1, Number(raw.reps ?? base?.repsDefaut ?? 10) || 10)
      : null;

  const duree =
    inferredType === 'duree'
      ? Math.max(5, Number(raw.duree ?? base?.dureeDefaut ?? 30) || 30)
      : null;

  const consignes =
    Array.isArray(raw.consignes) && raw.consignes.length > 0
      ? raw.consignes
      : Array.isArray(base?.consignes)
        ? base.consignes
        : [];

  return {
    id: raw.id || base?.id || `custom-${Math.random().toString(36).slice(2, 8)}`,
    nom: raw.nom || base?.nom || formatFallbackName(raw.id),
    groupe: raw.groupe || base?.groupe || 'Haut du corps',
    groupesSecondaires: raw.groupesSecondaires || base?.groupesSecondaires || [],
    niveau: raw.niveau || base?.niveau || 'Débutant',
    typeMouvement: raw.typeMouvement || base?.typeMouvement || 'Polyarticulaire',
    studioCompatible: raw.studioCompatible ?? base?.studioCompatible ?? true,
    phaseType,
    type: inferredType,
    series,
    reps,
    duree,
    fourchette: raw.fourchette || base?.fourchette || '',
    formatHabituel: raw.formatHabituel || base?.formatHabituel || '',
    repos,
    charge: raw.charge || '',
    materiel: raw.materiel || base?.materiel || '',
    materielCategorie: raw.materielCategorie || base?.materielCategorie || '',
    video: raw.video || base?.video || '',
    youtubeId: raw.youtubeId || base?.youtubeId || '',
    poster: raw.poster || base?.poster || '',
    videoSource: raw.videoSource || base?.videoSource || null,
    videoLicence: raw.videoLicence || base?.videoLicence || null,
    consigne:
      raw.consigne ||
      base?.consigne ||
      consignes[1] ||
      'Mouvement propre, contrôlé, respiration régulière.',
    consignes,
    erreurFrequente: raw.erreurFrequente || base?.erreurFrequente || '',
  };
}

export function getEffectiveSport(day, sportDebut, libraryMap) {
  if (!day || !day.sport || typeof day.sport !== 'object') return null;
  if (!isSportAllowedOnDate(day.date, sportDebut)) return null;

  const rawMain = Array.isArray(day.sport.exercices) ? day.sport.exercices : [];
  const exercices = rawMain
    .map((item) => resolveExercise(item, libraryMap, 'exercice'))
    .filter(Boolean);

  if (exercices.length === 0) return null;

  const rawWarmup =
    Array.isArray(day.sport.echauffement) && day.sport.echauffement.length > 0
      ? day.sport.echauffement
      : [{ id: 'echauffement-epaules', duree: 120, repos: 15 }];
  const echauffement = rawWarmup
    .map((item) => resolveExercise(item, libraryMap, 'echauffement'))
    .filter(Boolean);

  const rawCooldown =
    Array.isArray(day.sport.retourAuCalme) && day.sport.retourAuCalme.length > 0
      ? day.sport.retourAuCalme
      : [{ id: 'retour-calme', duree: 120, repos: 0 }];
  const retourAuCalme = rawCooldown
    .map((item) => resolveExercise(item, libraryMap, 'retour'))
    .filter(Boolean);

  const groupes =
    Array.isArray(day.sport.groupes) && day.sport.groupes.length > 0
      ? day.sport.groupes
      : [...new Set(exercices.map((e) => e.groupe).filter(Boolean))];

  const debut = day.sport.debut || '';
  const dureeEstimee = Number(day.sport.dureeEstimee) || 30;
  const fin = day.sport.fin || (debut ? addMinutesToTime(debut, dureeEstimee) : '');
  const caloriesEstimees =
    Number(day.sport.caloriesEstimees) > 0
      ? Math.round(Number(day.sport.caloriesEstimees) / 10) * 10
      : Math.round((dureeEstimee * 5) / 10) * 10;

  return {
    debut,
    fin,
    dureeEstimee,
    caloriesEstimees,
    titre: day.sport.titre || groupes.join(' · ') || 'Séance',
    groupes,
    materiel: day.sport.materiel || '',
    echauffement,
    exercices,
    retourAuCalme,
    sequence: [...echauffement, ...exercices, ...retourAuCalme],
  };
}

export function getDayByDate(planning, dateIso) {
  if (!planning || !Array.isArray(planning.jours) || !dateIso) return null;
  return planning.jours.find((j) => j && j.date === dateIso) || null;
}

export function dayHasCourses(day) {
  return Boolean(day?.courses && Array.isArray(day.courses.articles) && day.courses.articles.length > 0);
}

export function findNextWorkoutDay(planning, fromDateIso, libraryMap) {
  if (!planning || !Array.isArray(planning.jours)) return null;
  const sportDebut = planning.sportDebut || DEFAULT_SPORT_START;
  const sorted = [...planning.jours]
    .filter((j) => j && typeof j.date === 'string')
    .sort((a, b) => a.date.localeCompare(b.date));

  const upcoming = sorted.find(
    (j) => j.date >= (fromDateIso || '') && getEffectiveSport(j, sportDebut, libraryMap)
  );
  if (upcoming) return upcoming;
  return sorted.find((j) => getEffectiveSport(j, sportDebut, libraryMap)) || null;
}

/**
 * Strictly returns replacement exercises belonging to the SAME primary muscle group,
 * prioritizing studio-compatible exercises and those with local demonstration videos.
 */
export function getSwapAlternatives(currentExercise, strengthList, usedIds = []) {
  if (!currentExercise || !Array.isArray(strengthList)) return [];
  const used = new Set(usedIds);
  return strengthList
    .filter(
      (ex) =>
        ex.categorie === 'musculation' &&
        ex.id !== currentExercise.id &&
        ex.groupe === currentExercise.groupe &&
        !used.has(ex.id)
    )
    .sort((a, b) => {
      const score = (e) => (e.studioCompatible ? 4 : 0) + (e.video ? 2 : e.youtubeId ? 1 : 0);
      return score(b) - score(a) || a.nom.localeCompare(b.nom, 'fr');
    });
}

export function buildTimeline(
  day,
  { sportDebut, libraryMap, isRealToday = false, nowMinutes = null, workoutDone = false } = {}
) {
  if (!day) return [];
  const items = [];
  let order = 0;

  if (Array.isArray(day.cours)) {
    for (const c of day.cours) {
      if (!c || !c.titre) continue;
      const subParts = [c.type, c.enseignant].filter(Boolean);
      items.push({
        order: order++,
        kind: 'cours',
        debut: c.debut || '',
        fin: c.fin || '',
        titre: c.titre,
        sub: subParts.join(' · '),
      });
    }
  }

  if (dayHasCourses(day)) {
    items.push({
      order: order++,
      kind: 'courses',
      debut: day.courses.debut || '',
      fin: day.courses.fin || '',
      titre: 'Courses',
      sub: `${day.courses.articles.length} articles`,
    });
  }

  const effectiveSport = getEffectiveSport(day, sportDebut, libraryMap);
  if (effectiveSport) {
    items.push({
      order: order++,
      kind: 'sport',
      debut: effectiveSport.debut,
      fin: effectiveSport.fin,
      titre: effectiveSport.titre,
      sub: `${effectiveSport.dureeEstimee} min`,
      done: workoutDone,
    });
  }

  if (day.repas && day.repas.nom) {
    items.push({
      order: order++,
      kind: 'repas',
      debut: day.repas.heure || '19:30',
      fin: '',
      titre: day.repas.nom,
      sub: '',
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

  return {
    totalEstime: Math.round(totalEstime * 100) / 100,
    panierEstime: Math.round(panierEstime * 100) / 100,
    totalArticles,
    articlesCoches,
    progressPct,
  };
}

export async function fetchAppData() {
  const [planningRes, exercisesRes] = await Promise.allSettled([
    fetch('./data/planning.json', { cache: 'no-cache' }),
    fetch('./data/exercises.json', { cache: 'no-cache' }),
  ]);

  let exerciseData = { exercices: [] };
  if (exercisesRes.status === 'fulfilled' && exercisesRes.value.ok) {
    try {
      exerciseData = await exercisesRes.value.json();
    } catch {
      exerciseData = { exercices: [] };
    }
  }

  const catalog = buildExerciseCatalog(exerciseData);

  if (planningRes.status !== 'fulfilled' || !planningRes.value.ok) {
    return {
      planning: null,
      catalog,
      error: 'Impossible de charger le planning pour le moment.',
    };
  }

  try {
    const planning = await planningRes.value.json();
    if (!planning || !Array.isArray(planning.jours)) {
      return {
        planning: null,
        catalog,
        error: 'Le format du fichier de planning est invalide.',
      };
    }
    return { planning, catalog, error: null };
  } catch {
    return {
      planning: null,
      catalog,
      error: 'Le fichier de planning contient une erreur de syntaxe JSON.',
    };
  }
}
