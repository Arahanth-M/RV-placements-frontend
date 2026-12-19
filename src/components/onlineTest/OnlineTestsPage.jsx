import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onlineTestAPI } from "../../utils/api";
import { useTenantShell } from "../../context/TenantShellContext.jsx";
import {
  PageHeroFontStyles,
  PageHeroHeader,
  pageShellInnerClass,
  pageShellOuterClassCompact,
} from "../PageBackNav.jsx";
import { apiErrorMessage, formatIst } from "./onlineTestFormat.js";

function statusBadge(test) {
  if (test.attempt?.status === "submitted") {
    return { label: "Submitted", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" };
  }
  if (test.attempt?.status === "in_progress") {
    return { label: "In progress", className: "bg-amber-500/15 text-amber-600 dark:text-amber-300" };
  }
  if (test.windowState === "open") {
    return { label: "Open now", className: "bg-theme-accent/15 text-theme-accent" };
  }
  if (test.windowState === "upcoming") {
    return { label: "Upcoming", className: "bg-sky-500/15 text-sky-600 dark:text-sky-300" };
  }
  return { label: "Closed", className: "bg-theme-hero text-theme-muted" };
}

function actionLabel(test) {
  if (test.attempt?.status === "submitted") return "View status";
  if (test.attempt?.status === "in_progress") return "Resume test";
  if (test.windowState === "open") return "Take test";
  return "View details";
}

export default function OnlineTestsPage() {
  const { appPath } = useTenantShell();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await onlineTestAPI.list();
      setTests(Array.isArray(data?.tests) ? data.tests : []);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load online tests."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className={`min-h-screen ${pageShellOuterClassCompact}`}>
      <PageHeroFontStyles />
      <div className={pageShellInnerClass}>
        <PageHeroHeader subtitle="Timed MCQ tests used by hiring teams to shortlist candidates. Each test can be attempted once.">
          Online <em style={{ color: "#818CF8", fontStyle: "italic" }}>tests</em>
        </PageHeroHeader>

        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-24 shimmer-box rounded-2xl" />
            <div className="h-24 shimmer-box rounded-2xl" />
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {!loading && !error && tests.length === 0 ? (
          <div className="rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
            There are no online tests scheduled right now. Check back when your placement office
            shares a test.
          </div>
        ) : null}

        {!loading && !error && tests.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {tests.map((test) => {
              const badge = statusBadge(test);
              return (
                <div
                  key={test.id}
                  className="flex flex-col rounded-2xl border border-theme bg-theme-card p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold text-theme-primary">{test.title}</h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  {test.institutionName ? (
                    <p className="mt-1 text-sm font-medium text-theme-accent">
                      For students of {test.institutionName}
                    </p>
                  ) : null}
                  {test.description ? (
                    <p className="mt-2 text-sm text-theme-secondary">{test.description}</p>
                  ) : null}
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <dt className="text-theme-muted">Opens</dt>
                    <dd className="text-theme-primary">{formatIst(test.opensAt)}</dd>
                    <dt className="text-theme-muted">Closes</dt>
                    <dd className="text-theme-primary">{formatIst(test.closesAt)}</dd>
                    <dt className="text-theme-muted">Duration</dt>
                    <dd className="text-theme-primary">{test.durationMinutes} minutes</dd>
                    <dt className="text-theme-muted">Questions</dt>
                    <dd className="text-theme-primary">{test.questionCount} MCQs</dd>
                  </dl>
                  <div className="mt-5 flex justify-end">
                    <Link
                      to={appPath(`/online-tests/${test.id}`)}
                      className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-semibold text-white"
                    >
                      {actionLabel(test)}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
