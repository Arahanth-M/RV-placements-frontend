import { useState } from "react";
import { authAPI } from "../utils/api";

const CONSENT_LABEL =
  "I consent to OneStop Placement Prep storing my email address, email domain, Google account id, and display name so a platform admin can review my whitelist request.";

const MESSAGE =
  "Your email ID is not whitelisted. If this is your personal email, try logging in with your college email. If you’re still not allowed, click Request whitelist — your email will be whitelisted and you’ll get access to the platform.";

/**
 * Shown only for general-dashboard domain-allowlist rejects.
 * No personal data is stored until the user checks consent and clicks Request whitelist.
 */
export default function GeneralWhitelistRequestForm({ token, onDeny }) {
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [doneMessage, setDoneMessage] = useState("");

  const handleRequest = async () => {
    if (!token) {
      setError("This request link has expired. Please try signing in again.");
      return;
    }
    if (!consent) {
      setError("Please check the consent box before requesting a whitelist.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const { data } = await authAPI.submitGeneralWhitelistRequest({
        token,
        storageConsent: true,
      });
      setDoneMessage(
        data?.message ||
          "Request submitted. A platform admin will review it. You will get access after approval."
      );
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          "Could not submit your request. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (doneMessage) {
    return (
      <div className="mt-6 border-t border-theme pt-6 text-left">
        <p className="text-sm font-semibold text-theme-primary">Request received</p>
        <p className="mt-2 text-sm text-theme-secondary">{doneMessage}</p>
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onDeny}
            className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 border-t border-theme pt-6 text-left">
      <p className="text-sm text-theme-secondary">{MESSAGE}</p>

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm text-theme-primary">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 rounded border-theme"
        />
        <span>{CONSENT_LABEL}</span>
      </label>

      {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <button
          type="button"
          disabled={submitting || !consent || !token}
          onClick={() => void handleRequest()}
          className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Submitting…" : "Request whitelist"}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={onDeny}
          className="rounded-xl border border-theme px-4 py-2 text-sm font-medium text-theme-secondary hover:text-theme-primary disabled:opacity-50"
        >
          Deny
        </button>
      </div>
      {!consent ? (
        <p className="mt-3 text-xs text-theme-muted">
          If you choose Deny or leave without consent, we will not store your email or related
          details from this sign-in attempt.
        </p>
      ) : null}
    </div>
  );
}
