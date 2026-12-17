/**
 * Date & Timezone Utilities — STEP UP ACADEMY
 * All calendar dates are normalized to the academy's local timezone: Asia/Kolkata (IST).
 */

export const ACADEMY_TIMEZONE = 'Asia/Kolkata';

const istDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ACADEMY_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const istDisplayFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: ACADEMY_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const istFullHeaderFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: ACADEMY_TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/**
 * Returns today's calendar date in Asia/Kolkata as YYYY-MM-DD.
 */
export function getTodayIST(now: Date = new Date()): string {
  return istDateFormatter.format(now);
}

/**
 * Returns current month in Asia/Kolkata as YYYY-MM.
 */
export function getCurrentMonthIST(now: Date = new Date()): string {
  return getTodayIST(now).slice(0, 7);
}

/**
 * Formats a YYYY-MM-DD date string for display (e.g., "17 Dec 2026").
 */
export function formatDisplayDateIST(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  // Construct UTC noon to avoid any local DST/offset shifting when formatting in IST
  const utcNoon = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return istDisplayFormatter.format(utcNoon);
}

/**
 * Formats today's full header (e.g., "Thursday, 17 December 2026").
 */
export function formatTodayHeaderIST(now: Date = new Date()): string {
  return istFullHeaderFormatter.format(now);
}

/**
 * Shifts a YYYY-MM-DD calendar date by `deltaDays` days.
 */
export function shiftDateIST(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns the Monday–Sunday week range (YYYY-MM-DD) containing `referenceDateStr`.
 */
export function getWeekRangeIST(referenceDateStr: string): { start: string; end: string } {
  const [y, m, d] = referenceDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayOfWeek = dt.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = shiftDateIST(referenceDateStr, diffToMonday);
  const end = shiftDateIST(start, 6);
  return { start, end };
}

/**
 * Returns the exact first and last calendar date (YYYY-MM-DD) of a given YYYY-MM month.
 */
export function getMonthRangeIST(yearMonth: string): { start: string; end: string } {
  const [y, m] = yearMonth.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  return {
    start: `${y}-${mm}-01`,
    end: `${y}-${mm}-${dd}`,
  };
}
