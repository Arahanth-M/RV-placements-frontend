import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaCheck, FaFlag, FaHourglassHalf } from "react-icons/fa";
import { companyAPI } from "../utils/api";
import { QUESTION_REPORT_REASONS } from "../utils/questionReport.js";

function formatResetDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
}

/** Shown instead of the form once the student has used all reports for the week. */
function WeeklyLimitPanel({ quota, onClose }) {
  const limit = Number(quota?.limit) || 5;
  const used = Math.min(limit, Number(quota?.used) || limit);
  const resetOn = formatResetDate(quota?.resetAt);
  return (
    <div data-testid="question-report-limit" role="alertdialog" aria-labelledby="report-limit-title">
      <div className="px-6 pb-2 pt-7 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-500">
          <FaHourglassHalf className="h-6 w-6" />
        </div>
        <h3 id="report-limit-title" className="mt-4 text-lg font-semibold text-theme-primary">
          Weekly report limit reached
        </h3>
        <p className="mt-2 text-sm text-theme-secondary">
          You can report up to {limit} questions per week. Reports that were already resolved, or
          that you undid, still count toward this limit.
        </p>

        <div className="mt-5 rounded-xl border border-theme bg-theme-hero px-4 py-3">
          <div className="flex items-center justify-center gap-2" aria-hidden="true">
            {Array.from({ length: limit }, (_, i) => (
              <span
                key={i}
                className={`h-2.5 w-8 rounded-full ${i < used ? "bg-amber-500" : "bg-theme-input"}`}
              />
            ))}
          </div>
          <p className="mt-2 text-xs font-medium text-theme-muted">
            {used} of {limit} reports used this week
          </p>
          {resetOn ? (
            <p className="mt-1 text-sm text-theme-primary">
              You can report again from <span className="font-semibold">{resetOn}</span>
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex justify-center px-6 pb-6 pt-4">
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="rounded-lg bg-indigo-600 px-6 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

/**
 * Flag button + dialog shown next to a /general OA or interview question.
 * `field` is "onlineQuestions" or "interviewQuestions"; `questionId` is the stored question id.
 * `existingReport` ({ reportId, status }) comes from the company payload when this student
 * already reported the question, so the button stays locked across refreshes and logins.
 */
export default function QuestionReportButton({
  companyId,
  field,
  questionId,
  questionLabel = "this question",
  existingReport = null,
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(existingReport);
  // Weekly allowance ({ limit, used, remaining, resetAt }); null until loaded.
  const [quota, setQuota] = useState(null);
  const existingKey = existingReport ? `${existingReport.reportId}:${existingReport.status}` : "";

  // Pick up a fresh state when the company data reloads (admin resolved it, student undid it).
  useEffect(() => {
    setReport(existingReport);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingKey]);

  if (!companyId || !questionId) return null;

  const close = () => {
    if (submitting) return;
    setOpen(false);
    setError("");
  };

  const limitReached = quota ? quota.remaining <= 0 : false;

  const openDialog = (event) => {
    event?.stopPropagation?.();
    setError("");
    setOpen(true);
    // Look up this week's allowance so a student at the cap sees the limit message straight away.
    companyAPI
      .getMyQuestionReports()
      .then(({ data }) => setQuota(data?.quota || null))
      .catch(() => {});
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!reason) {
      setError("Pick a reason first.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const { data } = await companyAPI.reportQuestion(companyId, {
        field,
        questionId,
        reason,
      });
      setReport({ reportId: data?.reportId || "", status: data?.status || "open" });
      setOpen(false);
      setReason("");
    } catch (err) {
      if (err?.response?.data?.code === "WEEKLY_REPORT_LIMIT") {
        setQuota(err.response.data.quota || { limit: 5, used: 5, remaining: 0 });
        return;
      }
      setError(err?.response?.data?.error || "Could not send your report. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (report) {
    const resolved = report.status === "resolved";
    return (
      <span
        title={
          resolved
            ? "You reported this question and the team has resolved it."
            : "You reported this question. You can undo it from View reported questions in your profile menu."
        }
        data-testid="question-report-status"
        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium ${
          resolved ? "text-emerald-400" : "text-amber-400"
        }`}
      >
        {resolved ? (
          <FaCheck className="h-3 w-3 shrink-0" />
        ) : (
          <FaFlag className="h-3 w-3 shrink-0" />
        )}
        <span className="hidden sm:inline">{resolved ? "Resolved" : "Reported"}</span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        title="Report a problem or ask a doubt about this question"
        aria-label={`Report ${questionLabel}`}
        data-testid="question-report-button"
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-700 hover:text-rose-300"
      >
        <FaFlag className="h-3 w-3 shrink-0" />
        <span className="hidden sm:inline">Report</span>
      </button>

      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-label="Report a question"
              onClick={close}
            >
              {limitReached ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md overflow-hidden rounded-2xl border border-theme bg-theme-card shadow-2xl"
                >
                  <WeeklyLimitPanel quota={quota} onClose={close} />
                </div>
              ) : (
              <form
                onSubmit={submit}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg overflow-hidden rounded-2xl border border-theme bg-theme-card shadow-2xl"
              >
                <div className="border-b border-theme px-6 py-4">
                  <h3 className="text-lg font-semibold text-theme-primary">Report this question</h3>
                  <p className="mt-1 text-sm text-theme-secondary">
                    Found a mistake or have a doubt? Pick the closest reason and the team will take a look.
                  </p>
                  {quota ? (
                    <p className="mt-2 text-xs font-medium text-theme-muted" data-testid="question-report-quota">
                      {quota.remaining} of {quota.limit} reports left this week
                    </p>
                  ) : null}
                </div>

                <div className="space-y-4 px-6 py-5">
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-sm font-semibold text-theme-primary">
                      What is the problem?
                    </legend>
                    {QUESTION_REPORT_REASONS.map((row) => (
                      <label
                        key={row.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                          reason === row.id
                            ? "border-theme-accent bg-theme-accent/10 text-theme-primary"
                            : "border-theme text-theme-secondary hover:bg-theme-hero"
                        }`}
                      >
                        <input
                          type="radio"
                          name="question-report-reason"
                          value={row.id}
                          checked={reason === row.id}
                          onChange={() => {
                            setReason(row.id);
                            setError("");
                          }}
                          className="mt-0.5 h-4 w-4 shrink-0"
                        />
                        <span>{row.label}</span>
                      </label>
                    ))}
                  </fieldset>

                  {reason === "other" ? (
                    <p
                      className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-2.5 text-sm text-theme-primary"
                      data-testid="question-report-other-notice"
                    >
                      Thanks for flagging this. Our team will get in touch with you to understand
                      the issue.
                    </p>
                  ) : null}

                  {error ? (
                    <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-500">
                      {error}
                    </p>
                  ) : null}
                </div>

                <div className="flex justify-end gap-2 border-t border-theme px-6 py-4">
                  <button
                    type="button"
                    onClick={close}
                    disabled={submitting}
                    className="rounded-lg border border-theme px-4 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {submitting ? "Sending…" : "Send report"}
                  </button>
                </div>
              </form>
              )}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
