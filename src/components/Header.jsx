import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../utils/AuthContext";
import { useTheme } from "../utils/ThemeContext";
import { useMemo, useState, useEffect, useRef } from "react";
import {
  FaChevronDown,
  FaSun,
  FaMoon,
  FaGraduationCap,
  FaChartBar,
  FaBook,
  FaComments,
  FaTrophy,
  FaBookOpen,
  FaFileAlt,
  FaUserShield,
  FaTachometerAlt,
  FaExclamationCircle,
  FaBars,
  FaTimes,
  FaBriefcase,
  FaClipboardList,
  FaBuilding,
  FaCalendarAlt,
  FaMapMarkedAlt,
  FaRoute,
  FaLock,
  FaUserFriends,
  FaUsers,
  FaCalendarCheck,
  FaUniversity,
  FaInbox,
  FaCreditCard,
  FaGlobe,
  FaEnvelope,
} from "react-icons/fa";
import { adminAPI, platformAdminAPI } from "../utils/api";
import {
  BASE_URL,
  HEADER_NOTIFICATIONS_ENABLED,
  MOBILE_TOUR_BUTTONS_ENABLED,
  PEER_SESSIONS_ENABLED,
  RESUME_BUILDER_ENABLED,
} from "../utils/constants";
import { PATH_COMPANY_CATEGORY, PATH_COMPANY_STATS } from "../constants/placementTiers.js";
import {
  TENANT_BASE,
  pathUnderBase,
  isPrefixUnderBase,
} from "../constants/tenant.js";
import { useTenantShell } from "../context/TenantShellContext.jsx";
import { isPlatformAdminUser } from "../utils/collegeScope.js";
import {
  LOGIN_INTENT_CAMPUS,
  LOGIN_INTENT_GENERAL,
  clearLoginRedirectPath,
  persistLoginRedirectPath,
} from "../utils/loginIntent.js";
import NotificationBell from "./NotificationBell";
import BrandLogo from "./BrandLogo.jsx";
import { useProductTour } from "../context/ProductTourContext";
import { TOUR_PREPARE_EVENT } from "../utils/productTourEvents";

function buildPrimaryLinks(base, isGeneral, homePath) {
  const links = [{ label: "Home", path: homePath || base }];
  if (!isGeneral) {
    links.push({ label: "Events", path: pathUnderBase(base, "/events") });
  }
  links.push({ label: "Contact", path: pathUnderBase(base, "/contact") });
  return links;
}

function buildStudentCornerLinks(base, isGeneral) {
  const companyStatsPath =
    base === TENANT_BASE ? PATH_COMPANY_STATS : pathUnderBase(base, "/companystats");
  if (isGeneral) {
    const links = [
      { label: "Company Prep Hub", path: companyStatsPath, icon: FaChartBar },
      {
        label: "AI mock interviews",
        path: pathUnderBase(base, "/interviews"),
        icon: FaComments,
      },
      { label: "PrepPath", path: pathUnderBase(base, "/prep-path"), icon: FaMapMarkedAlt },
      {
        label: "Behavioral coach",
        path: pathUnderBase(base, "/behavioral-coach"),
        icon: FaUserFriends,
      },
      ...(PEER_SESSIONS_ENABLED
        ? [
            {
              label: "Peer sessions",
              path: pathUnderBase(base, "/peer-sessions"),
              icon: FaUsers,
            },
          ]
        : []),
      {
        label: "Challenges",
        path: pathUnderBase(base, "/challenges"),
        icon: FaTrophy,
      },
      ...(RESUME_BUILDER_ENABLED
        ? [
            {
              label: "Resume Builder",
              path: pathUnderBase(base, "/resume-builder"),
              icon: FaFileAlt,
            },
          ]
        : []),
      {
        label: "Take online test",
        path: pathUnderBase(base, "/online-tests"),
        icon: FaClipboardList,
      },
      {
        label: "Drive calendar",
        path: pathUnderBase(base, "/drive-calendar"),
        icon: FaCalendarCheck,
      },
      { label: "Resources", path: pathUnderBase(base, "/resources"), icon: FaBook },
      { label: "Pricing", path: pathUnderBase(base, "/pricing"), icon: FaLock },
      {
        label: "User Manual",
        path: pathUnderBase(base, "/user-manual"),
        icon: FaBookOpen,
      },
    ];
    return links;
  }
  // Campus Student Corner must stay distinct from /general (no behavioral/peer/challenges/drive calendar).
  const links = [
    { label: "Company Stats", path: companyStatsPath, icon: FaChartBar },
    { label: "AI Interviews", path: pathUnderBase(base, "/interviews"), icon: FaComments },
    {
      label: "Interview Slots",
      path: pathUnderBase(base, "/interview-slots"),
      icon: FaCalendarAlt,
    },
    { label: "PrepPath", path: pathUnderBase(base, "/prep-path"), icon: FaMapMarkedAlt },
    { label: "Resources", path: pathUnderBase(base, "/resources"), icon: FaBook },
  ];
  if (RESUME_BUILDER_ENABLED) {
    links.push({
      label: "Resume Builder",
      path: pathUnderBase(base, "/resume-builder"),
      icon: FaFileAlt,
    });
  }
  links.push({
    label: "Leaderboard",
    path: pathUnderBase(base, "/leaderboard"),
    icon: FaTrophy,
  });
  links.push({
    label: "User Manual",
    path: pathUnderBase(base, "/user-manual"),
    icon: FaBookOpen,
  });
  return links;
}

