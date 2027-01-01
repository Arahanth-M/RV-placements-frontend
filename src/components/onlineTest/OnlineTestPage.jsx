import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaInfoCircle } from "react-icons/fa";
import { billingAPI, onlineTestAPI } from "../../utils/api";
import { useAuth } from "../../utils/AuthContext";
import { loadRazorpayCheckoutScript, preparePageForRazorpay } from "../../utils/loadRazorpay.js";
import { FEATURE_CONSENT_COPY, FEATURE_CONSENT_IDS } from "../../constants/featureConsents.js";
import { useFeatureConsent } from "../../hooks/useFeatureConsent.js";
import FeatureConsentInline from "../FeatureConsentInline.jsx";
import {
  beginOnlineTestSessionHold,
  endOnlineTestSessionHold,
} from "../../utils/onlineTestSessionHold.js";
import { useTenantShell } from "../../context/TenantShellContext.jsx";
import {
  PageBackButton,
  PageBackNavRow,
  pageShellInnerClass,
  pageShellOuterClassCompact,
} from "../PageBackNav.jsx";
import OnlineTestRunner from "./OnlineTestRunner.jsx";
import {
  SUBMIT_REASON_TEXT,
  TEST_WITHDRAWN,
  apiErrorMessage,
  enterFullscreen,
  exitFullscreen,
  formatIst,
  fullscreenSupported,
} from "./onlineTestFormat.js";

const INSTITUTION_CODE_RE = /^\d{6}$/;
const HIRING_TEST_DEVICE_TEXT =
  "This test must be taken on a laptop, preferably in Safari or Chrome. Mobile phones, tablets, and iPads are not allowed and will not be considered for evaluation. This browser cannot open the required full screen.";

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
      {HIRING_TEST_DEVICE_TEXT}
    </p>
  );
}

function SubmittedCard({ title, reason }) {
  if (reason === TEST_WITHDRAWN) {
    return (
      <Card>
        <h1 className="text-xl font-semibold text-theme-primary">{title}</h1>
        <p className="mt-3 text-base font-medium text-amber-600 dark:text-amber-300">
          This test has been withdrawn by the organisers.
        </p>
        <p className="mt-2 text-sm text-theme-secondary">
          Your attempt was not recorded. Please contact your placement office for details.
        </p>
      </Card>
    );
  }
  return (
    <Card>
      <h1 className="text-xl font-semibold text-theme-primary">{title}</h1>
      <p className="mt-3 text-base font-medium text-emerald-600 dark:text-emerald-300">
        Your test has been submitted.
      </p>
      {reason ? <p className="mt-2 text-sm text-theme-secondary">{SUBMIT_REASON_TEXT[reason]}</p> : null}
      <p className="mt-4 text-sm text-theme-secondary">
        Results are shared only with the hiring team. You will be contacted if you are shortlisted.
      </p>
    </Card>
  );
}

function ReviewList({ review }) {
  if (!Array.isArray(review) || review.length === 0) return null;
  return (
    <ol className="mt-5 space-y-3">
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

const REVIEW_OPTIONAL_NOTE =
  "This is optional and left to the interest of the students. It does not hinder or affect the recruitment process in any way. It is completely left to the students' interest.";

function FestiveSparkles() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <span className="absolute left-4 top-3 text-lg text-amber-200/80">✦</span>
      <span className="absolute right-8 top-5 text-sm text-rose-200/80">❄</span>
      <span className="absolute right-6 top-16 text-xs text-emerald-200/70">✧</span>
      <span className="absolute left-6 top-16 text-base text-amber-100/75">❄</span>
      <span className="absolute right-1/3 top-3 text-[10px] text-white/50">✦</span>
    </div>
  );
}

