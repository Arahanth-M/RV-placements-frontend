import LegalPageLayout from "./LegalPageLayout.jsx";
import PrivacyNoticeContent from "./PrivacyNoticeContent.jsx";
import {
  LEGAL_BRAND,
  PRIVACY_POLICY_LAST_UPDATED,
} from "./legalMeta.js";

/** DPDP-aligned privacy notice for the general (public) platform. */
export default function PrivacyPage() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      subtitle={`Notice under India’s Digital Personal Data Protection Act, 2023 — how ${LEGAL_BRAND} processes your personal data on the general platform.`}
      lastUpdated={PRIVACY_POLICY_LAST_UPDATED}
    >
      <PrivacyNoticeContent />
    </LegalPageLayout>
  );
}
