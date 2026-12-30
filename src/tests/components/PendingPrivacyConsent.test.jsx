import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PendingPrivacyConsent from "../../components/PendingPrivacyConsent.jsx";

vi.mock("../../utils/api", () => ({
  authAPI: {
    completePendingPrivacy: vi.fn(),
    cancelPendingPrivacy: vi.fn(),
  },
}));

function mockScroller(el, { atEnd = false } = {}) {
  Object.defineProperty(el, "clientHeight", { configurable: true, value: 200 });
  Object.defineProperty(el, "scrollHeight", { configurable: true, value: 800 });
  Object.defineProperty(el, "scrollTop", {
    configurable: true,
    writable: true,
    value: atEnd ? 600 : 0,
  });
}

describe("PendingPrivacyConsent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps Terms and Privacy checkboxes locked until each notice is scrolled to the end", async () => {
    render(
      <MemoryRouter>
        <PendingPrivacyConsent />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("checkbox", { name: /18 years of age or older/i })
    ).toBeEnabled();

    const termsBox = screen.getByRole("checkbox", {
      name: /I have read and agree to the Terms/i,
    });
    const privacyBox = screen.getByRole("checkbox", {
      name: /I have read the Privacy Policy/i,
    });
    expect(termsBox).toBeDisabled();
    expect(privacyBox).toBeDisabled();
    expect(screen.getByRole("button", { name: /Accept & continue/i })).toBeDisabled();

    const termsScroller = document.getElementById("legal-scroll-terms");
    mockScroller(termsScroller, { atEnd: true });
    fireEvent.scroll(termsScroller);

    await waitFor(() => {
      expect(termsBox).toBeEnabled();
    });
    expect(termsScroller.scrollTop).toBe(600);
    expect(privacyBox).toBeDisabled();

    fireEvent.click(screen.getByRole("tab", { name: /Privacy Policy/i }));
    const privacyScroller = document.getElementById("legal-scroll-privacy");
    mockScroller(privacyScroller, { atEnd: false });
    fireEvent.scroll(privacyScroller);
    expect(privacyBox).toBeDisabled();

    mockScroller(privacyScroller, { atEnd: true });
    fireEvent.scroll(privacyScroller);
    await waitFor(() => {
      expect(privacyBox).toBeEnabled();
    });
  });
});
