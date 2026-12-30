import { useCallback, useEffect, useMemo, useState } from "react";
import PrivacyNoticeContent from "./PrivacyNoticeContent.jsx";
import TermsNoticeContent from "./TermsNoticeContent.jsx";
import ScrollableLegalNotice from "./ScrollableLegalNotice.jsx";
import {
  LEGAL_BRAND,
  PRIVACY_POLICY_VERSION,
  TERMS_VERSION,
} from "./legalMeta.js";


function ConsentCheckbox({
  checked,
  disabled,
  onChange,
  children,
  lockedHint,
}) {
  return (
    <label
      className={`mt-3 flex min-h-[44px] items-start gap-3 rounded-xl border border-theme bg-theme-input/40 px-3 py-3 ${
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--theme-accent,theme(colors.indigo.500))] sm:mt-1 sm:h-4 sm:w-4"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <span className="min-w-0 flex-1 break-words text-xs leading-relaxed text-theme-primary sm:text-sm">
        {children}
        {disabled && lockedHint ? (
          <span className="mt-1 block text-[11px] text-theme-muted sm:text-xs">
            {lockedHint}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/**
 * Shared 18+ / Terms / Privacy fields for general-login consent.
 * Terms and Privacy checkboxes stay locked until each notice is scrolled to the end.
 */
export default function GeneralLegalConsentFields({
  intro,
  needsAge,
  needsTerms,
  needsPrivacy,
  requiredPrivacyVersion = PRIVACY_POLICY_VERSION,
  requiredTermsVersion = TERMS_VERSION,
  ageChecked,
  termsChecked,
  privacyChecked,
  onAgeChange,
  onTermsChange,
  onPrivacyChange,
  disabled = false,
  resetKey,
}) {
  const tabs = useMemo(() => {
    const next = [];
    if (needsTerms) next.push({ id: "terms", label: "Terms & Conditions" });
    if (needsPrivacy) next.push({ id: "privacy", label: "Privacy Policy" });
    return next;
  }, [needsTerms, needsPrivacy]);

  const [activeTab, setActiveTab] = useState(tabs[0]?.id || "terms");
  const [termsReached, setTermsReached] = useState(!needsTerms);
  const [privacyReached, setPrivacyReached] = useState(!needsPrivacy);

  const markTermsReached = useCallback(() => setTermsReached(true), []);
  const markPrivacyReached = useCallback(() => setPrivacyReached(true), []);

  useEffect(() => {
    setActiveTab(needsTerms ? "terms" : "privacy");
    setTermsReached(!needsTerms);
    setPrivacyReached(!needsPrivacy);
  }, [resetKey, needsTerms, needsPrivacy]);

  useEffect(() => {
    if (tabs.length && !tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

  return (
    <>
      {intro}

      {tabs.length ? (
        <div className="mt-3 sm:mt-4">
          {tabs.length > 1 ? (
            <div
              className="mb-2 grid grid-cols-2 gap-1 rounded-xl border border-theme bg-theme-input/40 p-1"
              role="tablist"
              aria-label="Legal documents"
            >
              {tabs.map((tab) => {
                const selected = activeTab === tab.id;
                const done =
                  tab.id === "terms" ? termsReached : privacyReached;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`legal-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`legal-panel-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-medium sm:text-sm ${
                      selected
                        ? "bg-theme-card text-theme-primary shadow-sm"
                        : "text-theme-secondary"
                    }`}
                  >
                    {tab.label}
                    {done ? (
                      <span className="mt-0.5 block text-[10px] font-normal text-theme-accent sm:text-xs">
                        Scrolled
                      </span>
                    ) : (
                      <span className="mt-0.5 block text-[10px] font-normal text-theme-muted sm:text-xs">
                        Scroll to end
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p
              id={`legal-tab-${tabs[0].id}`}
              className="mb-2 text-xs font-semibold text-theme-primary sm:text-sm"
            >
              {tabs[0].label}
              {tabs[0].id === "terms"
                ? ` (version ${requiredTermsVersion})`
                : ` (version ${requiredPrivacyVersion})`}
            </p>
          )}

          {needsTerms ? (
            <div
              role="tabpanel"
              id="legal-panel-terms"
              aria-labelledby="legal-tab-terms"
              hidden={tabs.length > 1 && activeTab !== "terms"}
            >
              {tabs.length > 1 ? (
                <p className="mb-2 text-[11px] text-theme-muted sm:text-xs">
                  Full Terms &amp; Conditions (version {requiredTermsVersion})
                </p>
              ) : null}
              <ScrollableLegalNotice
                id="legal-scroll-terms"
                labelledBy="legal-tab-terms"
                reachedEnd={termsReached}
                onReachedEnd={markTermsReached}
                resetKey={`${resetKey}-terms`}
                active={tabs.length === 1 || activeTab === "terms"}
              >
                <TermsNoticeContent embed />
              </ScrollableLegalNotice>
            </div>
          ) : null}

          {needsPrivacy ? (
            <div
              role="tabpanel"
              id="legal-panel-privacy"
              aria-labelledby="legal-tab-privacy"
              hidden={tabs.length > 1 && activeTab !== "privacy"}
            >
              {tabs.length > 1 ? (
                <p className="mb-2 text-[11px] text-theme-muted sm:text-xs">
                  Full Privacy Policy (version {requiredPrivacyVersion})
                </p>
              ) : null}
              <ScrollableLegalNotice
                id="legal-scroll-privacy"
                labelledBy="legal-tab-privacy"
                reachedEnd={privacyReached}
                onReachedEnd={markPrivacyReached}
                resetKey={`${resetKey}-privacy`}
                active={tabs.length === 1 || activeTab === "privacy"}
              >
                <PrivacyNoticeContent embed />
              </ScrollableLegalNotice>
            </div>
          ) : null}
        </div>
      ) : null}

      {needsAge ? (
        <ConsentCheckbox
          checked={ageChecked}
          disabled={disabled}
          onChange={onAgeChange}
        >
          I confirm that I am 18 years of age or older. This platform is not for children.
        </ConsentCheckbox>
      ) : null}

      {needsTerms ? (
        <ConsentCheckbox
          checked={termsChecked}
          disabled={disabled || !termsReached}
          onChange={onTermsChange}
          lockedHint="Scroll through the full Terms & Conditions to enable this box."
        >
          I have read and agree to the Terms &amp; Conditions of {LEGAL_BRAND}.
        </ConsentCheckbox>
      ) : null}

      {needsPrivacy ? (
        <ConsentCheckbox
          checked={privacyChecked}
          disabled={disabled || !privacyReached}
          onChange={onPrivacyChange}
          lockedHint="Scroll through the full Privacy Policy to enable this box."
        >
          I have read the Privacy Policy and I consent to the processing of my personal data
          as described in it for the general platform.
        </ConsentCheckbox>
      ) : null}
    </>
  );
}
