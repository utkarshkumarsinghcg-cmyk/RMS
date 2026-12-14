'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError, setDefaultCurrency } from '@/lib/api';
import { formatPaise } from '@rms/constants';
import type { BusinessBranding, BusinessFeatures, BusinessKitchenStation } from '@rms/types';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
}

export interface SessionScope {
  userId: string;
  businessId: string;
  branchIds: string[];
  activeBranchId: string;
  role: string;
  permissions: string[];
}

export interface SessionBranch {
  id: string;
  name: string;
  code: string;
  address?: string;
}

export interface SessionBusiness {
  id: string;
  name: string;
  usageType?: string;
  currency?: string;
  timezone?: string;
  taxSettings?: {
    taxRatePercent?: number;
    serviceChargePercent?: number;
    gstin?: string;
  };
  modules?: {
    restaurant: boolean;
    hotel: boolean;
    cafe: boolean;
  };
  branding?: BusinessBranding;
  features?: BusinessFeatures;
  kitchenStations?: BusinessKitchenStation[];
}

interface AuthContextValue {
  user: SessionUser | null;
  scope: SessionScope | null;
  business: SessionBusiness | null;
  branches: SessionBranch[];
  activeBranch: SessionBranch | null;
  isLoading: boolean;
  error: string | null;
  refreshSession: () => Promise<void>;
  switchBranch: (branchId: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (permission?: string) => boolean;
  formatMoney: (paise: number, options?: { showZeroDecimals?: boolean }) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [scope, setScope] = useState<SessionScope | null>(null);
  const [business, setBusiness] = useState<SessionBusiness | null>(null);
  const [branches, setBranches] = useState<SessionBranch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{
        user: SessionUser;
        scope: SessionScope;
        business: SessionBusiness | null;
        branches: SessionBranch[];
      }>('/auth/me');
      setUser(data.user);
      setScope(data.scope);
      setBusiness(data.business);
      setDefaultCurrency(data.business?.currency);
      setBranches(data.branches || []);
    } catch (err: any) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUser(null);
        setScope(null);
        setBusiness(null);
        setBranches([]);
      } else {
        setError(err?.message || 'Unable to verify session');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setScope(null);
      router.replace('/login');
    };
    window.addEventListener('rms:auth-expired', onExpired);
    return () => window.removeEventListener('rms:auth-expired', onExpired);
  }, [router]);

  const switchBranch = useCallback(
    async (branchId: string) => {
      const res = await apiFetch<{
        activeBranch: SessionBranch;
      }>('/branches/switch', {
        method: 'POST',
        body: JSON.stringify({ branchId }),
      });
      await refreshSession();
      if (res?.activeBranch?.id) {
        router.refresh();
      }
    },
    [refreshSession, router]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Clear client state even if request fails
    } finally {
      setUser(null);
      setScope(null);
      setBusiness(null);
      setBranches([]);
      router.replace('/login');
    }
  }, [router]);

  const hasPermission = useCallback(
    (permission?: string) => {
      if (!permission) return true;
      if (!scope) return false;
      return scope.permissions.includes(permission);
    },
    [scope]
  );

  const formatMoney = useCallback(
    (paise: number, options?: { showZeroDecimals?: boolean }) =>
      formatPaise(paise, { ...options, currency: business?.currency || 'INR' }),
    [business?.currency]
  );

  const activeBranch =
    branches.find((b) => b.id === scope?.activeBranchId) || branches[0] || null;

  return (
    <AuthContext.Provider
      value={{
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
        formatMoney,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
