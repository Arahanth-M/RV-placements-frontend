import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { mockTestAPI } from "../../utils/api";
import { useTenantShell } from "../../context/TenantShellContext.jsx";
import {
  PageBackButton,
  PageBackNavRow,
  pageShellInnerClass,
  pageShellOuterClassCompact,
} from "../PageBackNav.jsx";
import OnlineTestRunner from "./OnlineTestRunner.jsx";
import {
  FULLSCREEN_UNSUPPORTED_TEXT,
  SUBMIT_REASON_TEXT,
  TEST_WITHDRAWN,
  apiErrorMessage,
  enterFullscreen,
  exitFullscreen,
  formatDuration,
  formatIst,
  fullscreenSupported,
} from "./onlineTestFormat.js";

function Card({ children }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-theme bg-theme-card p-5 sm:p-7">
      {children}
    </div>
  );
}

function UnsupportedDeviceNotice() {
  return (
    <p
      className="mt-5 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-200"
      role="alert"
    >
      {FULLSCREEN_UNSUPPORTED_TEXT}
    </p>
  );
}

function ReviewList({ review }) {
  if (!Array.isArray(review) || review.length === 0) return null;
  return (
    <ol className="mt-6 space-y-3">
      {review.map((q) => (
        <li
          key={q.questionId}
          className={`rounded-xl border p-3 text-sm ${
            q.isCorrect ? "border-emerald-500/50" : "border-red-500/40"
          }`}
        >
          <p className="font-medium text-theme-primary">
            {q.number}. <span className="whitespace-pre-wrap">{q.text}</span>
          </p>
          {q.multipleCorrect ? (
            <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
              Select all that apply
            </p>
          ) : null}
          <ul className="mt-2 space-y-1">
            {q.options.map((o) => {
              const correct = (q.correctOptionIds || []).includes(o.id);
              const chosen = (q.selectedOptionIds || []).includes(o.id);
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
            {(q.selectedOptionIds || []).length ? (q.isCorrect ? "Correct" : "Wrong") : "Not answered"}
          </p>
          {q.explanation ? (
            <p className="mt-2 text-sm text-theme-secondary">
              <span className="font-semibold text-theme-primary">Explanation: </span>
              {q.explanation}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function SubmittedCard({ title, result }) {
  if (result?.reason === TEST_WITHDRAWN) {
    return (
      <Card>
        <h1 className="text-xl font-semibold text-theme-primary">{title}</h1>
        <p className="mt-3 text-base font-medium text-amber-600 dark:text-amber-300">
          This mock test is no longer available.
        </p>
      </Card>
    );
  }
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-theme bg-theme-card p-5 sm:p-7">
      <h1 className="text-xl font-semibold text-theme-primary">{title}</h1>
      <p className="mt-3 text-base font-medium text-emerald-600 dark:text-emerald-300">
        Your mock test has been submitted.
      </p>
      {result?.reason ? (
        <p className="mt-2 text-sm text-theme-secondary">{SUBMIT_REASON_TEXT[result.reason]}</p>
      ) : null}
      {result?.score != null ? (
        <p className="mt-4 text-2xl font-semibold text-theme-primary">
          Score: {result.score} / {result.totalQuestions}
        </p>
      ) : null}
      {result?.timeTakenSeconds != null ? (
        <p className="mt-1 text-sm text-theme-secondary">
          Time taken: {formatDuration(result.timeTakenSeconds)}
        </p>
      ) : null}
      <ReviewList review={result?.review} />
    </div>
  );
}

function Instructions({ test }) {
  return (
    <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-theme-secondary">
      <li>
        {test.questionCount} multiple-choice questions drawn at random. You get {test.durationMinutes}{" "}
        minutes from the moment you start. The timer keeps running even if you close the page.
      </li>
      <li>Each correct answer earns 1 mark. There is no negative marking.</li>
      <li>
        Some questions have more than one correct option; they are labelled “Select all that apply”
        and only score when every correct option (and nothing else) is selected.
      </li>
      <li>Your answers are saved automatically as soon as you select an option.</li>
      <li>
        The test runs in full screen. Leaving full screen or switching tabs/windows is recorded as a
        violation. After {test.maxViolations} violations the test is submitted automatically.
      </li>
      <li>You can attempt this mock test only once. After you submit, you will see your score and a review.</li>
      <li>
        On a phone or tablet: turn on Do Not Disturb, keep the screen unlocked, and do not open
        notifications or switch apps. Each of these counts as a violation.
      </li>
    </ul>
  );
}

export default function MockTestPage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { appPath } = useTenantShell();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", consentIds: [] });
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attemptView, setAttemptView] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const [canFullscreen] = useState(() => fullscreenSupported());

  const loadReview = useCallback(async (reason) => {
    const { data } = await mockTestAPI.getAttempt(testId);
    setSubmitted({
      reason: reason ?? data?.attempt?.submitReason ?? null,
      score: data?.attempt?.score,
      totalQuestions: data?.attempt?.totalQuestions,
      timeTakenSeconds: data?.attempt?.timeTakenSeconds,
      review: data?.attempt?.review || [],
    });
  }, [testId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await mockTestAPI.get(testId);
      setInfo(data);
      setForm((prev) => ({ ...prev, name: prev.name || data?.profile?.name || "" }));
      if (data?.test?.attempt?.status === "submitted") {
        await loadReview(null);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load this mock test."));
    } finally {
      setLoading(false);
    }
  }, [testId, loadReview]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAttempt = async () => {
    const { data } = await mockTestAPI.getAttempt(testId);
    if (data?.attempt?.status === "submitted") {
      await exitFullscreen();
      setSubmitted({
        reason: data.attempt.submitReason,
        score: data.attempt.score,
        totalQuestions: data.attempt.totalQuestions,
        timeTakenSeconds: data.attempt.timeTakenSeconds,
        review: data.attempt.review || [],
      });
      return;
    }
    setAttemptView(data.attempt);
  };

  const enterAndRun = async (startRequest) => {
    setFormError("");
    if (!canFullscreen) {
      setFormError(FULLSCREEN_UNSUPPORTED_TEXT);
      return;
    }
    setBusy(true);
    try {
      await enterFullscreen();
    } catch {
      setBusy(false);
      setFormError("Allow full screen to continue. The test can only be taken in full screen.");
      return;
    }
    try {
      if (startRequest) await startRequest();
      await openAttempt();
    } catch (err) {
      await exitFullscreen();
      setFormError(apiErrorMessage(err, "Could not start the mock test."));
    } finally {
      setBusy(false);
    }
  };

  const name = form.name.trim();
  const consentItems = Array.isArray(info?.consent?.items) ? info.consent.items : [];
  const allConsented =
    consentItems.length > 0 && consentItems.every((item) => form.consentIds.includes(item.id));
  const canStart = name.length >= 2 && allConsented && !busy && info?.test?.ready !== false;

  const toggleConsent = (id, checked) =>
    setForm((f) => ({
      ...f,
      consentIds: checked ? [...new Set([...f.consentIds, id])] : f.consentIds.filter((x) => x !== id),
    }));

  const onStart = (event) => {
    event.preventDefault();
    if (!canStart) {
      setFormError("Fill in all the fields and tick every item in the declaration to start.");
      return;
    }
    void enterAndRun(() =>
      mockTestAPI.start(testId, {
        name,
        consentAccepted: true,
        consentVersion: info.consent.version,
        consentItemIds: consentItems.map((item) => item.id),
      })
    );
  };

  if (attemptView && !submitted) {
    return (
      <OnlineTestRunner
        testId={testId}
        title={info?.test?.title || ""}
        initial={attemptView}
        api={mockTestAPI}
        onSubmitted={(reason) => {
          setAttemptView(null);
          setSubmitted({ reason });
          void loadReview(reason).catch((err) => {
            setError(apiErrorMessage(err, "Could not load your score."));
          });
        }}
      />
    );
  }

  const test = info?.test;

  return (
    <div className={`min-h-screen ${pageShellOuterClassCompact}`}>
      <div className={pageShellInnerClass}>
        <PageBackNavRow>
          <PageBackButton onClick={() => navigate(appPath("/online-tests?mocks=open"))} label="All online tests" />
        </PageBackNavRow>

        {loading ? <div className="mx-auto h-64 max-w-2xl shimmer-box rounded-2xl" aria-busy="true" /> : null}

        {error ? (
          <div className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {!loading && !error && test && submitted ? (
          <SubmittedCard title={test.title} result={submitted} />
        ) : null}

        {!loading && !error && test && !submitted && test.attempt?.status === "in_progress" ? (
          <Card>
            <h1 className="text-xl font-semibold text-theme-primary">{test.title}</h1>
            <p className="mt-3 text-sm text-theme-secondary">
              Your test is in progress and the timer is still running. It ends at{" "}
              <span className="font-semibold text-theme-primary">{formatIst(test.attempt.deadlineAt)}</span>.
              Your saved answers are kept.
            </p>
            <Instructions test={test} />
            {!canFullscreen ? <UnsupportedDeviceNotice /> : null}
            {formError ? <p className="mt-4 text-sm text-red-600 dark:text-red-300">{formError}</p> : null}
            <button
              type="button"
              disabled={busy || !canFullscreen}
              onClick={() => void enterAndRun(null)}
              className="mt-6 w-full rounded-xl bg-theme-accent px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Opening…" : "Enter full screen & resume"}
            </button>
          </Card>
        ) : null}

        {!loading && !error && test && !submitted && !test.attempt && test.locked ? (
          <Card>
            <h1 className="text-xl font-semibold text-theme-primary">{test.title}</h1>
            <p className="mt-3 text-sm text-theme-secondary">
              Mock Test 1 is free. Unlock Mock Tests 2 to 5 with the ₹249 plan, or any higher plan.
            </p>
            <Link
              to={`${appPath("/pricing")}?feature=cs_mock_tests`}
              className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-theme-accent px-4 py-3 text-sm font-semibold text-white"
            >
              Unlock mock tests
            </Link>
          </Card>
        ) : null}

        {!loading && !error && test && !submitted && !test.attempt && !test.locked ? (
          <Card>
            <h1 className="text-xl font-semibold text-theme-primary">{test.title}</h1>
            {test.description ? (
              <p className="mt-2 text-sm text-theme-secondary">{test.description}</p>
            ) : null}
            <p className="mt-3 text-sm text-theme-secondary">Always open · one attempt</p>

            {test.ready === false ? (
              <p className="mt-5 rounded-xl border border-theme bg-theme-hero p-4 text-sm text-theme-secondary">
                This mock test is not ready yet. Please check back later.
              </p>
            ) : !canFullscreen ? (
              <>
                <Instructions test={test} />
                <UnsupportedDeviceNotice />
              </>
            ) : (
              <form onSubmit={onStart} className="mt-5 space-y-4" noValidate>
                <Instructions test={test} />

                <label className="block">
                  <span className="text-sm font-semibold text-theme-primary">
                    Full name <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    value={form.name}
                    maxLength={120}
                    required
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2.5 text-base sm:py-2 sm:text-sm text-theme-primary"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-theme-primary">
                    Email ID <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="email"
                    value={info?.profile?.email || ""}
                    readOnly
                    disabled
                    className="mt-1 w-full cursor-not-allowed rounded-xl border border-theme bg-theme-hero px-3 py-2.5 text-base sm:py-2 sm:text-sm text-theme-secondary"
                  />
                </label>

                <fieldset className="rounded-xl border border-theme bg-theme-hero/40 p-3 sm:p-4">
                  <legend className="px-1 text-sm font-semibold text-theme-primary">
                    Declaration <span className="text-red-500">*</span>
                  </legend>
                  <p className="text-xs text-theme-muted">
                    Tick every item to continue ({consentItems.filter((i) => form.consentIds.includes(i.id)).length} of{" "}
                    {consentItems.length}).
                  </p>
                  <ul className="mt-3 space-y-2">
                    {consentItems.map((item) => {
                      const checked = form.consentIds.includes(item.id);
                      return (
                        <li key={item.id}>
                          <label
                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-2.5 text-sm transition-colors ${
                              checked ? "border-theme-accent bg-theme-accent/10" : "border-theme bg-theme-card"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => toggleConsent(item.id, e.target.checked)}
                              className="mt-0.5"
                            />
                            <span className="text-theme-secondary">{item.text}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>

                {formError ? <p className="text-sm text-red-600 dark:text-red-300">{formError}</p> : null}

                <button
                  type="submit"
                  disabled={!canStart}
                  className="w-full rounded-xl bg-theme-accent px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Starting…" : "Enter full screen & start test"}
                </button>
              </form>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
