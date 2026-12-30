export const CONTENT_BOOKMARK_KINDS = [
  "onlineQuestions",
  "interviewQuestions",
  "interviewExperiences",
];

export const CONTENT_BOOKMARK_KIND_LABELS = {
  onlineQuestions: "OA question",
  interviewQuestions: "Interview question",
  interviewExperiences: "Interview experience",
};

export function bookmarkMapKey(kind, itemId) {
  const type = String(kind || "").trim();
  const id = String(itemId || "").trim();
  if (!type || !id) return "";
  return `${type}:${id}`;
}

export function bookmarkIdFromCompany(company, kind, itemId) {
  const key = bookmarkMapKey(kind, itemId);
  if (!key) return "";
  return String(company?.myBookmarks?.[key] || "").trim();
}

export function bookmarkCompanyHref(bookmark) {
  const companyId = String(bookmark?.companyId || "").trim();
  if (!companyId) return "";
  const params = new URLSearchParams();
  if (bookmark?.kind === "onlineQuestions") params.set("tab", "oa");
  else if (bookmark?.kind === "interviewQuestions") params.set("tab", "interviewquestions");
  else params.set("tab", "interviewexperience");
  if (bookmark?.itemId && bookmark.kind !== "interviewExperiences") {
    params.set("qid", String(bookmark.itemId));
  }
  return `/general/companies/${companyId}?${params.toString()}`;
}
