import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { mockTestAPI, onlineTestAPI } from "../../utils/api";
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
  if (test.locked) {
    return { label: "Locked", className: "bg-theme-hero text-theme-muted" };
  }
  if (test.free) {
    return { label: "Free", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" };
  }
  if (test.ready === false) {
    return { label: "Not ready", className: "bg-theme-hero text-theme-muted" };
  }
  if (test.windowState === "open") {
    return { label: "Open now", className: "bg-theme-accent/15 text-theme-accent" };
  }
  if (test.windowState === "upcoming") {
    return { label: "Upcoming", className: "bg-sky-500/15 text-sky-600 dark:text-sky-300" };
  }
  return { label: "Closed", className: "bg-theme-hero text-theme-muted" };
}

function actionLabel(test, { mock = false } = {}) {
  if (test.attempt?.status === "submitted") return mock ? "View score" : "View status";
  if (test.attempt?.status === "in_progress") return "Continue test";
  if (mock && test.locked) return "Unlock";
  if (mock && test.ready === false) return "View details";
  if (test.windowState === "open") return "Take test";
  return "View details";
}

function HiringTestCard({ test, appPath }) {
  const badge = statusBadge(test);
  return (
    <div className="flex flex-col rounded-2xl border border-theme bg-theme-card p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold text-theme-primary">{test.title}</h2>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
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
        <dt className="text-theme-muted">Last start</dt>
        <dd className="text-theme-primary">{formatIst(test.lastStartAt || test.closesAt)}</dd>
        <dt className="text-theme-muted">Closes</dt>
        <dd className="text-theme-primary">{formatIst(test.closesAt)}</dd>
        <dt className="text-theme-muted">Duration</dt>
        <dd className="text-theme-primary">{test.durationMinutes} minutes from start</dd>
        <dt className="text-theme-muted">Questions</dt>
        <dd className="text-theme-primary">{test.questionCount} MCQs</dd>
      </dl>
      <p className="mt-3 text-xs text-theme-secondary">
        Start by the last start time. You still get the full {test.durationMinutes} minutes after you
        begin. Leaving the test page or staying offline for more than {test.disconnectGraceSeconds || 30}{" "}
        seconds submits the test.
      </p>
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
}

function MockTestCard({ test, appPath }) {
  const badge = statusBadge(test);
  const locked = test.locked === true && !test.attempt;
  return (
    <div className="flex flex-col rounded-2xl border border-theme bg-theme-card p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-theme-primary">{test.title}</h3>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
          {badge.label}
        </span>
      </div>
      {test.description ? (
        <p className="mt-2 text-sm text-theme-secondary">{test.description}</p>
      ) : null}
      {locked ? (
        <p className="mt-2 text-sm text-theme-secondary">
          Unlock with the ₹249 plan, or any higher plan.
        </p>
      ) : test.free ? (
        <p className="mt-2 text-sm text-theme-secondary">This practice mock is free.</p>
      ) : null}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-theme-muted">Availability</dt>
        <dd className="text-theme-primary">Always open</dd>
        <dt className="text-theme-muted">Duration</dt>
        <dd className="text-theme-primary">{test.durationMinutes} minutes</dd>
        <dt className="text-theme-muted">Questions</dt>
        <dd className="text-theme-primary">{test.questionCount} MCQs</dd>
        <dt className="text-theme-muted">Attempts</dt>
        <dd className="text-theme-primary">Once</dd>
      </dl>
      <div className="mt-5 flex justify-end">
        <Link
          to={
            locked
              ? `${appPath("/pricing")}?feature=cs_mock_tests`
              : appPath(`/online-tests/mocks/${test.id}`)
          }
          className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-semibold text-white"
        >
          {actionLabel(test, { mock: true })}
        </Link>
      </div>
    </div>
  );
}

function MockTestBundle({ mocks, appPath }) {
  // Kept in the URL so the group stays open when coming back from a test.
  const [searchParams, setSearchParams] = useSearchParams();
  const open = searchParams.get("mocks") === "open";
  const completed = mocks.filter((test) => test.attempt?.status === "submitted").length;
  const inProgress = mocks.some((test) => test.attempt?.status === "in_progress");
  const { questionCount, durationMinutes } = mocks[0];
  const uniform = mocks.every(
    (test) => test.questionCount === questionCount && test.durationMinutes === durationMinutes
  );

  const toggle = () => {
    const next = new URLSearchParams(searchParams);
    if (open) next.delete("mocks");
    else next.set("mocks", "open");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="rounded-2xl border border-theme bg-theme-card">
      <h2>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls="mock-tests-list"
          className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl p-5 text-left"
        >
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-xl font-semibold text-theme-primary">Mock tests</span>
              <span className="rounded-full bg-theme-accent/15 px-2.5 py-1 text-xs font-semibold text-theme-accent">
                {mocks.length} {mocks.length === 1 ? "test" : "tests"}
              </span>
              {inProgress ? (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
                  In progress
                </span>
              ) : null}
            </span>
            <span className="mt-2 block text-sm font-normal text-theme-secondary">
              {uniform ? `${questionCount} MCQs · ${durationMinutes} minutes each · ` : ""}
              {completed} of {mocks.length} completed · Mock Test 1 is free
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2 rounded-xl bg-theme-accent px-3 py-2 text-sm font-semibold text-white sm:px-4">
            <span className="hidden sm:inline">{open ? "Hide tests" : "View tests"}</span>
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            >
              <path d="M5 8l5 5 5-5" />
            </svg>
          </span>
        </button>
      </h2>
      {open ? (
        <div id="mock-tests-list" className="grid gap-3 border-t border-theme p-3 sm:p-5 md:grid-cols-2">
          {mocks.map((test) => (
            <MockTestCard key={test.id} test={test} appPath={appPath} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function OnlineTestsPage() {
  const { appPath } = useTenantShell();
  const [tests, setTests] = useState([]);
  const [mocks, setMocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mockError, setMockError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setMockError("");
    try {
      const [hiring, mock] = await Promise.allSettled([onlineTestAPI.list(), mockTestAPI.list()]);
      if (hiring.status === "fulfilled") {
        setTests(Array.isArray(hiring.value.data?.tests) ? hiring.value.data.tests : []);
      } else {
        setTests([]);
        setError(apiErrorMessage(hiring.reason, "Could not load online tests."));
      }
      if (mock.status === "fulfilled") {
        setMocks(Array.isArray(mock.value.data?.tests) ? mock.value.data.tests : []);
      } else {
        setMocks([]);
        setMockError(apiErrorMessage(mock.reason, "Could not load mock tests."));
      }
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
        <PageHeroHeader subtitle="Timed MCQ tests used by hiring teams, plus practice mock tests.">
          Online <em style={{ color: "#818CF8", fontStyle: "italic" }}>tests</em>
        </PageHeroHeader>

        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-24 shimmer-box rounded-2xl" />
            <div className="h-24 shimmer-box rounded-2xl" />
          </div>
        ) : null}

        {!loading && (error || tests.length > 0) ? (
          <section className="mb-10">
            {tests.length > 0 ? (
              <>
                <h2 className="text-xl font-semibold text-theme-primary">Hiring tests</h2>
                <p className="mt-1 text-sm text-theme-secondary">
                  Timed MCQ tests used by hiring teams to shortlist candidates. Each test can be
                  attempted once.
                </p>
              </>
            ) : null}

            {error ? (
              <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
                {error}
              </div>
            ) : null}

            {tests.length > 0 ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {tests.map((test) => (
                  <HiringTestCard key={test.id} test={test} appPath={appPath} />
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {!loading ? (
          <section>
            {mockError || mocks.length === 0 ? (
              <h2 className="text-xl font-semibold text-theme-primary">Mock tests</h2>
            ) : null}

            {mockError ? (
              <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
                {mockError}
              </div>
            ) : null}

            {!mockError && mocks.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
                Mock tests are not available right now. Please check back later.
              </div>
            ) : null}

            {!mockError && mocks.length > 0 ? (
              <MockTestBundle mocks={mocks} appPath={appPath} />
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
