import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaMoon, FaSun } from "react-icons/fa";
import { onlineTestAPI } from "../../utils/api";
import { BASE_URL } from "../../utils/constants";
import { useInterviewLock } from "../../utils/InterviewLockContext";
import {
  beginOnlineTestSessionHold,
  endOnlineTestSessionHold,
} from "../../utils/onlineTestSessionHold.js";
import { useTheme } from "../../utils/ThemeContext";
import {
  QUESTION_STATUS_META,
  TEST_WITHDRAWN,
  apiErrorMessage,
  enterFullscreen,
  exitFullscreen,
  formatDuration,
  isFullscreen,
  questionStatus,
} from "./onlineTestFormat.js";

const VIOLATION_TEXT = {
  fullscreen_exit: "You left full screen.",
  tab_hidden: "You switched to another tab or minimised the window.",
  window_blur: "You switched to another window or application.",
};

/** Ignore focus flicker for this long after returning (full-screen transitions blur the window). */
const RESUME_GRACE_MS = 1500;
/** A blur only counts if focus is still gone after this delay. */
const BLUR_CONFIRM_MS = 400;
/** Unsent answers are saved after this much inactivity (also when leaving the question). */
const IDLE_SAVE_MS = 3000;
/** Longest a submit or violation report waits for pending answers to reach the server. */
const FLUSH_WAIT_MS = 3000;
/** Pending answers are pushed this long before the deadline; the server rejects saves after it. */
const DEADLINE_FLUSH_SECONDS = 5;
const HEARTBEAT_MS = 5000;

function answersById(list) {
  const map = {};
  for (const a of list || []) map[a.questionId] = a;
  return map;
}

