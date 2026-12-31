import { useLayoutEffect } from "react";
import { Provider } from "react-redux";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useSearchParams, Link } from "react-router-dom";
import appStore from "./utils/appStore";
import { AuthProvider, useAuth } from "./utils/AuthContext";
import { ThemeProvider } from "./utils/ThemeContext";
import DauPresenceTracker from "./components/DauPresenceTracker";
import { InterviewLockProvider, useInterviewLock } from "./utils/InterviewLockContext";
import { ProductTourProvider } from "./context/ProductTourContext";
import Header from "./components/Header";
import Footer from "./components/Footer";
import PlatformFooter from "./components/PlatformFooter";
import Home from "./components/Home";
import AuthCallback from "./components/AuthCallback";
import CompanyStats from "./components/CompanyStats";
import CompanyDetails from "./components/CompanyDetails";
import Contact from "./components/Contact";
import Login from "./components/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import ProtectedAdminRoute from "./components/ProtectedAdminRoute";
import ProtectedPlatformAdminRoute from "./components/ProtectedPlatformAdminRoute";
import ProtectedSpcRoute from "./components/ProtectedSpcRoute";
import Resources from "./components/Resources";
import AdminDashboard from "./components/AdminDashboard";
import PlatformAdminDashboard from "./components/PlatformAdminDashboard";
import JdImportPage from "./components/JdImportPage";
import MinCgpaGapsPage from "./components/MinCgpaGapsPage";
import RvitmDataPage from "./components/RvitmDataPage";
import Events from "./components/Events";
import Analytics from "./components/Analytics";
import Developers from "./components/Developers";
import StudentProfilePage from "./components/StudentProfilePage";
import AccountProfilePage from "./components/AccountProfilePage";
import MySubmissionsPage from "./components/MySubmissionsPage";
import MyReportedQuestionsPage from "./components/MyReportedQuestionsPage";
import MyBookmarkedQuestionsPage from "./components/MyBookmarkedQuestionsPage";
import PlacementPopupWrapper from "./components/PlacementPopupWrapper";
import CampusFeaturesTopup from "./components/CampusFeaturesTopup";
import PrivacyConsentGate from "./components/PrivacyConsentGate";
import AgeConfirmationGate from "./components/AgeConfirmationGate";
import Leaderboard from "./components/Leaderboard";
import AIInterviews from "./components/AIInterviews";
import GeneralMockInterviewPage from "./components/GeneralMockInterviewPage";
import PrepPathPage from "./components/PrepPathPage";
import BehavioralCoachPage from "./components/BehavioralCoachPage";
import PeerSessionsPage from "./components/PeerSessionsPage";
import PracticeChallengesPage from "./components/PracticeChallengesPage";
import DriveCalendarPage from "./components/DriveCalendarPage";
import JobsPage from "./components/JobsPage";
import OnlineTestsPage from "./components/onlineTest/OnlineTestsPage";
import OnlineTestPage from "./components/onlineTest/OnlineTestPage";
import MockTestPage from "./components/onlineTest/MockTestPage";
import Feedback from "./components/Feedback";
import UserManual from "./components/UserManual";
import ResumeBuilderPage from "./components/ResumeBuilderPage";
import SPCDashboard from "./components/SPCDashboard";
import SPCPlacementForm from "./components/SPCPlacementForm";
import SPCConversionForm from "./components/SPCConversionForm";
import GeneralStatsPage from "./components/GeneralStats/GeneralStatsPage";
import GeneralCompanyList from "./components/GeneralCompanyList";
import GeneralPricingPage from "./components/GeneralPricingPage";
import GeneralDataEntryPage from "./components/GeneralDataEntryPage";
import AIInterviewDataEntryPage from "./components/AIInterviewDataEntryPage";
import AboutPage from "./components/legal/AboutPage";
import TermsPage from "./components/legal/TermsPage";
import PrivacyPage from "./components/legal/PrivacyPage";
import RefundPage from "./components/legal/RefundPage";
import ShippingPage from "./components/legal/ShippingPage";
import PublicPricingPage from "./components/legal/PublicPricingPage";
import PlatformLanding from "./components/PlatformLanding";
import CollegeOnboarding from "./components/CollegeOnboarding";
import { PEER_SESSIONS_ENABLED, RESUME_BUILDER_ENABLED } from "./utils/constants";
import {
  TENANT_BASE,
  GENERAL_BASE,
  GENERAL_POST_LOGIN_PATH,
  isAppShellPath,
  tenantPath,
} from "./constants/tenant.js";
import {
  canAccessRvceTenant,
  isPlatformAdminUser,
} from "./utils/collegeScope.js";
import { TenantShellProvider } from "./context/TenantShellContext.jsx";
import AuthLoadingShimmer from "./components/AuthLoadingShimmer.jsx";

