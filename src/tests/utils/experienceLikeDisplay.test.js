import { describe, expect, it } from "vitest";
import {
  EXPERIENCE_LIKE_DISPLAY_MAX,
  EXPERIENCE_LIKE_DISPLAY_MIN,
  displayExperienceLikeCount,
  stableExperienceLikeBoost,
} from "../../utils/experienceLikeDisplay.js";

describe("experienceLikeDisplay", () => {
  it("returns a stable boost between 5 and 30 for the same experience key", () => {
    const first = stableExperienceLikeBoost("p:64b000000000000000000001");
    const second = stableExperienceLikeBoost("p:64b000000000000000000001");
    expect(first).toBe(second);
    expect(first).toBeGreaterThanOrEqual(EXPERIENCE_LIKE_DISPLAY_MIN);
    expect(first).toBeLessThanOrEqual(EXPERIENCE_LIKE_DISPLAY_MAX);
  });

  it("adds real likes on top of the student display count", () => {
    const key = "p:64b000000000000000000099";
    const boost = stableExperienceLikeBoost(key);
    expect(
      displayExperienceLikeCount({
        experienceKey: key,
        realLikeCount: 0,
      })
    ).toBe(boost);
    expect(
      displayExperienceLikeCount({
        experienceKey: key,
        realLikeCount: 1,
      })
    ).toBe(boost + 1);
  });

  it("shows the real like count for platform admins", () => {
    expect(
      displayExperienceLikeCount({
        experienceKey: "p:64b000000000000000000099",
        realLikeCount: 1,
        showRealLikes: true,
      })
    ).toBe(1);
    expect(
      displayExperienceLikeCount({
        experienceKey: "p:64b000000000000000000099",
        realLikeCount: 0,
        showRealLikes: true,
      })
    ).toBe(0);
  });
});
