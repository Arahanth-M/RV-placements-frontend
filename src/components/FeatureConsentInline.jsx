import { Link } from "react-router-dom";
import { GENERAL_BASE } from "../constants/tenant.js";

/**
 * Inline DPDP feature-consent checkbox block (unticked by default).
 * Mobile-first: readable wrap, larger tap target on the checkbox row.
 */
export default function FeatureConsentInline({
  title,
  summary,
  checkboxLabel,
  checked,
  onCheckedChange,
  disabled = false,
  error = "",
  className = "",
  variant = "default",
}) {
  const onDark = variant === "onDark";
  return (
    <div
      className={`rounded-xl border p-3 sm:p-4 ${
        onDark
          ? "border-amber-200/40 bg-black/30"
          : "border-theme bg-theme-input/40"
      } ${className}`}
    >
      {title ? (
        <p
          className={`text-sm font-semibold leading-snug sm:text-base ${
            onDark ? "text-white" : "text-theme-primary"
          }`}
        >
          {title}
        </p>
      ) : null}
      {summary ? (
        <p
          className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${
            onDark ? "text-slate-100" : "text-theme-secondary"
          }`}
        >
          {summary}{" "}
          <Link
            className={`font-medium underline underline-offset-2 ${
              onDark ? "text-amber-200" : "text-theme-accent"
            }`}
            to={`${GENERAL_BASE}/privacy`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Privacy Policy
          </Link>
          .
        </p>
      ) : null}
      <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg py-1">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--theme-accent,theme(colors.indigo.500))] sm:mt-0.5 sm:h-4 sm:w-4"
          checked={Boolean(checked)}
          disabled={disabled}
          onChange={(e) => onCheckedChange?.(e.target.checked)}
        />
        <span
          className={`min-w-0 flex-1 break-words text-xs leading-relaxed sm:text-sm ${
            onDark ? "text-white" : "text-theme-primary"
          }`}
        >
          {checkboxLabel || "I consent to this processing."}
        </span>
      </label>
      {error ? (
        <p className={`mt-2 text-xs sm:text-sm ${onDark ? "text-rose-200" : "text-red-500"}`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
