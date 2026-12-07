import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { User, AuthScope } from '@rms/types';
import { MobileApi, MobileMeResponse, getDefaultApiBaseUrl, registerAuthFailureHandler } from '../lib/api';
import { Storage } from '../lib/storage';
import { formatPaise } from '@rms/constants';

export interface MobileBranch {
  id: string;
  name: string;
  code: string;
  address: string;
}

interface AuthContextType {
  user: User | null;
  scope: AuthScope | null;
  business: MobileMeResponse['business'];
  branches: MobileBranch[];
  activeBranch: MobileBranch | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  apiUrl: string;
  error: string | null;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  selectBranch: (branchId: string) => Promise<void>;
  setCustomApiUrl: (url: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  clearError: () => void;
  formatMoney: (paise: number, options?: { showZeroDecimals?: boolean }) => string;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [scope, setScope] = useState<AuthScope | null>(null);
  const [business, setBusiness] = useState<MobileMeResponse['business']>(null);
  const [branches, setBranches] = useState<MobileBranch[]>([]);
  const [activeBranch, setActiveBranch] = useState<MobileBranch | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [apiUrl, setApiUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const resolveBranch = useCallback((branchList: MobileBranch[], branchId?: string | null): MobileBranch | null => {
    if (!branchList.length) return null;
    if (branchId) {
      const match = branchList.find((b) => b.id === branchId);
      if (match) return match;
    }
    return branchList[0] || null;
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const token = await Storage.getAccessToken();
      if (!token) {
        setUser(null);
        setScope(null);
        setBusiness(null);
        setBranches([]);
        setActiveBranch(null);
        return;
      }

      const meData = await MobileApi.getMe();
      setUser(meData.user);
      setScope(meData.scope);
      setBusiness(meData.business);
      setBranches(meData.branches || []);

      const savedBranchId = await Storage.getActiveBranchId();
      const currentActive = resolveBranch(meData.branches, savedBranchId || meData.scope.activeBranchId);
      setActiveBranch(currentActive);
      if (currentActive) {
        await Storage.setActiveBranchId(currentActive.id);
      }
    } catch {
      await Storage.clearAuth();
      setUser(null);
      setScope(null);
      setBusiness(null);
      setBranches([]);
      setActiveBranch(null);
    }
  }, [resolveBranch]);

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      try {
        const url = await getDefaultApiBaseUrl();
        setApiUrl(url);

        registerAuthFailureHandler(() => {
          setUser(null);
          setScope(null);
          setBusiness(null);
          setBranches([]);
          setActiveBranch(null);
        });

        await refreshSession();
      } finally {
        setIsLoading(false);
      }
    }

    init();
  }, [refreshSession]);

  const login = useCallback(async (credentials: { email: string; password: string }) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await MobileApi.login(credentials);
      setUser(res.user);
      setScope(res.scope);

      // Fetch full branch details and business profile
      const meData = await MobileApi.getMe();
      setBusiness(meData.business);
      setBranches(meData.branches || []);

      const savedBranchId = await Storage.getActiveBranchId();
      const currentActive = resolveBranch(meData.branches, savedBranchId || res.scope.activeBranchId);
      setActiveBranch(currentActive);
      if (currentActive) {
        await Storage.setActiveBranchId(currentActive.id);
      }
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please check credentials.');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [resolveBranch]);

  const selectBranch = useCallback(async (branchId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await MobileApi.switchBranch(branchId);
      const match = branches.find((b) => b.id === res.activeBranchId);
      if (match) {
        setActiveBranch(match);
      } else if (res.branch) {
        setActiveBranch(res.branch);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to switch branch');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [branches]);

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await MobileApi.logout();
    } catch {
      // Ignore network errors on sign out
    } finally {
      await Storage.clearAuth();
      setUser(null);
      setScope(null);
      setBusiness(null);
      setBranches([]);
      setActiveBranch(null);
      setIsLoading(false);
    }
  }, []);

  const setCustomApiUrl = useCallback(async (url: string) => {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    await Storage.setApiUrl(cleanUrl);
    setApiUrl(cleanUrl);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const formatMoney = useCallback(
    (paise: number, options?: { showZeroDecimals?: boolean }) =>
      formatPaise(paise, { ...options, currency: business?.currency || 'INR' }),
    [business?.currency]
  );

  const value = useMemo(
    () => ({
      user,
      scope,
      business,
      branches,
      activeBranch,
      isAuthenticated: !!user,
      isLoading,
      apiUrl,
      error,
      login,
      logout,
      selectBranch,
      setCustomApiUrl,
      refreshSession,
      clearError,
      formatMoney,
    }),
    [
      user,
      scope,
      business,
      branches,
      activeBranch,
      isLoading,
      apiUrl,
      error,
      login,
      logout,
      selectBranch,
      setCustomApiUrl,
      refreshSession,
      clearError,
      formatMoney,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