function ReviewOptionalHint({ tone = "default" }) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef(null);

  useEffect(
    () => () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    },
    []
  );

  const show = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setOpen(true);
  };
  const hide = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 120);
  };

  return (
    <span
      className="relative inline-flex shrink-0"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      <button
        type="button"
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
          tone === "festive"
            ? "text-amber-100/80 hover:text-white"
            : "text-theme-muted hover:text-theme-accent"
        }`}
        aria-label="About this optional score unlock"
        aria-expanded={open}
      >
        <FaInfoCircle className="h-3.5 w-3.5" aria-hidden />
      </button>
      {open ? (
        <span
          className="absolute left-1/2 top-full z-30 mt-2 w-64 -translate-x-1/2 rounded-xl border border-theme bg-theme-card p-3 text-left shadow-xl sm:w-72"
          role="tooltip"
        >
          <span className="block text-xs italic leading-relaxed text-theme-secondary">
            {REVIEW_OPTIONAL_NOTE}
          </span>
        </span>
      ) : null}
    </span>
  );
}

function ReviewUnlockPanel({ testId }) {
  const { user } = useAuth();
  const { needsConsent, ensureAccepted, busy: consentBusy, error: consentError } = useFeatureConsent();
  const billingConsentNeeded = needsConsent(FEATURE_CONSENT_IDS.BILLING_CHECKOUT);
  const billingCopy = FEATURE_CONSENT_COPY[FEATURE_CONSENT_IDS.BILLING_CHECKOUT];
  const [reviewState, setReviewState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const loadReview = useCallback(async ({ quiet } = {}) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const { data } = await onlineTestAPI.getReview(testId);
      setReviewState(data);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load the score unlock."));
    } finally {
      setLoading(false);
    }
  }, [testId]);

  useEffect(() => {
    void loadReview();
  }, [loadReview]);

  const unlock = async () => {
    setError("");
    if (billingConsentNeeded && !consentChecked) {
      setError("Accept the payment consent to continue.");
      return;
    }
    if (billingConsentNeeded) {
      const ok = await ensureAccepted(FEATURE_CONSENT_IDS.BILLING_CHECKOUT);
      if (!ok) return;
    }
    setPaying(true);
    let restorePage = null;
    try {
      const orderRes = await onlineTestAPI.createReviewOrder(testId);
      const Razorpay = await loadRazorpayCheckoutScript();
      const payload = orderRes.data;
      const order = payload.order || {};
      restorePage = preparePageForRazorpay();
      await new Promise((resolve, reject) => {
        const checkout = new Razorpay({
          key: payload.keyId,
          amount: order.amountPaise,
          currency: order.currency || "INR",
          name: "One Stop Placement Prep",
          description: order.checkoutDescription,
          order_id: order.razorpayOrderId,
          prefill: { email: user?.email || "", name: user?.username || "" },
          theme: { color: "#6366F1" },
          handler: async (response) => {
            restorePage?.();
            try {
              await billingAPI.confirm(response);
              await loadReview({ quiet: true });
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: {
            ondismiss: () => {
              restorePage?.();
              reject(new Error("Payment cancelled."));
            },
          },
        });
        checkout.open();
      });
    } catch (err) {
      restorePage?.();
      setError(apiErrorMessage(err, err?.message || "Could not complete payment."));
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <div className="mx-auto mt-4 h-28 max-w-2xl shimmer-box rounded-2xl" aria-busy="true" />;
  }

  if (!reviewState) {
    return (
      <div className="mx-auto mt-4 max-w-2xl rounded-2xl border border-theme bg-theme-card p-5 sm:p-7">
        <p className="text-sm text-red-600 dark:text-red-300">
          {error || "Could not load the score unlock."}
        </p>
        <button
          type="button"
          onClick={() => void loadReview()}
          className="mt-4 rounded-xl border border-theme px-4 py-2 text-sm font-semibold text-theme-primary"
        >
          Try again
        </button>
      </div>
    );
  }

  if (reviewState?.unlocked) {
    return (
      <div className="mx-auto mt-4 max-w-2xl rounded-2xl border border-theme bg-theme-card p-5 sm:p-7">
        <div className="flex items-start gap-2">
          <h2 className="text-lg font-semibold text-theme-primary">Your score and explanations</h2>
          <ReviewOptionalHint />
        </div>
        {reviewState.score != null ? (
          <p className="mt-3 text-2xl font-semibold text-theme-primary">
            Score: {reviewState.score} / {reviewState.totalQuestions}
          </p>
        ) : null}
        <ReviewList review={reviewState.review} />
      </div>
    );
  }

  const offer = reviewState?.offer || {};
  const compareAt = offer.compareAtInr || 129;
  const payable = offer.payableInr || 49;
  return (
    <div className="relative mx-auto mt-4 max-w-2xl overflow-hidden rounded-3xl border border-amber-300/40 bg-[radial-gradient(circle_at_top_left,_rgba(251,191,36,0.22),_transparent_42%),radial-gradient(circle_at_top_right,_rgba(244,63,94,0.18),_transparent_38%),linear-gradient(160deg,#0f241c_0%,#132033_48%,#2a1220_100%)] p-5 text-white shadow-[0_18px_50px_rgba(15,23,42,0.35)] sm:p-7">
      <FestiveSparkles />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-emerald-300/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-100">
            Christmas
          </span>
          <span className="rounded-full border border-amber-300/50 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-100">
            New Year 2027
          </span>
        </div>
        <div className="mt-3 flex items-start gap-2">
          <h2 className="text-lg font-semibold text-white sm:text-xl">
            Want to see your score and explanations, along with PYQs of Devomation AI interview?
          </h2>
          <ReviewOptionalHint tone="festive" />
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          Unlock your score and a clear explanation for every question in this test. Also unlock the
          previous year interview questions and interview experiences of Devomation AI as part of the
          festive offer.
        </p>
        <div className="mt-5 overflow-hidden rounded-2xl border border-amber-200/40 bg-black/25 p-4 shadow-inner sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-xl text-slate-300 line-through decoration-2 decoration-rose-300">
                  ₹{compareAt}
                </span>
                <span className="rounded-full bg-gradient-to-r from-rose-500 to-amber-400 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
                  {offer.offerLabel || "New Year offer"}
                </span>
              </p>
              <p className="mt-2 text-4xl font-semibold tracking-tight text-white">₹{payable}</p>
              <p className="mt-1 text-sm font-medium text-amber-100">
                Available at just ₹{payable} including tax
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-right">
              <p className="text-[11px] uppercase tracking-wide text-slate-300">Season savings</p>
              <p className="text-lg font-semibold text-amber-200">₹{Math.max(0, compareAt - payable)} off</p>
            </div>
          </div>
        </div>
        {billingConsentNeeded ? (
          <FeatureConsentInline
            className="mt-4"
            title={billingCopy.title}
            summary={billingCopy.summary}
            checkboxLabel={billingCopy.checkboxLabel}
            checked={consentChecked}
            onCheckedChange={setConsentChecked}
            disabled={paying || consentBusy}
            error={consentError}
          />
        ) : null}
        {error ? <p className="mt-3 text-sm text-rose-200">{error}</p> : null}
        <button
          type="button"
          onClick={() => void unlock()}
          disabled={paying || consentBusy}
          className="mt-5 w-full rounded-lg border border-amber-300/70 bg-[#1a2f28] px-5 py-3.5 text-sm font-semibold tracking-[0.04em] text-amber-50 shadow-[inset_0_1px_0_rgba(253,230,138,0.18)] transition hover:border-amber-200 hover:bg-[#214036] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {paying ? "Opening checkout…" : "Unlock score and explanations"}
        </button>
      </div>
    </div>
  );
}

function Instructions({ test }) {
  const lastStart = formatIst(test.lastStartAt || test.closesAt);
  const closeTime = formatIst(test.closesAt);
  const grace = test.disconnectGraceSeconds || 30;
  return (
    <section className="mt-4 rounded-xl border border-theme bg-theme-hero/40 p-4" aria-labelledby="hiring-test-rules">
      <h2 id="hiring-test-rules" className="text-sm font-semibold text-theme-primary">
        Test rules — read these before you start
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-theme-secondary">
        <li>
          Take this test only on a laptop, preferably in Safari or Chrome. Mobile phones, tablets, and
          iPads are not allowed. Attempts from those devices will not be considered for evaluation.
        </li>
        <li>
          {test.questionCount} multiple-choice questions. You get {test.durationMinutes} minutes from
          the moment you start.
        </li>
        <li>
          You must start by <span className="font-semibold text-theme-primary">{lastStart}</span>, which
          is 30 minutes before the close time of {closeTime}. After that, new students cannot start.
        </li>
        <li>
          If you start at the last start time, you still get the full {test.durationMinutes} minutes.
          Your test can continue after {closeTime}. The scheduled close time is not your personal end
          time.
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
        <li>You can attempt this test only once.</li>
        <li>
          Stay on this page. If you leave, close, or refresh, the test is submitted automatically and
          you cannot resume it.
        </li>
        <li>
          If the internet drops, reconnect within {grace} seconds. If you stay disconnected longer,
          the test is submitted automatically and you cannot resume it.
        </li>
        <li>You will not be logged out automatically while this test is in progress.</li>
      </ul>
    </section>
  );
}

export default function OnlineTestPage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { appPath } = useTenantShell();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", institutionCode: "", consentIds: [] });
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attemptView, setAttemptView] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const [canFullscreen] = useState(() => fullscreenSupported());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await onlineTestAPI.get(testId);
      setInfo(data);
      setForm((prev) => ({ ...prev, name: prev.name || data?.profile?.name || "" }));
      if (data?.test?.attempt?.status === "submitted") {
        setSubmitted({ reason: data.test.attempt.submitReason || null });
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load this test."));
    } finally {
      setLoading(false);
    }
  }, [testId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const inProgress = info?.test?.attempt?.status === "in_progress" || Boolean(attemptView);
    if (!inProgress || submitted) return undefined;
    beginOnlineTestSessionHold();
    return () => endOnlineTestSessionHold();
  }, [attemptView, info?.test?.attempt?.status, submitted]);

  const openAttempt = async () => {
    const { data } = await onlineTestAPI.getAttempt(testId);
    if (data?.attempt?.status === "submitted") {
      await exitFullscreen();
      setSubmitted({ reason: data.attempt.submitReason });
      return;
    }
    setAttemptView(data.attempt);
  };

  const enterAndRun = async (startRequest) => {
    setFormError("");
    if (!canFullscreen) {
      setFormError(HIRING_TEST_DEVICE_TEXT);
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
      setFormError(apiErrorMessage(err, "Could not start the test."));
    } finally {
      setBusy(false);
    }
  };

  const name = form.name.trim();
  const codeValid = INSTITUTION_CODE_RE.test(form.institutionCode);
  const consentItems = Array.isArray(info?.consent?.items) ? info.consent.items : [];
  const allConsented =
    consentItems.length > 0 && consentItems.every((item) => form.consentIds.includes(item.id));
  const canStart = name.length >= 2 && codeValid && allConsented && !busy;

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
      onlineTestAPI.start(testId, {
        name,
        institutionCode: form.institutionCode,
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
        strictSession
        onSubmitted={(reason) => {
          setAttemptView(null);
          setSubmitted({ reason });
        }}
      />
    );
  }

  const test = info?.test;

  return (
    <div className={`min-h-screen ${pageShellOuterClassCompact}`}>
      <div className={pageShellInnerClass}>
        <PageBackNavRow>
          <PageBackButton onClick={() => navigate(appPath("/online-tests"))} label="All online tests" />
        </PageBackNavRow>

        {loading ? <div className="mx-auto h-64 max-w-2xl shimmer-box rounded-2xl" aria-busy="true" /> : null}

        {error ? (
          <div className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {!loading && !error && test && submitted ? (
          <>
            <SubmittedCard title={test.title} reason={submitted.reason} />
            {submitted.reason !== TEST_WITHDRAWN ? <ReviewUnlockPanel testId={testId} /> : null}
          </>
        ) : null}

        {!loading && !error && test && !submitted && test.attempt?.status === "in_progress" ? (
          <Card>
            <h1 className="text-xl font-semibold text-theme-primary">{test.title}</h1>
            <p className="mt-3 text-sm text-theme-secondary">
              This attempt is still open and the timer is running. It ends at{" "}
              <span className="font-semibold text-theme-primary">{formatIst(test.attempt.deadlineAt)}</span>.
              Leaving this page again submits the test, and you cannot start it over.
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
              {busy ? "Opening…" : "Enter full screen & continue"}
            </button>
          </Card>
        ) : null}

        {!loading && !error && test && !submitted && !test.attempt ? (
          <Card>
            <h1 className="text-xl font-semibold text-theme-primary">{test.title}</h1>
            {test.institutionName ? (
              <p className="mt-1 text-sm font-medium text-theme-accent">
                For students of {test.institutionName}
              </p>
            ) : null}
            {test.description ? (
              <p className="mt-2 text-sm text-theme-secondary">{test.description}</p>
            ) : null}
            <p className="mt-3 text-sm text-theme-secondary">
              Open from <span className="font-semibold text-theme-primary">{formatIst(test.opensAt)}</span>. Last
              start time{" "}
              <span className="font-semibold text-theme-primary">{formatIst(test.lastStartAt || test.closesAt)}</span>
              . Window closes{" "}
              <span className="font-semibold text-theme-primary">{formatIst(test.closesAt)}</span>.
            </p>

            <Instructions test={test} />

            {test.windowState !== "open" ? (
              <p className="mt-5 rounded-xl border border-theme bg-theme-hero p-4 text-sm text-theme-secondary">
                {test.windowState === "upcoming"
                  ? "This test has not opened yet. Come back after it opens."
                  : "This test is closed for new starts."}
              </p>
            ) : !canFullscreen ? (
              <UnsupportedDeviceNotice />
            ) : (
              <form onSubmit={onStart} className="mt-5 space-y-4" noValidate>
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

                <label className="block">
                  <span className="text-sm font-semibold text-theme-primary">
                    Institution code <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={
                      test.institutionName
                        ? `6-digit code shared by ${test.institutionName}`
                        : "6-digit code from your placement office"
                    }
                    value={form.institutionCode}
                    maxLength={6}
                    required
                    onChange={(e) =>
                      setForm((f) => ({ ...f, institutionCode: e.target.value.replace(/\D/g, "").slice(0, 6) }))
                    }
                    className="mt-1 w-full rounded-xl border border-theme bg-theme-card px-3 py-2.5 text-base sm:py-2 sm:text-sm tracking-[0.3em] text-theme-primary"
                  />
                  {form.institutionCode && !codeValid ? (
                    <span className="mt-1 block text-xs text-red-600 dark:text-red-300">Enter all 6 digits.</span>
                  ) : null}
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
