import LegalPageLayout from "./LegalPageLayout.jsx";
import TermsNoticeContent from "./TermsNoticeContent.jsx";
import { LEGAL_BRAND, LEGAL_OPERATOR, TERMS_LAST_UPDATED } from "./legalMeta.js";

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms & Conditions"
      subtitle={`Rules that govern use of ${LEGAL_BRAND}, operated by ${LEGAL_OPERATOR}.`}
      lastUpdated={TERMS_LAST_UPDATED}
    >
      <TermsNoticeContent />
    </LegalPageLayout>
  );
}
