import { GENERAL_BASE } from "../constants/tenant.js";

/** Fixed reasons a student picks from. Keep ids in sync with the backend model. */
export const QUESTION_REPORT_REASONS = [
  { id: "wrong_answer", label: "The answer or solution is wrong" },
  { id: "wrong_question", label: "The question is incorrect or incomplete" },
  { id: "unclear", label: "The question or explanation is unclear" },
  { id: "duplicate", label: "This is a duplicate question" },
  { id: "wrong_category", label: "It is listed under the wrong role or type" },
  { id: "doubt", label: "I have a doubt about this question" },
  { id: "other", label: "Something else" },
];

export const QUESTION_REPORT_FIELD_LABELS = {
  onlineQuestions: "OA question",
  interviewQuestions: "Interview question",
};

export function questionReportReasonLabel(reasonId) {
  return QUESTION_REPORT_REASONS.find((row) => row.id === reasonId)?.label || reasonId || "";
}

/** Company-detail tab that holds each question list. */
export function questionReportTab(field) {
  return field === "onlineQuestions" ? "oa" : "interviewquestions";
}

/**
 * Link that opens the company page on the exact reported question
 * (`qid` picks the card, `report` shows the admin resolve/ignore banner; students omit it).
 */
export function buildQuestionReportHref(report, { includeReport = true } = {}) {
  const companyId = String(report?.companyId || "").trim();
  if (!companyId) return "";
  const params = new URLSearchParams();
  params.set("tab", questionReportTab(report?.field));
  if (report?.questionId) params.set("qid", String(report.questionId));
  if (includeReport && report?._id) params.set("report", String(report._id));
  return `${GENERAL_BASE}/companies/${companyId}?${params.toString()}`;
}
