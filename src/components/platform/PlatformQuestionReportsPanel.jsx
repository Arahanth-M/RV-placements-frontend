import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { platformAdminAPI } from "../../utils/api";
import {
  QUESTION_REPORT_FIELD_LABELS,
  buildQuestionReportHref,
  questionReportReasonLabel,
} from "../../utils/questionReport.js";
import { formatReportTime, reportStatusClass } from "./PlatformReportedQuestionBanner.jsx";

const STATUS_TABS = [
  { id: "open", label: "Open" },
  { id: "resolved", label: "Resolved" },
  { id: "ignored", label: "Ignored" },
];

const PAGE_SIZE = 20;

function ReportCard({ report, busy, onOpen, onAct }) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const isOpen = report.status === "open";
  const others = Math.max(0, (report.sameQuestionOpenCount || 0) - (isOpen ? 1 : 0));
  const [resolveSimilar, setResolveSimilar] = useState(true);

  return (
    <li className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-theme-primary">{report.companyName || "Company"}</span>
        <span className="rounded-full bg-theme-hero px-2 py-0.5 text-xs font-medium text-theme-secondary">
          {QUESTION_REPORT_FIELD_LABELS[report.field] || "Question"}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${reportStatusClass(report.status)}`}
        >
          {report.status}
        </span>
        {isOpen && others > 0 ? (
          <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-500">
            +{others} more report{others === 1 ? "" : "s"} on this question
          </span>
        ) : null}
        <span className="ml-auto text-xs text-theme-muted">{formatReportTime(report.createdAt)}</span>
      </div>

      <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm text-theme-secondary">
        {report.questionSnapshot || "(question text unavailable)"}
      </p>

      <div className="mt-3 rounded-xl border border-theme bg-theme-input px-3 py-2.5 text-sm">
        <p className="font-medium text-theme-primary">{questionReportReasonLabel(report.reason)}</p>
        {report.reason === "other" ? (
          <p className="mt-1 text-theme-secondary">
            No details given. Contact the student to find out what went wrong.
          </p>
        ) : null}
        <p className="mt-1 text-xs text-theme-muted">
          {report.reportedBy?.name || "Student"}
          {report.reportedBy?.email ? ` · ${report.reportedBy.email}` : ""}
        </p>
      </div>

      {!isOpen && (report.adminNote || report.resolvedBy?.name) ? (
        <p className="mt-2 text-xs text-theme-muted">
          {report.resolvedBy?.name ? `By ${report.resolvedBy.name}` : ""}
          {report.resolvedAt ? ` · ${formatReportTime(report.resolvedAt)}` : ""}
          {report.adminNote ? ` · ${report.adminNote}` : ""}
        </p>
      ) : null}

      {noteOpen ? (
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
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onOpen(report)}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Go to question
        </button>
        {isOpen ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!noteOpen) {
                  setNoteOpen(true);
                  return;
                }
                void onAct(report, "resolve", { note, resolveSimilar });
              }}
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {noteOpen ? "Confirm resolve" : "Resolve"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAct(report, "ignore", { note, resolveSimilar })}
              className="rounded-lg border border-theme px-3.5 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-60"
            >
              Ignore
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAct(report, "reopen", {})}
            className="rounded-lg border border-theme px-3.5 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-60"
          >
            Reopen
          </button>
        )}
      </div>
    </li>
  );
}

export default function PlatformQuestionReportsPanel({ onCountsChanged }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ reports: [], total: 0, counts: {} });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await platformAdminAPI.getQuestionReports({
        params: { status, page, limit: PAGE_SIZE },
      });
      setData(res.data || { reports: [], total: 0, counts: {} });
    } catch (err) {
      setError(err?.response?.data?.error || "Reports could not be loaded.");
      setData({ reports: [], total: 0, counts: {} });
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (report, action, { note, resolveSimilar } = {}) => {
    setBusyId(report._id);
    setError("");
    try {
      await platformAdminAPI.updateQuestionReport(report._id, {
        action,
        note,
        resolveSimilar: action !== "reopen" && resolveSimilar === true,
      });
      await load();
      onCountsChanged?.();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not update this report.");
    } finally {
      setBusyId("");
    }
  };

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div
        className="flex flex-wrap gap-2 rounded-xl border border-theme bg-theme-card p-1.5"
        role="tablist"
        aria-label="Report status"
      >
        {STATUS_TABS.map((tab) => {
          const selected = status === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setStatus(tab.id);
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                selected
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-theme-secondary hover:bg-theme-hero"
              }`}
            >
              {tab.label}
              <span className="ml-1.5 tabular-nums opacity-80">{data.counts?.[tab.id] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-700 bg-red-900/30 p-4 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-32 shimmer-box rounded-2xl" />
          <div className="h-32 shimmer-box rounded-2xl" />
        </div>
      ) : data.reports.length === 0 ? (
        <p className="rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
          {status === "open" ? "No open reports. Nice and quiet." : `No ${status} reports.`}
        </p>
      ) : (
        <ul className="space-y-3">
          {data.reports.map((report) => (
            <ReportCard
              key={report._id}
              report={report}
              busy={busyId === report._id}
              onOpen={(row) => navigate(buildQuestionReportHref(row))}
              onAct={act}
            />
          ))}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3 text-sm text-theme-secondary">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-theme px-3 py-1.5 hover:bg-theme-hero disabled:opacity-50"
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-theme px-3 py-1.5 hover:bg-theme-hero disabled:opacity-50"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
