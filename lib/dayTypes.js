// Client-safe day-type helpers. Deliberately does NOT import the algorithm
// engine: that would ship the Jaeger chart and every rule into the browser.

export const DAY_LABELS = {
  high_intent_plus: 'High Intent+',
  high_intent_plus_plus: 'High Intent++',
  long_toss: 'Long Toss',
  moderate: 'Moderate',
  moderate_prep: 'Moderate Prep',
  moderate_midslope: 'Moderate Midslope',
  light_catch: 'Light Catch',
  recovery: 'Recovery',
  bullpen: 'Bullpen',
  deload: 'Deload',
  off: 'Off',
  game: 'Game',
};

export const dayLabel = (t) => DAY_LABELS[t] ?? t ?? '—';

export function isRestSlot(s) {
  return !!s && (s.day_type === 'off' || s.status === 'skipped_soreness' || s.status === 'skipped_unavailable');
}

// Targets as the athlete sees them. Numbers come from the engine's stored
// session row; nothing here is computed client-side.
export function targetList(s) {
  if (!s) return [];
  const out = [];
  if (s.target_throw_count != null) {
    const range =
      s.target_throw_count_min != null && s.target_throw_count_max != null
        ? `${s.target_throw_count_min}+ (goal ${s.target_throw_count})`
        : `${s.target_throw_count}`;
    out.push(['Throws', range]);
  }
  if (s.target_distance != null) out.push(['Distance', `${Number(s.target_distance)} ft`]);
  if (s.target_velocity != null) out.push(['Velocity', `${Number(s.target_velocity)} mph`]);
  return out;
}

export async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}
