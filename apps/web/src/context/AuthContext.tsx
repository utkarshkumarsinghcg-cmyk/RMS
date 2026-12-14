'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError, errorMessage } from '@/lib/api';
import { money } from '@/lib/format';
import type { Business, SessionBranch, SessionResponse, SessionScope, SessionUser } from '@/lib/types';

interface AuthContextValue {
  user: SessionUser | null;
  scope: SessionScope | null;
  business: Business | null;
  branches: SessionBranch[];
  activeBranch: SessionBranch | null;
  isLoading: boolean;
  error: string | null;
  refreshSession: () => Promise<void>;
  switchBranch: (branchId: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (permission?: string) => boolean;
  feature: (key: keyof NonNullable<Business['features']>) => boolean;
  formatMoney: (paise: number, options?: { showZeroDecimals?: boolean }) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [scope, setScope] = useState<SessionScope | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [branches, setBranches] = useState<SessionBranch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clear = useCallback(() => {
    setUser(null);
    setScope(null);
    setBusiness(null);
    setBranches([]);
  }, []);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<SessionResponse>('/auth/me');
      setUser(data.user);
      setScope(data.scope);
      setBusiness(data.business);
      setBranches(data.branches || []);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        clear();
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setIsLoading(false);
    }
  }, [clear]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const onExpired = () => {
      clear();
      router.replace('/login');
    };
    window.addEventListener('mise:auth-expired', onExpired);
    return () => window.removeEventListener('mise:auth-expired', onExpired);
  }, [clear, router]);

  const switchBranch = useCallback(
    async (branchId: string) => {
      if (branchId === scope?.activeBranchId) return;
      await apiFetch('/auth/switch-branch', {
        method: 'POST',
        body: JSON.stringify({ branchId }),
      });
      await refreshSession();
      router.refresh();
    },
    [refreshSession, router, scope?.activeBranchId]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // still clear local state
    } finally {
      clear();
      router.replace('/login');
    }
  }, [clear, router]);

  const hasPermission = useCallback(
    (permission?: string) => {
      if (!permission) return true;
      if (!scope) return false;
      return scope.permissions.includes(permission);
    },
    [scope]
  );

  const feature = useCallback(
    (key: keyof NonNullable<Business['features']>) => {
      return business?.features?.[key] !== false;
    },
    [business]
  );

  const formatMoney = useCallback(
    (paise: number, options?: { showZeroDecimals?: boolean }) =>
      money(paise, business?.currency || 'INR', options),
    [business?.currency]
  );

  const activeBranch = branches.find((b) => b.id === scope?.activeBranchId) || branches[0] || null;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      scope,
      business,
      branches,
      activeBranch,
      isLoading,
      error,
      refreshSession,
      switchBranch,
      logout,
      hasPermission,
      feature,
      formatMoney,
    }),
    [
      user,
      scope,
      business,
      branches,
      activeBranch,
      isLoading,
      error,
      refreshSession,
      switchBranch,
      logout,
      hasPermission,
      feature,
      formatMoney,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
