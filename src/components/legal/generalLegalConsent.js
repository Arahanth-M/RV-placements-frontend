export function canAcceptGeneralLegalConsent({
  needsAge,
  needsTerms,
  needsPrivacy,
  ageChecked,
  termsChecked,
  privacyChecked,
}) {
  return (
    (!needsAge || ageChecked) &&
    (!needsTerms || termsChecked) &&
    (!needsPrivacy || privacyChecked)
  );
}
