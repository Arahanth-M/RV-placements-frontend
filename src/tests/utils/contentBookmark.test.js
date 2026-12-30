import { describe, expect, it } from "vitest";
import {
  bookmarkCompanyHref,
  bookmarkIdFromCompany,
  bookmarkMapKey,
} from "../../utils/contentBookmark.js";

describe("contentBookmark helpers", () => {
  it("builds a stable map key and looks up the saved bookmark id", () => {
    expect(bookmarkMapKey("onlineQuestions", "abc")).toBe("onlineQuestions:abc");
    expect(
      bookmarkIdFromCompany(
        { myBookmarks: { "onlineQuestions:abc": "bm1" } },
        "onlineQuestions",
        "abc"
      )
    ).toBe("bm1");
  });

  it("links a bookmark back to the matching company tab", () => {
    expect(
      bookmarkCompanyHref({
        companyId: "co1",
        kind: "interviewQuestions",
        itemId: "q1",
      })
    ).toBe("/general/companies/co1?tab=interviewquestions&qid=q1");
  });
});
