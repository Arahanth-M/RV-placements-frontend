import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaCheck, FaFlag } from "react-icons/fa";
import { companyAPI } from "../utils/api";
import { useAuth } from "../utils/AuthContext";
import {
  QUESTION_REPORT_FIELD_LABELS,
  buildQuestionReportHref,
  questionReportReasonLabel,
} from "../utils/questionReport.js";
import {
  PageBackButton,
  PageBackNavRow,
  pageShellInnerClass,
  pageShellOuterClass,
} from "./PageBackNav.jsx";

function formatWhen(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function StatusChip({ status }) {
  const resolved = status === "resolved";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        resolved ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-700"
      }`}
    >
      {resolved ? <FaCheck className="h-2.5 w-2.5" /> : <FaFlag className="h-2.5 w-2.5" />}
      {resolved ? "Resolved" : "Under review"}
    </span>
  );
}

export default function MyReportedQuestionsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await companyAPI.getMyQuestionReports();
      setReports(Array.isArray(data?.reports) ? data.reports : []);
    } catch (err) {
      setError(err?.response?.data?.error || "Your reported questions could not be loaded.");
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const undo = async (report) => {
    const ok = window.confirm(
      "Undo this report? The team will stop looking at it, and you can report the question again later."
    );
    if (!ok) return;
    setBusyId(report._id);
    setError("");
    try {
      await companyAPI.undoQuestionReport(report._id);
      setReports((rows) => rows.filter((row) => row._id !== report._id));
    } catch (err) {
      setError(err?.response?.data?.error || "Could not undo this report.");
      // The report may have been reviewed in the meantime; show its latest state.
      void load();
    } finally {
      setBusyId("");
    }
  };

  const openCount = reports.filter((row) => row.status === "open").length;

  return (
    <div className={`min-h-screen overflow-y-auto ${pageShellOuterClass}`}>
      <div className={pageShellInnerClass}>
        <PageBackNavRow>
          <PageBackButton onClick={() => navigate(-1)} />
        </PageBackNavRow>

        <div className="mx-auto max-w-4xl">
          <div className="mb-5 rounded-xl border border-theme bg-theme-card px-6 py-4 shadow-sm">
            <h1 className="text-2xl font-bold text-theme-primary sm:text-3xl">
              Reported questions
            </h1>
            <p className="mt-1 text-sm text-theme-secondary">
              {user?.email ? `${user.email} · ` : ""}
              {loading
                ? "Loading…"
                : reports.length === 0
                  ? "You have not reported any questions."
                  : `${reports.length} reported · ${openCount} under review`}
            </p>
          </div>

          {error ? (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-500">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-32 shimmer-box rounded-2xl" />
              <div className="h-32 shimmer-box rounded-2xl" />
            </div>
          ) : reports.length === 0 ? (
            <p className="rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
              Use the Report button next to an OA or interview question if something looks wrong
              or you have a doubt.
            </p>
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => {
                const isOpen = report.status === "open";
                return (
                  <li
                    key={report._id}
                    className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-5"
                    data-testid="my-reported-question"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-theme-primary">
                        {report.companyName || "Company"}
                      </span>
                      <span className="rounded-full bg-theme-hero px-2 py-0.5 text-xs font-medium text-theme-secondary">
                        {QUESTION_REPORT_FIELD_LABELS[report.field] || "Question"}
                      </span>
                      <StatusChip status={report.status} />
                      <span className="ml-auto text-xs text-theme-muted">
                        Reported {formatWhen(report.createdAt)}
                      </span>
                    </div>

                    <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm text-theme-secondary">
                      {report.questionSnapshot || "(question text unavailable)"}
                    </p>

                    <p className="mt-3 text-sm text-theme-primary">
                      <span className="text-theme-muted">Your reason: </span>
                      {questionReportReasonLabel(report.reason)}
                    </p>
                    {report.reason === "other" && isOpen ? (
                      <p className="mt-1 text-xs text-theme-secondary">
                        Our team will get in touch with you.
                      </p>
                    ) : null}
                    {!isOpen ? (
                      <p className="mt-1 text-xs text-emerald-600">
                        The team has resolved this report
                        {report.resolvedAt ? ` on ${formatWhen(report.resolvedAt)}` : ""}.
                      </p>
                    ) : null}

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(buildQuestionReportHref(report, { includeReport: false }))
                        }
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                      >
                        View question
                      </button>
                      {isOpen ? (
                        <button
                          type="button"
                          disabled={busyId === report._id}
                          onClick={() => void undo(report)}
                          className="rounded-lg border border-theme px-3.5 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-60"
                        >
                          {busyId === report._id ? "Undoing…" : "Undo report"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
