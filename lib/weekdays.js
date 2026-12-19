// Client-safe weekday helpers. The athlete picks which weekdays they throw
// (CEO, 2026-12-17). Stored in profiles.available_days as short names, in
// week order: ['Mon', 'Tue', 'Thu', 'Fri']. Monday = 0 ... Sunday = 6.

export const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** ['Mon','Thu'] -> [0, 3]. Unknown names are dropped; duplicates removed; week order. */
export function namesToIndexes(names) {
  const set = new Set();
  for (const n of Array.isArray(names) ? names : []) {
    const i = WEEKDAY_NAMES.indexOf(n);
    if (i >= 0) set.add(i);
  }
  return [...set].sort((a, b) => a - b);
}

/** [3, 0] -> ['Mon', 'Thu'] */
export function indexesToNames(indexes) {
  return [...new Set(indexes)].filter((i) => Number.isInteger(i) && i >= 0 && i <= 6).sort((a, b) => a - b).map((i) => WEEKDAY_NAMES[i]);
}

/** 'YYYY-MM-DD' -> weekday number, Monday = 0. Reads the date as written (no time zone shift). */
export function weekdayIndexOfDate(dateStr) {
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // Sunday = 0
  return (day + 6) % 7;
}

export function daysLabel(count) {
  return `${count} days`;
}

/** Returns an error message, or null when the picked weekdays are usable. */
export function checkWeekdays(names) {
  const idx = namesToIndexes(names);
  if (idx.length < 2) return 'Pick at least 2 days you can throw.';
  if (idx.length > 7) return 'Pick up to 7 days.';
  return null;
}

/** 'Mon, Thu' style text for a list of names. */
export function weekdaysText(names) {
  const idx = namesToIndexes(names);
  return idx.length === 7 ? 'Every day' : idx.map((i) => WEEKDAY_NAMES[i]).join(', ');
}

/** Local calendar date n days from today as 'YYYY-MM-DD'. */
export function localDateOffset(n = 0) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** 'YYYY-MM-DD' -> 'Today', 'Tomorrow' or 'Mon Dec 21'. */
export function startDayLabel(dateStr, offset) {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  const [y, m, d] = dateStr.split('-').map(Number);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${WEEKDAY_NAMES[weekdayIndexOfDate(dateStr)]} ${monthNames[m - 1]} ${d}`;
}
