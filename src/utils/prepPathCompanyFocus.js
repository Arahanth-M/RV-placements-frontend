/**
 * PrepPath → company-card deep links (?tab=&focus=&from=preppath).
 */

export const PREP_PATH_COMPANY_TABS = new Set([
  "oa",
  "interview",
  "interviewquestions",
  "interviewexperience",
  "mustdo",
  "internship",
  "coding",
]);

/** All company-detail tabs that may be restored from `?tab=` after refresh. */
export const COMPANY_DETAIL_TABS = new Set([
  "about",
  "general",
  "stats",
  "recruitment",
  "oa",
  "coding",
  "interview",
  "interviewquestions",
  "interviewexperience",
  "internship",
  "mustdo",
  "quicklinks",
  "connect",
  "offcampus",
  "aiinterview",
]);

export function tabForPrepEvidence(sourceType, { isGeneral = false } = {}) {
  switch (String(sourceType || "").trim().toLowerCase()) {
    case "oa":
      return "oa";
    case "coding":
      return "coding";
    case "interview_question":
      return isGeneral ? "interviewquestions" : "interview";
    case "interview_experience":
      return isGeneral ? "interviewexperience" : "interview";
    case "must_do":
      return "mustdo";
    default:
      return null;
  }
}

export function normalizeFocusText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function textMatchesFocus(itemText, focus) {
  const item = normalizeFocusText(itemText);
  const needle = normalizeFocusText(focus);
  if (!item || !needle) return false;
  return item.includes(needle) || needle.includes(item);
}

export function findFocusIndex(items, focus, getText = (item) => item) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length || !normalizeFocusText(focus)) return -1;
  return list.findIndex((item) => textMatchesFocus(getText(item), focus));
}

export function displayPrepEvidenceLabel(label, { isGeneral } = {}) {
  const text = String(label || "").trim();
  if (!text) {
    return isGeneral ? "Seen on the platform" : "Seen in RVCE visit data";
  }
  if (isGeneral) {
    return text.replace("Seen in RVCE visit data", "Seen on the platform");
  }
  return text;
}

export function buildPrepPathMockInterviewHref(appPath, companyId, suggestion) {
  const id = String(companyId || "").trim();
  if (!id || typeof appPath !== "function") return "";
  const params = new URLSearchParams();
  params.set("companyId", id);
  const role = String(suggestion?.role || "").trim();
  if (role) params.set("role", role);
  const difficulty = String(suggestion?.difficulty || "").trim().toLowerCase();
  if (difficulty) params.set("difficulty", difficulty);
  const rounds = (Array.isArray(suggestion?.rounds) ? suggestion.rounds : [])
    .map((round) => (typeof round === "string" ? round : round?.type))
    .map((type) => String(type || "").trim())
    .filter((type) => type && type !== "HR");
  if (rounds.length) params.set("rounds", rounds.join(","));
  params.set("from", "preppath");
  return appPath(`/interviews?${params.toString()}`);
}

export function parsePrepPathMockPrefill(search) {
  let params;
  try {
    params =
      search instanceof URLSearchParams
        ? search
        : new URLSearchParams(String(search || "").replace(/^\?/, ""));
  } catch {
    params = new URLSearchParams();
  }
  const rounds = String(params.get("rounds") || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return {
    role: String(params.get("role") || "").trim(),
    difficulty: String(params.get("difficulty") || "")
      .trim()
      .toLowerCase(),
    rounds,
    fromPrepPath: params.get("from") === "preppath",
  };
}

/** Opens the /general company list on the card this PrepPath was generated for. */
export function buildPrepPathCompanyCardHref(appPath, companyId) {
  const id = String(companyId || "").trim();
  if (!id || typeof appPath !== "function") return "";
  const params = new URLSearchParams();
  params.set("card", id);
  return appPath(`/companystats?${params.toString()}`);
}

export function buildPrepPathCompanyHref(appPath, companyId, { tab, focus } = {}) {
  const id = String(companyId || "").trim();
  if (!id || typeof appPath !== "function") return "";
  const params = new URLSearchParams();
  if (tab && PREP_PATH_COMPANY_TABS.has(tab)) params.set("tab", tab);
  const snippet = String(focus || "").trim();
  if (snippet) params.set("focus", snippet.slice(0, 180));
  params.set("from", "preppath");
  return appPath(`/companies/${id}?${params.toString()}`);
}

export function prepPathReturnPath(pathname, search, planId) {
  const base = String(pathname || "").split("?")[0] || "/prep-path";
  const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  if (planId) params.set("plan", String(planId));
  const q = params.toString();
  return q ? `${base}?${q}` : base;
}

export function readCompanyFocusFromLocation(location) {
  let params;
  try {
    params = new URLSearchParams(location?.search || "");
  } catch {
    params = new URLSearchParams();
  }
  const tab = String(params.get("tab") || "").trim();
  return {
    tab: COMPANY_DETAIL_TABS.has(tab) ? tab : "",
    focus: String(params.get("focus") || "").trim(),
    /** Exact question id from a platform-admin report link (?qid=). */
    questionId: String(params.get("qid") || "").trim(),
    /** Report being reviewed by a platform admin (?report=). */
    reportId: String(params.get("report") || "").trim(),
    fromPrepPath:
      location?.state?.fromPrepPath === true || params.get("from") === "preppath",
  };
}

/** Persist the active company tab in the URL so refresh stays on the same tab. */
export function applyCompanyDetailTabParam(params, tabId) {
  if (!params) return params;
  const tab = String(tabId || "").trim();
  if (!tab || tab === "about" || !COMPANY_DETAIL_TABS.has(tab)) {
    params.delete("tab");
    return params;
  }
  params.set("tab", tab);
  return params;
}

export function copyPrepPathFocusParams(fromSearch, intoParams) {
  if (!intoParams) return intoParams;
  let current;
  try {
    current = new URLSearchParams(fromSearch || "");
  } catch {
    return intoParams;
  }
  for (const key of ["tab", "focus", "from"]) {
    const value = current.get(key);
    if (value) intoParams.set(key, value);
  }
  return intoParams;
}

export function scrollFocusNode(node) {
  if (!node || typeof node.scrollIntoView !== "function") return;
  requestAnimationFrame(() => {
    node.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

export const PREP_FOCUS_HIGHLIGHT_CLASS =
  "ring-2 ring-theme-accent bg-theme-accent/10";

