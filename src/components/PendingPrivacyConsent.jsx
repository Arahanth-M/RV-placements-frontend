import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { authAPI } from "../utils/api";
import { GENERAL_BASE } from "../constants/tenant.js";
import { LEGAL_BRAND, PRIVACY_POLICY_VERSION } from "./legal/legalMeta.js";

/**
 * Shown after Google OAuth for new general users — before any User1 row is created.
 * Accept & Continue creates the account; Decline abandons registration (no email stored).
 */
export default function PendingPrivacyConsent({
  onCompleted,
  onCancelled,
}) {
  const [checked, setChecked] = useState(false);
  const [ageChecked, setAgeChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const handleAccept = useCallback(async () => {
    if (!checked || !ageChecked || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const { data } = await authAPI.completePendingPrivacy({
        privacyPolicyVersion: PRIVACY_POLICY_VERSION,
        accepted: true,
        age18Confirmed: true,
      });
      onCompleted?.(data);
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Could not save your consent. Please try again.";
      setError(String(msg));
    } finally {
      setSubmitting(false);
    }
  }, [checked, ageChecked, submitting, onCompleted]);

  const handleDecline = useCallback(async () => {
    if (cancelling) return;
    setCancelling(true);
    try {
      await authAPI.cancelPendingPrivacy();
    } catch {
      /* still leave */
    } finally {
      onCancelled?.();
      setCancelling(false);
    }
  }, [cancelling, onCancelled]);

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end justify-center bg-black/50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:px-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-privacy-title"
    >
      <div className="flex max-h-[min(92dvh,92vh)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-theme bg-theme-card shadow-2xl sm:rounded-3xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-7">
          <h2
            id="pending-privacy-title"
            className="text-lg font-bold text-theme-primary sm:text-xl"
          >
            Privacy notice
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-theme-secondary sm:mt-3 sm:text-sm">
            Before we create your {LEGAL_BRAND} account, please confirm your age and review how we collect and use your
            personal data under India&apos;s Digital Personal Data Protection Act, 2023. Your email
            is not stored until you accept.
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-theme-secondary sm:text-sm">
            <li>We process data only for stated product purposes.</li>
            <li>You can request access, correction, or deletion later.</li>
            <li>You can withdraw consent by contacting us or closing your account.</li>
          </ul>
          <p className="mt-3 text-xs text-theme-secondary sm:text-sm">
            Full notice:{" "}
            <Link
              className="font-medium text-theme-accent underline underline-offset-2"
              to={`${GENERAL_BASE}/privacy`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Privacy Policy
            </Link>
            <span className="text-theme-muted">
              {" "}
              (version {PRIVACY_POLICY_VERSION})
            </span>
          </p>

          <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-theme bg-theme-input/40 px-3 py-3 sm:mt-5">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--theme-accent,theme(colors.indigo.500))] sm:mt-1 sm:h-4 sm:w-4"
              checked={ageChecked}
              onChange={(e) => setAgeChecked(e.target.checked)}
              disabled={submitting || cancelling}
            />
            <span className="min-w-0 flex-1 break-words text-xs leading-relaxed text-theme-primary sm:text-sm">
              I confirm that I am 18 years of age or older. This platform is not for children.
            </span>
          </label>

          <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-theme bg-theme-input/40 px-3 py-3 sm:mt-5">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--theme-accent,theme(colors.indigo.500))] sm:mt-1 sm:h-4 sm:w-4"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              disabled={submitting || cancelling}
            />
            <span className="min-w-0 flex-1 break-words text-xs leading-relaxed text-theme-primary sm:text-sm">
              I have read the Privacy Policy and I consent to the processing of my personal data as
              described in it for the general platform.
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
            disabled={submitting || cancelling}
            className="min-h-[44px] w-full rounded-xl border border-theme px-4 py-2.5 text-sm font-medium text-theme-secondary hover:text-theme-primary disabled:opacity-50 sm:w-auto"
          >
            {cancelling ? "Cancelling…" : "Decline"}
          </button>
          <button
            type="button"
            onClick={handleAccept}
            disabled={!checked || !ageChecked || submitting || cancelling}
            className="min-h-[44px] w-full rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting ? "Saving…" : "Accept & continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
