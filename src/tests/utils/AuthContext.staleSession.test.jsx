import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "../../utils/AuthContext";
import { authAPI } from "../../utils/api";

vi.mock("../../utils/api", () => ({
  authAPI: {
    getCurrentUser: vi.fn(),
    logout: vi.fn(),
    isAdmin: vi.fn(),
  },
}));

vi.mock("../../utils/dauPresenceFlush", () => ({ flushDauPresence: vi.fn() }));

const EIGHT_HOURS_AGO = () => String(Date.now() - 8 * 60 * 60 * 1000);

function WhoAmI() {
  const { user, loading } = useAuth();
  if (loading) return <p>loading</p>;
  return <p>{user ? `signed in as ${user.email}` : "signed out"}</p>;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  authAPI.getCurrentUser.mockResolvedValue({ data: { _id: "u1", email: "a@b.com" } });
  authAPI.isAdmin.mockResolvedValue({ data: { isAdmin: false } });
  authAPI.logout.mockResolvedValue({ data: {} });
});

describe("AuthProvider with a stale session timestamp", () => {
  it("keeps the new session on a successful Google return", async () => {
    localStorage.setItem("loginTimestamp", EIGHT_HOURS_AGO());
    window.location.pathname = "/auth/callback";
    window.location.search = "?login=success";

    render(
      <AuthProvider>
        <WhoAmI />
      </AuthProvider>
    );

    expect(await screen.findByText("signed in as a@b.com")).toBeInTheDocument();
    expect(authAPI.logout).not.toHaveBeenCalled();
    expect(localStorage.getItem("authForceLoggedOut")).toBeNull();
  });

  it("still expires an old session on normal page loads", async () => {
    localStorage.setItem("loginTimestamp", EIGHT_HOURS_AGO());
    window.location.pathname = "/general/jobs";
    window.location.search = "";

    render(
      <AuthProvider>
        <WhoAmI />
      </AuthProvider>
    );

    expect(await screen.findByText("signed out")).toBeInTheDocument();
    await waitFor(() => expect(authAPI.logout).toHaveBeenCalled());
  });
});
