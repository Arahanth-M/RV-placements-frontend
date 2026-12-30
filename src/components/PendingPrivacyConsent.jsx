import { useCallback, useEffect, useState } from "react";
import { authAPI } from "../utils/api";
import {
  LEGAL_BRAND,
  PRIVACY_POLICY_VERSION,
  TERMS_VERSION,
} from "./legal/legalMeta.js";
import GeneralLegalConsentFields from "./legal/GeneralLegalConsentFields.jsx";
import { canAcceptGeneralLegalConsent } from "./legal/generalLegalConsent.js";

/**
 * Shown after Google OAuth for new general users — before any User1 row is created.
 * Accept & Continue creates the account; Decline abandons registration (no email stored).
 */
export default function PendingPrivacyConsent({
  onCompleted,
  onCancelled,
}) {
  const [privacyChecked, setPrivacyChecked] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);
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

  const canAccept = canAcceptGeneralLegalConsent({
    needsAge: true,
    needsTerms: true,
    needsPrivacy: true,
    ageChecked,
    termsChecked,
    privacyChecked,
  });

  const handleAccept = useCallback(async () => {
    if (!canAccept || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const { data } = await authAPI.completePendingPrivacy({
        privacyPolicyVersion: PRIVACY_POLICY_VERSION,
        termsVersion: TERMS_VERSION,
        accepted: true,
        termsAccepted: true,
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
  }, [canAccept, submitting, onCompleted]);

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
      <div className="flex max-h-[min(96dvh,96vh)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-theme bg-theme-card shadow-2xl sm:max-w-2xl sm:rounded-3xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-7">
          <h2
            id="pending-privacy-title"
            className="text-lg font-bold text-theme-primary sm:text-xl"
          >
            Terms and privacy
          </h2>
          <GeneralLegalConsentFields
            intro={
              <p className="mt-2 text-xs leading-relaxed text-theme-secondary sm:mt-3 sm:text-sm">
                Before we create your {LEGAL_BRAND} account, please confirm your age and read
                the full Terms &amp; Conditions and Privacy Policy. Scroll each document to the
                bottom to enable its checkbox. Your email is not stored until you accept.
              </p>
            }
            needsAge
            needsTerms
            needsPrivacy
            requiredPrivacyVersion={PRIVACY_POLICY_VERSION}
            requiredTermsVersion={TERMS_VERSION}
            ageChecked={ageChecked}
            termsChecked={termsChecked}
            privacyChecked={privacyChecked}
            onAgeChange={setAgeChecked}
            onTermsChange={setTermsChecked}
            onPrivacyChange={setPrivacyChecked}
            disabled={submitting || cancelling}
            resetKey="pending-privacy"
          />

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
            disabled={!canAccept || submitting || cancelling}
            className="min-h-[44px] w-full rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting ? "Saving…" : "Accept & continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
