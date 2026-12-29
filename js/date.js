const DAYS_FR = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
];

const DAYS_SHORT_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

const MONTHS_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const MONTHS_SHORT_FR = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

const WEEK_LABELS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toLocalISODate(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseISODate(isoStr) {
  if (typeof isoStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
    return null;
  }
  const [y, m, d] = isoStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function addDays(isoStr, delta) {
  const dt = parseISODate(isoStr);
  if (!dt) return null;
  dt.setDate(dt.getDate() + delta);
  return toLocalISODate(dt);
}

export function getShortDayLabel(isoStr) {
  const dt = parseISODate(isoStr);
  if (!dt) return '';
  return DAYS_SHORT_FR[dt.getDay()];
}

export function getDayNumber(isoStr) {
  const dt = parseISODate(isoStr);
  return dt ? dt.getDate() : null;
}

export function formatDayTitle(isoStr, { includeYear = false } = {}) {
  const dt = parseISODate(isoStr);
  if (!dt) return isoStr || '';
  const weekday = DAYS_FR[dt.getDay()];
  const dayNum = dt.getDate() === 1 ? '1er' : String(dt.getDate());
  const month = MONTHS_FR[dt.getMonth()];
  const capitalized = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return includeYear
    ? `${capitalized} ${dayNum} ${month} ${dt.getFullYear()}`
    : `${capitalized} ${dayNum} ${month}`;
}

export function formatShortDate(isoStr, { includeYear = false } = {}) {
  const dt = parseISODate(isoStr);
  if (!dt) return isoStr || '';
  const dayNum = dt.getDate() === 1 ? '1er' : String(dt.getDate());
  const month = MONTHS_SHORT_FR[dt.getMonth()];
  return includeYear
    ? `${dayNum} ${month} ${dt.getFullYear()}`
    : `${dayNum} ${month}`;
}

export function formatMonthLabel(monthKey) {
  if (typeof monthKey !== 'string' || !/^\d{4}-\d{2}$/.test(monthKey)) {
    return monthKey || '';
  }
  const [y, m] = monthKey.split('-').map(Number);
  const month = MONTHS_FR[m - 1];
  return month ? `${month} ${y}` : monthKey;
}

export function isLastDayOfMonth(isoStr) {
  const next = addDays(isoStr, 1);
  return Boolean(next && next.endsWith('-01'));
}

export function getPreviousMonthKey(isoStr) {
  const dt = parseISODate(isoStr);
  if (!dt) return null;
  const prev = new Date(dt.getFullYear(), dt.getMonth() - 1, 1);
  return `${prev.getFullYear()}-${pad2(prev.getMonth() + 1)}`;
}

export function timeToMinutes(hhmm) {
  if (typeof hhmm !== 'string') return null;
  const match = hhmm.trim().match(/^(\d{1,2})[:hH](\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function formatTimeDisplay(hhmm) {
  const mins = timeToMinutes(hhmm);
  if (mins === null) return hhmm || '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function formatHourFr(hhmm) {
  const mins = timeToMinutes(hhmm);
  if (mins === null) return hhmm || '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${pad2(h)} h ${pad2(m)}`;
}

export function addMinutesToTime(hhmm, deltaMinutes) {
  const base = timeToMinutes(hhmm);
  if (base === null || !Number.isFinite(deltaMinutes)) return null;
  const total = (base + Math.round(deltaMinutes)) % (24 * 60);
  const safe = total < 0 ? total + 24 * 60 : total;
  return `${pad2(Math.floor(safe / 60))}:${pad2(safe % 60)}`;
}

export function getNowMinutes(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}

export function getWeekDates(referenceIso) {
  const dt = parseISODate(referenceIso);
  if (!dt) return [];
  const dayOfWeek = dt.getDay();
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + offsetToMonday);

  return WEEK_LABELS_FR.map((label, idx) => {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return {
      iso: toLocalISODate(cur),
      label,
      dayNum: cur.getDate(),
    };
  });
}

export function formatCountdown(seconds) {
  const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${pad2(m)}:${pad2(s)}`;
}

export function formatDurationSummary(seconds) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  if (safe < 60) return `${safe} s`;
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  if (rem === 0 || mins >= 10) {
    return `${Math.round(safe / 60)} min`;
  }
  return `${mins} min ${pad2(rem)}`;
}

export function formatPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${num.toFixed(2).replace('.', ',')} €`;
}
