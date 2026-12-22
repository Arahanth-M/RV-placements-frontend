import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaArrowRight, FaExternalLinkAlt, FaMapMarkerAlt, FaSearch } from "react-icons/fa";
import { jobsAPI } from "../utils/api";
import { useAuth } from "../utils/AuthContext";
import { persistLoginRedirectPath } from "../utils/loginIntent.js";
import { useTenantShell } from "../context/TenantShellContext.jsx";
import {
  formatApplyBy,
  formatPostedAgo,
  formatSalary,
  formatUpdatedAgo,
} from "../utils/jobFormat";
import ThemedSelect from "./ThemedSelect";
import JobsPromoPopups from "./JobsPromoPopups.jsx";
import {
  PageHeroFontStyles,
  PageHeroHeader,
  pageShellInnerClass,
  pageShellOuterClassCompact,
} from "./PageBackNav.jsx";

const JOBS_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 350;
const ADZUNA_HOME_URL = "https://www.adzuna.in";

const LEVEL_LABELS = {
  intern: "Internship",
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
};

const LEVEL_FILTERS = [
  { value: "", label: "All levels" },
  { value: "intern", label: "Internships" },
  { value: "entry", label: "Entry level" },
  { value: "mid", label: "Mid level" },
  { value: "senior", label: "Senior" },
];

