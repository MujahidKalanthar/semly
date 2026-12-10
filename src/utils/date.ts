/**
 * Deterministic YYYYMMDD integer date-key utilities.
 * Safe across timezones and avoids Date parsing ambiguities.
 */

export function dateToDateKey(date: Date): number {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return y * 10000 + m * 100 + d;
}

export function todayDateKey(): number {
  return dateToDateKey(new Date());
}

export function dateKeyToDate(dateKey: number): Date {
  const y = Math.floor(dateKey / 10000);
  const m = Math.floor((dateKey / 100) % 100) - 1;
  const d = dateKey % 100;
  return new Date(y, m, d, 12, 0, 0, 0);
}

export function dateKeyOffsetDays(daysOffset: number, baseDateKey = todayDateKey()): number {
  const d = dateKeyToDate(baseDateKey);
  d.setDate(d.getDate() + daysOffset);
  return dateToDateKey(d);
}

/**
 * 1 = Monday .. 7 = Sunday
 */
export function dayOfWeekForDateKey(dateKey: number): number {
  const jsDay = dateKeyToDate(dateKey).getDay(); // 0 = Sun .. 6 = Sat
  return jsDay === 0 ? 7 : jsDay;
}

export function todayDayOfWeek(): number {
  return dayOfWeekForDateKey(todayDateKey());
}

export function currentMinutesOfDay(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function dayName(dayOfWeek: number, short = false): string {
  const full = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const abbr = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const idx = Math.max(1, Math.min(7, dayOfWeek)) - 1;
  return short ? abbr[idx] : full[idx];
}

export function formatDateKey(dateKey: number): string {
  return dateKeyToDate(dateKey).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDateKey(dateKey: number): string {
  return dateKeyToDate(dateKey).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMinutes(minutesFromMidnight: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, minutesFromMidnight));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const amPm = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 === 0 ? 12 : h24 > 12 ? h24 - 12 : h24;
  return `${h12}:${m.toString().padStart(2, '0')} ${amPm}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
