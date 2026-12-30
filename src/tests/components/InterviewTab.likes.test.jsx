import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import InterviewTab from "../../components/CompanyTabs/InterviewTab.jsx";
import { displayExperienceLikeCount } from "../../utils/experienceLikeDisplay.js";

const experienceKey = "p:64b000000000000000000077";

function renderExperienceTab(showRealExperienceLikes) {
  return render(
    <MemoryRouter>
      <InterviewTab
        isGeneral
        generalSection="experience"
        showRealExperienceLikes={showRealExperienceLikes}
        company={{
          _id: "507f1f77bcf86cd799439011",
          interviewProcess: [
            {
              content: "Round 1 was a coding screen.",
              experienceKey,
              likeCount: 1,
              likedByMe: false,
            },
          ],
        }}
      />
    </MemoryRouter>
  );
}

describe("InterviewTab experience likes", () => {
  it("shows a boosted like count to students", () => {
    renderExperienceTab(false);
    const expected = displayExperienceLikeCount({
      experienceKey,
      realLikeCount: 1,
    });
    expect(
      screen.getByRole("button", { name: `Like this experience, ${expected} likes` })
    ).toBeInTheDocument();
    expect(expected).toBeGreaterThanOrEqual(6);
  });

  it("shows the real like count to platform admins", () => {
    renderExperienceTab(true);
    expect(
      screen.getByRole("button", { name: "Like this experience, 1 likes" })
    ).toBeInTheDocument();
  });
});