function PublicLegalShell() {
  return (
    <TenantShellProvider base={GENERAL_BASE}>
      <div className="flex min-h-screen flex-col bg-theme-app text-theme-primary">
        <header className="sticky top-0 z-50 border-b border-theme bg-theme-card/95 px-6 py-4 backdrop-blur-xl">
          <Link
            to="/"
            className="font-serif text-xl tracking-tight text-theme-primary"
          >
            onestop<span className="italic text-theme-accent">placementprep</span>
          </Link>
        </header>
        <main className="flex-grow">
          <Outlet />
        </main>
        <PlatformFooter />
      </div>
    </TenantShellProvider>
  );
}

function LegalInfoRoutes() {
  return (
    <>
      <Route path="about" element={<AboutPage />} />
      <Route path="terms" element={<TermsPage />} />
      <Route path="privacy" element={<PrivacyPage />} />
      <Route path="refund" element={<RefundPage />} />
      <Route path="shipping" element={<ShippingPage />} />
    </>
  );
}

const PUBLIC_ROOT_PATHS = new Set([
  "/",
  "/login",
  "/onboard",
  "/about",
  "/terms",
  "/privacy",
  "/refund",
  "/shipping",
  "/pricing",
  "/contact",
]);

/** Reset window scroll on client-side navigation (e.g. home marquee → company details). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document.querySelectorAll("main, [data-tour-scroll-root]").forEach((node) => {
      if (node instanceof HTMLElement) {
        node.scrollTop = 0;
        node.scrollLeft = 0;
      }
    });
  }, [pathname]);
  return null;
}

/** `/rvce` is only for platform owners. Login + OAuth callback stay reachable.
 *  Everyone else is sent to the general dashboard. */
function TenantAccessGate() {
  const { user, loading, isSuperAdmin } = useAuth();
  const location = useLocation();
  const path = String(location.pathname || "");
  const isLoginPath = path === tenantPath("/login");
  const isCallbackPath =
    path === tenantPath("/auth/callback") ||
    path.startsWith(`${tenantPath("/auth/callback")}`);

  if (isLoginPath) {
    return <Navigate to="/login" replace />;
  }

  if (isCallbackPath) {
    return <Outlet />;
  }

  if (loading) {
    return <AuthLoadingShimmer />;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (!canAccessRvceTenant(user) && !isSuperAdmin && !isPlatformAdminUser(user)) {
    return <Navigate to={GENERAL_POST_LOGIN_PATH} replace />;
  }

  return <Outlet />;
}

/** `/general` is open to guests and to signed-in campus or general accounts. */
function GeneralAccessGate() {
  const { loading } = useAuth();

  if (loading) {
    return <AuthLoadingShimmer />;
  }

  return <Outlet />;
}

/** Public marketing at `/` with app header; available to guests and signed-in users. */
function PublicPlatformHomeShell() {
  const { isInterviewLocked } = useInterviewLock();

  return (
    <TenantShellProvider base={GENERAL_BASE} homePath="/">
      <div className="flex min-h-screen flex-col bg-theme-app text-theme-primary">
        {!isInterviewLocked && <Header />}
        <main
          className={`flex-grow pb-2 px-2 sm:px-4 md:px-6 ${
            isInterviewLocked ? "pt-0" : "pt-3 sm:pt-5"
          }`}
        >
          <PlatformLanding embedded />
        </main>
        {!isInterviewLocked && <PlatformFooter />}
      </div>
    </TenantShellProvider>
  );
}

/** `/login` keeps the same public header as the home page. */
function PublicLoginShell() {
  const { isInterviewLocked } = useInterviewLock();

  return (
    <TenantShellProvider base={GENERAL_BASE} homePath="/">
      <div className="flex min-h-screen flex-col bg-theme-app text-theme-primary">
        {!isInterviewLocked && <Header />}
        <main className="flex-grow">
          <Login />
        </main>
      </div>
    </TenantShellProvider>
  );
}

function CampusNotOnboardedBanner() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  if (searchParams.get("reason") !== "campus_not_onboarded") return null;
  const notOnRoster = user?.campusAccess === false;
  return (
    <div className="mb-3 rounded-xl border border-theme-accent/30 bg-theme-accent/10 px-4 py-3 text-center text-sm text-theme-primary">
      {notOnRoster
        ? "The campus dashboard is only for students on the college roster. You're in the general dashboard."
        : "Your college is still not onboarded. You're in the general dashboard."}
    </div>
  );
}

