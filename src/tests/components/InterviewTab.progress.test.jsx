import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import InterviewTab from "../../components/CompanyTabs/InterviewTab.jsx";

const setInterviewQuestionProgress = vi.fn();

vi.mock("../../utils/api", async () => {
  const actual = await vi.importActual("../../utils/api");
  return {
    ...actual,
    companyAPI: {
      ...actual.companyAPI,
      setInterviewQuestionProgress: (...args) => setInterviewQuestionProgress(...args),
    },
    adminCompanyVisitOpts: () => ({}),
    companyContentAdminAPI: () => ({}),
  };
});

const q1 = "64b000000000000000000001";
const q2 = "64b000000000000000000002";

const company = {
  _id: "507f1f77bcf86cd799439011",
  interviewQuestions: ["What is REST?", "What is a process?"],
  interviewQuestions_id: [q1, q2],
  interviewQuestions_kind: ["non_coding", "non_coding"],
  interviewQuestions_prepRoleKey: ["", ""],
  myInterviewProgress: {
    doneQuestionIds: [],
    doneCount: 0,
    totalCount: 2,
  },
};

describe("InterviewTab progress", () => {
  beforeEach(() => {
    setInterviewQuestionProgress.mockReset();
    setInterviewQuestionProgress.mockResolvedValue({
      data: { doneQuestionIds: [q1], doneCount: 1, totalCount: 2 },
    });
  });

  it("does not mark a question done when the dropdown is opened", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <InterviewTab
          company={company}
          isAdmin={false}
          isGeneral
          generalSection="questions"
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId("interview-progress-summary")).toHaveTextContent(
      "You: 0 / 2 done"
    );
    expect(screen.getByTestId("interview-progress-bar")).toHaveAttribute(
      "aria-valuenow",
      "0"
    );

    await user.click(screen.getByRole("button", { name: /^Question 1/i }));
    expect(setInterviewQuestionProgress).not.toHaveBeenCalled();
    expect(screen.getByTestId(`interview-mark-done-${q1}`)).toBeInTheDocument();
    expect(screen.getByTestId("interview-progress-summary")).toHaveTextContent(
      "You: 0 / 2 done"
    );
  });

  it("marks a question done only after the student clicks Mark as done", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <InterviewTab
          company={company}
          isAdmin={false}
          isGeneral
          generalSection="questions"
        />
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: /^Question 1/i }));
    await user.click(screen.getByTestId(`interview-mark-done-${q1}`));

    expect(setInterviewQuestionProgress).toHaveBeenCalledWith(company._id, {
      questionId: q1,
      done: true,
    });
    expect(screen.getByTestId("interview-progress-summary")).toHaveTextContent(
      "You: 1 / 2 done"
    );
    expect(screen.getByTestId("interview-progress-bar")).toHaveAttribute(
      "aria-valuenow",
      "50"
    );
  });
});
