/**
 * AuthProvider — global auth state for the CRM SPA.
 *
 * Stores access + refresh tokens in localStorage.
 * Silently refreshes access tokens 2 minutes before expiry.
 * Exposes useAuth() hook for all components.
 *
 * Token storage note: localStorage is used here because this app has no
 * sensitive httpOnly cookie support on the API side yet.  When Ory Kratos
 * is plugged in, swap to Kratos session cookies + CSRF protection.
 */

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  systemRole: string;
  status: string;
  avatar?: string | null;
  phone?: string | null;
  lastLoginAt?: string | null;
}

export interface AgencyMembership {
  agencyId: number;
  role: string;
  permissions: Record<string, boolean>;
}

export interface AccountMembership {
  accountId: number;
  role: string;
  permissions: Record<string, boolean>;
}

interface AuthState {
  user: AuthUser | null;
  agencies: AgencyMembership[];
  accounts: AccountMembership[];
  isLoading: boolean;
  isAuthenticated: boolean;
  requiresPasswordChange: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<{
    requiresPasswordChange: boolean;
    user: AuthUser;
    agencies: AgencyMembership[];
    accounts: AccountMembership[];
  }>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  clearPasswordChangeFlag: () => void;
  /** Re-fetch /auth/me and update auth state (e.g. after profile update). */
  refreshUser: () => Promise<void>;
  /** Check if the current user has a permission in the given context. */
  hasPermission: (
    permission: string,
    ctx?: { agencyId?: number; accountId?: number },
  ) => boolean;
  /** Check role within a specific agency. */
  hasAgencyRole: (agencyId: number, roles: string[]) => boolean;
  /** Check role within a specific account. */
  hasAccountRole: (accountId: number, roles: string[]) => boolean;
  /** True if user is a system superadmin. */
  isSuperAdmin: boolean;
  getAccessToken: () => string | null;
}

// ── Storage keys ──────────────────────────────────────────────────────────────
const ACCESS_KEY = "iq_access_token";
const REFRESH_KEY = "iq_refresh_token";
const BASE_URL = "";

// ── Context ───────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

