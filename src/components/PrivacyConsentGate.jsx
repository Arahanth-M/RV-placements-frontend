import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../utils/AuthContext";
import { authAPI } from "../utils/api";
import { GENERAL_BASE } from "../constants/tenant.js";
import {
  LEGAL_BRAND,
  PRIVACY_POLICY_VERSION,
  TERMS_VERSION,
} from "./legal/legalMeta.js";
import GeneralLegalConsentFields from "./legal/GeneralLegalConsentFields.jsx";
import { canAcceptGeneralLegalConsent } from "./legal/generalLegalConsent.js";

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
  if (!p.startsWith(GENERAL_BASE)) return false;
  return LEGAL_PATH_SUFFIXES.some(
    (suffix) => p === `${GENERAL_BASE}${suffix}` || p.startsWith(`${GENERAL_BASE}${suffix}/`)
  );
}

/**
 * Blocking consent gate for signed-in users on the general dashboard.
 * Asks for the current privacy/terms versions and the 18+ affirmation together,
 * and records them on the user's own User1 record.
 * Works the same in local and production — status comes from `/api/auth/current_user`.
 */
export default function PrivacyConsentGate() {
  const { user, loading, setUser, logout, refreshUser } = useAuth();
  const location = useLocation();
  const [privacyChecked, setPrivacyChecked] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);
  const [ageChecked, setAgeChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const privacyConsent = user?.privacyConsent || null;
  const termsConsent = user?.termsConsent || null;
  const requiredVersion =
    privacyConsent?.requiredPolicyVersion || PRIVACY_POLICY_VERSION;
  const requiredTermsVersion =
    termsConsent?.requiredTermsVersion || TERMS_VERSION;

  const ageConfirmation = user?.ageConfirmation || null;

  const needsPrivacy = useMemo(() => {
    if (!user || loading) return false;
    // Offline lastUser cache may lack consent fields — don't block read-only mode.
    if (typeof navigator !== "undefined" && !navigator.onLine) return false;
    if (privacyConsent && typeof privacyConsent.needsConsent === "boolean") {
      return privacyConsent.needsConsent === true;
    }
    // Online session without consent payload: require acceptance.
    return true;
  }, [user, loading, privacyConsent]);

  const needsTerms = useMemo(() => {
    if (!user || loading) return false;
    if (typeof navigator !== "undefined" && !navigator.onLine) return false;
    if (termsConsent && typeof termsConsent.needsConsent === "boolean") {
      return termsConsent.needsConsent === true;
    }
    return true;
  }, [user, loading, termsConsent]);

  const needsAge = useMemo(() => {
    if (!user || loading) return false;
    if (typeof navigator !== "undefined" && !navigator.onLine) return false;
    if (ageConfirmation && typeof ageConfirmation.needsAgeConfirmation === "boolean") {
      return ageConfirmation.needsAgeConfirmation === true;
    }
    return true;
  }, [user, loading, ageConfirmation]);

  const needsConsent = needsPrivacy || needsTerms || needsAge;

  const showGate =
    Boolean(user) &&
    !loading &&
    needsConsent &&
    !isLegalReadPath(location.pathname);

  useEffect(() => {
    if (!showGate) {
      setPrivacyChecked(false);
      setTermsChecked(false);
      setAgeChecked(false);
      setError("");
    }
  }, [showGate, user?.userId, user?._id, requiredVersion, requiredTermsVersion]);

  useEffect(() => {
    if (!showGate) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showGate]);

  const canAccept = canAcceptGeneralLegalConsent({
    needsAge,
    needsTerms,
    needsPrivacy,
    ageChecked,
    termsChecked,
    privacyChecked,
  });

  const handleAccept = useCallback(async () => {
    if (!canAccept || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      let nextConsent = privacyConsent;
      let nextTerms = termsConsent;
      let nextAge = ageConfirmation;
      if (needsPrivacy || needsTerms) {
        const { data } = await authAPI.acceptPrivacyConsent({
          privacyPolicyVersion: requiredVersion,
          termsVersion: requiredTermsVersion,
          accepted: true,
          termsAccepted: true,
          age18Confirmed: needsAge ? true : undefined,
        });
        nextConsent = data?.privacyConsent || nextConsent;
        nextTerms = data?.termsConsent || nextTerms;
        nextAge = data?.ageConfirmation || nextAge;
      } else if (needsAge) {
        const { data } = await authAPI.acceptAgeConfirmation({ confirmed: true });
        nextAge = data?.ageConfirmation || nextAge;
      }
      const done =
        nextConsent?.needsConsent === false &&
        nextTerms?.needsConsent === false &&
        nextAge?.needsAgeConfirmation === false;
      if (done) {
        setUser((prev) =>
          prev
            ? {
                ...prev,
                privacyConsent: nextConsent,
                termsConsent: nextTerms,
                ageConfirmation: nextAge,
              }
            : prev
        );
        try {
          localStorage.setItem(
            "lastUser",
            JSON.stringify({
              ...(user || {}),
              privacyConsent: nextConsent,
              termsConsent: nextTerms,
              ageConfirmation: nextAge,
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
        "Could not save your consent. Please try again.";
      setError(String(msg));
      if (err?.response?.status === 409) {
        try {
          await refreshUser?.(true);
        } catch {
          /* ignore */
        }
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    canAccept,
    submitting,
    needsPrivacy,
    needsTerms,
    needsAge,
    privacyConsent,
    termsConsent,
    ageConfirmation,
    requiredVersion,
    requiredTermsVersion,
    setUser,
    user,
    refreshUser,
  ]);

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
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:px-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-consent-title"
    >
      <div className="flex max-h-[min(96dvh,96vh)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-theme bg-theme-card shadow-2xl sm:max-w-2xl sm:rounded-3xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-7">
          <h2
            id="privacy-consent-title"
            className="text-lg font-bold text-theme-primary sm:text-xl"
          >
            Terms and privacy
          </h2>
          <GeneralLegalConsentFields
            intro={
              <p className="mt-2 text-xs leading-relaxed text-theme-secondary sm:mt-3 sm:text-sm">
                Before you use {LEGAL_BRAND}, please confirm your age and read the full Terms
                &amp; Conditions and Privacy Policy under India&apos;s Digital Personal Data
                Protection Act, 2023. Scroll each document to the bottom to enable its checkbox.
              </p>
            }
            needsAge={needsAge}
            needsTerms={needsTerms}
            needsPrivacy={needsPrivacy}
            requiredPrivacyVersion={requiredVersion}
            requiredTermsVersion={requiredTermsVersion}
            ageChecked={ageChecked}
            termsChecked={termsChecked}
            privacyChecked={privacyChecked}
            onAgeChange={setAgeChecked}
            onTermsChange={setTermsChecked}
            onPrivacyChange={setPrivacyChecked}
            disabled={submitting || loggingOut}
            resetKey={`${user?.userId || user?._id || "user"}-${requiredVersion}-${requiredTermsVersion}`}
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
            disabled={submitting || loggingOut}
            className="min-h-[44px] w-full rounded-xl border border-theme px-4 py-2.5 text-sm font-medium text-theme-secondary hover:text-theme-primary disabled:opacity-50 sm:w-auto"
          >
            {loggingOut ? "Signing out…" : "Decline & sign out"}
          </button>
          <button
            type="button"
            onClick={handleAccept}
            disabled={!canAccept || submitting || loggingOut}
            className="min-h-[44px] w-full rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting ? "Saving…" : "Accept & continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
