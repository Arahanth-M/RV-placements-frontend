export function formatIst(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function apiErrorMessage(err, fallback) {
  const data = err?.response?.data;
  return data?.error || data?.message || fallback;
}

/** Grid status for one question in the test runner. */
export function questionStatus(answer) {
  const answered = (answer?.selectedOptionIds || []).length > 0;
  const marked = answer?.markedForReview === true;
  if (answered && marked) return "answered_marked";
  if (answered) return "answered";
  if (marked) return "marked";
  if (answer?.visited) return "not_answered";
  return "not_visited";
}

export const QUESTION_STATUS_META = {
  not_visited: {
    label: "Not visited",
    className: "border-theme bg-theme-hero text-theme-secondary",
  },
  not_answered: {
    label: "Visited, not answered",
    className: "border-red-500 bg-red-500 text-white",
  },
  answered: {
    label: "Answered",
    className: "border-emerald-500 bg-emerald-500 text-white",
  },
  marked: {
    label: "Marked for review",
    className: "border-violet-500 bg-violet-500 text-white",
  },
  answered_marked: {
    label: "Answered & marked for review",
    className: "border-violet-500 bg-violet-500 text-white ring-2 ring-emerald-400 ring-offset-1",
  },
};

export const SUBMIT_REASON_TEXT = {
  manual: "You submitted the test.",
  time_up: "Time ran out, so your saved answers were submitted automatically.",
  violations:
    "The test was submitted automatically because full screen was exited or the tab was switched too many times.",
  left: "The test was submitted automatically because you left, closed, or refreshed the test page.",
  disconnected:
    "The test was submitted automatically because the internet connection stayed down for more than 30 seconds.",
};

/** Set when the test disappears mid-attempt (deleted by the organisers). */
export const TEST_WITHDRAWN = "withdrawn";

/** iPhone/iPod browsers (all WebKit) only allow full screen for videos, never for a page. */
export function isIphone() {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPod/i.test(navigator.userAgent || "");
}

export function fullscreenSupported() {
  if (typeof document === "undefined" || isIphone()) return false;
  const el = document.documentElement;
  const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true;
  return Boolean(enabled && el && (el.requestFullscreen || el.webkitRequestFullscreen));
}

export const FULLSCREEN_UNSUPPORTED_TEXT =
  "This test needs full screen, which iPhones do not allow for websites. Please use an Android phone, " +
  "an iPad, or a laptop/desktop with Chrome, Edge, Firefox, or Safari.";

export async function enterFullscreen() {
  const el = document.documentElement;
  if (el.requestFullscreen) return el.requestFullscreen({ navigationUI: "hide" });
  if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
  throw new Error("Full screen is not supported in this browser.");
}

export function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function exitFullscreen() {
  try {
    if (document.exitFullscreen && document.fullscreenElement) await document.exitFullscreen();
    else if (document.webkitExitFullscreen && document.webkitFullscreenElement) {
      document.webkitExitFullscreen();
    }
  } catch {
    // already out of full screen
  }
}
