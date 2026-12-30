import { useEffect, useState } from "react";
import { FaBookmark, FaRegBookmark } from "react-icons/fa";
import { companyAPI } from "../utils/api";
import { GENERAL_BASE } from "../constants/tenant.js";
import PaywallModal from "./PaywallPanel.jsx";

/**
 * Yellow ribbon toggle for /general OA questions, interview questions, and experiences.
 * Filled amber when saved; outline until then. Works on light and dark cards.
 */
export default function BookmarkButton({
  companyId,
  kind,
  itemId,
  bookmarkId = "",
  label = "this item",
}) {
  const [savedId, setSavedId] = useState(String(bookmarkId || "").trim());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paywall, setPaywall] = useState(null);

  useEffect(() => {
    setSavedId(String(bookmarkId || "").trim());
  }, [bookmarkId]);

  if (!companyId || !kind || !itemId) return null;

  const saved = Boolean(savedId);

  const toggle = async (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (saved) {
        await companyAPI.unmarkBookmark(savedId);
        setSavedId("");
      } else {
        const { data } = await companyAPI.createBookmark({ companyId, kind, itemId });
        setSavedId(String(data?.bookmarkId || "").trim());
      }
    } catch (err) {
      const status = err?.response?.status;
      const payload = err?.response?.data;
      if (status === 402) {
        setPaywall(payload || {});
      } else {
        const message = payload?.error || "Could not update this bookmark.";
        setError(message);
        if (status === 429) window.alert(message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        title={error || (saved ? "Remove bookmark" : "Bookmark to read later")}
        aria-label={saved ? `Unmark ${label}` : `Bookmark ${label}`}
        aria-pressed={saved}
        data-testid="content-bookmark-button"
        className={`inline-flex items-center justify-center rounded-md p-2 transition-colors disabled:opacity-60 ${
          saved
            ? "text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/10"
            : "text-theme-muted hover:bg-theme-hero hover:text-amber-600 dark:hover:text-amber-400"
        }`}
      >
        {saved ? (
          <FaBookmark className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <FaRegBookmark className="h-3.5 w-3.5 shrink-0" />
        )}
      </button>
      {error ? (
        <span className="sr-only" role="alert">
          {error}
        </span>
      ) : null}
      <PaywallModal
        open={Boolean(paywall)}
        onClose={() => setPaywall(null)}
        title="Unlock this company"
        message={
          paywall?.error ||
          "Bookmarking premium company questions needs an unlocked company card."
        }
        pricingPath={`${GENERAL_BASE}/pricing`}
        feature={paywall?.feature}
        categoryId={paywall?.categoryId}
      />
    </>
  );
}
