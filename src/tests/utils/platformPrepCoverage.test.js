import { describe, expect, it } from "vitest";
import {
  NO_PREP_COUNTS_LINE,
  formatPlatformPrepCoverageLine,
} from "../../utils/platformPrepCoverage.js";

describe("formatPlatformPrepCoverageLine", () => {
  it("formats counts on one compact line", () => {
    expect(
      formatPlatformPrepCoverageLine({ oa: 12, interview: 5, experiences: 3 })
    ).toBe("12 OA · 5 interview q's · 3 interview exprs");
  });

  it("drops zero counts and keeps interview expr singular for one", () => {
    expect(
      formatPlatformPrepCoverageLine({ oa: 0, interview: 1, experiences: 1 })
    ).toBe("1 interview q's · 1 interview expr");
    expect(
      formatPlatformPrepCoverageLine({ oa: 7, interview: 0, experiences: 0 })
    ).toBe("7 OA");
  });

  it("shows a coming-soon line when every count is zero or missing", () => {
    expect(formatPlatformPrepCoverageLine(undefined)).toBe(NO_PREP_COUNTS_LINE);
    expect(
      formatPlatformPrepCoverageLine({ oa: 0, interview: 0, experiences: 0 })
    ).toBe(NO_PREP_COUNTS_LINE);
  });
});
