import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { clearAllResumeDraftCaches } from './resumeDraftCache.js';
import { authAPI } from './api';
import { BASE_URL } from './constants';
import { flushDauPresence } from './dauPresenceFlush';
import { isOnlineTestSessionHeld } from './onlineTestSessionHold.js';
import {
  persistLoginIntent,
  replaceLoginHistoryBeforeOAuth,
  markOAuthInProgress,
  clearOAuthInProgress,
  isAbandonedOAuthReturn,
  isSuccessfulOAuthReturn,
  LOGIN_INTENT_PLATFORM_ADMIN,
} from './loginIntent.js';

// Use a symbol to check if we're inside a provider
const AUTH_PROVIDER_SENTINEL = Symbol('AUTH_PROVIDER');

const AuthContext = createContext({
  user: null,
  isAdmin: false,
  isSuperAdmin: false,
  studentData: null,
  loading: true,
  login: () => {},
  signup: () => {},
  logout: async () => {},
  checkUser: async () => {},
  setUser: () => {},
  setStudentData: () => {},
  refreshUser: async () => null,
  _isProvider: false, // Sentinel to check if inside provider
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  // Check if we're inside a provider by checking the sentinel value
  if (!context || context._isProvider !== true) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  // Remove the sentinel from the returned value
  const { _isProvider, ...authContext } = context;
  return authContext;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [studentData, setStudentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState('');

  // 7 hours in milliseconds
  const SESSION_DURATION = 7 * 60 * 60 * 1000; // 7 hours
  const LOGIN_TIMESTAMP_KEY = 'loginTimestamp';
  const LAST_USER_KEY = 'lastUser';
  const LAST_USER_IS_ADMIN_KEY = 'lastUserIsAdmin';
  /** Survives refresh: blocks cookie-based session restore after explicit logout. */
  const FORCE_LOGGED_OUT_KEY = 'authForceLoggedOut';

  // Check if session has expired
  const isSessionExpired = () => {
    if (isOnlineTestSessionHeld()) return false;
    const loginTimestamp = localStorage.getItem(LOGIN_TIMESTAMP_KEY);
    if (!loginTimestamp) return true;
    
    const loginTime = parseInt(loginTimestamp, 10);
    const currentTime = Date.now();
    const elapsedTime = currentTime - loginTime;
    
    return elapsedTime >= SESSION_DURATION;
  };

  // Store login timestamp
  const storeLoginTimestamp = () => {
    localStorage.setItem(LOGIN_TIMESTAMP_KEY, Date.now().toString());
  };

  // Clear login timestamp
  const clearLoginTimestamp = () => {
    localStorage.removeItem(LOGIN_TIMESTAMP_KEY);
  };

  const markForceLoggedOut = () => {
    localStorage.setItem(FORCE_LOGGED_OUT_KEY, '1');
  };

  const clearForceLoggedOut = () => {
    localStorage.removeItem(FORCE_LOGGED_OUT_KEY);
  };

  const isForceLoggedOut = () => localStorage.getItem(FORCE_LOGGED_OUT_KEY) === '1';

  // Load student data from localStorage when user changes
  useEffect(() => {
    if (user) {
      const userId = user.userId || user._id;
      const studentDataKey = userId ? `studentData_${userId}` : null;
      const storedStudentData = studentDataKey ? localStorage.getItem(studentDataKey) : null;
      
      if (storedStudentData) {
        try {
          const parsedData = JSON.parse(storedStudentData);
          setStudentData(parsedData);
        } catch (err) {
          console.error('Error parsing stored student data:', err);
          if (studentDataKey) localStorage.removeItem(studentDataKey);
        }
      } else {
        // Clear student data if user changes and no data found
        setStudentData(null);
      }
    } else {
      // Clear student data when user logs out
      setStudentData(null);
    }
  }, [user]);

  useEffect(() => {
    checkUser();

    // bfcache Back from Google restores a frozen tab — re-run session checks.
    const onPageShow = (event) => {
      if (event.persisted || isAbandonedOAuthReturn()) {
        void checkUser();
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const clearLocalAuthState = () => {
    setUser(null);
    setIsAdmin(false);
    setIsSuperAdmin(false);
    setStudentData(null);
    clearLoginTimestamp();
    localStorage.removeItem(LAST_USER_KEY);
    localStorage.removeItem(LAST_USER_IS_ADMIN_KEY);
  };

  const revokeServerSession = async () => {
    try {
      await authAPI.logout();
    } catch {
      /* still clear local state */
    }
  };

  const checkUser = async () => {
    try {
      // Back from Google without finishing OAuth must not revive a prior JWT.
      if (isAbandonedOAuthReturn()) {
        clearOAuthInProgress();
        markForceLoggedOut();
        await revokeServerSession();
        clearLocalAuthState();
        setLoading(false);
        return;
      }

      // Explicit logout (or expired session) must stick across refresh even if
      // the JWT cookie somehow survives the logout response.
      if (isForceLoggedOut()) {
        await revokeServerSession();
        clearLocalAuthState();
        setLoading(false);
        return;
      }

      // If we're offline, fall back to last-known user for read-only/offline mode
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const storedUser = localStorage.getItem(LAST_USER_KEY);
        if (storedUser) {
          try {
            const parsedUser = JSON.parse(storedUser);
            setUser(parsedUser);
            const storedIsAdmin = localStorage.getItem(LAST_USER_IS_ADMIN_KEY);
            // In offline mode, treat user as non-admin to avoid admin writes
            const offlineIsAdmin = storedIsAdmin ? JSON.parse(storedIsAdmin) === true : false;
            setIsAdmin(offlineIsAdmin && false);
            setIsSuperAdmin(false);
          } catch {
            setUser(null);
            setIsAdmin(false);
            setIsSuperAdmin(false);
          }
        } else {
          setUser(null);
          setIsAdmin(false);
          setIsSuperAdmin(false);
        }
        setLoading(false);
        return;
      }

      // A fresh Google return starts a new 7-hour session. Any older timestamp belongs to
      // the previous session; treating it as expired would revoke the JWT just issued.
      const freshOAuthReturn = isSuccessfulOAuthReturn();
      if (freshOAuthReturn) {
        clearLoginTimestamp();
      }

      // First check if session has expired — also revoke JWT so refresh cannot revive it.
      if (isSessionExpired() && localStorage.getItem(LOGIN_TIMESTAMP_KEY)) {
        console.log('Session expired. Clearing user data.');
        markForceLoggedOut();
        await revokeServerSession();
        clearLocalAuthState();
        setLoading(false);
        return;
      }

      const response = await authAPI.getCurrentUser();
      if (response.data) {
        clearForceLoggedOut();
        setUser(response.data);
        // Persist last-known user for offline read-only mode
        localStorage.setItem(LAST_USER_KEY, JSON.stringify(response.data));
        // Store login timestamp if not already stored (for existing sessions)
        if (!localStorage.getItem(LOGIN_TIMESTAMP_KEY)) {
          storeLoginTimestamp();
        }
        // Check admin status
        try {
          const adminResponse = await authAPI.isAdmin();
          const adminFlag = adminResponse.data?.isAdmin === true;
          setIsAdmin(adminFlag);
          setIsSuperAdmin(
            adminResponse.data?.isSuperAdmin === true ||
              adminResponse.data?.adminScope === "platform"
          );
          localStorage.setItem(LAST_USER_IS_ADMIN_KEY, JSON.stringify(adminFlag));
        } catch {
          setIsAdmin(false);
          setIsSuperAdmin(false);
          localStorage.setItem(LAST_USER_IS_ADMIN_KEY, JSON.stringify(false));
        }
      } else {
        setUser(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        clearLoginTimestamp();
        localStorage.removeItem(LAST_USER_KEY);
        localStorage.removeItem(LAST_USER_IS_ADMIN_KEY);
      }
    } catch {
      console.log('User not authenticated');
      setUser(null);
      setIsAdmin(false);
      setIsSuperAdmin(false);
      clearLoginTimestamp();
      localStorage.removeItem(LAST_USER_KEY);
      localStorage.removeItem(LAST_USER_IS_ADMIN_KEY);
    } finally {
      setLoading(false);
    }
  };

  const login = (isAdmin = false, options = {}) => {
    // User is intentionally signing in — allow the next session to stick.
    clearForceLoggedOut();
    clearLoginTimestamp();
    persistLoginIntent(options?.intent);
    const intent = String(options?.intent || "").trim();
    const params = new URLSearchParams();
    if (isAdmin && intent === LOGIN_INTENT_PLATFORM_ADMIN) {
      params.set("intent", "platform");
    } else if (intent === "campus" || intent === "spc") {
      params.set("intent", intent);
    }
    // Always ask Google to show the account picker. Without this, an existing
    // Google session silently completes OAuth and feels like "auto login".
    if (options?.selectAccount !== false) {
      params.set("prompt", "select_account");
    }
    if (options?.age18Confirmed === true) {
      params.set("age18", "1");
    }
    const qs = params.toString();
    const path = isAdmin ? "/api/auth/google/admin" : "/api/auth/google";
    const authUrl = `${BASE_URL}${path}${qs ? `?${qs}` : ""}`;

    console.log('🚀 Redirecting to login:', authUrl);
    console.log('🏠 Hostname detected:', window.location.hostname);
    // Drop /login from history first, then replace with Google — Back returns
    // to the pre-login app page (e.g. challenges), not the sign-in screen.
    markOAuthInProgress();
    replaceLoginHistoryBeforeOAuth("/");
    window.location.replace(authUrl);
  };

  const signup = () => {
    clearForceLoggedOut();
    clearLoginTimestamp();
    // ✅ Use signup endpoint that forces account selection
    const authUrl = `${BASE_URL}/api/auth/google/signup`;
    
    console.log('🚀 Redirecting to signup:', authUrl);
    console.log('🏠 Hostname detected:', window.location.hostname);
    markOAuthInProgress();
    replaceLoginHistoryBeforeOAuth("/");
    window.location.replace(authUrl);
  };

  const logout = useCallback(async () => {
    const finishLocalLogout = () => {
      // Clear user-specific sessionStorage items
      const keysToRemove = [
        'companystats_selectedYear',
        'companystats_search',
        'companystats_category',
        'companystats_cluster',
        'companystats_dream_page',
        'companystats_open_dream_page',
        'companystats_placement_tier',
        'companystats_page',
        'fromCompanyCards'
      ];

      Object.keys(sessionStorage).forEach(key => {
        keysToRemove.forEach(baseKey => {
          if (key.startsWith(baseKey)) {
            sessionStorage.removeItem(key);
          }
        });
      });

      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('studentData')) {
          localStorage.removeItem(key);
        }
      });
      setStudentData(null);
      setUser(null);
      setIsAdmin(false);
      setIsSuperAdmin(false);
      clearLoginTimestamp();
      localStorage.removeItem(LAST_USER_KEY);
      localStorage.removeItem(LAST_USER_IS_ADMIN_KEY);
      clearAllResumeDraftCaches();
    };

    try {
      clearOAuthInProgress();
      // Mark before the network call so a refresh mid-logout cannot revive the JWT.
      markForceLoggedOut();
      await Promise.race([
        flushDauPresence(),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      await authAPI.logout();
      finishLocalLogout();
    } catch (error) {
      console.error('Logout failed:', error);
      markForceLoggedOut();
      finishLocalLogout();
    }
  }, []);

  const dismissSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice('');
  }, []);

  // Check session expiry and logout if needed
  const checkSessionExpiry = useCallback(async () => {
    if (user && isSessionExpired()) {
      console.log('Session expired after 7 hours. Logging out...');
      await logout();
      setSessionExpiredNotice(
        'Your session has expired after 7 hours for security reasons. Please sign in again.'
      );
    }
  }, [user, logout]);

  // Set up periodic session expiry check (every 5 minutes)
  useEffect(() => {
    if (!user) return;

    // Check immediately
    checkSessionExpiry();

    // Set up interval to check every 5 minutes
    const intervalId = setInterval(() => {
      checkSessionExpiry();
    }, 5 * 60 * 1000); // Check every 5 minutes

    // Check session when page becomes visible (user switches back to tab)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkSessionExpiry();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, checkSessionExpiry]);

  const refreshUser = async (options = {}) => {
    const force = options?.force === true;
    setLoading(true);
    try {
      if (force) {
        clearForceLoggedOut();
      } else if (isForceLoggedOut()) {
        await revokeServerSession();
        clearLocalAuthState();
        setLoading(false);
        return null;
      }

      // If offline, reuse last-known user rather than calling API
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const storedUser = localStorage.getItem(LAST_USER_KEY);
        if (storedUser) {
          try {
            const parsedUser = JSON.parse(storedUser);
            setUser(parsedUser);
            const storedIsAdmin = localStorage.getItem(LAST_USER_IS_ADMIN_KEY);
            const offlineIsAdmin = storedIsAdmin ? JSON.parse(storedIsAdmin) === true : false;
            setIsAdmin(offlineIsAdmin && false);
            setIsSuperAdmin(false);
          } catch {
            setUser(null);
            setIsAdmin(false);
            setIsSuperAdmin(false);
          }
        } else {
          setUser(null);
          setIsAdmin(false);
          setIsSuperAdmin(false);
        }
        setLoading(false);
        return null;
      }

      // Check if session has expired before refreshing
      if (!force && isSessionExpired() && localStorage.getItem(LOGIN_TIMESTAMP_KEY)) {
        console.log('Session expired. Logging out...');
        markForceLoggedOut();
        await revokeServerSession();
        clearLocalAuthState();
        setLoading(false);
        return null;
      }

      const response = await authAPI.getCurrentUser();
      if (response.data) {
        clearForceLoggedOut();
        setUser(response.data);
        // Store login timestamp only if it doesn't exist (fresh login)
        // This prevents resetting the timer on manual refreshes
        if (force || !localStorage.getItem(LOGIN_TIMESTAMP_KEY)) {
          storeLoginTimestamp();
        }
        // Check admin status
        try {
          const adminResponse = await authAPI.isAdmin();
          setIsAdmin(adminResponse.data?.isAdmin === true);
          setIsSuperAdmin(
            adminResponse.data?.isSuperAdmin === true ||
              adminResponse.data?.adminScope === "platform"
          );
        } catch {
          setIsAdmin(false);
          setIsSuperAdmin(false);
        }
        return response.data;
      } else {
        setUser(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        clearLoginTimestamp();
        return null;
      }
    } catch (error) {
      console.error('Failed to refresh user:', error);
      setUser(null);
      setIsAdmin(false);
      setIsSuperAdmin(false);
      clearLoginTimestamp();
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Wrapper for setStudentData that also updates localStorage (user-specific)
  const handleSetStudentData = useCallback((data) => {
    setStudentData(data);
    if (data && user) {
      const userId = user.userId || user._id;
      const studentDataKey = userId ? `studentData_${userId}` : 'studentData';
      const dataString = JSON.stringify(data);
      localStorage.setItem(studentDataKey, dataString);
      // Also store in generic key for backward compatibility
      localStorage.setItem('studentData', dataString);
    } else {
      // Clear both user-specific and generic keys
      if (user) {
        const userId = user.userId || user._id;
        const studentDataKey = userId ? `studentData_${userId}` : 'studentData';
        localStorage.removeItem(studentDataKey);
      }
      localStorage.removeItem('studentData');
    }
  }, [user]);

  const value = {
    user,
    isAdmin,
    isSuperAdmin,
    studentData,
    loading,
    login,
    signup,
    logout,
    checkUser,
    setUser,
    setStudentData: handleSetStudentData,
    refreshUser,
    _isProvider: true, // Mark that this is from a provider
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {sessionExpiredNotice ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 px-4">
          <div className="max-w-md w-full rounded-3xl border border-theme bg-theme-card p-7 shadow-2xl">
            <h2 className="text-xl font-bold text-theme-primary">Session expired</h2>
            <p className="mt-3 text-sm text-theme-secondary">{sessionExpiredNotice}</p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={dismissSessionExpiredNotice}
                className="rounded-xl bg-theme-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AuthContext.Provider>
  );
};