export default function OnlineTestRunner({
  testId,
  title,
  initial,
  onSubmitted,
  api = onlineTestAPI,
  strictSession = false,
}) {
  const { setIsInterviewLocked } = useInterviewLock();
  const { theme, toggleTheme } = useTheme();
  const questions = initial.questions;
  const [answers, setAnswers] = useState(() => answersById(initial.answers));
  const [index, setIndex] = useState(() => {
    const firstOpen = initial.answers.findIndex((a) => !a.visited);
    return firstOpen >= 0 ? firstOpen : 0;
  });
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, (new Date(initial.deadlineAt) - new Date(initial.serverNow)) / 1000)
  );
  const [violationCount, setViolationCount] = useState(initial.violationCount || 0);
  const [away, setAway] = useState(null);
  const [returnError, setReturnError] = useState("");
  const [saveState, setSaveState] = useState("idle");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState("");
  const [offline, setOffline] = useState(() => strictSession && typeof navigator !== "undefined" && navigator.onLine === false);
  const graceSeconds = Number(initial.disconnectGraceSeconds) > 0 ? Number(initial.disconnectGraceSeconds) : 30;
  const [reconnectLeft, setReconnectLeft] = useState(graceSeconds);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const finishedRef = useRef(false);
  const awayRef = useRef(false);
  const graceUntilRef = useRef(0);
  const pendingRef = useRef(new Map());
  const inflightRef = useRef(new Set());
  const retryTimerRef = useRef(null);
  const idleTimerRef = useRef(null);
  const deadlineFlushedRef = useRef(false);
  const deadlineMsRef = useRef(
    Date.now() + (new Date(initial.deadlineAt) - new Date(initial.serverNow))
  );

  const finish = useCallback(
    async (reason) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      clearTimeout(retryTimerRef.current);
      clearTimeout(idleTimerRef.current);
      if (strictSession) endOnlineTestSessionHold();
      await exitFullscreen();
      onSubmitted(reason);
    },
    [onSubmitted, strictSession]
  );

  const submitLeave = useCallback(() => {
    if (!strictSession || finishedRef.current) return;
    finishedRef.current = true;
    endOnlineTestSessionHold();
    const headers = { "Content-Type": "application/json" };
    try {
      for (const [questionId, body] of pendingRef.current.entries()) {
        void fetch(
          `${BASE_URL}/api/online-tests/${encodeURIComponent(testId)}/attempt/answers/${encodeURIComponent(questionId)}`,
          {
            method: "PUT",
            credentials: "include",
            keepalive: true,
            headers,
            body: JSON.stringify(body),
          }
        );
      }
      pendingRef.current.clear();
      void fetch(`${BASE_URL}/api/online-tests/${encodeURIComponent(testId)}/attempt/submit`, {
        method: "POST",
        credentials: "include",
        keepalive: true,
        headers,
        body: JSON.stringify({ reason: "left" }),
      });
    } catch {
      // the server still submits after the disconnect grace if this request never arrives
    }
  }, [strictSession, testId]);

  useEffect(() => {
    setIsInterviewLocked(true);
    if (strictSession) beginOnlineTestSessionHold();
    return () => {
      setIsInterviewLocked(false);
      if (strictSession) endOnlineTestSessionHold();
    };
  }, [setIsInterviewLocked, strictSession]);

  useEffect(() => {
    if (!strictSession) return undefined;
    let cancelled = false;
    const beat = async () => {
      if (finishedRef.current || cancelled) return;
      try {
        const { data } = await api.heartbeat(testId);
        if (data?.status === "submitted") void finish(data.submitReason || "disconnected");
      } catch (err) {
        if (err?.response?.status === 409 || err?.response?.data?.status === "submitted") {
          void finish(err.response.data?.submitReason || "disconnected");
        }
      }
    };
    void beat();
    const id = setInterval(() => void beat(), HEARTBEAT_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [api, finish, strictSession, testId]);

  useEffect(() => {
    if (!strictSession) return undefined;
    const onOffline = () => {
      setOffline(true);
      setReconnectLeft(graceSeconds);
    };
    const onOnline = () => {
      setOffline(false);
      if (!finishedRef.current) void api.heartbeat(testId).then(({ data }) => {
        if (data?.status === "submitted") void finish(data.submitReason || "disconnected");
      }).catch(() => {});
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [api, finish, graceSeconds, strictSession, testId]);

  useEffect(() => {
    if (!strictSession || !offline || finishedRef.current) return undefined;
    const started = Date.now();
    const id = setInterval(() => {
      const left = Math.max(0, graceSeconds - Math.floor((Date.now() - started) / 1000));
      setReconnectLeft(left);
      if (left <= 0) {
        clearInterval(id);
        void api
          .submit(testId)
          .catch(() => {})
          .finally(() => void finish("disconnected"));
      }
    }, 250);
    return () => clearInterval(id);
  }, [api, finish, graceSeconds, offline, strictSession, testId]);

  useEffect(() => {
    if (!strictSession) return undefined;
    const onPageHide = (event) => {
      // bfcache restores (some mobile tab switches) should not submit; a real close/refresh does.
      if (event.persisted) return;
      submitLeave();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [strictSession, submitLeave]);

  const aliveRef = useRef(true);
  useEffect(() => {
    if (!strictSession) return undefined;
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      window.setTimeout(() => {
        if (!aliveRef.current) submitLeave();
      }, 250);
    };
  }, [strictSession, submitLeave]);

  // ---- save queue: one in-flight request per question, latest state wins.
  // Changes are sent when the candidate leaves the question, after IDLE_SAVE_MS
  // of inactivity, and before any submit or violation report. ----
  const refreshSaveState = useCallback(() => {
    if (inflightRef.current.size || pendingRef.current.size) setSaveState("saving");
    else setSaveState((s) => (s === "error" ? s : "saved"));
  }, []);

  const flush = useCallback(
    async (questionId) => {
      if (finishedRef.current || inflightRef.current.has(questionId)) return;
      const body = pendingRef.current.get(questionId);
      if (!body) return refreshSaveState();
      pendingRef.current.delete(questionId);
      inflightRef.current.add(questionId);
      setSaveState("saving");
      try {
        await api.saveAnswer(testId, questionId, body);
        inflightRef.current.delete(questionId);
        if (pendingRef.current.has(questionId)) {
          void flush(questionId);
        } else {
          setSaveState(inflightRef.current.size || pendingRef.current.size ? "saving" : "saved");
        }
      } catch (err) {
        inflightRef.current.delete(questionId);
        if (err?.response?.status === 409) {
          void finish(null);
          return;
        }
        if (err?.response?.status === 404) {
          void finish(TEST_WITHDRAWN);
          return;
        }
        if (!pendingRef.current.has(questionId)) pendingRef.current.set(questionId, body);
        setSaveState("error");
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => {
          for (const id of pendingRef.current.keys()) void flush(id);
        }, 2000);
      }
    },
    [testId, finish, refreshSaveState, api]
  );

  const flushAll = useCallback(() => {
    clearTimeout(idleTimerRef.current);
    for (const id of [...pendingRef.current.keys()]) void flush(id);
  }, [flush]);

  /** Sends every pending answer and waits (up to FLUSH_WAIT_MS) until none is pending or in flight. */
  const settleSaves = useCallback(async () => {
    flushAll();
    const until = Date.now() + FLUSH_WAIT_MS;
    while (
      (pendingRef.current.size || inflightRef.current.size) &&
      Date.now() < until &&
      !finishedRef.current
    ) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }, [flushAll]);

  const updateAnswer = useCallback(
    (questionId, patch) => {
      const prev = answersRef.current[questionId] || { questionId, selectedOptionIds: [] };
      const next = { ...prev, ...patch, visited: true };
      setAnswers((all) => ({ ...all, [questionId]: next }));
      pendingRef.current.set(questionId, {
        selectedOptionIds: next.selectedOptionIds || [],
        markedForReview: next.markedForReview === true,
        visited: true,
      });
      setSaveState("saving");
      clearTimeout(idleTimerRef.current);
      if (deadlineFlushedRef.current) void flush(questionId);
      else idleTimerRef.current = setTimeout(flushAll, IDLE_SAVE_MS);
    },
    [flush, flushAll]
  );

  const current = questions[index];
  const currentAnswer = answers[current?.questionId] || {};
  const currentQuestionId = current?.questionId;

  useEffect(() => {
    if (currentQuestionId && !answersRef.current[currentQuestionId]?.visited) {
      updateAnswer(currentQuestionId, {});
    }
  }, [currentQuestionId, updateAnswer]);

  useEffect(() => {
    if (!currentQuestionId) return undefined;
    return () => void flush(currentQuestionId);
  }, [currentQuestionId, flush]);

  useEffect(() => () => clearTimeout(idleTimerRef.current), []);

  // ---- timer ----
  useEffect(() => {
    const id = setInterval(() => {
      const left = Math.max(0, (deadlineMsRef.current - Date.now()) / 1000);
      setRemaining(left);
      if (left <= DEADLINE_FLUSH_SECONDS && !deadlineFlushedRef.current) {
        deadlineFlushedRef.current = true;
        flushAll();
      }
      if (left <= 0 && !finishedRef.current) {
        clearInterval(id);
        settleSaves()
          .then(() => api.submit(testId))
          .catch(() => {})
          .finally(() => void finish("time_up"));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [testId, finish, flushAll, settleSaves, api]);

  // ---- proctoring: one recorded violation per time the candidate leaves ----
  const reportViolation = useCallback(
    async (type) => {
      if (finishedRef.current || awayRef.current) return;
      awayRef.current = true;
      setAway({ type });
      // The server may auto-submit on this violation, so pending answers go first.
      await settleSaves();
      if (finishedRef.current) return;
      try {
        const { data } = await api.recordViolation(testId, {
          type,
          detail: navigator.userAgent.slice(0, 200),
        });
        setViolationCount(data.violationCount);
        if (data.submitted) void finish(data.submitReason || null);
      } catch (err) {
        if (err?.response?.status === 409) void finish(null);
        if (err?.response?.status === 404) void finish(TEST_WITHDRAWN);
      }
    },
    [testId, finish, settleSaves, api]
  );

  /**
   * Closes the overlay once the candidate is back in full screen on a visible tab.
   * Browsers enter full screen asynchronously, so this runs from events and a poll,
   * not only right after the button click.
   */
  const tryResume = useCallback(() => {
    if (!awayRef.current || finishedRef.current) return false;
    if (!isFullscreen() || document.hidden) return false;
    awayRef.current = false;
    graceUntilRef.current = Date.now() + RESUME_GRACE_MS;
    setAway(null);
    setReturnError("");
    return true;
  }, []);

  useEffect(() => {
    let blurTimer = null;
    const onFullscreenChange = () => {
      if (isFullscreen()) tryResume();
      else void reportViolation("fullscreen_exit");
    };
    const onVisibility = () => {
      if (document.hidden) void reportViolation("tab_hidden");
      else tryResume();
    };
    const onBlur = () => {
      clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (finishedRef.current || awayRef.current || document.hidden) return;
        if (Date.now() < graceUntilRef.current) return;
        if (!document.hasFocus()) void reportViolation("window_blur");
      }, BLUR_CONFIRM_MS);
    };
    const onBeforeUnload = (e) => {
      if (finishedRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const poll = setInterval(() => {
      if (finishedRef.current) return;
      if (awayRef.current) tryResume();
      else if (!isFullscreen()) void reportViolation("fullscreen_exit");
    }, 500);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeunload", onBeforeUnload);
    if (!isFullscreen()) void reportViolation("fullscreen_exit");
    return () => {
      clearTimeout(blurTimer);
      clearInterval(poll);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [reportViolation, tryResume]);

  const returnToTest = async () => {
    setReturnError("");
    if (!isFullscreen()) {
      try {
        await enterFullscreen();
      } catch {
        setReturnError("Your browser blocked full screen. Click the button again.");
        return;
      }
    }
    window.focus?.();
    if (tryResume()) return;
    window.setTimeout(() => {
      if (!tryResume() && awayRef.current && !finishedRef.current) {
        setReturnError("Full screen did not turn on. Click the button again.");
      }
    }, 1000);
  };

  // ---- actions ----
  const toggleOption = (optionId) => {
    const selected = currentAnswer.selectedOptionIds || [];
    let next;
    if (current.multipleCorrect) {
      next = selected.includes(optionId)
        ? selected.filter((id) => id !== optionId)
        : [...selected, optionId];
    } else {
      next = [optionId];
    }
    updateAnswer(current.questionId, { selectedOptionIds: next });
  };

  const clearResponse = () => updateAnswer(current.questionId, { selectedOptionIds: [] });

  const toggleReview = () => {
    const marking = !currentAnswer.markedForReview;
    updateAnswer(current.questionId, { markedForReview: marking });
    if (marking && index < questions.length - 1) setIndex(index + 1);
  };

  const submitNow = async () => {
    setSubmitting(true);
    setSubmitError("");
    setSubmitStep("saving");
    await settleSaves();
    if (finishedRef.current) return;
    setSubmitStep("submitting");
    try {
      const { data } = await api.submit(testId);
      void finish(data?.submitReason || "manual");
    } catch (err) {
      if (err?.response?.status === 404) {
        void finish(TEST_WITHDRAWN);
        return;
      }
      setSubmitError(apiErrorMessage(err, "Could not submit. Check your connection and try again."));
      setSubmitting(false);
      setSubmitStep("");
    }
  };

  const counts = useMemo(() => {
    const c = { not_visited: 0, not_answered: 0, answered: 0, marked: 0, answered_marked: 0 };
    for (const q of questions) c[questionStatus(answers[q.questionId])] += 1;
    return c;
  }, [questions, answers]);

  const lowTime = remaining <= 300;
  const blockCopy = (e) => e.preventDefault();
  const answeredCount = counts.answered + counts.answered_marked;

  const goTo = (i) => {
    setIndex(i);
    setPaletteOpen(false);
  };

  const palette = (
    <>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
        {questions.map((q, i) => {
          const status = questionStatus(answers[q.questionId]);
          return (
            <button
              key={q.questionId}
              type="button"
              onClick={() => goTo(i)}
              title={QUESTION_STATUS_META[status].label}
              aria-label={`Question ${i + 1}: ${QUESTION_STATUS_META[status].label}`}
              aria-current={i === index ? "true" : undefined}
              className={`h-10 rounded-lg border text-xs font-semibold tabular-nums lg:h-9 ${
                QUESTION_STATUS_META[status].className
              } ${i === index ? "outline outline-2 outline-offset-2 outline-theme-accent" : ""}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <ul className="mt-4 space-y-1.5 text-xs text-theme-secondary">
        {Object.entries(QUESTION_STATUS_META).map(([key, meta]) => (
          <li key={key} className="flex items-center gap-2">
            <span className={`inline-block h-4 w-4 rounded border ${meta.className}`} />
            <span className="flex-1">{meta.label}</span>
            <span className="font-semibold tabular-nums text-theme-primary">{counts[key]}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => {
          setPaletteOpen(false);
          setConfirmOpen(true);
        }}
        className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
      >
        Submit test
      </button>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col overscroll-none bg-theme-app text-theme-primary select-none"
      style={{ WebkitTouchCallout: "none" }}
      onCopy={blockCopy}
      onCut={blockCopy}
      onPaste={blockCopy}
      onContextMenu={blockCopy}
    >
      <header className="flex items-center justify-between gap-2 border-b border-theme bg-theme-card px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-theme-primary">{title}</p>
          <p className="hidden truncate text-xs text-theme-secondary sm:block">
            {initial.nameEntered} · {initial.email} · {initial.institutionName}
          </p>
          <p className="truncate text-[11px] text-theme-secondary sm:hidden" aria-live="polite">
            {saveState === "saving" && "Saving…"}
            {saveState === "saved" && "Saved"}
            {saveState === "error" && <span className="text-red-600 dark:text-red-300">Not saved, retrying…</span>}
            {saveState === "idle" && `Q ${index + 1}/${questions.length}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <span className="hidden text-xs text-theme-secondary sm:inline" aria-live="polite">
            {saveState === "saving" && "Saving…"}
            {saveState === "saved" && "All answers saved"}
            {saveState === "error" && (
              <span className="text-red-600 dark:text-red-300">Not saved, retrying…</span>
            )}
          </span>
          <span
            className={`text-xs tabular-nums ${
              violationCount ? "font-semibold text-red-600 dark:text-red-300" : "text-theme-secondary"
            }`}
            title="Violations"
          >
            <span className="hidden sm:inline">Violations </span>
            <span className="sm:hidden" aria-hidden>
              ⚠{" "}
            </span>
            {violationCount}/{initial.maxViolations}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-theme bg-theme-card text-theme-primary transition-colors hover:bg-theme-hero sm:h-8 sm:w-8"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <FaSun className="h-3.5 w-3.5 text-amber-500" aria-hidden />
            ) : (
              <FaMoon className="h-3.5 w-3.5 text-indigo-400" aria-hidden />
            )}
          </button>
          <span
            className={`rounded-lg px-2 py-1 font-mono text-sm font-bold tabular-nums sm:px-3 sm:py-1.5 sm:text-base ${
              lowTime ? "bg-red-500 text-white" : "bg-theme-hero text-theme-primary"
            }`}
            aria-label="Time remaining"
          >
            {formatDuration(remaining)}
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {current ? (
            <div className="mx-auto max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-theme-secondary">
                  Question {index + 1} of {questions.length}
                </p>
                {current.multipleCorrect ? (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
                    Select all that apply
                  </span>
                ) : (
                  <span className="text-xs text-theme-muted">Select one option</span>
                )}
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words text-base leading-relaxed text-theme-primary">
                {current.text}
              </p>
              <div className="mt-5 space-y-2.5" role={current.multipleCorrect ? "group" : "radiogroup"}>
                {current.options.map((option, i) => {
                  const checked = (currentAnswer.selectedOptionIds || []).includes(option.id);
                  return (
                    <label
                      key={option.id}
                      className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                        checked
                          ? "border-theme-accent bg-theme-accent/10"
                          : "border-theme bg-theme-card hover:bg-theme-hero"
                      }`}
                    >
                      <input
                        type={current.multipleCorrect ? "checkbox" : "radio"}
                        name={`q-${current.questionId}`}
                        checked={checked}
                        onChange={() => toggleOption(option.id)}
                        className="mt-0.5 h-4 w-4 shrink-0"
                      />
                      <span className="font-semibold text-theme-secondary">
                        {String.fromCharCode(65 + i)}.
                      </span>
                      <span className="min-w-0 whitespace-pre-wrap break-words text-theme-primary">{option.text}</span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center">
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  disabled={index === 0}
                  className="hidden rounded-xl border border-theme px-4 py-2 text-sm font-semibold disabled:opacity-40 lg:inline-flex"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={clearResponse}
                  disabled={!(currentAnswer.selectedOptionIds || []).length}
                  className="rounded-xl border border-theme px-4 py-2.5 text-sm font-semibold disabled:opacity-40 lg:py-2"
                >
                  Clear response
                </button>
                <button
                  type="button"
                  onClick={toggleReview}
                  className="rounded-xl border border-violet-500 px-4 py-2.5 text-sm font-semibold text-violet-600 dark:text-violet-300 lg:py-2"
                >
                  {currentAnswer.markedForReview ? "Unmark review" : "Mark for review & next"}
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
                  disabled={index === questions.length - 1}
                  className="ml-auto hidden rounded-xl bg-theme-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 lg:inline-flex"
                >
                  Next
                </button>
              </div>
              <div className="mt-8 flex justify-end">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Submit test
                </button>
              </div>
            </div>
          ) : null}
        </main>

        <aside className="hidden shrink-0 overflow-y-auto border-l border-theme bg-theme-card p-4 lg:block lg:w-80">
          <p className="mb-3 text-sm font-semibold text-theme-primary">Questions</p>
          {palette}
        </aside>
      </div>

      <nav
        className="grid grid-cols-3 gap-2 border-t border-theme bg-theme-card px-3 pt-2 lg:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
        aria-label="Question navigation"
      >
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="rounded-xl border border-theme px-3 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="rounded-xl border border-theme bg-theme-hero px-3 py-2.5 text-sm font-semibold text-theme-primary"
          aria-haspopup="dialog"
        >
          Questions <span className="tabular-nums text-theme-secondary">{answeredCount}/{questions.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
          disabled={index === questions.length - 1}
          className="rounded-xl bg-theme-accent px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          Next
        </button>
      </nav>

      {paletteOpen ? (
        <div
          className="fixed inset-0 z-[205] flex items-end bg-black/50 lg:hidden"
          role="presentation"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-theme bg-theme-card p-4"
            style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
            role="dialog"
            aria-modal="true"
            aria-label="All questions"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-theme-primary">
                Questions · {answeredCount} of {questions.length} answered
              </p>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="rounded-lg border border-theme px-3 py-1.5 text-xs font-semibold text-theme-primary"
              >
                Close
              </button>
            </div>
            {palette}
          </div>
        </div>
      ) : null}

      {confirmOpen ? (
        <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-theme bg-theme-card p-6">
            <h2 className="text-lg font-semibold text-theme-primary">Submit the test?</h2>
            <p className="mt-2 text-sm text-theme-secondary">
              Answered: {counts.answered + counts.answered_marked} · Not answered:{" "}
              {counts.not_answered + counts.not_visited + counts.marked} · Marked for review:{" "}
              {counts.marked + counts.answered_marked}
            </p>
            <p className="mt-2 text-sm text-theme-secondary">You cannot change your answers after submitting.</p>
            {submitError ? <p className="mt-3 text-sm text-red-600 dark:text-red-300">{submitError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="rounded-xl border border-theme px-4 py-2 text-sm font-semibold"
              >
                Back to test
              </button>
              <button
                type="button"
                onClick={() => void submitNow()}
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitStep === "saving" ? "Saving your answers…" : submitting ? "Submitting…" : "Submit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {offline ? (
        <div className="fixed inset-0 z-[230] flex items-center justify-center bg-black/85 p-4" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/60 bg-theme-card p-6 text-center">
            <h2 className="text-lg font-semibold text-amber-600 dark:text-amber-300">Connection lost</h2>
            <p className="mt-2 text-sm text-theme-secondary">
              Reconnect to the internet within {reconnectLeft} second{reconnectLeft === 1 ? "" : "s"}. If you stay
              disconnected, the test is submitted automatically and you cannot resume it.
            </p>
          </div>
        </div>
      ) : null}

      {away ? (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/85 p-4" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-red-500/60 bg-theme-card p-6 text-center">
            <h2 className="text-lg font-semibold text-red-600 dark:text-red-300">Violation recorded</h2>
            <p className="mt-2 text-sm text-theme-secondary">{VIOLATION_TEXT[away.type]}</p>
            <p className="mt-2 text-sm text-theme-primary">
              Violations: <span className="font-semibold">{violationCount}</span> of {initial.maxViolations}. The
              test is submitted automatically when the limit is reached. The timer keeps running.
            </p>
            <button
              type="button"
              onClick={() => void returnToTest()}
              className="mt-5 w-full rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-semibold text-white"
            >
              Return to full screen
            </button>
            {returnError ? (
              <p className="mt-3 text-sm text-red-600 dark:text-red-300" role="status">
                {returnError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
