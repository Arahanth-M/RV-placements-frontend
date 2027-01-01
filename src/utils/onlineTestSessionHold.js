const HOLD_KEY = "onlineTestSessionHold";
/** Hold cannot outlive a 60-minute test plus a short buffer if the tab crashes. */
const HOLD_MAX_MS = 70 * 60 * 1000;
let holds = 0;

function readHoldStartedAt() {
  try {
    const raw = localStorage.getItem(HOLD_KEY);
    if (!raw) return 0;
    if (raw === "1") return Date.now();
    const started = Number(raw);
    return Number.isFinite(started) ? started : 0;
  } catch {
    return 0;
  }
}

function holdStillFresh() {
  const started = readHoldStartedAt();
  if (!started) return false;
  if (Date.now() - started > HOLD_MAX_MS) {
    try {
      localStorage.removeItem(HOLD_KEY);
    } catch {
      // ignore storage failures
    }
    return false;
  }
  return true;
}

/** Keep the 7-hour login session from auto-logging the student out during a hiring test. */
export function beginOnlineTestSessionHold() {
  holds += 1;
  try {
    if (!holdStillFresh()) localStorage.setItem(HOLD_KEY, String(Date.now()));
  } catch {
    // ignore storage failures
  }
}

export function endOnlineTestSessionHold() {
  holds = Math.max(0, holds - 1);
  if (holds > 0) return;
  try {
    localStorage.removeItem(HOLD_KEY);
  } catch {
    // ignore storage failures
  }
}

export function isOnlineTestSessionHeld() {
  if (holds > 0) return true;
  return holdStillFresh();
}
