import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaChevronDown } from "react-icons/fa";
import { companyAPI } from "../utils/api";
import { useAuth } from "../utils/AuthContext";
import { GENERAL_BASE } from "../constants/tenant.js";
import LanguageSolutionPanel from "./LanguageSolutionPanel.jsx";
import { ExperienceStoryCard } from "./CompanyTabs/ExperienceStoryCard.jsx";
import PaywallModal from "./PaywallPanel.jsx";
import {
  CONTENT_BOOKMARK_KIND_LABELS,
  bookmarkCompanyHref,
} from "../utils/contentBookmark.js";
import {
  PageBackButton,
  PageBackNavRow,
  pageShellInnerClass,
  pageShellOuterClass,
} from "./PageBackNav.jsx";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "oa", label: "OA questions" },
  { id: "interview", label: "Interview questions" },
  { id: "experience", label: "Interview experiences" },
];

function formatBookmarkedOn(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
}

function matchesFilter(bookmark, filter) {
  if (filter === "oa") return bookmark.kind === "onlineQuestions";
  if (filter === "interview") return bookmark.kind === "interviewQuestions";
  if (filter === "experience") return bookmark.kind === "interviewExperiences";
  return true;
}

function QuestionBody({ content }) {
  if (!content) return null;
  const hasSolution =
    Boolean(String(content.intuition || "").trim()) ||
    Boolean(String(content.explanation || "").trim()) ||
    Boolean(String(content.fallbackCode || "").trim()) ||
    Boolean(String(content.solutions?.cpp || "").trim()) ||
    Boolean(String(content.solutions?.java || "").trim()) ||
    Boolean(String(content.solutions?.python || "").trim());

  return (
    <div className="mt-3 space-y-3">
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-theme-primary sm:text-[15px]">
        {content.question}
      </p>
      {hasSolution ? (
        <LanguageSolutionPanel
          solutions={content.solutions}
          intuition={content.intuition}
          explanation={content.explanation}
          fallbackCode={content.fallbackCode}
          embedded
          richTextVariant="theme"
          platformAdminCodeDisplay
        />
      ) : null}
    </div>
  );
}

export default function MyBookmarkedQuestionsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState("all");
  const [paywall, setPaywall] = useState(null);
  const [openId, setOpenId] = useState("");
  const [quota, setQuota] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await companyAPI.getMyBookmarks();
      setBookmarks(Array.isArray(data?.bookmarks) ? data.bookmarks : []);
      setQuota(data?.quota || null);
    } catch (err) {
      setError(err?.response?.data?.error || "Your bookmarked questions could not be loaded.");
      setBookmarks([]);
      setQuota(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => bookmarks.filter((row) => matchesFilter(row, filter)),
    [bookmarks, filter]
  );

  const unmark = async (bookmark) => {
    setBusyId(bookmark._id);
    setError("");
    try {
      await companyAPI.unmarkBookmark(bookmark._id);
      setBookmarks((rows) => rows.filter((row) => row._id !== bookmark._id));
      setOpenId((current) => (current === bookmark._id ? "" : current));
    } catch (err) {
      setError(err?.response?.data?.error || "Could not unmark this item.");
      void load();
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className={`min-h-screen overflow-y-auto ${pageShellOuterClass}`}>
      <div className={pageShellInnerClass}>
        <PageBackNavRow>
          <PageBackButton onClick={() => navigate(-1)} />
        </PageBackNavRow>

        <div className="mx-auto max-w-4xl">
          <div className="mb-5 rounded-xl border border-theme bg-theme-card px-6 py-4 shadow-sm">
            <h1 className="text-2xl font-bold text-theme-primary sm:text-3xl">
              Bookmarked questions
            </h1>
            <p className="mt-1 text-sm text-theme-secondary">
              {user?.email ? `${user.email} · ` : ""}
              {loading
                ? "Loading…"
                : bookmarks.length === 0
                  ? "You have not bookmarked anything yet."
                  : `${bookmarks.length} saved`}
              {!loading && quota ? (
                <>
                  {" · "}
                  {quota.used} of {quota.limit} bookmarks used today
                </>
              ) : null}
            </p>
          </div>

          {bookmarks.length > 0 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFilter(item.id);
                    setOpenId("");
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    filter === item.id
                      ? "border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200"
                      : "border-theme text-theme-secondary hover:bg-theme-hero"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}

          {error ? (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-500">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-32 shimmer-box rounded-2xl" />
              <div className="h-32 shimmer-box rounded-2xl" />
            </div>
          ) : bookmarks.length === 0 ? (
            <p className="rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
              Use the bookmark icon next to an OA question, interview question, or interview
              experience to save it here.
            </p>
          ) : visible.length === 0 ? (
            <p className="rounded-2xl border border-theme bg-theme-card p-6 text-center text-sm text-theme-secondary">
              No bookmarks in this filter.
            </p>
          ) : (
            <ul className="space-y-3">
              {visible.map((bookmark) => {
                const companyHref = bookmarkCompanyHref(bookmark);
                const expanded = openId === bookmark._id;
                const typeLabel = CONTENT_BOOKMARK_KIND_LABELS[bookmark.kind] || "Saved item";
                const bookmarkedOn = formatBookmarkedOn(bookmark.createdAt);
                return (
                  <li
                    key={bookmark._id}
                    className="overflow-hidden rounded-2xl border border-theme bg-theme-card"
                    data-testid="my-bookmarked-item"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenId((current) => (current === bookmark._id ? "" : bookmark._id))
                      }
                      aria-expanded={expanded}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-theme-primary">
                          {bookmark.companyName || "Company"}
                        </span>
                        {bookmarkedOn ? (
                          <span className="mt-0.5 block text-[11px] italic leading-tight text-theme-muted sm:text-xs">
                            Bookmarked on {bookmarkedOn}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-theme-hero px-2 py-0.5 text-xs font-medium text-theme-secondary">
                        {typeLabel}
                      </span>
                      <FaChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-theme-muted transition-transform ${
                          expanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {expanded ? (
                      <div className="border-t border-theme px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
                        {bookmark.locked ? (
                          <div className="rounded-xl border border-theme bg-theme-hero px-4 py-3">
                            <p className="text-sm text-theme-secondary">
                              This company card is locked on your current plan. Renew access to
                              read the saved question or experience again.
                            </p>
                            <button
                              type="button"
                              onClick={() => setPaywall(bookmark.paywall || {})}
                              className="mt-3 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                            >
                              Unlock to read
                            </button>
                          </div>
                        ) : bookmark.unavailable ? (
                          <p className="text-sm text-theme-secondary">
                            This item is no longer available. You can still unmark it.
                          </p>
                        ) : bookmark.kind === "interviewExperiences" ? (
                          <ExperienceStoryCard
                            content={bookmark.content?.content}
                            polishedContent={bookmark.content?.polishedContent}
                            overviewLabel="Overview of the interview"
                            showFull
                            variant="theme"
                            showContributor={false}
                          />
                        ) : (
                          <QuestionBody content={bookmark.content} />
                        )}

                        <div className="mt-3 flex flex-wrap gap-2">
                          {companyHref && !bookmark.locked ? (
                            <Link
                              to={companyHref}
                              className="rounded-lg border border-theme px-3.5 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero"
                            >
                              Open company card
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            disabled={busyId === bookmark._id}
                            onClick={() => void unmark(bookmark)}
                            className="rounded-lg border border-theme px-3.5 py-2 text-sm font-medium text-theme-secondary hover:bg-theme-hero disabled:opacity-60"
                          >
                            {busyId === bookmark._id ? "Removing…" : "Unmark"}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <PaywallModal
        open={Boolean(paywall)}
        onClose={() => setPaywall(null)}
        title="Unlock this company"
        message={
          paywall?.error ||
          "Unlock this company card to read the bookmarked question or experience."
        }
        pricingPath={`${GENERAL_BASE}/pricing`}
        feature={paywall?.feature}
        categoryId={paywall?.categoryId}
      />
    </div>
  );
}
