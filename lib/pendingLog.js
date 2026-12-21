// "Save for later": a session log that could not be sent stays on this phone until it can be.
// One pending log per athlete, kept in localStorage. Browser storage can be missing or full,
// so every call is wrapped and failures just mean "nothing saved".
const key = (userId) => `px_pending_log_${userId}`;

export function savePendingLog(userId, body) {
  try { window.localStorage.setItem(key(userId), JSON.stringify({ body, savedAt: Date.now() })); return true; } catch { return false; }
}
export function loadPendingLog(userId) {
  try { const raw = window.localStorage.getItem(key(userId)); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function clearPendingLog(userId) {
  try { window.localStorage.removeItem(key(userId)); } catch { /* nothing to clear */ }
}