function buildSpcCornerLinks(base) {
  return [
    { label: "SPC Dashboard", path: pathUnderBase(base, "/spc-dashboard"), icon: FaTachometerAlt },
    { label: "Add Placement Data", path: pathUnderBase(base, "/spc/form"), icon: FaFileAlt },
    {
      label: "Update conversion details",
      path: pathUnderBase(base, "/spc/conversion-details"),
      icon: FaClipboardList,
    },
    {
      label: "view details added",
      path: pathUnderBase(base, "/spc-dashboard?view=submissions"),
      icon: FaFileAlt,
    },
    {
      label: "Approve Students Submissions",
      path: pathUnderBase(base, "/spc-dashboard?view=student-contributions"),
      icon: FaExclamationCircle,
    },
  ];
}

function buildPlatformAdminCornerLinks(base) {
  return [
    { label: "Platform admin", path: pathUnderBase(base, "/admin/dashboard"), icon: FaTachometerAlt },
    {
      label: "Platform stats",
      path: pathUnderBase(base, "/admin/dashboard?tab=stats"),
      icon: FaChartBar,
      tab: "stats",
    },
    {
      label: "Visitors",
      path: pathUnderBase(base, "/admin/dashboard?tab=visitors"),
      icon: FaUsers,
      tab: "visitors",
    },
    {
      label: "Company prep content",
      path: pathUnderBase(base, "/data-entry"),
      icon: FaBuilding,
    },
    {
      label: "Research API keys",
      path: pathUnderBase(base, "/admin/dashboard?tab=keys"),
      icon: FaLock,
      tab: "keys",
    },
    {
      label: "Interview question bank",
      path: pathUnderBase(base, "/ai-interview-data-entry"),
      icon: FaComments,
    },
    {
      label: "Platform submissions",
      path: pathUnderBase(base, "/admin/dashboard?tab=submissions"),
      icon: FaInbox,
      tab: "submissions",
    },
    {
      label: "Onboarding inbox",
      path: pathUnderBase(base, "/admin/dashboard?tab=onboarding"),
      icon: FaUniversity,
      tab: "onboarding",
    },
    {
      label: "Set test emailId",
      path: pathUnderBase(base, "/admin/dashboard?tab=test-email"),
      icon: FaEnvelope,
      tab: "test-email",
    },
    {
      label: "Billing",
      path: pathUnderBase(base, "/admin/dashboard?tab=billing"),
      icon: FaCreditCard,
      tab: "billing",
    },
    {
      label: "Visit campus dashboard",
      path: pathUnderBase(base, "/admin/dashboard?tab=campus"),
      icon: FaGlobe,
      tab: "campus",
    },
  ];
}

function buildAdminCornerLinks(base) {
  return [
    { label: "Admin Dashboard", path: pathUnderBase(base, "/admin/dashboard"), icon: FaTachometerAlt },
    {
      label: "Stats of the platform",
      path: pathUnderBase(base, "/admin/dashboard?tab=stats"),
      icon: FaChartBar,
      tab: "stats",
    },
    {
      label: "Upload an event/Announcement",
      path: pathUnderBase(base, "/admin/dashboard?tab=events"),
      icon: FaCalendarAlt,
      tab: "events",
    },
    {
      label: "Approve/Reject a company",
      path: pathUnderBase(base, "/admin/dashboard?tab=companies"),
      icon: FaBuilding,
      tab: "companies",
    },
    {
      label: "Student Placement Stats",
      path: pathUnderBase(base, "/admin/dashboard?tab=student-placement-stats"),
      icon: FaGraduationCap,
      tab: "student-placement-stats",
    },
    {
      label: "Miscellaneous Features",
      path: pathUnderBase(base, "/admin/dashboard?tab=miscellaneous"),
      icon: FaBriefcase,
      tab: "miscellaneous",
    },
  ];
}

/** Shown in header chip; admins usually have no studentData � use username or email local-part. */
function accountDisplayName(user, studentData) {
  const fromStudent =
    studentData?.student?.name?.trim() || studentData?.name?.trim();
  if (fromStudent) return fromStudent;
  const u = user?.username?.trim();
  if (u) return u;
  const email = user?.email?.trim();
  if (email?.includes("@")) {
    const local = (email.split("@")[0] || "").replace(/[._]+/g, " ").trim();
    if (!local) return email;
    return local
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .join(" ");
  }
  return "Account";
}

