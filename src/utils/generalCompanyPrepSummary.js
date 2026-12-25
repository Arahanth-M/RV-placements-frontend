import { formatExperienceMonth } from "./parseExperienceStoredEntry.js";
import { formatPlatformPrepCoverage, joinNonZeroCounts } from "./platformPrepCoverage.js";

/** Dedupe prep-role catalog rows by key (keeps first label). */
export function uniquePrepRoleCatalog(prepRoles = []) {
  const seen = new Set();
  const out = [];
  for (const row of Array.isArray(prepRoles) ? prepRoles : []) {
    const key = String(row?.key ?? "").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      label: String(row?.label || row?.key || "").trim() || key,
    });
  }
  return out;
}

function addPrepRoleKeys(target, values) {
  for (const value of values || []) {
    const key = String(value ?? "").trim();
    if (key) target.add(key);
  }
}

function addPrepRoleKeysFromItems(target, items) {
  for (const item of items || []) {
    const key = String(item?.prepRoleKey ?? "").trim();
    if (key) target.add(key);
  }
}

function labelForContentPrepRoleKey(key, catalogByKey) {
  const hit = catalogByKey.get(key);
  if (hit) return hit;
  return key;
}

/**
 * Prep role labels that have at least one tagged row across OA, interview Qs,
 * experiences, MCQs, and research sources.
 * Includes content keys even when they are missing from the prepRoles catalog
 * (e.g. OA-only roles that were never pushed into the catalog).
 */
export function prepRoleLabelsWithContent(company = {}) {
  const byRole = Array.isArray(company.platformPrepCoverageByRole)
    ? company.platformPrepCoverageByRole
    : null;
  if (byRole && byRole.length) {
    const labels = [];
    const seen = new Set();
    for (const row of byRole) {
      const key = String(row?.key ?? "").trim();
      if (!key) continue; // skip untagged / General rows
      const oa = Math.max(0, Number(row?.oa) || 0);
      const interview = Math.max(0, Number(row?.interview) || 0);
      const experiences = Math.max(0, Number(row?.experiences) || 0);
      if (oa + interview + experiences <= 0) continue;
      const label = String(row?.label || row?.key || "").trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      labels.push(label);
    }
    if (labels.length) return labels;
  }

  const catalog = uniquePrepRoleCatalog(company.prepRoles);
  const catalogByKey = new Map(catalog.map((row) => [row.key, row.label]));
  const keysWithContent = new Set();

  addPrepRoleKeys(keysWithContent, company.onlineQuestions_prepRoleKey);
  addPrepRoleKeys(keysWithContent, company.interviewQuestions_prepRoleKey);
  addPrepRoleKeysFromItems(keysWithContent, company.mcqQuestions);
  addPrepRoleKeysFromItems(keysWithContent, company.interviewProcess);
  addPrepRoleKeysFromItems(keysWithContent, company.internshipExperience);
  addPrepRoleKeysFromItems(keysWithContent, company.researchSources);

  if (keysWithContent.size === 0) {
    return catalog.map((row) => String(row?.label || row?.key || "").trim()).filter(Boolean);
  }

  const labels = [];
  const seenLabels = new Set();
  const seenKeys = new Set();

  for (const row of catalog) {
    if (!keysWithContent.has(row.key) || seenKeys.has(row.key)) continue;
    const label = String(row.label || row.key || "").trim();
    if (!label || seenLabels.has(label)) continue;
    seenKeys.add(row.key);
    seenLabels.add(label);
    labels.push(label);
  }

  const extras = [...keysWithContent].filter((key) => !seenKeys.has(key)).sort((a, b) =>
    labelForContentPrepRoleKey(a, catalogByKey).localeCompare(
      labelForContentPrepRoleKey(b, catalogByKey)
    )
  );
  for (const key of extras) {
    const label = labelForContentPrepRoleKey(key, catalogByKey);
    if (!label || seenLabels.has(label)) continue;
    seenKeys.add(key);
    seenLabels.add(label);
    labels.push(label);
  }

  return labels;
}

function countClientQuestions(items) {
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (typeof item === "string") return item.trim().length > 0;
    return String(item?.question ?? "").trim().length > 0;
  }).length;
}

export function buildGeneralCompanyPrepSummary(company = {}) {
  const roles = prepRoleLabelsWithContent(company);
  const rolesLine = roles.length ? roles.join(", ") : "Not tagged by role yet";
  const updated = formatExperienceMonth(
    company.platformContentUpdatedAt || company.contentUpdatedAt || company.createdAt
  );
  const coverage = formatPlatformPrepCoverage(
    company.platformPrepCoverage || {
      oa:
        countClientQuestions(company.onlineQuestions) +
        countClientQuestions(company.mcqQuestions),
      interview: (company.interviewQuestions || []).length,
      experiences: (company.interviewProcess || []).length,
    }
  );
  const { oa, interview, experiences } = coverage;
  const oaLabel = oa === 1 ? "OA question" : "OA questions";
  const iqLabel = interview === 1 ? "interview question" : "interview questions";
  const exprLabel = experiences === 1 ? "interview experience" : "interview experiences";

  return {
    rolesLine,
    updatedLine: updated ? `Last updated ${updated}` : "Last updated —",
    countsLine: joinNonZeroCounts([
      [oa, oaLabel],
      [interview, iqLabel],
      [experiences, exprLabel],
    ]),
    oa,
    interview,
    experiences,
    /** Compact single-line copy when a card has no role breakdown. */
    countsLineCard: coverage.line,
    /** Per-role compact lines for grid cards. */
    roleCoverage: roleCoverageFromCompany(company),
  };
}

function roleCoverageFromCompany(company = {}) {
  const raw = company.platformPrepCoverageByRole;
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const seen = new Set();
  const rows = [];
  for (const row of raw) {
    const key = String(row?.key ?? "").trim();
    const label = String(row?.label || "").trim() || (key || "General");
    if (!label) continue;
    const dedupeKey = key || `label:${label.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const coverage = formatPlatformPrepCoverage(row);
    if (coverage.oa + coverage.interview + coverage.experiences <= 0) continue;
    rows.push({
      key,
      label,
      oa: coverage.oa,
      interview: coverage.interview,
      experiences: coverage.experiences,
      line: coverage.line,
    });
  }
  return rows;
}
