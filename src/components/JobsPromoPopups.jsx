import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaTimes } from "react-icons/fa";
import BrandLogo from "./BrandLogo.jsx";
import { billingAPI } from "../utils/api";
import { useAuth } from "../utils/AuthContext";
import { isPlatformAdminUser } from "../utils/collegeScope.js";
import { persistLoginRedirectPath } from "../utils/loginIntent.js";
import { useTenantShell } from "../context/TenantShellContext.jsx";
import {
  ALL_JOBS_PROMO_IDS,
  closeJobsPromo,
  eligibleJobsPromoIds,
  getJobsPromo,
  jobsPromoIntervalMs,
  nextJobsPromoId,
  readJobsPromoState,
  writeJobsPromoState,
} from "../utils/jobsPromo.js";

/** Timed upgrade popups for the jobs page. Hidden for All-premium users and admins. */
export default function JobsPromoPopups() {
  const { user, loading } = useAuth();
  const { appPath } = useTenantShell();
  const navigate = useNavigate();
  const [eligibleIds, setEligibleIds] = useState(null);
  const [activeId, setActiveId] = useState(null);
  // Round in progress when this visit started; a round finished mid-visit resumes next visit.
  const visitRoundRef = useRef(null);

  const userKey = user ? String(user._id || user.id || user.email || "user") : "";
  const isAdmin = isPlatformAdminUser(user);

  useEffect(() => {
    if (loading) return undefined;
    if (!userKey) {
      setEligibleIds([...ALL_JOBS_PROMO_IDS]);
      return undefined;
    }
    if (isAdmin) {
      setEligibleIds([]);
      return undefined;
    }
    let cancelled = false;
    setEligibleIds(null);
    billingAPI
      .getAccess()
      .then((res) => {
        if (!cancelled) setEligibleIds(eligibleJobsPromoIds(res?.data || {}));
      })
      .catch(() => {
        if (!cancelled) setEligibleIds([]);
      });
    return () => {
      cancelled = true;
    };
  }, [loading, userKey, isAdmin]);

  useEffect(() => {
    if (!eligibleIds?.length || activeId) return undefined;
    const state = readJobsPromoState();
    if (visitRoundRef.current === null) visitRoundRef.current = state.round;
    if (state.round !== visitRoundRef.current) return undefined;
    const nextId = nextJobsPromoId(state, eligibleIds);
    const delay = jobsPromoIntervalMs(state.round);
    if (!nextId || !delay) return undefined;
    const timer = setTimeout(() => setActiveId(nextId), delay);
    return () => clearTimeout(timer);
  }, [eligibleIds, activeId]);

  const dismiss = useCallback(() => {
    if (!activeId) return;
    writeJobsPromoState(closeJobsPromo(readJobsPromoState(), activeId, eligibleIds || []));
    setActiveId(null);
  }, [activeId, eligibleIds]);

  const goToPricing = () => {
    dismiss();
    const pricingPath = appPath("/pricing");
    if (userKey) {
      navigate(pricingPath);
      return;
    }
    persistLoginRedirectPath(pricingPath);
    navigate("/login");
  };

  useEffect(() => {
    if (!activeId) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [activeId, dismiss]);

  const promo = getJobsPromo(activeId);
  if (!promo) return null;

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="jobs-promo-title"
      onClick={dismiss}
    >
      <div
        className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl border border-theme-accent bg-theme-card p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:gap-5 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-theme-secondary transition-colors hover:bg-theme-hero hover:text-theme-primary"
        >
          <FaTimes className="h-4 w-4" aria-hidden />
        </button>

        <div className="flex flex-col items-start gap-3 pr-10 sm:flex-row">
          <div className="h-12 w-20 shrink-0 rounded-lg border border-theme bg-white/95 p-2 shadow-sm sm:h-14 sm:w-24">
            <BrandLogo />
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-theme-accent">
              {promo.eyebrow}
            </p>
            <h3 id="jobs-promo-title" className="text-xl font-bold leading-tight text-theme-primary sm:text-2xl">
              {promo.title}
            </h3>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-theme-secondary sm:text-base">{promo.body}</p>

        <div className="flex flex-col gap-3 border-t border-theme pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-theme-primary">
            <span className="text-sm text-theme-secondary">At just </span>
            <span className="text-2xl font-bold text-theme-accent sm:text-3xl">{promo.price}</span>
          </p>
          <button
            type="button"
            onClick={goToPricing}
            className="w-full rounded-xl bg-theme-accent px-6 py-3 text-center text-base font-semibold text-white shadow-lg transition-colors hover:opacity-95 sm:w-auto"
          >
            View pricing
          </button>
        </div>
      </div>
    </div>
  );
}
