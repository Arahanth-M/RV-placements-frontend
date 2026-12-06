import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { platformAdminAPI } from "../../utils/api";
import { GENERAL_BASE } from "../../constants/tenant.js";
import {
  QUESTION_REPORT_FIELD_LABELS,
  questionReportReasonLabel,
} from "../../utils/questionReport.js";

export function reportStatusClass(status) {
  if (status === "resolved") return "bg-emerald-500/15 text-emerald-600";
  if (status === "ignored") return "bg-slate-500/15 text-slate-500";
  return "bg-amber-500/15 text-amber-700";
}

export function formatReportTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Shown to platform admins on the company page when they arrive from a report link
 * (?report=<id>). They can fix the question with the normal edit icon, then resolve here.
 */
export default function PlatformReportedQuestionBanner({ reportId, questionFound = true }) {
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [note, setNote] = useState("");
  const [resolveSimilar, setResolveSimilar] = useState(true);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const { data } = await platformAdminAPI.getQuestionReport(reportId);
      setReport(data);
      setNote(data?.adminNote || "");
    } catch (err) {
      setReport(null);
      setLoadError(err?.response?.data?.error || "Could not load this report.");
    }
  }, [reportId]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (action) => {
    setBusy(true);
    setActionError("");
    try {
      const { data } = await platformAdminAPI.updateQuestionReport(reportId, {
        action,
        note,
        resolveSimilar: action !== "reopen" && resolveSimilar,
      });
      if (data?.report) setReport(data.report);
    } catch (err) {
      setActionError(err?.response?.data?.error || "Could not update this report.");
    } finally {
      setBusy(false);
    }
  };

  const backToReports = () => navigate(`${GENERAL_BASE}/admin/dashboard?tab=question-reports`);

  if (loadError) {
    return (
      <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-500">
        {loadError}
      </div>
    );
  }
  if (!report) {
    return <div className="mb-4 h-20 shimmer-box rounded-xl" aria-busy="true" />;
  }

  const isOpen = report.status === "open";
  const others = Math.max(0, (report.sameQuestionOpenCount || 0) - (isOpen ? 1 : 0));

  return (
    <section
      className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-theme-primary"
      aria-label="Reported question"
      data-testid="reported-question-banner"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Reported question</span>
        <span className="rounded-full bg-theme-card px-2 py-0.5 text-xs font-medium text-theme-secondary">
          {QUESTION_REPORT_FIELD_LABELS[report.field] || "Question"}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${reportStatusClass(report.status)}`}
        >
          {report.status}
        </span>
        <button
          type="button"
          onClick={backToReports}
          className="ml-auto text-xs font-medium text-theme-accent hover:underline"
        >
          All reports
        </button>
      </div>

      <p className="mt-2 font-medium">{questionReportReasonLabel(report.reason)}</p>
      {report.reason === "other" ? (
        <p className="mt-1 text-theme-secondary">
          The student chose “Something else”. Reach out to them to find out what went wrong.
        </p>
      ) : null}
      <p className="mt-1 text-xs text-theme-muted">
        Reported by {report.reportedBy?.name || "a student"}
        {report.reportedBy?.email ? ` (${report.reportedBy.email})` : ""} ·{" "}
        {formatReportTime(report.createdAt)}
      </p>

      {!questionFound ? (
        <p className="mt-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-500">
          This question is no longer on the page. It may have been deleted. You can still close the
          report.
        </p>
      ) : isOpen ? (
        <p className="mt-2 text-xs text-theme-secondary">
          The question is opened and highlighted below. Use its edit icon to fix it, then press
          Resolve.
        </p>
      ) : null}

      {isOpen ? (
        <div className="mt-3 space-y-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 1000))}
            rows={2}
            placeholder="Note for the record (optional)"
            className="w-full rounded-lg border border-theme bg-theme-input px-3 py-2 text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:ring-2 focus:ring-theme-accent"
          />
          {others > 0 ? (
            <label className="flex items-center gap-2 text-xs text-theme-secondary">
              <input
                type="checkbox"
                checked={resolveSimilar}
                onChange={(e) => setResolveSimilar(e.target.checked)}
              />
              Also close {others} other open report{others === 1 ? "" : "s"} on this question
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void act("resolve")}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              Resolve
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act("ignore")}
              className="rounded-lg border border-theme px-4 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-60"
            >
              Ignore
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {report.adminNote ? (
            <span className="text-xs text-theme-secondary">Note: {report.adminNote}</span>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void act("reopen")}
            className="rounded-lg border border-theme px-3 py-1.5 text-xs font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-60"
          >
            Reopen
          </button>
        </div>
      )}

      {actionError ? <p className="mt-2 text-xs text-red-500">{actionError}</p> : null}
    </section>
  );
}