function AppShell({ base, homePath }) {
  const { isInterviewLocked } = useInterviewLock();

  return (
    <TenantShellProvider base={base} homePath={homePath}>
      <div className="flex flex-col min-h-screen bg-theme-app text-theme-primary">
        {!isInterviewLocked && <Header />}

        <main
          className={`flex-grow pb-2 px-2 sm:px-4 md:px-6 ${
            isInterviewLocked ? "pt-0" : "pt-3 sm:pt-5"
          }`}
        >
          {base === GENERAL_BASE ? <CampusNotOnboardedBanner /> : null}
          <Outlet />
        </main>

        {!isInterviewLocked &&
          (base === GENERAL_BASE ? <PlatformFooter /> : <Footer />)}
        {!isInterviewLocked && base === TENANT_BASE ? (
          <>
            <CampusFeaturesTopup />
            <PlacementPopupWrapper />
          </>
        ) : null}
        {/* General: one combined 18+ + privacy gate. Campus: 18+ only. */}
        {base === GENERAL_BASE ? <PrivacyConsentGate /> : <AgeConfirmationGate />}
      </div>
    </TenantShellProvider>
  );
}

/** General shell: signed-in Home → `/general`; guests → public `/`. */
function GeneralAppShell() {
  const { user, loading } = useAuth();
  const homePath = !loading && user ? GENERAL_BASE : "/";
  return <AppShell base={GENERAL_BASE} homePath={homePath} />;
}

