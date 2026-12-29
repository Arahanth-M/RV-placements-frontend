import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CompanyCard from "../../components/CompanyCard.jsx";
import { TenantShellProvider } from "../../context/TenantShellContext.jsx";
import { GENERAL_BASE } from "../../constants/tenant.js";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => vi.fn(),
  };
});

vi.mock("../../utils/AuthContext", () => ({
  useAuth: () => ({ user: { userId: "u1" }, isAdmin: false }),
}));

vi.mock("../../utils/api", () => ({
  companyAPI: {
    getHelpfulStatus: vi.fn(),
    prefetchCompany: vi.fn(),
  },
}));

vi.mock("../../components/CompanyLogo.jsx", () => ({
  default: () => <div data-testid="company-logo-mock" />,
}));

const company = {
  _id: "507f1f77bcf86cd799439011",
  name: "ABB",
  type: "FTE",
  business_model: "Product based",
  focusTags: [],
  helpfulCount: 0,
};

function renderCard(extraProps = {}) {
  return render(
    <MemoryRouter>
      <TenantShellProvider base={GENERAL_BASE}>
        <CompanyCard company={company} hidePlacementGotInCounts {...extraProps} />
      </TenantShellProvider>
    </MemoryRouter>
  );
}

describe("CompanyCard /general lock and free badges", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the Free trial badge on the first company card and no lock", () => {
    renderCard({ isTeaser: true, detailLocked: true });
    expect(screen.getByLabelText("Free trial")).toHaveTextContent("Free");
    expect(screen.queryByLabelText("Locked")).not.toBeInTheDocument();
  });

  it("shows a lock on later cards without all-cards access", () => {
    renderCard({ isTeaser: false, detailLocked: true });
    expect(screen.getByLabelText("Locked")).toBeInTheDocument();
    expect(screen.queryByLabelText("Free trial")).not.toBeInTheDocument();
  });

  it("hides the lock after company categories are unlocked", () => {
    renderCard({ isTeaser: false, detailLocked: false });
    expect(screen.queryByLabelText("Locked")).not.toBeInTheDocument();
  });
});
