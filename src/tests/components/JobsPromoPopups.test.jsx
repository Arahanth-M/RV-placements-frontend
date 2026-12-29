import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import JobsPromoPopups from "../../components/JobsPromoPopups.jsx";
import { TenantShellProvider } from "../../context/TenantShellContext.jsx";
import { billingAPI } from "../../utils/api";
import { useAuth } from "../../utils/AuthContext";
import { LOGIN_REDIRECT_PATH_KEY } from "../../utils/loginIntent.js";
import {
  JOBS_PROMO_STORAGE_KEY,
  closeJobsPromo,
  eligibleJobsPromoIds,
  nextJobsPromoId,
  readJobsPromoState,
} from "../../utils/jobsPromo.js";

vi.mock("../../utils/api", () => ({
  billingAPI: { getAccess: vi.fn() },
}));

vi.mock("../../utils/AuthContext", () => ({
  useAuth: vi.fn(),
}));

const TWO_MIN = 2 * 60 * 1000;
const FIVE_MIN = 5 * 60 * 1000;

function renderPopups() {
  return render(
    <MemoryRouter initialEntries={["/general/jobs"]}>
      <TenantShellProvider base="/general">
        <Routes>
          <Route path="/general/jobs" element={<JobsPromoPopups />} />
          <Route path="/general/pricing" element={<p>Pricing page</p>} />
          <Route path="/login" element={<p>Login screen</p>} />
        </Routes>
      </TenantShellProvider>
    </MemoryRouter>
  );
}

async function advance(ms) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

function access({ planIds = [], allCards = false, mocks = false, prepPath = false, categories = {} } = {}) {
  return {
    entitlements: planIds.map((planId, i) => ({ id: `e${i}`, planId })),
    summary: { allCards, mocks, prepPath, categories },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  useAuth.mockReturnValue({ user: null, loading: false });
  billingAPI.getAccess.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("JobsPromoPopups", () => {
  it("shows the three popups two minutes apart, then stops for this visit", async () => {
    renderPopups();
    await advance(TWO_MIN - 1000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await advance(1000);
    expect(screen.getByText("₹249")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await advance(TWO_MIN);
    expect(screen.getByText("₹399")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await advance(TWO_MIN);
    expect(screen.getByText("₹599")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await advance(FIVE_MIN * 2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(readJobsPromoState()).toEqual({ round: 2, shown: [] });
  });

  it("uses five-minute gaps on the next visit, then never shows again", async () => {
    localStorage.setItem(JOBS_PROMO_STORAGE_KEY, JSON.stringify({ round: 2, shown: [] }));
    renderPopups();
    await advance(TWO_MIN);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await advance(FIVE_MIN - TWO_MIN);
    expect(screen.getByText("₹249")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await advance(FIVE_MIN);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await advance(FIVE_MIN);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(readJobsPromoState().round).toBe(3);

    await advance(FIVE_MIN * 3);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("sends logged-out users to login, then pricing", async () => {
    renderPopups();
    await advance(TWO_MIN);
    fireEvent.click(screen.getByRole("button", { name: "View pricing" }));
    expect(screen.getByText("Login screen")).toBeInTheDocument();
    expect(sessionStorage.getItem(LOGIN_REDIRECT_PATH_KEY)).toBe("/general/pricing");
    expect(readJobsPromoState().shown).toEqual(["category"]);
  });

  it("sends logged-in users straight to pricing and skips plans they own", async () => {
    useAuth.mockReturnValue({ user: { _id: "u1" }, loading: false });
    billingAPI.getAccess.mockResolvedValue({ data: access({ planIds: ["mocks"], allCards: true, mocks: true }) });
    renderPopups();
    await advance(0);
    await advance(TWO_MIN);
    expect(screen.getByText("₹599")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View pricing" }));
    expect(screen.getByText("Pricing page")).toBeInTheDocument();
  });

  it("never shows popups to All-premium users", async () => {
    useAuth.mockReturnValue({ user: { _id: "u1" }, loading: false });
    billingAPI.getAccess.mockResolvedValue({ data: access({ planIds: ["all_premium"] }) });
    renderPopups();
    await advance(0);
    await advance(FIVE_MIN * 4);
    expect(billingAPI.getAccess).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("jobsPromo rules", () => {
  it("skips owned and outgrown plans", () => {
    expect(eligibleJobsPromoIds(null)).toEqual(["category", "mocks_or_prep_path", "all_premium"]);
    expect(eligibleJobsPromoIds(access())).toEqual(["category", "mocks_or_prep_path", "all_premium"]);
    expect(
      eligibleJobsPromoIds(
        access({ planIds: ["category"], allCards: true, categories: { it: "2027-01-01" } })
      )
    ).toEqual(["mocks_or_prep_path", "all_premium"]);
    expect(eligibleJobsPromoIds(access({ planIds: ["prep_path"], allCards: true, prepPath: true }))).toEqual([
      "all_premium",
    ]);
    expect(eligibleJobsPromoIds(access({ planIds: ["all_premium"] }))).toEqual([]);
  });

  it("advances the round once every eligible popup is closed", () => {
    const eligible = ["mocks_or_prep_path", "all_premium"];
    let state = { round: 1, shown: [] };
    expect(nextJobsPromoId(state, eligible)).toBe("mocks_or_prep_path");
    state = closeJobsPromo(state, "mocks_or_prep_path", eligible);
    expect(state).toEqual({ round: 1, shown: ["mocks_or_prep_path"] });
    state = closeJobsPromo(state, "all_premium", eligible);
    expect(state).toEqual({ round: 2, shown: [] });
    expect(nextJobsPromoId({ round: 3, shown: [] }, eligible)).toBeNull();
  });
});
