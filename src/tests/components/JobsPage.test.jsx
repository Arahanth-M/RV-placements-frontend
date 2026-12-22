import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import JobsPage from "../../components/JobsPage.jsx";
import { TenantShellProvider } from "../../context/TenantShellContext.jsx";
import { formatPostedAgo, formatSalary } from "../../utils/jobFormat";
import { jobsAPI } from "../../utils/api";
import { useAuth } from "../../utils/AuthContext";
import { LOGIN_REDIRECT_PATH_KEY } from "../../utils/loginIntent.js";

vi.mock("../../utils/api", () => ({
  jobsAPI: {
    list: vi.fn(),
    filters: vi.fn(),
    recordClick: vi.fn(),
  },
  billingAPI: {
    getAccess: vi.fn(() => Promise.resolve({ data: { entitlements: [], summary: {} } })),
  },
}));

vi.mock("../../utils/AuthContext", () => ({
  useAuth: vi.fn(),
}));

const JOB = {
  id: "j1",
  source: "adzuna",
  title: "UI/UX Design Intern",
  company: "Papigen",
  location: { display: "Gurgaon, Haryana", city: "Gurgaon", isRemote: false },
  experienceLevel: "intern",
  salary: { min: 120000, max: null, currency: "INR", period: "year" },
  applyUrl: "https://www.adzuna.in/details/1",
  postedAt: new Date().toISOString(),
  applyBy: null,
};

function renderPage(path = "/general/jobs") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TenantShellProvider base="/general">
        <Routes>
          <Route path="/general/jobs" element={<JobsPage />} />
          <Route path="/login" element={<p>Login screen</p>} />
        </Routes>
      </TenantShellProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  sessionStorage.clear();
  useAuth.mockReturnValue({ user: null, loading: false });
  jobsAPI.list.mockResolvedValue({ data: { jobs: [JOB], total: 1, totalPages: 1 } });
  jobsAPI.filters.mockResolvedValue({
    data: { cities: [{ value: "Gurgaon", count: 1 }], categories: [], lastSyncedAt: null },
  });
  jobsAPI.recordClick.mockResolvedValue({ data: { success: true } });
});

describe("JobsPage", () => {
  it("lists jobs with company, role, date, apply link, and Adzuna credit", async () => {
    renderPage();
    const table = await screen.findByRole("table");
    const row = within(table).getByText("UI/UX Design Intern").closest("tr");
    expect(within(row).getByText("Papigen")).toBeInTheDocument();
    expect(within(row).getByText("Posted today")).toBeInTheDocument();
    expect(within(row).getByText("₹1.2 LPA")).toBeInTheDocument();

    const apply = within(row).getByRole("link", { name: /apply for ui\/ux design intern/i });
    expect(apply).toHaveAttribute("href", JOB.applyUrl);
    expect(apply).toHaveAttribute("target", "_blank");
    expect(apply).toHaveAttribute("rel", "noopener noreferrer");

    const credit = within(row).getByRole("link", { name: /jobs by adzuna/i });
    expect(credit).toHaveAttribute("href", "https://www.adzuna.in");
    expect(screen.getByText("1 opening")).toBeInTheDocument();
  });

  it("records a click when Apply is pressed", async () => {
    renderPage();
    const table = await screen.findByRole("table");
    fireEvent.click(within(table).getByRole("link", { name: /apply for/i }));
    expect(jobsAPI.recordClick).toHaveBeenCalledWith("j1");
  });

  it("passes filters from the URL and level chips to the API", async () => {
    renderPage("/general/jobs?city=Gurgaon&q=design");
    await screen.findByRole("table");
    expect(jobsAPI.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ city: "Gurgaon", q: "design", page: 1 })
    );

    fireEvent.click(screen.getByRole("button", { name: "Internships" }));
    await waitFor(() =>
      expect(jobsAPI.list).toHaveBeenLastCalledWith(expect.objectContaining({ level: "intern" }))
    );
  });

  it("shows an empty state", async () => {
    jobsAPI.list.mockResolvedValue({ data: { jobs: [], total: 0, totalPages: 1 } });
    renderPage();
    expect(await screen.findByText(/no openings yet/i)).toBeInTheDocument();
  });

  it("shows an error with retry", async () => {
    jobsAPI.list.mockRejectedValueOnce(new Error("boom"));
    renderPage();
    expect(await screen.findByText(/couldn't load job openings/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("sends logged-out users to login, then to company categories", async () => {
    renderPage();
    const banner = await screen.findByRole("region", { name: /prepare with one stop placement prep/i });
    fireEvent.click(within(banner).getByRole("button", { name: /start preparing/i }));
    expect(await screen.findByText("Login screen")).toBeInTheDocument();
    expect(sessionStorage.getItem(LOGIN_REDIRECT_PATH_KEY)).toBe("/general/category");
  });

  it("offers logged-in users PrepPath and mock interviews instead of login", async () => {
    useAuth.mockReturnValue({ user: { _id: "u1" }, loading: false });
    renderPage();
    const banner = await screen.findByRole("region", { name: /continue preparing/i });
    expect(within(banner).getByRole("link", { name: /continue preparing/i })).toHaveAttribute(
      "href",
      "/general/prep-path"
    );
    expect(within(banner).getByRole("link", { name: /mock interviews/i })).toHaveAttribute(
      "href",
      "/general/interviews"
    );
    expect(screen.queryByRole("button", { name: /start preparing/i })).not.toBeInTheDocument();
  });

  it("hides the banner while auth is still loading", async () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    renderPage();
    await screen.findByRole("table");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});

describe("formatters", () => {
  it("formats annual INR salaries as LPA", () => {
    expect(formatSalary({ min: 300000, max: 600000 })).toBe("₹3–6 LPA");
    expect(formatSalary({ min: 1500000, max: null })).toBe("₹15 LPA");
    expect(formatSalary(null)).toBe("");
  });

  it("formats posted dates", () => {
    const now = Date.parse("2026-12-22T12:00:00Z");
    expect(formatPostedAgo("2026-12-22T08:00:00Z", now)).toBe("Posted today");
    expect(formatPostedAgo("2026-12-21T08:00:00Z", now)).toBe("Posted 1 day ago");
    expect(formatPostedAgo("2026-12-15T08:00:00Z", now)).toBe("Posted 7 days ago");
  });
});
