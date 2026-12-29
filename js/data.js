import {
  formatTimeDisplay,
  getDayNumber,
  getShortDayLabel,
  getWeekDates,
  timeToMinutes,
} from './date.js';

export const DEFAULT_LAUNCH_DATE = '2027-01-04';

export function getLaunchDate(planning) {
  return typeof planning?.debutApplication === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(planning.debutApplication)
    ? planning.debutApplication
    : DEFAULT_LAUNCH_DATE;
}

export function getDefaultDisplayDate(planning, realTodayIso) {
  const debut = getLaunchDate(planning);
  if (realTodayIso && realTodayIso < debut) {
    return debut;
  }
  return realTodayIso || debut;
}

export function getDayByDate(planning, dateIso) {
  if (!planning || !Array.isArray(planning.jours) || !dateIso) return null;
  return planning.jours.find((j) => j && j.date === dateIso) || null;
}

export function dayHasCourses(day) {
  return Boolean(day?.courses && Array.isArray(day.courses.articles) && day.courses.articles.length > 0);
}

export function dayHasSportSlot(day) {
  return Boolean(
    day?.sportRecommande &&
      typeof day.sportRecommande === 'object' &&
      (day.sportRecommande.debut || day.sportRecommande.libelle)
  );
}

/**
 * Always returns a full 7-day Monday-to-Sunday week from planning.jours
 * (permanent weekly organization, never collapsed to 2 days).
 */
export function getWeekDays(planning, referenceIso) {
  const weekDates = getWeekDates(referenceIso || getLaunchDate(planning));
  return weekDates.map((wd) => {
    const day = getDayByDate(planning, wd.iso);
    return {
      date: wd.iso,
      shortDay: getShortDayLabel(wd.iso),
      dayNum: getDayNumber(wd.iso),
      hasSportSlot: dayHasSportSlot(day),
      hasCourses: dayHasCourses(day),
      hasRepas: Boolean(day?.repas?.nom),
      day,
    };
  });
}

/**
 * Finds the active grocery list for the dedicated Courses tab (always accessible).
 * Supports either a top-level `coursesSemaine` object or the grocery day in the current week.
 */
export function getActiveGrocerySource(planning, referenceIso) {
  if (!planning) return null;

  if (
    planning.coursesSemaine &&
    Array.isArray(planning.coursesSemaine.articles) &&
    planning.coursesSemaine.articles.length > 0
  ) {
    return {
      date: planning.coursesSemaine.date || referenceIso || getLaunchDate(planning),
      courses: planning.coursesSemaine,
    };
  }

  const weekDays = getWeekDays(planning, referenceIso);
  const weekMatch = weekDays.find((wd) => wd.hasCourses);
  if (weekMatch) {
    return {
      date: weekMatch.date,
      courses: weekMatch.day.courses,
    };
  }

  const anyDay = Array.isArray(planning.jours)
    ? planning.jours.find((j) => dayHasCourses(j))
    : null;
  if (anyDay) {
    return {
      date: anyDay.date,
      courses: anyDay.courses,
    };
  }

  return null;
}

/**
 * Builds the strict chronological timeline for ONE single day (never mixes days).
 * Includes: cours, courses (if grocery day), sportRecommande (if recommended slot), repas (time marker).
 */
export function buildTimeline(day, { isRealToday = false, nowMinutes = null } = {}) {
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

  if (dayHasSportSlot(day)) {
    items.push({
      order: order++,
      kind: 'sport-slot',
      debut: day.sportRecommande.debut || '',
      fin: day.sportRecommande.fin || '',
      titre: day.sportRecommande.libelle || 'Sport recommandé',
      sub: day.sportRecommande.detail || '',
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
  try {
    const res = await fetch('./data/planning.json', { cache: 'no-cache' });
    if (!res.ok) {
      return {
        planning: null,
        error: 'Impossible de charger le planning pour le moment.',
      };
    }
    const planning = await res.json();
    if (!planning || !Array.isArray(planning.jours)) {
      return {
        planning: null,
        error: 'Le format du fichier de planning est invalide.',
      };
    }
    return { planning, error: null };
  } catch {
    return {
      planning: null,
      error: 'Impossible de charger le planning pour le moment.',
    };
  }
}