// ── JWT decode (without verification — server already verified) ───────────────
function decodeJwtExp(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof decoded.exp === "number" ? decoded.exp : null;
  } catch {
    return null;
  }
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    agencies: [],
    accounts: [],
    isLoading: true,
    isAuthenticated: false,
    requiresPasswordChange: false,
  });

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Token helpers ──────────────────────────────────────────────────────────
  const getAccessToken = useCallback((): string | null => {
    return localStorage.getItem(ACCESS_KEY);
  }, []);

  const storeTokens = useCallback((access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  }, []);

  const clearTokens = useCallback(() => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
  }, []);

  // ── Auto-refresh setup ─────────────────────────────────────────────────────
  const scheduleRefresh = useCallback((accessToken: string) => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const exp = decodeJwtExp(accessToken);
    if (!exp) return;
    // Refresh 2 minutes before expiry
    const msUntilRefresh = exp * 1000 - Date.now() - 2 * 60 * 1000;
    if (msUntilRefresh <= 0) {
      // Token already near-expired: refresh immediately
      performTokenRefresh();
      return;
    }
    refreshTimerRef.current = setTimeout(() => performTokenRefresh(), msUntilRefresh);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const performTokenRefresh = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (!refreshToken) {
      clearTokens();
      setState((s) => ({ ...s, user: null, isAuthenticated: false }));
      return;
    }
    try {
      const resp = await fetch(`${BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!resp.ok) throw new Error("Refresh failed");
      const data = await resp.json() as { accessToken: string; refreshToken: string };
      storeTokens(data.accessToken, data.refreshToken);
      scheduleRefresh(data.accessToken);
    } catch {
      clearTokens();
      setState({ user: null, agencies: [], accounts: [], isLoading: false, isAuthenticated: false, requiresPasswordChange: false });
    }
  }, [clearTokens, scheduleRefresh, storeTokens]);

  // ── Fetch /auth/me ─────────────────────────────────────────────────────────
  const fetchMe = useCallback(async (accessToken: string) => {
    const resp = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok) throw new Error("Unauthorized");
    return resp.json() as Promise<{
      user: AuthUser;
      agencies: AgencyMembership[];
      accounts: AccountMembership[];
    }>;
  }, []);

  // ── Bootstrap on mount ─────────────────────────────────────────────────────
  useEffect(() => {
    const accessToken = localStorage.getItem(ACCESS_KEY);
    if (!accessToken) {
      setState((s) => ({ ...s, isLoading: false }));
      return;
    }
    fetchMe(accessToken)
      .then(({ user, agencies, accounts }) => {
        setState({ user, agencies, accounts, isLoading: false, isAuthenticated: true, requiresPasswordChange: false });
        scheduleRefresh(accessToken);
      })
      .catch(() => {
        // Access token may have expired — try refresh
        performTokenRefresh().then(() => {
          const newToken = localStorage.getItem(ACCESS_KEY);
          if (!newToken) {
            setState((s) => ({ ...s, isLoading: false }));
            return;
          }
          return fetchMe(newToken).then(({ user, agencies, accounts }) => {
            setState({ user, agencies, accounts, isLoading: false, isAuthenticated: true, requiresPasswordChange: false });
          });
        }).catch(() => {
          clearTokens();
          setState({ user: null, agencies: [], accounts: [], isLoading: false, isAuthenticated: false, requiresPasswordChange: false });
        });
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Login ──────────────────────────────────────────────────────────────────
  const login = useCallback(async (email: string, password: string): Promise<{ requiresPasswordChange: boolean; user: AuthUser; agencies: AgencyMembership[]; accounts: AccountMembership[] }> => {
    const resp = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ error: "Login failed" })) as { error: string };
      throw new Error(err.error ?? "Login failed");
    }
    const data = await resp.json() as {
      accessToken: string;
      refreshToken: string;
      requiresPasswordChange: boolean;
      user: AuthUser;
    };
    storeTokens(data.accessToken, data.refreshToken);
    scheduleRefresh(data.accessToken);

    const { user, agencies, accounts } = await fetchMe(data.accessToken);
    setState({ user, agencies, accounts, isLoading: false, isAuthenticated: true, requiresPasswordChange: !!data.requiresPasswordChange });
    return { requiresPasswordChange: !!data.requiresPasswordChange, user, agencies, accounts };
  }, [fetchMe, scheduleRefresh, storeTokens]);

  const clearPasswordChangeFlag = useCallback(() => {
    setState((s) => ({ ...s, requiresPasswordChange: false }));
  }, []);

  const refreshUser = useCallback(async () => {
    const accessToken = getAccessToken();
    if (!accessToken) return;
    try {
      const { user, agencies, accounts } = await fetchMe(accessToken);
      setState((s) => ({ ...s, user, agencies, accounts }));
    } catch {
      // silently ignore — if it fails the user state stays as-is
    }
  }, [fetchMe, getAccessToken]);

  // ── Logout ─────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    const accessToken = getAccessToken();
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (accessToken) {
      await fetch(`${BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refreshToken: refreshToken ?? "" }),
      }).catch(() => {});
    }
    clearTokens();
    setState({ user: null, agencies: [], accounts: [], isLoading: false, isAuthenticated: false, requiresPasswordChange: false });
  }, [clearTokens, getAccessToken]);

  const logoutAll = useCallback(async () => {
    const accessToken = getAccessToken();
    if (accessToken) {
      await fetch(`${BASE_URL}/api/auth/logout-all`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {});
    }
    clearTokens();
    setState({ user: null, agencies: [], accounts: [], isLoading: false, isAuthenticated: false, requiresPasswordChange: false });
  }, [clearTokens, getAccessToken]);

  // ── Permission helpers ─────────────────────────────────────────────────────
  const isSuperAdmin = state.user?.systemRole === "superadmin";


  const hasPermission = useCallback(
    (permission: string, ctx?: { agencyId?: number; accountId?: number }): boolean => {
      if (!state.user) return false;
      if (state.user.systemRole === "superadmin") return true;

      if (ctx?.accountId !== undefined) {
        const membership = state.accounts.find((a) => a.accountId === ctx.accountId);
        if (!membership) return false;
        // Check explicit override first
        if (permission in membership.permissions) return !!membership.permissions[permission];
        // Fall through to role check (simplified — full resolution is server-side)
        return true; // Role grants checked server-side
      }

      if (ctx?.agencyId !== undefined) {
        const membership = state.agencies.find((a) => a.agencyId === ctx.agencyId);
        if (!membership) return false;
        if (permission in membership.permissions) return !!membership.permissions[permission];
        return true;
      }

      return false;
    },
    [state.user, state.accounts, state.agencies],
  );

  const hasAgencyRole = useCallback(
    (agencyId: number, roles: string[]): boolean => {
      if (!state.user) return false;
      if (state.user.systemRole === "superadmin") return true;
      const m = state.agencies.find((a) => a.agencyId === agencyId);
      return !!m && roles.includes(m.role);
    },
    [state.user, state.agencies],
  );

  const hasAccountRole = useCallback(
    (accountId: number, roles: string[]): boolean => {
      if (!state.user) return false;
      if (state.user.systemRole === "superadmin") return true;
      const m = state.accounts.find((a) => a.accountId === accountId);
      return !!m && roles.includes(m.role);
    },
    [state.user, state.accounts],
  );

  const value: AuthContextValue = {
    ...state,
    login,
    logout,
    logoutAll,
    clearPasswordChangeFlag,
    refreshUser,
    hasPermission,
    hasAgencyRole,
    hasAccountRole,
    isSuperAdmin,
    getAccessToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