function accountInitialLetter(user, displayName) {
  if (displayName && displayName !== "Account") {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
    if (parts[0]?.length >= 2) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    if (parts[0]) {
      return parts[0].charAt(0).toUpperCase();
    }
  }
  const e = user?.email;
  if (e && /[a-zA-Z]/.test(e)) {
    const local = (e.split("@")[0] || "").replace(/[^a-zA-Z]/g, "");
    if (local.length >= 2) return local.slice(0, 2).toUpperCase();
    const m = e.match(/[a-zA-Z]/);
    return m ? m[0].toUpperCase() : "U";
  }
  return "U";
}

// Sidebar-style dropdown item class
const dropdownItemClass =
  "flex w-full items-center gap-2 px-3 py-2 text-sm text-theme-secondary hover:text-theme-primary hover:bg-theme-nav rounded-md transition-colors";

const dropdownItemRedClass =
  "flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 hover:text-red-500 hover:bg-theme-nav rounded-md transition-colors";
const STUDENT_PROFILE_AVAILABILITY_KEY_PREFIX = "studentProfileAvailability_";

const Header = () => {
  const placementFormEntryUrl = `${BASE_URL}/api/placement/form`;
  const { user, isAdmin, isSuperAdmin, studentData, login, signup, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { base, homePath, isGeneral, appPath } = useTenantShell();
  const primaryLinks = useMemo(
    () => buildPrimaryLinks(base, isGeneral, homePath),
    [base, isGeneral, homePath]
  );
  const studentCornerLinksBase = useMemo(
    () => buildStudentCornerLinks(base, isGeneral),
    [base, isGeneral]
  );
  const spcCornerLinks = useMemo(() => buildSpcCornerLinks(base), [base]);
  const adminCornerLinks = useMemo(
    () =>
      isGeneral ? buildPlatformAdminCornerLinks(base) : buildAdminCornerLinks(base),
    [base, isGeneral]
  );
  const [studentMenuOpen, setStudentMenuOpen] = useState(false);
  const [mobileStudentCornerOpen, setMobileStudentCornerOpen] = useState(false);
  const [spcMenuOpen, setSpcMenuOpen] = useState(false);
  const [mobileSpcCornerOpen, setMobileSpcCornerOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [mobileAdminCornerOpen, setMobileAdminCornerOpen] = useState(false);
  const [mobileAccountMenuOpen, setMobileAccountMenuOpen] = useState(false);
  const [desktopAccountMenuOpen, setDesktopAccountMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [hasPendingItems, setHasPendingItems] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const studentMenuRef = useRef(null);
  const spcMenuRef = useRef(null);
  const adminMenuRef = useRef(null);
  const mobileAccountMenuRef = useRef(null);
  const desktopAccountMenuRef = useRef(null);
  const headerShellRef = useRef(null);
  const { startTour, isRunning, canStartTour } = useProductTour();

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.userId, user?.picture, user?.email]);

  useEffect(() => {
    const onPrepare = (event) => {
      if (event.detail?.stepId !== "student-corner") return;
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      if (isMobile) {
        setMobileNavOpen(true);
        setMobileStudentCornerOpen(true);
      } else {
        setStudentMenuOpen(true);
      }
    };
    window.addEventListener(TOUR_PREPARE_EVENT, onPrepare);
    return () => window.removeEventListener(TOUR_PREPARE_EVENT, onPrepare);
  }, []);

  const isPathActive = (path) => {
    const [pathname] = String(path || "").split("?");
    const companyStatsPath =
      base === TENANT_BASE ? PATH_COMPANY_STATS : pathUnderBase(base, "/companystats");
    const companyCategoryPath =
      base === TENANT_BASE ? PATH_COMPANY_CATEGORY : pathUnderBase(base, "/category");
    if (pathname === companyStatsPath || pathname === companyCategoryPath) {
      return (
        location.pathname === companyStatsPath ||
        location.pathname === companyCategoryPath ||
        isPrefixUnderBase(location.pathname, base, "/companies")
      );
    }
    if (pathname.startsWith(appPath("/admin/dashboard"))) {
      const query = String(path || "").includes("?")
        ? String(path).slice(String(path).indexOf("?") + 1)
        : "";
      if (location.pathname !== pathname) return false;
      const tab = new URLSearchParams(query).get("tab");
      const currentTab = new URLSearchParams(location.search).get("tab");
      return tab === currentTab;
    }
    return location.pathname === pathname;
  };

  const headerDisplayName = user ? accountDisplayName(user, studentData) : "";
  const headerInitial = user ? accountInitialLetter(user, headerDisplayName) : "U";
  const profileAvailabilityKey =
    user && (user.userId || user._id)
      ? `${STUDENT_PROFILE_AVAILABILITY_KEY_PREFIX}${user.userId || user._id}`
      : null;
  const shouldHideViewProfile =
    profileAvailabilityKey &&
    localStorage.getItem(profileAvailabilityKey) === "no_profile";
  const shouldHideAiInterviews = !isGeneral && shouldHideViewProfile;
  const studentCornerLinks = shouldHideAiInterviews
    ? studentCornerLinksBase.filter(
        (l) =>
          l.path !== appPath("/interviews") &&
          l.path !== appPath("/interview-slots") &&
          l.path !== appPath("/interview-analytics") &&
          l.path !== appPath("/behavioral-coach")
      )
    : studentCornerLinksBase;

  const isStudentCornerActive = studentCornerLinks.some((l) => isPathActive(l.path));
  const jobsPath = appPath("/jobs");
  const isJobsActive = location.pathname === jobsPath;
  const isSpcUser = !isGeneral && user?.role === "spc";
  const showPlatformAdmin = isGeneral && (isSuperAdmin || isPlatformAdminUser(user));
  const showAdmin = (!isGeneral && isAdmin) || showPlatformAdmin;
  const isSpcCornerActive =
    isSpcUser &&
    (location.pathname === appPath("/spc-dashboard") ||
      isPrefixUnderBase(location.pathname, base, "/spc"));
  /** Tighter desktop nav only when extra role controls crowd the bar (SPC / admin). */
  const condensedHeader = Boolean(user && (showAdmin || isSpcUser));

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
    setMobileAccountMenuOpen(false);
    setDesktopAccountMenuOpen(false);
    setMobileNavOpen(false);
  };

  const handleOpenPlacementForm = () => {
    window.open(placementFormEntryUrl, "_blank", "noopener,noreferrer");
  };

  useEffect(() => {
    setMobileNavOpen(false);
    setMobileStudentCornerOpen(false);
    setMobileSpcCornerOpen(false);
    setMobileAdminCornerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (mobileNavOpen) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [mobileNavOpen]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      const el = event.target;
      if (!(el instanceof Node)) return;
      if (headerShellRef.current && !headerShellRef.current.contains(el)) {
        setMobileNavOpen(false);
      }
      if (studentMenuRef.current && !studentMenuRef.current.contains(el)) {
        setStudentMenuOpen(false);
      }
      if (spcMenuRef.current && !spcMenuRef.current.contains(el)) {
        setSpcMenuOpen(false);
      }
      if (adminMenuRef.current && !adminMenuRef.current.contains(el)) {
        setAdminMenuOpen(false);
      }
      if (mobileAccountMenuRef.current && !mobileAccountMenuRef.current.contains(el)) {
        setMobileAccountMenuOpen(false);
      }
      if (desktopAccountMenuRef.current && !desktopAccountMenuRef.current.contains(el)) {
        setDesktopAccountMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!showAdmin || !user) {
      setHasPendingItems(false);
      return;
    }

    const pollIntervalMs = 60000;
    let intervalId = null;

    const checkPendingItems = async () => {
      try {
        const stats = showPlatformAdmin
          ? await platformAdminAPI.getStats()
          : await adminAPI.getStats();
        const hasPending = showPlatformAdmin
          ? Number(stats.data?.pendingSubmissions || 0) > 0 ||
            Number(stats.data?.onboardingOpen || 0) > 0
          : (stats.data?.pendingSubmissions > 0) || (stats.data?.pendingCompanies > 0);
        setHasPendingItems(hasPending);
      } catch {
        setHasPendingItems(false);
      }
    };

    const startPolling = () => {
      checkPendingItems();
      if (!intervalId) intervalId = setInterval(checkPendingItems, pollIntervalMs);
    };

    const stopPolling = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const onVis = () => {
      if (document.visibilityState === "visible") startPolling();
      else stopPolling();
    };

    document.addEventListener("visibilitychange", onVis);
    startPolling();

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [showAdmin, showPlatformAdmin, user]);

  // Sidebar-style dropdown wrapper
  const DropdownMenu = ({ children }) => (
    <div className="absolute right-0 top-full z-[100] mt-1 w-max min-w-52 max-w-[calc(100vw-1rem)] overflow-hidden rounded-md border border-theme bg-theme-card shadow-lg py-1">
      {children}
    </div>
  );

  /** Shared chip � fixed height + rounded-xl so short labels (Home) match Feedback / Video tour */
  const headerChipBase =
    "inline-flex box-border h-10 min-h-10 max-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border text-xs font-semibold leading-none transition-colors";
  /** Slightly larger for main nav: Home, Events, Contact, Student Corner */
  const headerNavChipBase =
    "inline-flex box-border h-11 min-h-11 max-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold leading-none transition-colors";
  const headerChipIdle =
    "border-theme bg-theme-card text-theme-primary hover:bg-theme-hero";
  const headerChipActive =
    "border-theme-accent bg-theme-accent text-white";
  const headerChipOpen =
    "border-theme-accent bg-theme-accent/12 text-theme-primary";
  const headerIconChip =
    "inline-flex box-border h-10 w-10 min-h-10 max-h-10 shrink-0 items-center justify-center rounded-xl border border-theme bg-theme-card text-theme-primary transition-colors hover:bg-theme-hero";
  const headerChipPad = "px-3.5";
  /** Uniform mobile header controls; slightly smaller on very narrow phones. */
  const mobileIconChip =
    "inline-flex box-border h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-theme bg-theme-card text-theme-primary transition-colors hover:bg-theme-hero max-md:max-[359px]:h-9 max-md:max-[359px]:w-9";

  const renderAccountMenu = (isMobile = false) => {
    const accountMenuOpen = isMobile ? mobileAccountMenuOpen : desktopAccountMenuOpen;
    const setAccountMenuOpen = isMobile ? setMobileAccountMenuOpen : setDesktopAccountMenuOpen;
    const accountMenuRef = isMobile ? mobileAccountMenuRef : desktopAccountMenuRef;

    return (
      <div className="relative" ref={accountMenuRef}>
        {!user ? (
          <button
            type="button"
            onClick={() => {
              persistLoginRedirectPath(
                `${location.pathname}${location.search}${location.hash}`
              );
              navigate("/login");
            }}
            className={
              isMobile
                ? `inline-flex box-border h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-xl border px-3 text-sm font-semibold leading-none transition-colors max-md:max-[359px]:h-9 max-md:max-[359px]:px-2.5 max-md:max-[359px]:text-xs ${headerChipIdle}`
                : `${headerNavChipBase} ${headerChipIdle}`
            }
          >
            Login
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setAccountMenuOpen((prev) => !prev)}
            className={
              isMobile
                ? `${mobileIconChip} ${
                    accountMenuOpen ? "border-theme-accent bg-theme-accent/12" : ""
                  }`
                : `${headerNavChipBase} ${
                    accountMenuOpen ? headerChipOpen : headerChipIdle
                  }`
            }
            title={headerDisplayName}
            aria-label={`Account menu for ${headerDisplayName}`}
            aria-expanded={accountMenuOpen}
          >
            {user.picture && !avatarFailed ? (
              <img
                src={user.picture}
                alt=""
                referrerPolicy="no-referrer"
                className={`shrink-0 rounded-full object-cover ${isMobile ? "h-6 w-6" : "h-6 w-6"}`}
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <span
                className={`flex shrink-0 items-center justify-center rounded-full bg-theme-hero text-[11px] font-bold leading-none tracking-tight text-theme-primary ${
                  isMobile ? "h-6 w-6" : "h-6 w-6"
                }`}
              >
                {headerInitial}
              </span>
            )}
            {!isMobile && (
              <FaChevronDown
                className={`h-3 w-3 shrink-0 transition ${accountMenuOpen ? "rotate-180" : ""}`}
              />
            )}
          </button>
        )}

        {accountMenuOpen && user && (
          <DropdownMenu>
              <>
                <div
                  className={`px-3 py-2 text-xs text-theme-secondary border-b border-theme ${
                    isMobile ? "max-w-[calc(100vw-5rem)] break-all" : "whitespace-nowrap"
                  }`}
                >
                  {user.email}
                </div>
                {isGeneral || !shouldHideViewProfile ? (
                  <button
                    onClick={() => { setAccountMenuOpen(false); navigate(appPath("/profile")); }}
                    className={dropdownItemClass}
                  >
                    View Profile
                  </button>
                ) : null}
                <button
                  onClick={() => { setAccountMenuOpen(false); navigate(appPath("/my-submissions")); }}
                  className={dropdownItemClass}
                >
                  My Submissions
                </button>
                {isGeneral ? (
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      navigate(appPath("/bookmarked-questions"));
                    }}
                    className={dropdownItemClass}
                  >
                    Bookmarked questions
                  </button>
                ) : null}
                {isGeneral ? (
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      navigate(appPath("/reported-questions"));
                    }}
                    className={dropdownItemClass}
                  >
                    View reported questions
                  </button>
                ) : null}
                <button
                  onClick={() => {
                    setAccountMenuOpen(false);
                    clearLoginRedirectPath();
                    login(false, {
                      intent: isGeneral ? LOGIN_INTENT_CAMPUS : LOGIN_INTENT_GENERAL,
                      selectAccount: true,
                    });
                  }}
                  className={dropdownItemClass}
                >
                  {isGeneral ? "Campus dashboard" : "General dashboard"}
                </button>
                <button
                  onClick={() => { setAccountMenuOpen(false); signup(); }}
                  className={dropdownItemClass}
                >
                  Switch Account
                </button>
                <button onClick={handleLogout} className={dropdownItemRedClass}>
                  Logout
                </button>
              </>
          </DropdownMenu>
        )}
      </div>
    );
  };

  const mobileNavLinkClass =
    "flex w-full items-center gap-3 px-4 py-3.5 text-base font-semibold text-theme-primary border-b border-theme hover:bg-theme-hero transition-colors";

  const videoTourButtonBaseClass =
    `${headerChipBase} ${headerChipPad} ${headerChipIdle} disabled:opacity-50`;

  const toggleMobileNav = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setMobileAccountMenuOpen(false);
    setMobileNavOpen((open) => {
      const next = !open;
      if (next) {
        setMobileStudentCornerOpen(false);
        setMobileSpcCornerOpen(false);
        setMobileAdminCornerOpen(false);
      }
      return next;
    });
  };

  return (
    <div ref={headerShellRef} className="relative sticky top-0 z-50 mb-2">
      <header className="flex w-full min-w-0 items-center overflow-visible max-md:justify-between max-md:gap-1.5 max-md:px-2.5 max-md:py-2 max-md:max-[359px]:gap-1 max-md:max-[359px]:px-2 border-b border-theme bg-theme-card/95 shadow-md backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-1.5 md:shrink-0 md:gap-2.5 md:pl-5 md:pr-3 md:py-2.5 max-md:flex-1 max-md:max-[359px]:gap-1">
          <Link
            to={homePath || base}
            className={
              isGeneral
                ? "flex h-10 min-w-0 items-center rounded-xl border border-theme bg-theme-hero px-2 py-1 font-serif text-[13px] text-theme-primary tracking-tight md:h-12 md:shrink-0 md:px-3 md:text-base max-md:max-[359px]:h-9 max-md:max-[359px]:px-1.5 max-md:max-[359px]:text-xs"
                : "flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-theme bg-white px-1.5 py-1 shadow-md transition hover:bg-white/95 hover:shadow-md md:h-12 md:w-[4.5rem] md:px-2 max-md:max-[359px]:h-9"
            }
            title={isGeneral ? "One Stop Placement Prep — Home" : "RVCE Placement — Home"}
          >
            {isGeneral ? (
              <span className="truncate max-[439px]:leading-[1.15]">
                onestop<span className="italic text-theme-accent max-[439px]:block max-[439px]:truncate">placementprep</span>
              </span>
            ) : (
              <BrandLogo alt="RVCE Placement" />
            )}
          </Link>
          <Link
            to={appPath("/feedback")}
            className={`${headerChipBase} ${
              isPathActive(appPath("/feedback")) ? headerChipActive : headerChipIdle
            } w-10 px-0 md:w-auto md:px-3.5 max-md:max-[359px]:h-9 max-md:max-[359px]:min-h-9 max-md:max-[359px]:w-9`}
            title="Open feedback form"
            aria-label="Open feedback form"
          >
            <FaComments className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Feedback</span>
          </Link>
          {user && !isGeneral && canStartTour && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => startTour()}
              className={`${videoTourButtonBaseClass} max-md:!hidden`}
              title="Start video tour"
              aria-label="Start video tour"
            >
              <FaRoute className="h-3.5 w-3.5 shrink-0" />
              <span>{isRunning ? "Tour�" : "Video tour"}</span>
            </button>
          )}
        </div>

        <div
          className={`flex min-w-0 items-center justify-end border-theme max-md:shrink-0 md:flex-1 md:border-l md:py-2 ${
            condensedHeader ? "md:gap-1.5 md:px-4" : "md:gap-2 md:px-5"
          }`}
        >
          {/* Mobile: compact actions + menu */}
          <div className="flex flex-nowrap items-center justify-end gap-1.5 max-md:max-[359px]:gap-1 md:hidden">
            <button
              type="button"
              data-tour="header-theme"
              onClick={toggleTheme}
              className={mobileIconChip}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <FaSun className="h-3.5 w-3.5" /> : <FaMoon className="h-3.5 w-3.5" />}
            </button>
            <div className={`relative shrink-0 ${mobileAccountMenuOpen ? "z-[80]" : "z-0"}`}>{renderAccountMenu(true)}</div>
            <button
              type="button"
              data-tour="header-mobile-menu"
              onClick={toggleMobileNav}
              className={`${mobileIconChip} relative z-[70] touch-manipulation`}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
            >
              {mobileNavOpen ? <FaTimes className="h-3.5 w-3.5" /> : <FaBars className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Desktop navigation (md+) */}
          <nav
            className="hidden min-h-0 w-full min-w-0 flex-nowrap items-center justify-end gap-2 overflow-visible md:flex"
            aria-label="Main"
          >
            {primaryLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`${headerNavChipBase} ${
                  location.pathname === item.path ? headerChipActive : headerChipIdle
                }`}
              >
                {item.label}
              </Link>
            ))}

            <div className="relative shrink-0" ref={studentMenuRef} data-tour="student-corner">
              <button
                type="button"
                onClick={() => setStudentMenuOpen((prev) => !prev)}
                aria-label="Student Corner"
                className={`${headerNavChipBase} ${
                  isStudentCornerActive
                    ? headerChipActive
                    : studentMenuOpen
                      ? headerChipOpen
                      : headerChipIdle
                }`}
              >
                <FaGraduationCap className={`h-4 w-4 shrink-0 ${isStudentCornerActive ? "text-white" : ""}`} />
                <span>
                  Student
                  <span className="hidden lg:inline"> Corner</span>
                </span>
                <FaChevronDown
                  className={`h-3 w-3 transition ${studentMenuOpen ? "rotate-180" : ""} ${isStudentCornerActive ? "text-white/90" : ""}`}
                />
              </button>

              {studentMenuOpen && (
                <div className="absolute left-0 top-full z-[100] mt-1 w-52 overflow-hidden rounded-md border border-theme bg-theme-card shadow-lg py-1">
                  {studentCornerLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setStudentMenuOpen(false)}
                        className={dropdownItemClass}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {isGeneral && (
              <Link
                to={jobsPath}
                className={`${headerNavChipBase} ${isJobsActive ? headerChipActive : headerChipIdle}`}
              >
                <FaBriefcase className={`h-4 w-4 shrink-0 ${isJobsActive ? "text-white" : ""}`} />
                <span className="hidden lg:inline">Apply for Jobs</span>
                <span className="lg:hidden">Jobs</span>
              </Link>
            )}

            {isSpcUser && (
              <div className="relative shrink-0" ref={spcMenuRef}>
                <button
                  type="button"
                  onClick={() => setSpcMenuOpen((prev) => !prev)}
                  aria-label="SPC Corner"
                  className={`${headerNavChipBase} ${
                    isSpcCornerActive
                      ? headerChipActive
                      : spcMenuOpen
                        ? headerChipOpen
                        : headerChipIdle
                  }`}
                >
                  <FaBriefcase className={`h-4 w-4 shrink-0 ${isSpcCornerActive ? "text-white" : ""}`} />
                  <span>
                    SPC
                    <span className="hidden lg:inline"> Corner</span>
                  </span>
                  <FaChevronDown
                    className={`h-3 w-3 transition ${spcMenuOpen ? "rotate-180" : ""} ${isSpcCornerActive ? "text-white/90" : ""}`}
                  />
                </button>

                {spcMenuOpen && (
                  <div className="absolute left-0 top-full z-[100] mt-1 w-56 overflow-hidden rounded-md border border-theme bg-theme-card shadow-lg py-1">
                    {spcCornerLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setSpcMenuOpen(false)}
                          className={dropdownItemClass}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {showAdmin && (
              <div className="relative shrink-0" ref={adminMenuRef}>
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen((prev) => !prev)}
                  aria-label="Admin"
                  className={`${headerChipBase} ${headerChipPad} ${
                    location.pathname.startsWith(appPath("/admin"))
                      ? headerChipActive
                      : adminMenuOpen
                        ? headerChipOpen
                        : headerChipIdle
                  }`}
                >
                  <FaUserShield className={`h-3.5 w-3.5 shrink-0 ${location.pathname.startsWith(appPath("/admin")) ? "text-white" : ""}`} />
                  <span>Admin</span>
                  {hasPendingItems && (
                    <FaExclamationCircle className="h-3.5 w-3.5 text-red-400 animate-pulse" title="Pending items" />
                  )}
                  <FaChevronDown
                    className={`h-3 w-3 transition ${adminMenuOpen ? "rotate-180" : ""} ${location.pathname.startsWith(appPath("/admin")) ? "text-white/90" : ""}`}
                  />
                </button>

                {adminMenuOpen && (
                  <div className="absolute right-0 top-full z-[100] mt-1 w-64 overflow-hidden rounded-md border border-theme bg-theme-card shadow-lg py-1">
                    {adminCornerLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setAdminMenuOpen(false)}
                          className={dropdownItemClass}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              data-tour="header-theme"
              onClick={toggleTheme}
              className={headerIconChip}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <FaSun className="h-3.5 w-3.5" />
              ) : (
                <FaMoon className="h-3.5 w-3.5" />
              )}
            </button>

            {HEADER_NOTIFICATIONS_ENABLED && user && (
              <div className="shrink-0 flex items-center gap-1.5" data-tour="header-notifications">
                <NotificationBell />
              </div>
            )}

            <div className="shrink-0">{renderAccountMenu(false)}</div>
          </nav>
        </div>
      </header>

      {mobileNavOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[55] bg-black/40 md:hidden"
            aria-label="Close menu overlay"
            onClick={() => setMobileNavOpen(false)}
          />
          <nav
            id="mobile-nav-drawer"
            className="absolute left-0 right-0 top-full z-[60] max-h-[min(75vh,calc(100dvh-4.5rem))] overflow-y-auto overscroll-contain border-b border-theme bg-theme-card shadow-lg md:hidden"
            aria-label="Mobile menu"
          >
            {MOBILE_TOUR_BUTTONS_ENABLED && user && canStartTour && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => {
                  setMobileNavOpen(false);
                  startTour();
                }}
                className="flex w-full items-center gap-3 border-b border-theme px-4 py-3.5 text-left text-base font-semibold text-theme-primary transition-colors hover:bg-theme-hero disabled:opacity-50"
              >
                <FaRoute className="h-4 w-4 shrink-0 opacity-80" />
                {isRunning ? "Tour in progress�" : "Video tour"}
              </button>
            )}
            {primaryLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileNavOpen(false)}
                className={`${mobileNavLinkClass} ${
                  location.pathname === item.path ? "bg-theme-accent/15 text-theme-accent border-theme-accent/20" : ""
                }`}
              >
                {item.label}
              </Link>
            ))}

          <button
            type="button"
            data-tour="student-corner"
            onClick={() => setMobileStudentCornerOpen((prev) => !prev)}
            aria-expanded={mobileStudentCornerOpen}
            className={`flex w-full items-center justify-between gap-3 border-b border-theme px-4 py-3.5 text-left text-base font-semibold transition-colors ${
              isStudentCornerActive || mobileStudentCornerOpen
                ? "bg-theme-accent/10 text-theme-primary"
                : "text-theme-primary hover:bg-theme-hero"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FaGraduationCap className="h-4 w-4 shrink-0 opacity-80" />
              Student Corner
            </span>
            <FaChevronDown
              className={`h-3 w-3 shrink-0 transition ${mobileStudentCornerOpen ? "rotate-180" : ""}`}
            />
          </button>
          {mobileStudentCornerOpen && (
            <div className="border-b border-theme bg-theme-nav/30">
              {studentCornerLinks.map((item) => {
                const Icon = item.icon;
                const active = isPathActive(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => {
                      setMobileNavOpen(false);
                      setMobileStudentCornerOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 px-6 py-3 text-[15px] font-medium transition-colors ${
                      active ? "text-theme-accent bg-theme-accent/10" : "text-theme-secondary hover:text-theme-primary hover:bg-theme-hero"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 opacity-80" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          )}

          {isGeneral && (
            <Link
              to={jobsPath}
              onClick={() => setMobileNavOpen(false)}
              className={`${mobileNavLinkClass} ${
                isJobsActive ? "bg-theme-accent/15 text-theme-accent border-theme-accent/20" : ""
              }`}
            >
              <FaBriefcase className="h-4 w-4 shrink-0 opacity-80" />
              Apply for Jobs
            </Link>
          )}

          {isSpcUser && (
            <>
              <button
                type="button"
                onClick={() => setMobileSpcCornerOpen((prev) => !prev)}
                aria-expanded={mobileSpcCornerOpen}
                className={`flex w-full items-center justify-between gap-3 border-b border-theme px-4 py-3.5 text-left text-base font-semibold transition-colors ${
                  isSpcCornerActive || mobileSpcCornerOpen
                    ? "bg-theme-accent/10 text-theme-primary"
                    : "text-theme-primary hover:bg-theme-hero"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FaBriefcase className="h-4 w-4 shrink-0 opacity-80" />
                  SPC Corner
                </span>
                <FaChevronDown
                  className={`h-3 w-3 shrink-0 transition ${mobileSpcCornerOpen ? "rotate-180" : ""}`}
                />
              </button>
              {mobileSpcCornerOpen && (
                <div className="border-b border-theme bg-theme-nav/30">
                  {spcCornerLinks.map((item) => {
                    const Icon = item.icon;
                    const active = isPathActive(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => {
                          setMobileNavOpen(false);
                          setMobileSpcCornerOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 px-6 py-3 text-[15px] font-medium transition-colors ${
                          active ? "text-theme-accent bg-theme-accent/10" : "text-theme-secondary hover:text-theme-primary hover:bg-theme-hero"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 opacity-80" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {showAdmin && (
            <>
              <button
                type="button"
                onClick={() => setMobileAdminCornerOpen((prev) => !prev)}
                className={`flex w-full items-center justify-between px-4 py-3.5 text-[15px] font-semibold transition-colors ${
                  location.pathname.startsWith(appPath("/admin"))
                    ? "text-theme-accent bg-theme-accent/10"
                    : "text-theme-primary hover:bg-theme-hero"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FaUserShield className="h-4 w-4 shrink-0 opacity-80" />
                  Admin
                </span>
                <FaChevronDown
                  className={`h-3 w-3 shrink-0 transition ${mobileAdminCornerOpen ? "rotate-180" : ""}`}
                />
              </button>
              {mobileAdminCornerOpen && (
                <div className="border-b border-theme bg-theme-nav/30">
                  {adminCornerLinks.map((item) => {
                    const Icon = item.icon;
                    const active = isPathActive(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => {
                          setMobileNavOpen(false);
                          setMobileAdminCornerOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 px-6 py-3 text-[15px] font-medium transition-colors ${
                          active ? "text-theme-accent bg-theme-accent/10" : "text-theme-secondary hover:text-theme-primary hover:bg-theme-hero"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 opacity-80" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </nav>
        </>
      )}
    </div>
  );
};

export default Header;