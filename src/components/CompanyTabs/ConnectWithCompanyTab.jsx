import { useEffect, useState } from "react";
import { FaCheck, FaPaperPlane } from "react-icons/fa";
import { companyAPI } from "../../utils/api";
import { useAuth } from "../../utils/AuthContext";

const SUCCESS_MESSAGE = "We will help you connect, we will notify you over mail.";

export default function ConnectWithCompanyTab({ company }) {
  const { user } = useAuth();
  const isAdminSession = user?.isAdminSession === true;
  const companyId = company?._id != null ? String(company._id) : "";
  const companyName = String(company?.name || "this company").trim() || "this company";
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!companyId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const { data } = await companyAPI.getConnectRequestStatus(companyId);
        if (!cancelled) setStatus(data || null);
      } catch (err) {
        if (!cancelled) {
          setStatus(null);
          setError(err?.response?.data?.error || "Could not load this section.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const alreadyRequested = status?.hasRequestedThisMonth === true;
  const requestedThisCompany = status?.requestedForThisCompany === true;
  const canSubmit =
    !isAdminSession && consent && !alreadyRequested && !submitting && !loading && Boolean(status);

  const handleSubmit = async () => {
    if (!canSubmit || !companyId) return;
    setSubmitting(true);
    setError("");
    try {
      const { data } = await companyAPI.submitConnectRequest(companyId, {
        consentAccepted: true,
      });
      setStatus(data || { hasRequestedThisMonth: true, requestedForThisCompany: true });
      setFeedback(data?.message || SUCCESS_MESSAGE);
    } catch (err) {
      const payload = err?.response?.data || {};
      if (payload.hasRequestedThisMonth) {
        setStatus(payload);
      }
      setError(payload.error || "Could not send your request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-theme bg-theme-card p-4 sm:p-6">
      <h2 className="text-lg font-bold text-theme-primary sm:text-xl">Connect with Company</h2>
      <p className="mt-3 text-sm leading-relaxed text-theme-secondary sm:text-base">
        Ask to be introduced to people who work at {companyName}, or who previously worked there.
        A conversation with someone inside the company can help you understand the role, interview
        style, and day-to-day work before you apply.
      </p>
      <p className="mt-2 text-sm leading-relaxed text-theme-secondary sm:text-base">
        Platform admins review each request and try to make a useful introduction. You can send
        one connect request per month, across all companies.
      </p>

      {loading ? (
        <p className="mt-5 text-sm text-theme-muted">Checking your request status…</p>
      ) : isAdminSession ? (
        <p className="mt-5 text-sm text-theme-secondary">
          Students send connect requests from this tab. Review them in Platform Admin → Connect
          requests.
        </p>
      ) : alreadyRequested ? (
        <div className="mt-5 space-y-2">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-theme-primary">
            <FaCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {requestedThisCompany
              ? feedback || SUCCESS_MESSAGE
              : `You already sent a connect request this month for ${
                  status?.requestedCompanyName || "another company"
                }. You can send another request next month.`}
          </p>
        </div>
      ) : status ? (
        <div className="mt-5 space-y-4">
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-theme bg-theme-input/40 px-3 py-3">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--theme-accent,theme(colors.indigo.500))] sm:mt-1 sm:h-4 sm:w-4"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span className="min-w-0 flex-1 text-xs leading-relaxed text-theme-primary sm:text-sm">
              I agree that my name and email may be shared with people who work or previously
              worked at {companyName}, so platform admins can try to connect us.
            </span>
          </label>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-theme-accent bg-theme-accent/10 px-4 py-2 text-sm font-semibold text-theme-accent transition-colors hover:bg-theme-accent/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FaPaperPlane className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {submitting ? "Sending request…" : "Request to Connect"}
          </button>
          {feedback ? (
            <p className="text-sm text-theme-secondary" role="status">
              {feedback}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-300" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