/** Adzuna terms: every listing labelled "Adzuna" (min 116×23px), linked to the local Adzuna site. */
function AdzunaAttribution() {
  return (
    <a
      href={ADZUNA_HOME_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[23px] min-w-[116px] items-center justify-center gap-1 text-xs text-theme-secondary hover:text-theme-accent"
    >
      Jobs by <span className="font-semibold">Adzuna</span>
    </a>
  );
}

const bannerPrimaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-theme-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90";
const bannerSecondaryButton =
  "inline-flex items-center justify-center rounded-full border border-theme-accent px-5 py-2.5 text-sm font-semibold text-theme-accent transition hover:bg-theme-accent/10";

/** Invites job seekers into the prep platform. Never gates the listings or Apply links. */
function PrepareBanner() {
  const { user, loading } = useAuth();
  const { appPath } = useTenantShell();
  const navigate = useNavigate();

  if (loading) return null;

  if (user) {
    return (
      <section
        aria-label="Continue preparing"
        className="flex flex-col gap-3 rounded-2xl border border-theme-accent/30 bg-theme-accent/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <div>
          <h2 className="text-base font-semibold text-theme-primary sm:text-lg">
            Applied somewhere? Get ready for the interview
          </h2>
          <p className="mt-1 text-sm text-theme-secondary">
            Pick up where you left off with your PrepPath plan or an AI mock interview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={appPath("/prep-path")} className={bannerPrimaryButton}>
            Continue preparing
            <FaArrowRight className="h-3 w-3" aria-hidden />
          </Link>
          <Link to={appPath("/interviews")} className={bannerSecondaryButton}>
            Mock interviews
          </Link>
        </div>
      </section>
    );
  }

  const startPreparing = () => {
    persistLoginRedirectPath(appPath("/category"));
    navigate("/login");
  };

  return (
    <section
      aria-label="Prepare with One Stop Placement Prep"
      className="flex flex-col gap-3 rounded-2xl border border-theme-accent/30 bg-theme-accent/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-theme-primary sm:text-lg">
          Got an interview coming up? Prepare with One Stop Placement Prep
        </h2>
        <p className="mt-1 text-sm text-theme-secondary">
          Company interview questions, AI mock interviews and PrepPath study plans. Start free.
        </p>
      </div>
      <button type="button" onClick={startPreparing} className={`${bannerPrimaryButton} shrink-0`}>
        Start preparing
        <FaArrowRight className="h-3 w-3" aria-hidden />
      </button>
    </section>
  );
}

function ApplyButton({ job }) {
  const onClick = () => {
    jobsAPI.recordClick(job.id).catch(() => {});
  };
  return (
    <a
      href={job.applyUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-theme-accent bg-theme-accent px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
      aria-label={`Apply for ${job.title} at ${job.company || "this company"}`}
    >
      Apply
      <FaExternalLinkAlt className="h-3 w-3" aria-hidden />
    </a>
  );
}

function JobMeta({ job }) {
  const salary = formatSalary(job.salary);
  const level = LEVEL_LABELS[job.experienceLevel];
  if (!salary && !level && !job.location?.isRemote) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {level ? (
        <span className="rounded-full border border-theme-accent/30 bg-theme-accent/10 px-2 py-0.5 text-[11px] font-medium text-theme-accent">
          {level}
        </span>
      ) : null}
      {job.location?.isRemote ? (
        <span className="rounded-full border border-theme bg-theme-hero px-2 py-0.5 text-[11px] font-medium text-theme-secondary">
          Remote
        </span>
      ) : null}
      {salary ? (
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          {salary}
        </span>
      ) : null}
    </div>
  );
}

function jobDateLabel(job) {
  return job.applyBy ? formatApplyBy(job.applyBy) : formatPostedAgo(job.postedAt);
}

function JobsTable({ jobs }) {
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-theme bg-theme-card md:block">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-b border-theme bg-theme-hero text-xs uppercase tracking-wide text-theme-secondary">
          <tr>
            <th className="w-[22%] px-4 py-3 font-semibold">Company</th>
            <th className="w-[34%] px-4 py-3 font-semibold">Role</th>
            <th className="w-[18%] px-4 py-3 font-semibold">Location</th>
            <th className="w-[12%] px-4 py-3 font-semibold">Date</th>
            <th className="w-[14%] px-4 py-3 text-center font-semibold">Link to apply</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id} className="border-b border-theme last:border-b-0 align-top">
              <td className="px-4 py-3 font-semibold text-theme-primary break-words">
                {job.company || "Company not listed"}
              </td>
              <td className="px-4 py-3">
                <p className="font-medium text-theme-primary break-words">{job.title}</p>
                <JobMeta job={job} />
              </td>
              <td className="px-4 py-3 text-theme-secondary break-words">
                {job.location?.display || "India"}
              </td>
              <td className="px-4 py-3 text-theme-secondary">{jobDateLabel(job)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-col items-center gap-1">
                  <ApplyButton job={job} />
                  {job.source === "adzuna" ? <AdzunaAttribution /> : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JobCards({ jobs }) {
  return (
    <ul className="space-y-3 md:hidden">
      {jobs.map((job) => (
        <li key={job.id} className="rounded-2xl border border-theme bg-theme-card p-4">
          <p className="text-sm font-semibold text-theme-primary">{job.company || "Company not listed"}</p>
          <p className="mt-0.5 text-base font-medium text-theme-primary">{job.title}</p>
          <JobMeta job={job} />
          <p className="mt-2 flex items-center gap-1.5 text-sm text-theme-secondary">
            <FaMapMarkerAlt className="h-3 w-3 shrink-0" aria-hidden />
            {job.location?.display || "India"}
            <span aria-hidden>·</span>
            {jobDateLabel(job)}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <ApplyButton job={job} />
            {job.source === "adzuna" ? <AdzunaAttribution /> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-3" aria-label="Loading jobs">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl border border-theme bg-theme-card" />
      ))}
    </div>
  );
}

const chipBase =
  "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap";
const chipIdle = "border-theme bg-theme-card text-theme-primary hover:bg-theme-hero";
const chipActive = "border-theme-accent bg-theme-accent text-white";

export default function JobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") || "";
  const city = searchParams.get("city") || "";
  const category = searchParams.get("category") || "";
  const level = searchParams.get("level") || "";
  const remote = searchParams.get("remote") === "1";
  const page = Math.max(Number(searchParams.get("page")) || 1, 1);

  const [searchInput, setSearchInput] = useState(q);
  const [data, setData] = useState({ jobs: [], total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ cities: [], categories: [], lastSyncedAt: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const updateParams = useCallback(
    (changes, { resetPage = true } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === "" || value === null || value === undefined || value === false) next.delete(key);
            else next.set(key, String(value));
          }
          if (resetPage) next.delete("page");
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    setSearchInput((prev) => (prev.trim() === q ? prev : q));
  }, [q]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === q) return undefined;
    const timer = setTimeout(() => updateParams({ q: trimmed }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, q, updateParams]);

  useEffect(() => {
    let cancelled = false;
    jobsAPI
      .filters()
      .then((res) => {
        if (!cancelled) setFilters(res.data || {});
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    jobsAPI
      .list({
        q: q || undefined,
        city: city || undefined,
        category: category || undefined,
        level: level || undefined,
        remote: remote ? "1" : undefined,
        page,
        pageSize: JOBS_PAGE_SIZE,
      })
      .then((res) => {
        if (cancelled) return;
        setData({
          jobs: res.data?.jobs || [],
          total: res.data?.total || 0,
          totalPages: res.data?.totalPages || 1,
        });
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load job openings. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [q, city, category, level, remote, page, reloadKey]);

  const cityOptions = useMemo(
    () => [
      { value: "", label: "All cities" },
      ...(filters.cities || []).map((c) => ({ value: c.value, label: `${c.value} (${c.count})` })),
    ],
    [filters.cities]
  );
  const categoryOptions = useMemo(
    () => [
      { value: "", label: "All categories" },
      ...(filters.categories || []).map((c) => ({ value: c.value, label: `${c.label} (${c.count})` })),
    ],
    [filters.categories]
  );

  const hasFilters = Boolean(q || city || category || level || remote);
  const goToPage = (nextPage) => {
    updateParams({ page: nextPage > 1 ? nextPage : "" }, { resetPage: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={pageShellOuterClassCompact}>
      <PageHeroFontStyles />
      <JobsPromoPopups />
      <div className={pageShellInnerClass}>
        <PageHeroHeader subtitle="Current openings across India, refreshed every few hours. Pick a job and apply directly on the listing.">
          Apply for <span className="italic text-theme-accent">jobs</span>
        </PageHeroHeader>

        <div className="mx-auto max-w-6xl space-y-4">
          <PrepareBanner />

          <div className="space-y-3 rounded-2xl border border-theme bg-theme-card p-3 sm:p-4">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <label className="relative block">
                <span className="sr-only">Search jobs</span>
                <FaSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-theme-secondary" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search role or company"
                  maxLength={100}
                  className="w-full rounded-xl border-2 border-theme bg-theme-input py-2.5 pl-9 pr-3 text-sm text-theme-primary focus:border-theme-accent focus:outline-none"
                />
              </label>
              <ThemedSelect
                value={city}
                options={cityOptions}
                onChange={(value) => updateParams({ city: value })}
                placeholder="All cities"
                ariaLabel="Filter by city"
              />
              <ThemedSelect
                value={category}
                options={categoryOptions}
                onChange={(value) => updateParams({ category: value })}
                placeholder="All categories"
                ariaLabel="Filter by category"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {LEVEL_FILTERS.map((opt) => (
                <button
                  key={opt.value || "all"}
                  type="button"
                  onClick={() => updateParams({ level: opt.value })}
                  className={`${chipBase} ${level === opt.value ? chipActive : chipIdle}`}
                  aria-pressed={level === opt.value}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => updateParams({ remote: remote ? "" : "1" })}
                className={`${chipBase} ${remote ? chipActive : chipIdle}`}
                aria-pressed={remote}
              >
                Remote only
              </button>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateParams({ q: "", city: "", category: "", level: "", remote: "" });
                  }}
                  className="ml-auto text-xs font-semibold text-theme-accent hover:underline"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm text-theme-secondary">
            <span>
              {loading ? "Loading openings…" : `${data.total.toLocaleString("en-IN")} opening${data.total === 1 ? "" : "s"}`}
            </span>
            {filters.lastSyncedAt ? <span>{formatUpdatedAgo(filters.lastSyncedAt)}</span> : null}
          </div>

          {error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
              {error}{" "}
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="font-semibold underline"
              >
                Retry
              </button>
            </div>
          ) : loading ? (
            <LoadingRows />
          ) : data.jobs.length === 0 ? (
            <div className="rounded-2xl border border-theme bg-theme-card px-4 py-10 text-center text-sm text-theme-secondary">
              {hasFilters
                ? "No openings match these filters. Try a different search or clear the filters."
                : "No openings yet. New jobs are added every few hours, so check back soon."}
            </div>
          ) : (
            <>
              <JobsTable jobs={data.jobs} />
              <JobCards jobs={data.jobs} />
            </>
          )}

          {!loading && !error && data.totalPages > 1 ? (
            <nav className="flex items-center justify-center gap-3 py-2" aria-label="Pagination">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className={`${chipBase} ${chipIdle} disabled:opacity-40`}
              >
                Previous
              </button>
              <span className="text-sm text-theme-secondary">
                Page {page} of {data.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => goToPage(page + 1)}
                className={`${chipBase} ${chipIdle} disabled:opacity-40`}
              >
                Next
              </button>
            </nav>
          ) : null}

          <p className="px-1 pb-4 text-center text-xs text-theme-secondary">
            Listings are provided by{" "}
            <a href={ADZUNA_HOME_URL} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-theme-accent">
              Adzuna
            </a>
            . Applications happen on the listing site; we don&apos;t collect your application details.
          </p>
        </div>
      </div>
    </div>
  );
}
