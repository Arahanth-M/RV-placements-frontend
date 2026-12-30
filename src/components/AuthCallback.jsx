import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  tenantPath,
  toPostLoginAppPath,
  TENANT_BASE,
  GENERAL_POST_LOGIN_PATH,
  generalPath,
} from '../constants/tenant.js';
import { useAuth } from '../utils/AuthContext';
import { authAPI, studentAPI } from '../utils/api';
import { canAccessRvceTenant, isPlatformAdminUser } from '../utils/collegeScope.js';
import BlockedLoginInterestForm from './BlockedLoginInterestForm';
import GeneralWhitelistRequestForm from './GeneralWhitelistRequestForm.jsx';
import AuthLoadingShimmer from './AuthLoadingShimmer.jsx';
import PendingPrivacyConsent from './PendingPrivacyConsent.jsx';
import {
  LOGIN_INTENT_KEY,
  LOGIN_INTENT_SPC,
  LOGIN_INTENT_CAMPUS,
  LOGIN_INTENT_GENERAL,
  clearLoginRedirectPath,
  clearOAuthInProgress,
  consumeLoginRedirectPath,
} from '../utils/loginIntent.js';

const PLACEMENT_POPUP_FRESH_LOGIN_KEY = 'placementPopupFreshLogin';
const CAMPUS_FEATURES_TOPUP_FRESH_LOGIN_KEY = 'campusFeaturesTopupFreshLogin';
const LOGIN_PROFILE_STATUS_KEY = "loginProfileStatus";
const LOGIN_PROFILE_STATUS_HAS_PROFILE = "has_profile";
const LOGIN_PROFILE_STATUS_NO_PROFILE = "no_profile";
const STUDENT_PROFILE_AVAILABILITY_KEY_PREFIX = "studentProfileAvailability_";

