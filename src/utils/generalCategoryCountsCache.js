import { GENERAL_COMPANY_CATEGORIES } from "./generalCompanyCategory.js";

const STORAGE_KEY = "general_category_counts_v1";

/** Counts can differ per college, so keep one entry per signed-in user (or anonymous). */
function userKey(userId) {
  return userId != null && String(userId).trim() !== "" ? String(userId) : "anon";
}

/**
 * @param {unknown} raw
 * @returns {Record<string, number> | null}
 */
export function sanitizeCounts(raw) {
  if (!raw || typeof raw !== "object") return null;
  const out = {};
  for (const { id } of GENERAL_COMPANY_CATEGORIES) {
    const n = Number(raw[id]);
    if (!Number.isFinite(n) || n < 0) return null;
    out[id] = Math.trunc(n);
  }
  return out;
}

function readAll() {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Last known hub tile counts, shown immediately and refreshed in the background.
 * @param {unknown} userId
 * @returns {Record<string, number> | null}
 */
export function readGeneralCategoryCounts(userId) {
  return sanitizeCounts(readAll()[userKey(userId)]);
}

/**
 * @param {unknown} userId
 * @param {unknown} counts
 */
export function writeGeneralCategoryCounts(userId, counts) {
  const clean = sanitizeCounts(counts);
  if (!clean || typeof window === "undefined") return;
  try {
    const all = readAll();
    all[userKey(userId)] = clean;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Quota or private mode — counts just load from the API next time.
  }
}
