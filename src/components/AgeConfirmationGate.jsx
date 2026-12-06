import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../utils/AuthContext";
import { authAPI } from "../utils/api";
import { GENERAL_BASE, TENANT_BASE } from "../constants/tenant.js";
import { LEGAL_BRAND } from "./legal/legalMeta.js";

/** Legal paths under /general where the blocking overlay is skipped so the notice can be read. */
const LEGAL_PATH_SUFFIXES = [
  "/privacy",
  "/terms",
  "/about",
  "/refund",
  "/shipping",
  "/contact",
];

function isLegalReadPath(pathname) {
  const p = String(pathname || "");
  return [GENERAL_BASE, TENANT_BASE].some(
    (base) =>
      p.startsWith(base) &&
      LEGAL_PATH_SUFFIXES.some(
        (suffix) => p === `${base}${suffix}` || p.startsWith(`${base}${suffix}/`)
      )
  );
}

/**
 * Blocking 18+ affirmation gate for signed-in campus-dashboard users who have not
 * yet recorded age confirmation on their User1 record. (On the general dashboard
 * the 18+ check is part of PrivacyConsentGate.)
 */
export default function AgeConfirmationGate() {
  const { user, loading, setUser, logout, refreshUser } = useAuth();
  const location = useLocation();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const ageConfirmation = user?.ageConfirmation || null;

  const needsAgeConfirmation = useMemo(() => {
    if (!user || loading) return false;
    if (typeof navigator !== "undefined" && !navigator.onLine) return false;
    if (ageConfirmation && typeof ageConfirmation.needsAgeConfirmation === "boolean") {
      return ageConfirmation.needsAgeConfirmation === true;
    }
    // Online session without age payload: require affirmation.
    return true;
  }, [user, loading, ageConfirmation]);

  const showGate =
    Boolean(user) &&
    !loading &&
    needsAgeConfirmation &&
    !isLegalReadPath(location.pathname);

  useEffect(() => {
    if (!showGate) {
      setChecked(false);
      setError("");
    }
  }, [showGate, user?.userId, user?._id]);

  useEffect(() => {
    if (!showGate) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showGate]);

  const handleConfirm = useCallback(async () => {
    if (!checked || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const { data } = await authAPI.acceptAgeConfirmation({ confirmed: true });
      const next = data?.ageConfirmation;
      if (next?.needsAgeConfirmation === false) {
        setUser((prev) =>
          prev
            ? {
                ...prev,
                ageConfirmation: next,
              }
            : prev
        );
        try {
          localStorage.setItem(
            "lastUser",
            JSON.stringify({
              ...(user || {}),
              ageConfirmation: next,
            })
          );
        } catch {
          /* ignore */
        }
      } else {
        await refreshUser?.(true);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Could not save your confirmation. Please try again.";
      setError(String(msg));
    } finally {
      setSubmitting(false);
    }
  }, [checked, submitting, setUser, user, refreshUser]);

  const handleDecline = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }, [logout, loggingOut]);

  if (!showGate) return null;

  return (
    <div
      className="fixed inset-0 z-[125] flex items-end justify-center bg-black/50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:px-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-confirm-title"
    >
      <div className="flex max-h-[min(92dvh,92vh)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-theme bg-theme-card shadow-2xl sm:rounded-3xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-7">
          <h2
            id="age-confirm-title"
            className="text-lg font-bold text-theme-primary sm:text-xl"
          >
            Age confirmation
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-theme-secondary sm:mt-3 sm:text-sm">
            {LEGAL_BRAND} is intended only for users who are 18 years of
            age or older. Please confirm your age to continue.
          </p>
          <p className="mt-3 text-xs text-theme-secondary sm:text-sm">
            See also our{" "}
            <Link
              className="font-medium text-theme-accent underline underline-offset-2"
              to="/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </Link>
            .
          </p>

          <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-theme bg-theme-input/40 px-3 py-3 sm:mt-5">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--theme-accent,theme(colors.indigo.500))] sm:mt-1 sm:h-4 sm:w-4"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              disabled={submitting || loggingOut}
            />
            <span className="min-w-0 flex-1 break-words text-xs leading-relaxed text-theme-primary sm:text-sm">
              I confirm that I am 18 years of age or older.
            </span>
          </label>

          {error ? (
            <p className="mt-3 text-xs text-red-500 sm:text-sm" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-theme bg-theme-card p-4 sm:flex-row sm:justify-end sm:gap-2 sm:p-5">
          <button
            type="button"
            onClick={handleDecline}
            disabled={submitting || loggingOut}
            className="min-h-[44px] w-full rounded-xl border border-theme px-4 py-2.5 text-sm font-medium text-theme-secondary hover:text-theme-primary disabled:opacity-50 sm:w-auto"
          >
            {loggingOut ? "Signing out…" : "Decline & sign out"}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!checked || submitting || loggingOut}
            className="min-h-[44px] w-full rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting ? "Saving…" : "Confirm & continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