const AuthCallback = () => {
  const navigate = useNavigate();
  const { refreshUser, setStudentData, logout } = useAuth(); 
  const [isProcessing, setIsProcessing] = useState(true);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState("");
  const [loginError, setLoginError] = useState(null);
  const [blockedIntentToken, setBlockedIntentToken] = useState("");
  const [whitelistIntentToken, setWhitelistIntentToken] = useState("");
  const [pendingPrivacy, setPendingPrivacy] = useState(false);
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const handleCallback = async () => {
      const urlParams = new URLSearchParams(window.location.search);

      // New general users: Google succeeded but User1 is not created until Accept & Continue.
      if (urlParams.get("pending_privacy") === "1") {
        clearOAuthInProgress();
        setPendingPrivacy(true);
        setIsProcessing(false);
        return;
      }
      
      if (urlParams.get('login') === 'success' || urlParams.get('signup') === 'success') {
        try {
          // Finished Google OAuth — allow the new session to stick.
          clearOAuthInProgress();
          // Give the JWT cookie a brief moment to settle after the OAuth redirect,
          // then fetch the authenticated user once without retrying.
          await new Promise((resolve) => setTimeout(resolve, 100));
          // force: clear any prior logout latch so the new JWT is accepted.
          const fetchedUserData = await refreshUser({ force: true });
          
          if (fetchedUserData) {
            const adminFlag = urlParams.get("admin") === "true";
            const platformAdmin =
              adminFlag &&
              (urlParams.get("scope") === "platform" ||
                isPlatformAdminUser(fetchedUserData));
            const useGeneral = !canAccessRvceTenant(fetchedUserData) && !platformAdmin;

            const loginIntent = sessionStorage.getItem(LOGIN_INTENT_KEY);
            const campusUnlisted = urlParams.get("campus") === "unlisted";
            const signupFlag = urlParams.get('signup') === 'success';

            if (useGeneral && (loginIntent === LOGIN_INTENT_SPC || (adminFlag && !platformAdmin))) {
              try {
                await logout();
              } catch {
                /* still show denial UI */
              }
              setAccessDeniedMessage(
                adminFlag
                  ? "Campus admin access requires an onboarded campus account. Platform owners should sign in from the home page."
                  : "SPC access is only available on onboarded campus dashboards."
              );
              setIsProcessing(false);
              return;
            }

            if (loginIntent === LOGIN_INTENT_SPC) {
              const currentUserResponse = await authAPI.getCurrentUser();
              const spcUser = currentUserResponse?.data || null;

              if (!spcUser || spcUser.role !== LOGIN_INTENT_SPC) {
                sessionStorage.removeItem(LOGIN_INTENT_KEY);
                sessionStorage.removeItem(PLACEMENT_POPUP_FRESH_LOGIN_KEY);
                setAccessDeniedMessage("Not authorized as SPC");
                setIsProcessing(false);
                return;
              }
            }
            
            console.log(`${signupFlag ? 'Signup' : 'Login'} successful, user data:`, fetchedUserData);
            
            // Skip student data fetch for admin users
            if (adminFlag) {
              handleLoginComplete(
                fetchedUserData,
                signupFlag,
                adminFlag,
                loginIntent,
                null,
                campusUnlisted,
                platformAdmin
              );
              return;
            }
            
            // Fetch student profile strictly by authenticated email
            await fetchStudentProfileByEmail(fetchedUserData, signupFlag, adminFlag, loginIntent, campusUnlisted);
          } else {
            console.error('No user data received after authentication');
            navigate(TENANT_BASE, { replace: true });
            setIsProcessing(false);
          }
        } catch (err) {
          console.error("Failed to fetch user after authentication", err);
          navigate(TENANT_BASE, { replace: true });
          setIsProcessing(false);
        }
      } else if (urlParams.get('login') === 'failed') {
        clearOAuthInProgress();
        const reason = urlParams.get('reason');
        if (reason === 'closed') {
          setLoginError({
            title: "Login through ur official college emailId",
            message: "",
          });
        } else if (reason === 'email_unverified') {
          setLoginError({
            title: "Email not verified",
            message:
              "Sign in with a Google account that has a verified email address.",
          });
        } else if (reason === 'disposable_email') {
          setLoginError({
            title: "Temporary emails are not allowed",
            message:
              "Please sign in with a permanent email (for example Gmail, Outlook, or your college email).",
          });
        } else if (reason === 'login_limit') {
          setLoginError({
            title: "Too many sign-ins",
            message:
              "Paid accounts are limited to 3 sign-ins in 24 hours on this email. Try again later, or use your own account.",
          });
        } else if (reason === 'general_domain') {
          const intent = urlParams.get('whitelist_intent') || "";
          setWhitelistIntentToken(intent);
          if (intent) {
            urlParams.delete('whitelist_intent');
            const nextQuery = urlParams.toString();
            const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`;
            window.history.replaceState({}, "", nextUrl);
          }
          setLoginError({
            title: "Email not whitelisted",
            message: "",
            kind: "general_domain",
          });
        } else if (reason === 'domain') {
          const intent = urlParams.get('blocked_intent') || "";
          setBlockedIntentToken(intent);
          if (intent) {
            urlParams.delete('blocked_intent');
            const nextQuery = urlParams.toString();
            const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`;
            window.history.replaceState({}, "", nextUrl);
          }
          setLoginError({
            title: "Login restricted",
            message:
              "Platform admin sign-in is for owner accounts from the home page. Campus admin requires an official college email.",
          });
        } else if (reason === 'not_allowed') {
          setLoginError({
            title: "Sign-in unavailable",
            message: "This account is not authorized to use the platform right now.",
          });
        } else if (reason === 'not_found') {
          setLoginError({
            title: "Login restricted",
            message:
              "Platform admin sign-in is for owner accounts from the home page. Campus admin requires an official college email.",
          });
        } else if (reason === 'not_admin') {
          setLoginError({
            title: "Access denied",
            message: "Only authorized admin accounts can access this area.",
          });
        } else {
          console.log('Authentication failed');
          setLoginError({
            title: "Authentication failed",
            message: "Please try signing in again.",
          });
        }
        setIsProcessing(false);
      } else {
        console.log('Authentication callback invalid');
        clearOAuthInProgress();
        navigate(TENANT_BASE, { replace: true });
        setIsProcessing(false);
      }
    };

    handleCallback();
  }, [navigate, refreshUser, logout]);

  // Strictly email-based profile fetch — no name matching
  const fetchStudentProfileByEmail = async (user, signup, admin, loginIntent, campusUnlisted) => {
    let hasStudentProfile = false;
    try {
      const userId = user?.userId || user?._id;
      console.log(`📡 [AuthCallback] Fetching profile by email for user: ${user?.email}`);
      
      const profileRes = await studentAPI.getProfile();
      
      if (profileRes.data) {
        console.log(`✅ [AuthCallback] Profile loaded for ${user?.email}`);
        hasStudentProfile = true;
        
        // Store strictly with user-specific key
        if (userId) {
          localStorage.setItem(`studentData_${userId}`, JSON.stringify(profileRes.data));
        }
        
        if (setStudentData) {
          setStudentData(profileRes.data);
        }
      } else {
        console.warn('⚠️ [AuthCallback] No profile data returned');
      }
    } catch (err) {
      console.error('❌ [AuthCallback] Profile fetch failed:', err.message);
      if (setStudentData) {
        setStudentData(null);
      }
      // Proceed without student data — user can still use other features
    }
    
    handleLoginComplete(
      user,
      signup,
      admin,
      loginIntent,
      hasStudentProfile,
      campusUnlisted,
      false
    );
  };

  const handleLoginComplete = (
    user,
    signup,
    admin,
    loginIntent,
    hasStudentProfile,
    campusUnlisted,
    platformAdmin = false
  ) => {
    const userId = user?.userId || user?._id;
    const useGeneral = !canAccessRvceTenant(user);
    sessionStorage.removeItem(LOGIN_INTENT_KEY);
    if (admin) {
      sessionStorage.removeItem(PLACEMENT_POPUP_FRESH_LOGIN_KEY);
      sessionStorage.removeItem(CAMPUS_FEATURES_TOPUP_FRESH_LOGIN_KEY);
      sessionStorage.removeItem(LOGIN_PROFILE_STATUS_KEY);
    } else {
      sessionStorage.setItem(PLACEMENT_POPUP_FRESH_LOGIN_KEY, '1');
      // Campus tenant only — top-up modal mounts under TENANT_BASE AppShell.
      if (!useGeneral) {
        sessionStorage.setItem(CAMPUS_FEATURES_TOPUP_FRESH_LOGIN_KEY, '1');
      } else {
        sessionStorage.removeItem(CAMPUS_FEATURES_TOPUP_FRESH_LOGIN_KEY);
      }
      const profileStatus =
        hasStudentProfile === true
          ? LOGIN_PROFILE_STATUS_HAS_PROFILE
          : LOGIN_PROFILE_STATUS_NO_PROFILE;
      sessionStorage.setItem(LOGIN_PROFILE_STATUS_KEY, profileStatus);
      if (userId) {
        localStorage.setItem(
          `${STUDENT_PROFILE_AVAILABILITY_KEY_PREFIX}${userId}`,
          profileStatus
        );
      }
    }

    // Soft navigate after refreshUser so auth context is already warm — avoids a
    // full reload that flashes "Loading..." on admin/general gates.
    if (admin) {
      clearLoginRedirectPath();
      navigate(
        platformAdmin || isPlatformAdminUser(user)
          ? generalPath("/admin/dashboard")
          : tenantPath("/admin/dashboard"),
        { replace: true }
      );
    } else if (loginIntent === LOGIN_INTENT_SPC) {
      clearLoginRedirectPath();
      navigate(tenantPath("/spc-dashboard"), { replace: true });
    } else if (
      useGeneral &&
      (campusUnlisted || loginIntent === LOGIN_INTENT_CAMPUS)
    ) {
      clearLoginRedirectPath();
      navigate(`${GENERAL_POST_LOGIN_PATH}?reason=campus_not_onboarded`, {
        replace: true,
      });
    } else {
      // Honor the route the user started from (e.g. /general/challenges → Login).
      const storedRedirect = consumeLoginRedirectPath();
      const preferGeneral =
        loginIntent === LOGIN_INTENT_GENERAL ||
        (loginIntent !== LOGIN_INTENT_CAMPUS && useGeneral);
      const safeRedirect = toPostLoginAppPath(storedRedirect, {
        useGeneral: preferGeneral,
      });
      navigate(
        safeRedirect || (preferGeneral ? GENERAL_POST_LOGIN_PATH : TENANT_BASE),
        { replace: true }
      );
    }
    setIsProcessing(false);
  };

  const finishAfterPendingPrivacyAccept = async () => {
    setPendingPrivacy(false);
    setIsProcessing(true);
    try {
      const fetchedUserData = await refreshUser({ force: true });
      if (!fetchedUserData) {
        setLoginError({
          title: "Sign-in incomplete",
          message: "Please try signing in again.",
        });
        setIsProcessing(false);
        return;
      }
      const loginIntent = sessionStorage.getItem(LOGIN_INTENT_KEY);
      const adminSession = fetchedUserData?.isAdminSession === true;
      const platformAdmin = adminSession && isPlatformAdminUser(fetchedUserData);
      if (adminSession) {
        handleLoginComplete(
          fetchedUserData,
          false,
          true,
          loginIntent,
          null,
          false,
          platformAdmin
        );
        return;
      }
      await fetchStudentProfileByEmail(
        fetchedUserData,
        false,
        false,
        loginIntent,
        false
      );
    } catch (err) {
      console.error("Failed after pending privacy accept:", err);
      setLoginError({
        title: "Sign-in incomplete",
        message: "Please try signing in again.",
      });
      setIsProcessing(false);
    }
  };

  if (pendingPrivacy) {
    return (
      <div className="min-h-screen bg-theme-app">
        <PendingPrivacyConsent
          onCompleted={finishAfterPendingPrivacyAccept}
          onCancelled={() => {
            clearLoginRedirectPath();
            sessionStorage.removeItem(LOGIN_INTENT_KEY);
            navigate("/login", { replace: true });
          }}
        />
      </div>
    );
  }

  if (accessDeniedMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme-app px-4">
        <div className="max-w-md w-full bg-theme-card border border-theme rounded-3xl p-8 text-center shadow-2xl">
          <h2 className="text-2xl font-bold text-red-600 mb-3">Access denied</h2>
          <p className="text-sm text-theme-secondary">{accessDeniedMessage}</p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => navigate("/", { replace: true })}
              className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Back to Home Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loginError) {
    const isGeneralDomain = loginError.kind === "general_domain";
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme-app px-4">
        <div className="max-w-md w-full bg-theme-card border border-theme rounded-3xl p-8 text-center shadow-2xl">
          <h2 className="text-2xl font-bold text-theme-primary mb-3">{loginError.title}</h2>
          {loginError.message ? (
            <p className="text-sm text-theme-secondary">{loginError.message}</p>
          ) : null}
          {isGeneralDomain ? (
            <GeneralWhitelistRequestForm
              token={whitelistIntentToken}
              onDeny={() => navigate("/", { replace: true })}
            />
          ) : blockedIntentToken ? (
            <BlockedLoginInterestForm
              token={blockedIntentToken}
              onSkip={() => navigate(TENANT_BASE, { replace: true })}
            />
          ) : (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => navigate(TENANT_BASE, { replace: true })}
                className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                Back to sign in
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isProcessing) {
    return <AuthLoadingShimmer />;
  }

  return null;
};

export default AuthCallback;