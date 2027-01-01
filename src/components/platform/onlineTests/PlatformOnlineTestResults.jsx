import { useCallback, useEffect, useMemo, useState } from "react";
import { platformOnlineTestAPI } from "../../../utils/api";
import { apiErrorMessage, formatDuration, formatIst } from "../../onlineTest/onlineTestFormat.js";

const REASON_LABEL = {
  manual: "Submitted",
  time_up: "Time up",
  violations: "Auto (violations)",
  left: "Left the test",
  disconnected: "Disconnected",
};

const VIOLATION_LABEL = {
  fullscreen_exit: "Left full screen",
  tab_hidden: "Switched tab / minimised",
  window_blur: "Switched window / app",
};

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(test, rows) {
  const header = [
    "Rank",
    "Name",
    "Email",
    "Institution",
    "Institution code",
    "Score",
    "Total questions",
    "Time taken (mm:ss)",
    "Started (IST)",
    "Submitted (IST)",
    "Submission",
    "Violations",
    "Shortlisted",
  ];
  const lines = rows.map((r) =>
    [
      r.rank,
      r.name,
      r.email,
      r.institutionName,
      r.institutionCode,
      r.score,
      r.totalQuestions,
      formatDuration(r.timeTakenSeconds),
      formatIst(r.startedAt),
      formatIst(r.submittedAt),
      REASON_LABEL[r.submitReason] || r.submitReason || "",
      r.violationCount,
      r.isShortlisted ? "Yes" : "No",
    ]
      .map(csvCell)
      .join(",")
  );
  const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const slug = String(test?.title || "online-test").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.download = `${slug}-results-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

function AttemptDetailModal({ testId, attemptId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    platformOnlineTestAPI
      .getAttempt(testId, attemptId)
      .then(({ data }) => alive && setDetail(data.attempt))
      .catch((err) => alive && setError(apiErrorMessage(err, "Could not load the attempt.")));
    return () => {
      alive = false;
    };
  }, [testId, attemptId]);

  return (
    <div className="fixed inset-0 z-[150] flex items-start justify-center overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="my-4 w-full max-w-4xl rounded-2xl border border-theme bg-theme-card p-4 sm:my-8 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-words text-lg font-semibold text-theme-primary">{detail?.name || "Attempt"}</h3>
            {detail ? (
              <p className="break-all text-sm text-theme-secondary">
                {detail.email} · {detail.institutionName} ({detail.institutionCode})
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-theme px-3 py-1.5 text-sm font-semibold text-theme-primary"
          >
            Close
          </button>
        </div>

        {error ? <p className="mt-4 text-sm text-red-600 dark:text-red-300">{error}</p> : null}
        {!detail && !error ? <p className="mt-4 text-sm text-theme-secondary">Loading…</p> : null}

        {detail ? (
          <div className="mt-5 space-y-6">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-theme-muted">Score</p>
                <p className="font-semibold text-theme-primary">
                  {detail.score ?? "—"} / {detail.totalQuestions}
                </p>
              </div>
              <div>
                <p className="text-xs text-theme-muted">Time taken</p>
                <p className="font-semibold text-theme-primary">
                  {detail.timeTakenSeconds != null ? formatDuration(detail.timeTakenSeconds) : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-theme-muted">Submission</p>
                <p className="font-semibold text-theme-primary">
                  {REASON_LABEL[detail.submitReason] || "In progress"}
                </p>
              </div>
              <div>
                <p className="text-xs text-theme-muted">Consent accepted</p>
                <p className="font-semibold text-theme-primary">{formatIst(detail.consent?.acceptedAt)}</p>
              </div>
            </div>

            {detail.consent?.items?.length ? (
              <section>
                <h4 className="text-sm font-semibold text-theme-primary">
                  Declaration accepted{" "}
                  <span className="font-normal text-theme-muted">(version {detail.consent.version})</span>
                </h4>
                <ul className="mt-2 space-y-1 text-sm">
                  {detail.consent.items.map((item) => (
                    <li key={item.id} className="flex gap-2 text-theme-secondary">
                      <span
                        className={item.accepted ? "text-emerald-600 dark:text-emerald-300" : "text-red-600 dark:text-red-300"}
                        aria-label={item.accepted ? "Accepted" : "Not accepted"}
                      >
                        {item.accepted ? "✓" : "✗"}
                      </span>
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <h4 className="text-sm font-semibold text-theme-primary">
                Violations ({detail.violations.length})
              </h4>
              {detail.violations.length === 0 ? (
                <p className="mt-1 text-sm text-theme-secondary">None recorded.</p>
              ) : (
                <ol className="mt-2 space-y-1 text-sm">
                  {detail.violations.map((v, i) => (
                    <li key={`${v.at}-${i}`} className="flex flex-wrap gap-x-3 text-theme-secondary">
                      <span className="w-6 text-right tabular-nums text-theme-muted">{i + 1}.</span>
                      <span className="sm:w-44 sm:shrink-0">{formatIst(v.at)}</span>
                      <span className="text-theme-primary">{VIOLATION_LABEL[v.type] || v.type}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section>
              <h4 className="text-sm font-semibold text-theme-primary">Answers</h4>
              <ol className="mt-2 space-y-3">
                {detail.breakdown.map((q) => (
                  <li
                    key={q.questionId}
                    className={`rounded-xl border p-3 text-sm ${
                      q.isCorrect ? "border-emerald-500/50" : "border-red-500/40"
                    }`}
                  >
                    <p className="font-medium text-theme-primary">
                      {q.number}. <span className="whitespace-pre-wrap">{q.text}</span>
                    </p>
                    <ul className="mt-2 space-y-1">
                      {q.options.map((o) => {
                        const correct = q.correctOptionIds.includes(o.id);
                        const chosen = q.selectedOptionIds.includes(o.id);
                        return (
                          <li
                            key={o.id}
                            className={`flex gap-2 ${correct ? "text-emerald-600 dark:text-emerald-300" : "text-theme-secondary"}`}
                          >
                            <span className="w-5">{chosen ? "●" : "○"}</span>
                            <span className="whitespace-pre-wrap">{o.text}</span>
                            {correct ? <span className="text-xs">(correct)</span> : null}
                          </li>
                        );
                      })}
                    </ul>
                    <p className="mt-2 text-xs text-theme-muted">
                      {q.selectedOptionIds.length ? (q.isCorrect ? "Correct" : "Wrong") : "Not answered"}
                      {q.markedForReview ? " · marked for review" : ""}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function PlatformOnlineTestResults({ testId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [onlyShortlisted, setOnlyShortlisted] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [openAttemptId, setOpenAttemptId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await platformOnlineTestAPI.getResults(testId);
      setData(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load results."));
    } finally {
      setLoading(false);
    }
  }, [testId]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    const list = data?.results || [];
    return onlyShortlisted ? list.filter((r) => r.isShortlisted) : list;
  }, [data, onlyShortlisted]);

  const toggleShortlist = async (row) => {
    setBusyId(row.attemptId);
    try {
      await platformOnlineTestAPI.setShortlisted(testId, row.attemptId, !row.isShortlisted);
      setData((prev) => ({
        ...prev,
        results: prev.results.map((r) =>
          r.attemptId === row.attemptId ? { ...r, isShortlisted: !row.isShortlisted } : r
        ),
      }));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update shortlist."));
    } finally {
      setBusyId("");
    }
  };

  const test = data?.test;
  const shortlistedCount = (data?.results || []).filter((r) => r.isShortlisted).length;

  return (
    <div className="space-y-4">
      {test ? (
        <div className="rounded-2xl border border-theme bg-theme-card p-4">
          <h3 className="text-base font-semibold text-theme-primary">{test.title}</h3>
          <p className="mt-1 text-sm text-theme-primary">
            {test.institutionName} · code <span className="font-mono tracking-widest">{test.accessCode}</span>
          </p>
          <p className="mt-1 text-sm text-theme-secondary">
            {formatIst(test.opensAt)} → {formatIst(test.closesAt)} · {test.questionCount} questions ·{" "}
            {test.submittedCount} submitted · {data.inProgress.length} in progress · {shortlistedCount} shortlisted
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-theme-secondary">
          <input
            type="checkbox"
            checked={onlyShortlisted}
            onChange={(e) => setOnlyShortlisted(e.target.checked)}
          />
          Shortlisted only
        </label>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl border border-theme px-3 py-2 text-sm font-semibold text-theme-primary"
          >
            Refresh
          </button>
          <button
            type="button"
            disabled={!rows.length}
            onClick={() => downloadCsv(test, rows)}
            className="rounded-xl bg-theme-accent px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      {error ? <p className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}
      {loading ? <p className="text-sm text-theme-secondary">Loading results…</p> : null}

      {!loading && data ? (
        <div className="overflow-x-auto rounded-2xl border border-theme bg-theme-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-theme text-xs uppercase tracking-wide text-theme-muted">
              <tr>
                <th className="px-3 py-3">Rank</th>
                <th className="px-3 py-3">Candidate</th>
                <th className="px-3 py-3">Score</th>
                <th className="px-3 py-3">Time</th>
                <th className="px-3 py-3">Submission</th>
                <th className="px-3 py-3">Violations</th>
                <th className="px-3 py-3">Shortlist</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-theme-secondary" colSpan={8}>
                    No submitted attempts yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.attemptId} className="border-b border-theme/60 last:border-0">
                    <td className="px-3 py-3 font-semibold tabular-nums text-theme-primary">{r.rank}</td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-theme-primary">{r.name}</div>
                      <div className="text-xs text-theme-secondary">{r.email}</div>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-theme-primary">
                      {r.score} / {r.totalQuestions}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-theme-secondary">
                      {formatDuration(r.timeTakenSeconds)}
                    </td>
                    <td className="px-3 py-3 text-theme-secondary">{REASON_LABEL[r.submitReason] || "—"}</td>
                    <td
                      className={`px-3 py-3 tabular-nums ${
                        r.violationCount ? "font-semibold text-red-600 dark:text-red-300" : "text-theme-secondary"
                      }`}
                    >
                      {r.violationCount}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        disabled={busyId === r.attemptId}
                        onClick={() => void toggleShortlist(r)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                          r.isShortlisted
                            ? "bg-emerald-600 text-white"
                            : "border border-theme text-theme-primary"
                        }`}
                      >
                        {r.isShortlisted ? "Shortlisted" : "Shortlist"}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setOpenAttemptId(r.attemptId)}
                        className="text-xs font-semibold text-theme-accent"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {!loading && data?.inProgress?.length ? (
        <section>
          <h4 className="mb-2 text-sm font-semibold text-theme-primary">
            In progress ({data.inProgress.length})
          </h4>
          <div className="overflow-x-auto rounded-2xl border border-theme bg-theme-card">
            <table className="min-w-full text-left text-sm">
              <tbody>
                {data.inProgress.map((r) => (
                  <tr key={r.attemptId} className="border-b border-theme/60 last:border-0">
                    <td className="px-3 py-2 text-theme-primary">{r.name}</td>
                    <td className="px-3 py-2 text-theme-secondary">{r.email}</td>
                    <td className="px-3 py-2 text-theme-secondary">Ends {formatIst(r.deadlineAt)}</td>
                    <td className="px-3 py-2 tabular-nums text-theme-secondary">
                      {r.violationCount} violations
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setOpenAttemptId(r.attemptId)}
                        className="text-xs font-semibold text-theme-accent"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {openAttemptId ? (
        <AttemptDetailModal testId={testId} attemptId={openAttemptId} onClose={() => setOpenAttemptId("")} />
      ) : null}
    </div>
  );
}
