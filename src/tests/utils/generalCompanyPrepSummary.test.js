import { describe, it, expect } from "vitest";
import {
  prepRoleLabelsWithContent,
  buildGeneralCompanyPrepSummary,
} from "../../utils/generalCompanyPrepSummary.js";

describe("generalCompanyPrepSummary", () => {
  it("lists prep role labels that have tagged content", () => {
    const labels = prepRoleLabelsWithContent({
      prepRoles: [
        { key: "sde", label: "SDE" },
        { key: "ba", label: "Business analyst" },
      ],
      onlineQuestions_prepRoleKey: ["sde", "sde"],
      interviewQuestions_prepRoleKey: ["ba"],
      researchSources: [{ prepRoleKey: "ba" }],
    });
    expect(labels).toEqual(["SDE", "Business analyst"]);
  });

  it("dedupes duplicate prepRoles catalog entries in the roles line", () => {
    const labels = prepRoleLabelsWithContent({
      prepRoles: [
        { key: "software-engineer", label: "Software Engineer" },
        { key: "data-engineer", label: "Data Engineer" },
        { key: "software-engineer", label: "Software Engineer" },
        { key: "data-engineer", label: "Data Engineer" },
      ],
      onlineQuestions_prepRoleKey: ["software-engineer", "data-engineer"],
    });
    expect(labels).toEqual(["Software Engineer", "Data Engineer"]);

    const summary = buildGeneralCompanyPrepSummary({
      prepRoles: [
        { key: "software-engineer", label: "Software Engineer" },
        { key: "software-engineer", label: "Software Engineer" },
      ],
      onlineQuestions_prepRoleKey: ["software-engineer"],
    });
    expect(summary.rolesLine).toBe("Software Engineer");
  });

  it("treats MCQs as OA content when coverage counts are missing", () => {
    const labels = prepRoleLabelsWithContent({
      prepRoles: [
        { key: "sde", label: "SDE" },
        { key: "analyst", label: "Analyst" },
      ],
      mcqQuestions: [{ question: "Page faults?", prepRoleKey: "analyst" }],
    });
    expect(labels).toEqual(["Analyst"]);

    const summary = buildGeneralCompanyPrepSummary({
      onlineQuestions: ["Two sum"],
      mcqQuestions: [
        { question: "Page faults?", prepRoleKey: "analyst" },
        { question: "   " },
      ],
      interviewQuestions: [],
      interviewProcess: [],
    });
    expect(summary.countsLine).toMatch(/^2 OA questions/);
  });

  it("unions OA, interview, and experience roles even when OA-only keys are missing from the catalog", () => {
    const labels = prepRoleLabelsWithContent({
      prepRoles: [
        { key: "software-developer", label: "Software Developer" },
        { key: "qa-engineer", label: "QA Engineer" },
      ],
      onlineQuestions_prepRoleKey: ["software-developer", "frontend-engineer"],
      interviewQuestions_prepRoleKey: ["qa-engineer"],
      interviewProcess: [{ prepRoleKey: "technical-support-engineer" }],
      internshipExperience: [{ prepRoleKey: "software-developer" }],
    });
    expect(labels).toEqual([
      "Software Developer",
      "QA Engineer",
      "frontend-engineer",
      "technical-support-engineer",
    ]);
  });

  it("prefers platformPrepCoverageByRole for the roles line when present", () => {
    const labels = prepRoleLabelsWithContent({
      prepRoles: [{ key: "sde", label: "SDE" }],
      interviewQuestions_prepRoleKey: ["sde"],
      platformPrepCoverageByRole: [
        { key: "sde", label: "SDE", oa: 2, interview: 1, experiences: 0 },
        { key: "qa", label: "QA Engineer", oa: 4, interview: 0, experiences: 1 },
        { key: "empty", label: "Empty Role", oa: 0, interview: 0, experiences: 0 },
      ],
    });
    expect(labels).toEqual(["SDE", "QA Engineer"]);
  });

  it("builds header lines with counts and last updated", () => {
    const summary = buildGeneralCompanyPrepSummary({
      prepRoles: [{ key: "sde", label: "SDE" }],
      onlineQuestions_prepRoleKey: ["sde"],
      platformPrepCoverage: { oa: 2, interview: 1, experiences: 0 },
      platformContentUpdatedAt: "2026-03-15T00:00:00.000Z",
    });
    expect(summary.rolesLine).toBe("SDE");
    expect(summary.updatedLine).toMatch(/Last updated March 2026/);
    expect(summary.countsLine).toMatch(/2 OA questions/);
    expect(summary.countsLine).toMatch(/1 interview question/);
    expect(summary.countsLine).toBe("2 OA questions · 1 interview question");
    expect(summary.roleCoverage).toEqual([]);
  });

  it("drops roles with no content and shows real counts only", () => {
    const summary = buildGeneralCompanyPrepSummary({
      platformPrepCoverage: { oa: 7, interview: 0, experiences: 0 },
      platformPrepCoverageByRole: [
        { key: "sde", label: "SDE", oa: 7, interview: 0, experiences: 0 },
        { key: "", label: "General", oa: 0, interview: 0, experiences: 0 },
      ],
    });
    expect(summary.countsLineCard).toBe("7 OA");
    expect(summary.roleCoverage.map((row) => [row.label, row.line])).toEqual([["SDE", "7 OA"]]);
  });

  it("builds a compact coverage line for each role", () => {
    const summary = buildGeneralCompanyPrepSummary({
      platformPrepCoverageByRole: [
        { key: "sde", label: "SDE", oa: 8, interview: 3, experiences: 2 },
        { key: "analyst", label: "Analyst", oa: 4, interview: 2, experiences: 1 },
      ],
    });
    expect(summary.roleCoverage).toEqual([
      {
        key: "sde",
        label: "SDE",
        oa: 8,
        interview: 3,
        experiences: 2,
        line: "8 OA · 3 interview q's · 2 interview exprs",
      },
      {
        key: "analyst",
        label: "Analyst",
        oa: 4,
        interview: 2,
        experiences: 1,
        line: "4 OA · 2 interview q's · 1 interview expr",
      },
    ]);
  });
});
