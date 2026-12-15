import { useCallback, useEffect, useState } from "react";
import { platformAdminAPI } from "../utils/api";

const inputClass =
  "w-full min-w-0 rounded-xl border-2 border-theme bg-theme-input px-3 py-2.5 text-sm text-theme-primary";

function formatWhen(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusClass(status) {
  if (status === "pending") return "bg-amber-500/15 text-amber-700";
  if (status === "approved") return "bg-emerald-500/15 text-emerald-600";
  return "bg-theme-muted/20 text-theme-secondary";
}

export default function ManageLoginDomainsPanel() {
  const [domains, setDomains] = useState([]);
  const [allowedEmails, setAllowedEmails] = useState([]);
  const [restrictionActive, setRestrictionActive] = useState(false);
  const [domainInput, setDomainInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [requests, setRequests] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [removing, setRemoving] = useState("");
  const [actingId, setActingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [domainsRes, requestsRes] = await Promise.all([
        platformAdminAPI.getLoginDomains(),
        platformAdminAPI.getLoginWhitelistRequests(),
      ]);
      setDomains(Array.isArray(domainsRes?.data?.domains) ? domainsRes.data.domains : []);
      setAllowedEmails(
        Array.isArray(domainsRes?.data?.allowedEmails)
          ? domainsRes.data.allowedEmails
          : Array.isArray(requestsRes?.data?.allowedEmails)
            ? requestsRes.data.allowedEmails
            : []
      );
      setRestrictionActive(Boolean(domainsRes?.data?.restrictionActive));
      setRequests(Array.isArray(requestsRes?.data?.requests) ? requestsRes.data.requests : []);
      setPendingCount(Number(requestsRes?.data?.pendingCount) || 0);
    } catch (err) {
      setError(err?.response?.data?.error || "Login domains could not be loaded.");
      setDomains([]);
      setAllowedEmails([]);
      setRequests([]);
      setPendingCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addDomain = async (event) => {
    event.preventDefault();
    const next = domainInput.trim();
    if (!next) {
      setError("Enter a domain such as gmail.com or @college.edu.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data } = await platformAdminAPI.addLoginDomain(next);
      setDomainInput("");
      setDomains(Array.isArray(data?.domains) ? data.domains : []);
      setRestrictionActive(Boolean(data?.restrictionActive));
      if (Array.isArray(data?.allowedEmails)) {
        setAllowedEmails(data.allowedEmails);
      }
      setNotice(
        `${data?.domain || next} added. Only allowlisted domains or individually whitelisted emails can sign in.`
      );
    } catch (err) {
      setError(err?.response?.data?.error || "Domain could not be added.");
    } finally {
      setSaving(false);
    }
  };

  const removeDomain = async (target) => {
    setRemoving(target);
    setError("");
    setNotice("");
    try {
      const { data } = await platformAdminAPI.removeLoginDomain(target);
      setDomains(Array.isArray(data?.domains) ? data.domains : []);
      setRestrictionActive(Boolean(data?.restrictionActive));
      if (Array.isArray(data?.allowedEmails)) {
        setAllowedEmails(data.allowedEmails);
      }
      setNotice(
        data?.restrictionActive
          ? `${target} removed from the domain allowlist.`
          : "All domains and individual emails cleared from restriction. General dashboard login is open."
      );
    } catch (err) {
      setError(err?.response?.data?.error || "Domain could not be removed.");
    } finally {
      setRemoving("");
    }
  };

  const approveRequest = async (id) => {
    setActingId(id);
    setError("");
    setNotice("");
    try {
      const { data } = await platformAdminAPI.approveLoginWhitelistRequest(id);
      setNotice(`${data?.email || "Email"} whitelisted for general dashboard login.`);
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not whitelist this email.");
    } finally {
      setActingId("");
    }
  };

  const dismissRequest = async (id) => {
    setActingId(id);
    setError("");
    setNotice("");
    try {
      await platformAdminAPI.dismissLoginWhitelistRequest(id);
      setNotice("Whitelist request dismissed.");
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not dismiss this request.");
    } finally {
      setActingId("");
    }
  };

  const addAllowedEmail = async (event) => {
    event.preventDefault();
    const next = emailInput.trim();
    if (!next) {
      setError("Enter an email address to whitelist.");
      return;
    }
    setSavingEmail(true);
    setError("");
    setNotice("");
    try {
      const { data } = await platformAdminAPI.addLoginAllowedEmail(next);
      setEmailInput("");
      setAllowedEmails(Array.isArray(data?.allowedEmails) ? data.allowedEmails : []);
      setRestrictionActive(Boolean(data?.restrictionActive));
      setNotice(
        data?.alreadyAllowed
          ? `${data?.email || next} is already on the individual whitelist.`
          : `${data?.email || next} whitelisted. Only allowlisted domains/emails can sign in.`
      );
    } catch (err) {
      setError(err?.response?.data?.error || "Could not whitelist this email.");
    } finally {
      setSavingEmail(false);
    }
  };

  const removeAllowedEmail = async (email) => {
    setRemoving(email);
    setError("");
    setNotice("");
    try {
      const { data } = await platformAdminAPI.removeLoginAllowedEmail(email);
      setAllowedEmails(Array.isArray(data?.allowedEmails) ? data.allowedEmails : []);
      setRestrictionActive(Boolean(data?.restrictionActive));
      setNotice(
        data?.restrictionActive
          ? `${email} removed from individual whitelist.`
          : `${email} removed. General dashboard login is open (no domains or emails left).`
      );
    } catch (err) {
      setError(err?.response?.data?.error || "Could not remove this email.");
    } finally {
      setRemoving("");
    }
  };

  if (loading) {
    return <p className="text-sm text-theme-secondary">Loading login domains…</p>;
  }

  const pendingRequests = requests.filter((row) => row.status === "pending");
  const otherRequests = requests.filter((row) => row.status !== "pending");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-theme-primary">Manage login domains</h3>
        <p className="mt-1 max-w-3xl text-sm text-theme-secondary">
          Restrict who can sign in to the general dashboard with Google. Add domains one by one
          (for example <span className="font-mono text-theme-primary">gmail.com</span> or{" "}
          <span className="font-mono text-theme-primary">@college.edu</span>), and/or whitelist
          individual emails below. Matching is case-insensitive and includes subdomains. Login is
          open only when <span className="font-semibold text-theme-primary">both</span> the domain
          list and the individual email list are empty — disposable and spam addresses stay blocked
          either way. Rejected users can request email-level whitelist with consent; nothing is
          stored until they consent.
        </p>
        <p className="mt-2 text-sm text-theme-secondary">
          Status:{" "}
          {restrictionActive ? (
            <span className="font-semibold text-amber-600">
              Restriction on — only allowlisted domains or individually whitelisted emails
            </span>
          ) : (
            <span className="font-semibold text-emerald-600">
              No restriction (domains and individual emails both empty)
            </span>
          )}
          {pendingCount > 0 ? (
            <span className="ml-2 font-semibold text-amber-600">
              · {pendingCount} pending whitelist request{pendingCount === 1 ? "" : "s"}
            </span>
          ) : null}
        </p>
      </div>

      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      {notice ? <p className="text-sm text-emerald-500">{notice}</p> : null}

      <form
        onSubmit={addDomain}
        className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-5"
      >
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <label className="block text-sm font-semibold text-theme-primary">
            Domain
            <input
              type="text"
              value={domainInput}
              onChange={(event) => setDomainInput(event.target.value)}
              placeholder="gmail.com or @college.edu"
              className={`${inputClass} mt-1.5`}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Adding…" : "Add domain"}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-theme bg-theme-card">
        {domains.length === 0 ? (
          <p className="p-4 text-sm text-theme-secondary">
            No domains configured.
            {allowedEmails.length > 0
              ? " Restriction is still on because individual emails are whitelisted — only those emails (plus platform owners / test emails) can sign in."
              : " With the individual email list also empty, any non-disposable Google account can sign in to the general dashboard."}
          </p>
        ) : (
          <ul className="divide-y divide-theme">
            {domains.map((domain) => (
              <li
                key={domain}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="truncate font-mono text-sm font-semibold text-theme-primary">
                  @{domain}
                </p>
                <button
                  type="button"
                  disabled={removing === domain}
                  onClick={() => removeDomain(domain)}
                  className="rounded-xl border border-theme px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:text-red-600 disabled:opacity-50"
                >
                  {removing === domain ? "Removing…" : "Remove"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-theme-primary">Whitelist requests</h4>
            <p className="mt-1 text-xs text-theme-secondary">
              Users who were blocked by the domain allowlist and consented to store their details
              for review.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl border border-theme px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:text-theme-primary"
          >
            Refresh
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-theme bg-theme-card">
          {pendingRequests.length === 0 ? (
            <p className="p-4 text-sm text-theme-secondary">No pending whitelist requests.</p>
          ) : (
            <ul className="divide-y divide-theme">
              {pendingRequests.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-theme-primary">
                      {row.email || "—"}
                    </p>
                    <p className="mt-1 text-xs text-theme-secondary">
                      {row.displayName ? `${row.displayName} · ` : ""}
                      requested {formatWhen(row.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(row.status)}`}
                    >
                      {row.status}
                    </span>
                    <button
                      type="button"
                      disabled={actingId === row.id}
                      onClick={() => approveRequest(row.id)}
                      className="rounded-xl bg-theme-accent px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {actingId === row.id ? "Saving…" : "Whitelist"}
                    </button>
                    <button
                      type="button"
                      disabled={actingId === row.id}
                      onClick={() => dismissRequest(row.id)}
                      className="rounded-xl border border-theme px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:text-red-600 disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {otherRequests.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-theme bg-theme-card">
            <p className="border-b border-theme px-4 py-3 text-xs font-semibold uppercase tracking-wide text-theme-muted">
              Recent approved / dismissed
            </p>
            <ul className="divide-y divide-theme">
              {otherRequests.slice(0, 30).map((row) => (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-theme-primary">
                      {row.email || "—"}
                    </p>
                    <p className="mt-1 text-xs text-theme-secondary">
                      {formatWhen(row.approvedAt || row.dismissedAt || row.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(row.status)}`}
                  >
                    {row.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-theme-primary">Individually whitelisted emails</h4>
          <p className="mt-1 text-xs text-theme-secondary">
            These emails can sign in even when their domain is not on the domain allowlist. If this
            list has any emails (even with no domains), only allowlisted domains/emails can sign in.
            Add an email directly here, or approve a pending whitelist request above.
          </p>
        </div>
        <form
          onSubmit={addAllowedEmail}
          className="rounded-2xl border border-theme bg-theme-card p-4 sm:p-5"
        >
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <label className="block text-sm font-semibold text-theme-primary">
              Email
              <input
                type="email"
                value={emailInput}
                onChange={(event) => setEmailInput(event.target.value)}
                placeholder="student@example.com"
                className={`${inputClass} mt-1.5`}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <button
              type="submit"
              disabled={savingEmail}
              className="rounded-xl bg-theme-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {savingEmail ? "Adding…" : "Add email"}
            </button>
          </div>
        </form>
        <div className="overflow-hidden rounded-2xl border border-theme bg-theme-card">
          {allowedEmails.length === 0 ? (
            <p className="p-4 text-sm text-theme-secondary">No individually whitelisted emails.</p>
          ) : (
            <ul className="divide-y divide-theme">
              {allowedEmails.map((email) => (
                <li
                  key={email}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="truncate font-mono text-sm font-semibold text-theme-primary">
                    {email}
                  </p>
                  <button
                    type="button"
                    disabled={removing === email}
                    onClick={() => removeAllowedEmail(email)}
                    className="rounded-xl border border-theme px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:text-red-600 disabled:opacity-50"
                  >
                    {removing === email ? "Removing…" : "Remove"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
