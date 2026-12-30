import { useLocation } from "react-router-dom";
import { GENERAL_BASE } from "../../constants/tenant.js";

export const LEGAL_LAST_UPDATED = "15 September 2026";

/**
 * Bump when the Privacy Policy notice changes in a material way (consent re-prompt).
 * Keep in sync with backend `PRIVACY_POLICY_VERSION` in
 * RV-placements-backend/config/privacyPolicy.js
 */
export const PRIVACY_POLICY_VERSION = "2026-12-30";
export const PRIVACY_POLICY_LAST_UPDATED = "30 December 2026";

/**
 * Bump when Terms & Conditions change in a material way (consent re-prompt).
 * Keep in sync with backend `TERMS_VERSION` in
 * RV-placements-backend/config/privacyPolicy.js
 */
export const TERMS_VERSION = "2026-12-30.1";
export const TERMS_LAST_UPDATED = "30 December 2026";

export const LEGAL_BRAND = "One Stop Placement Prep";
export const LEGAL_OPERATOR = "Devomation AI";
export const LEGAL_WEBSITE = "https://onestopplacementprep.in";
export const LEGAL_LOCATION = "Bengaluru, Karnataka, India";

export const PUBLIC_LEGAL_PATHS = [
  { label: "About Us", path: "/about" },
  { label: "Pricing", path: "/pricing" },
  { label: "Contact Us", path: "/contact" },
  { label: "Terms & Conditions", path: "/terms" },
  { label: "Privacy Policy", path: "/privacy" },
  { label: "Cancellation & Refunds", path: "/refund" },
  { label: "Shipping Policy", path: "/shipping" },
];

export const GENERAL_LEGAL_PATHS = PUBLIC_LEGAL_PATHS;

/** Keep policy links on the same surface (public site vs /general). */
export function useLegalPath() {
  const { pathname } = useLocation();
  const prefix = String(pathname || "").startsWith(GENERAL_BASE) ? GENERAL_BASE : "";
  return (path) => {
    const p = String(path || "").startsWith("/") ? path : `/${path}`;
    return `${prefix}${p}`;
  };
}

/** Consent embeds always point at the general legal pages and open in a new tab. */
export function useNoticeLegalPath(embed = false) {
  const pagePath = useLegalPath();
  if (!embed) return pagePath;
  return (path) => {
    const p = String(path || "").startsWith("/") ? path : `/${path}`;
    return `${GENERAL_BASE}${p}`;
  };
}

export const PUBLIC_PLAN_PRICES = [
  {
    name: "Free trial",
    price: "₹0",
    detail:
      "First company in each category for full details, 1 AI mock interview of any company, 1 PrepPath plan, 1 behavioural coach question, and Mock Test 1.",
  },
  {
    name: "Unlock all company cards",
    price: "₹249 + 18% GST",
    detail:
      "Company-card details for every company in every category, including Connect with Company, Mock Tests 2 to 5, plus unlimited behavioural coach (up to 3 questions per hour). No AI mocks or PrepPath. One-time, 6 months. No auto-renew. GST added at checkout.",
  },
  {
    name: "PrepPath (10 / 30 days)",
    price: "₹399 + 18% GST",
    detail:
      "Up to 10 PrepPath plans every 30 days from purchase (previous months' unused PrepPaths won't be added to the next month), plus all company cards, Mock Tests 2 to 5, and unlimited behavioural coach. One-time, 6 months. No auto-renew. GST added at checkout.",
  },
  {
    name: "AI mock interviews (10 / 30 days)",
    price: "₹399 + 18% GST",
    detail:
      "Up to 10 AI mock interviews every 30 days from purchase (previous months' unused mock interviews won't be added to the next month), plus all company cards, Mock Tests 2 to 5, and unlimited behavioural coach. One-time, 6 months. No auto-renew. GST added at checkout.",
  },
  {
    name: "All premium features",
    price: "₹599 + 18% GST",
    detail:
      "All company cards, Mock Tests 2 to 5, up to 10 AI mocks every 30 days, up to 10 PrepPath plans every 30 days (previous months' unused mock interviews and PrepPaths won't be added to the next month), and unlimited behavioural coach. One-time, 6 months. No auto-renew. GST added at checkout.",
  },
];
