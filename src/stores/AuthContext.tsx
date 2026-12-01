import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  adminApi,
  authApi,
  clearSessionTokens,
  hasSessionToken,
  onSessionExpired,
  setSessionTokens,
  type AuthStatusResponse,
} from '../services/api.ts';
import type { UserProfile } from '../types/index.ts';

interface AuthContextValue {
  profile: UserProfile | null;
  authStatus: AuthStatusResponse | null;
  loading: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<void>;
  setupAdmin: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const status = await authApi.getStatus();
      setAuthStatus(status);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach authentication service');
    }
  }, []);

  const loadProfile = useCallback(async () => {
    if (!hasSessionToken()) {
      setProfile(null);
      return;
    }
    try {
      const me = await adminApi.getMe();
      setProfile(me);
      setAuthError(null);
    } catch {
      clearSessionTokens();
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await loadStatus();
      if (active) setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadStatus]);

  useEffect(() => onSessionExpired(() => {
    setProfile(null);
    setAuthError('Your session expired. Sign in again.');
  }), []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const session = await authApi.login({ email, password });
      setSessionTokens(session.accessToken, session.refreshToken);
      setProfile(session.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid email ID or password');
      throw err;
    }
  }, []);

  const setupAdmin = useCallback(async (email: string, password: string, displayName: string) => {
    setAuthError(null);
    try {
      const session = await authApi.setup({ email, password, displayName });
      setSessionTokens(session.accessToken, session.refreshToken);
      setProfile(session.user);
      setAuthStatus({ initialized: true, envConfigured: false });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Account setup failed');
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (hasSessionToken()) {
        await adminApi.logoutLog().catch(() => {});
      }
    } finally {
      clearSessionTokens();
      setProfile(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        authStatus,
        loading,
        authError,
        login,
        setupAdmin,
        logout,
        refreshProfile: loadProfile,
        clearError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
