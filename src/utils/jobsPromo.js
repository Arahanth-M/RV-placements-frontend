/**
 * Upgrade popups on the public jobs page. Round 1 shows each eligible popup two
 * minutes apart; round 2 (on a later visit) five minutes apart; then never again.
 */

export const JOBS_PROMO_STORAGE_KEY = "jobsPromoPopups:v1";

const ROUND_INTERVAL_MS = Object.freeze({ 1: 2 * 60 * 1000, 2: 5 * 60 * 1000 });
const FINAL_ROUND = 2;

export const JOBS_PROMOS = Object.freeze([
  {
    id: "category",
    eyebrow: "Pick your dream sector",
    title: "Crack every company in the sector you love",
    body: "Fintech, Product-based, Semiconductors, AI/ML, Startups and more. Pick one sector and unlock previous-year questions and real interview experiences for every company in it.",
    price: "₹199",
  },
  {
    id: "mocks_or_prep_path",
    eyebrow: "Walk in interview-ready",
    title: "Rehearse the real interview before the real one",
    body: "Face AI mock interviews modelled on your dream company, or get a day-by-day PrepPath roadmap built just for you. Plus every one of 300+ company cards and an unlimited behavioural coach.",
    price: "₹399",
  },
  {
    id: "all_premium",
    eyebrow: "Everything. One price.",
    title: "From first application to final offer",
    body: "300+ company cards, AI mock interviews, personalised PrepPath roadmaps, peer mock sessions and an unlimited behavioural coach. Your complete placement guide for less than a single outing with friends. What are you waiting for?",
    price: "₹599",
  },
]);

export const ALL_JOBS_PROMO_IDS = Object.freeze(JOBS_PROMOS.map((promo) => promo.id));

export function getJobsPromo(id) {
  return JOBS_PROMOS.find((promo) => promo.id === id) || null;
}

/**
 * Popups worth showing for a `/api/billing/access` payload (null = logged out).
 * Skips the plan a user already has and any cheaper plan it includes.
 */
export function eligibleJobsPromoIds(access) {
  if (!access) return [...ALL_JOBS_PROMO_IDS];
  const entitlements = Array.isArray(access.entitlements) ? access.entitlements : [];
  if (entitlements.some((row) => row?.planId === "all_premium")) return [];

  const summary = access.summary || {};
  const hasMidTier = Boolean(summary.allCards || summary.mocks || summary.prepPath);
  const hasCategory = Object.keys(summary.categories || {}).length > 0;

  const ids = [];
  if (!hasMidTier && !hasCategory) ids.push("category");
  if (!hasMidTier) ids.push("mocks_or_prep_path");
  ids.push("all_premium");
  return ids;
}

export function readJobsPromoState(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(JOBS_PROMO_STORAGE_KEY) || "null");
    const round = Number(parsed?.round);
    if (Number.isInteger(round) && round >= 1) {
      return { round, shown: Array.isArray(parsed.shown) ? parsed.shown.map(String) : [] };
    }
  } catch {
    /* corrupt value: start over */
  }
  return { round: 1, shown: [] };
}

export function writeJobsPromoState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(JOBS_PROMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable (private mode): popups just repeat next visit */
  }
}

export function jobsPromoIntervalMs(round) {
  return ROUND_INTERVAL_MS[round] || null;
}

export function nextJobsPromoId(state, eligibleIds) {
  if (!state || state.round > FINAL_ROUND) return null;
  return eligibleIds.find((id) => !state.shown.includes(id)) || null;
}

/** Record a closed popup; once every eligible popup is closed, advance to the next round. */
export function closeJobsPromo(state, id, eligibleIds) {
  const shown = state.shown.includes(id) ? state.shown : [...state.shown, id];
  if (eligibleIds.every((eligibleId) => shown.includes(eligibleId))) {
    return { round: state.round + 1, shown: [] };
  }
  return { round: state.round, shown };
}