function StudentFeatureRoutes({
  includeIndexHome = true,
  includeLeaderboard = true,
  flatCompanyList = false,
  generalInterviewHub = false,
  /** /general-only: behavioral coach, peer sessions, challenges, drive calendar */
  includeGeneralOnlyFeatures = false,
} = {}) {
  const generalOnlyFallback = (
    <Navigate to={includeGeneralOnlyFeatures ? GENERAL_BASE : TENANT_BASE} replace />
  );
  const ProfilePage = includeGeneralOnlyFeatures ? AccountProfilePage : StudentProfilePage;
  return (
    <>
      {includeIndexHome ? <Route index element={<Home />} /> : null}
      <Route
        path="companystats"
        element={flatCompanyList ? <GeneralCompanyList /> : <CompanyStats />}
      />
      <Route
        path="category"
        element={flatCompanyList ? <GeneralCompanyList /> : <CompanyStats />}
      />
      <Route path="general-stats" element={<GeneralStatsPage />} />
      {includeLeaderboard ? (
        <Route
          path="leaderboard"
          element={
            <ProtectedRoute>
              <Leaderboard />
            </ProtectedRoute>
          }
        />
      ) : (
        <Route path="leaderboard" element={<Navigate to={GENERAL_BASE} replace />} />
      )}
      <Route path="feedback" element={<Feedback />} />
      <Route path="user-manual" element={<UserManual />} />
      <Route
        path="companies/:id"
        element={
          <ProtectedRoute>
            <CompanyDetails />
          </ProtectedRoute>
        }
      />
      <Route path="contact" element={<Contact />} />
      <Route
        path="resources"
        element={
          <ProtectedRoute>
            <Resources />
          </ProtectedRoute>
        }
      />
      <Route
        path="interviews"
        element={
          <ProtectedRoute>
            {generalInterviewHub ? <GeneralMockInterviewPage /> : <AIInterviews />}
          </ProtectedRoute>
        }
      />
      <Route
        path="prep-path"
        element={
          <ProtectedRoute>
            <PrepPathPage />
          </ProtectedRoute>
        }
      />
      {includeGeneralOnlyFeatures ? (
        <>
          <Route
            path="behavioral-coach"
            element={
              <ProtectedRoute>
                <BehavioralCoachPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="peer-sessions"
            element={
              PEER_SESSIONS_ENABLED ? (
                <ProtectedRoute>
                  <PeerSessionsPage />
                </ProtectedRoute>
              ) : (
                <Navigate to={GENERAL_POST_LOGIN_PATH} replace />
              )
            }
          />
          <Route
            path="challenges"
            element={
              <ProtectedRoute>
                <PracticeChallengesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="drive-calendar"
            element={
              <ProtectedRoute>
                <DriveCalendarPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="online-tests"
            element={
              <ProtectedRoute>
                <OnlineTestsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="online-tests/mocks/:testId"
            element={
              <ProtectedRoute>
                <MockTestPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="online-tests/:testId"
            element={
              <ProtectedRoute>
                <OnlineTestPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="reported-questions"
            element={
              <ProtectedRoute>
                <MyReportedQuestionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="bookmarked-questions"
            element={
              <ProtectedRoute>
                <MyBookmarkedQuestionsPage />
              </ProtectedRoute>
            }
          />
        </>
      ) : (
        <>
          <Route path="behavioral-coach" element={generalOnlyFallback} />
          <Route path="peer-sessions" element={generalOnlyFallback} />
          <Route path="challenges" element={generalOnlyFallback} />
          <Route path="drive-calendar" element={generalOnlyFallback} />
          <Route path="online-tests/*" element={generalOnlyFallback} />
          <Route path="reported-questions" element={generalOnlyFallback} />
          <Route path="bookmarked-questions" element={generalOnlyFallback} />
        </>
      )}
      <Route path="team" element={<Developers />} />
      <Route
        path="profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="my-submissions"
        element={
          <ProtectedRoute>
            <MySubmissionsPage />
          </ProtectedRoute>
        }
      />
      {RESUME_BUILDER_ENABLED ? (
        <Route
          path="resume-builder"
          element={
            <ProtectedRoute>
              <ResumeBuilderPage />
            </ProtectedRoute>
          }
        />
      ) : null}
    </>
  );
}

function TenantRoutes() {
  return (
    <Route path={TENANT_BASE} element={<TenantAccessGate />}>
      <Route element={<AppShell base={TENANT_BASE} />}>
        {StudentFeatureRoutes()}
        <Route
          path="interview-slots"
          element={<Navigate to={`${TENANT_BASE}/interviews?tab=slots`} replace />}
        />
        <Route
          path="events"
          element={
            <ProtectedRoute>
              <Events />
            </ProtectedRoute>
          }
        />
        <Route
          path="analytics"
          element={
            <ProtectedRoute>
              <Analytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/dashboard"
          element={
            <ProtectedAdminRoute>
              <AdminDashboard />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="admin/jd-import"
          element={
            <ProtectedAdminRoute>
              <JdImportPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="admin/min-cgpa"
          element={
            <ProtectedAdminRoute>
              <MinCgpaGapsPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="admin/rvitm-data"
          element={
            <ProtectedAdminRoute>
              <RvitmDataPage />
            </ProtectedAdminRoute>
          }
        />
        <Route
          path="spc-dashboard"
          element={
            <ProtectedSpcRoute>
              <SPCDashboard />
            </ProtectedSpcRoute>
          }
        />
        <Route
          path="spc/form"
          element={
            <ProtectedSpcRoute>
              <SPCPlacementForm />
            </ProtectedSpcRoute>
          }
        />
        <Route
          path="spc/conversion-details"
          element={
            <ProtectedSpcRoute>
              <SPCConversionForm />
            </ProtectedSpcRoute>
          }
        />
      </Route>
      <Route path="auth/callback" element={<AuthCallback />} />
      <Route path="login" element={<Login />} />
    </Route>
  );
}

function GeneralRoutes() {
  return (
    <Route path={GENERAL_BASE} element={<GeneralAccessGate />}>
      <Route element={<GeneralAppShell />}>
        <Route index element={<PlatformLanding embedded />} />
        {/* Public on purpose: Adzuna's free terms forbid listings behind login or paywall. */}
        <Route path="jobs" element={<JobsPage />} />
        <Route path="pricing" element={
            <ProtectedRoute>
              <GeneralPricingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/dashboard"
          element={
            <ProtectedPlatformAdminRoute>
              <PlatformAdminDashboard />
            </ProtectedPlatformAdminRoute>
          }
        />
        <Route
          path="data-entry"
          element={
            <ProtectedPlatformAdminRoute>
              <GeneralDataEntryPage />
            </ProtectedPlatformAdminRoute>
          }
        />
        <Route
          path="data-entry/:companyId"
          element={
            <ProtectedPlatformAdminRoute>
              <GeneralDataEntryPage />
            </ProtectedPlatformAdminRoute>
          }
        />
        <Route
          path="ai-interview-data-entry"
          element={
            <ProtectedPlatformAdminRoute>
              <AIInterviewDataEntryPage />
            </ProtectedPlatformAdminRoute>
          }
        />
        {LegalInfoRoutes()}
        {StudentFeatureRoutes({
          includeIndexHome: false,
          includeLeaderboard: false,
          flatCompanyList: true,
          generalInterviewHub: true,
          includeGeneralOnlyFeatures: true,
        })}
        <Route
          path="interview-slots"
          element={<Navigate to={`${GENERAL_BASE}/interviews?tab=slots`} replace />}
        />
        <Route
          path="interview-analytics"
          element={<Navigate to={`${GENERAL_BASE}/interviews?tab=analytics`} replace />}
        />
      </Route>
      <Route path="auth/callback" element={<AuthCallback />} />
    </Route>
  );
}

/** Old bookmarks like /category → /general/category. Does not touch public roots or app shells. */
function LegacyTenantRedirect() {
  const location = useLocation();
  if (
    PUBLIC_ROOT_PATHS.has(location.pathname) ||
    isAppShellPath(location.pathname) ||
    location.pathname.startsWith("/api")
  ) {
    return null;
  }
  return (
    <Navigate
      to={`${GENERAL_BASE}${location.pathname}${location.search}${location.hash}`}
      replace
    />
  );
}

/** College enrolment is for signed-in users only; guests must log in first. */
function OnboardRoute() {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoadingShimmer />;
  if (!user) return <Navigate to="/login" replace />;
  return <CollegeOnboarding />;
}

function App() {
  return (
    <Provider store={appStore}>
      <BrowserRouter basename="/">
        <ScrollToTop />
        <AuthProvider>
          <DauPresenceTracker />
          <ThemeProvider>
            <InterviewLockProvider>
              <ProductTourProvider>
                <Routes>
                  <Route path="/" element={<PublicPlatformHomeShell />} />
                  <Route path="/login" element={<PublicLoginShell />} />
                  <Route path="/onboard" element={<OnboardRoute />} />
                  <Route element={<PublicLegalShell />}>
                    {LegalInfoRoutes()}
                    <Route path="pricing" element={<PublicPricingPage />} />
                    <Route path="contact" element={<Contact />} />
                  </Route>
                  {TenantRoutes()}
                  {GeneralRoutes()}
                  <Route path="*" element={<LegacyTenantRedirect />} />
                </Routes>
              </ProductTourProvider>
            </InterviewLockProvider>
          </ThemeProvider>
        </AuthProvider>
      </BrowserRouter>
    </Provider>
  );
}

export default App;