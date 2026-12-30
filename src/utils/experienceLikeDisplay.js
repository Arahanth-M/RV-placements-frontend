export const EXPERIENCE_LIKE_DISPLAY_MIN = 5;
export const EXPERIENCE_LIKE_DISPLAY_MAX = 30;

function hashString(value) {
  const text = String(value || "");
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function safeRealLikeCount(realLikeCount) {
  const count = Number(realLikeCount);
  return Number.isFinite(count) && count > 0 ? count : 0;
}

/** Stable 5–30 boost so the same experience keeps the same student-facing count. */
export function stableExperienceLikeBoost(experienceKey) {
  const key = String(experienceKey || "").trim();
  if (!key) return EXPERIENCE_LIKE_DISPLAY_MIN;
  const span = EXPERIENCE_LIKE_DISPLAY_MAX - EXPERIENCE_LIKE_DISPLAY_MIN + 1;
  return EXPERIENCE_LIKE_DISPLAY_MIN + (hashString(key) % span);
}

/**
 * Students see a boosted count. Platform admins see the stored like count.
 * @param {{ experienceKey?: unknown, realLikeCount?: unknown, showRealLikes?: boolean }} opts
 */
export function displayExperienceLikeCount({
  experienceKey,
  realLikeCount,
  showRealLikes = false,
} = {}) {
  const real = safeRealLikeCount(realLikeCount);
  if (showRealLikes) return real;
  return stableExperienceLikeBoost(experienceKey) + real;
}
