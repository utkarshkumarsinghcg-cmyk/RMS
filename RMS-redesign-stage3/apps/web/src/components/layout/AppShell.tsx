'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Logo } from '@/components/brand/Logo';
import { TopBar } from './TopBar';
import { ManagerAICopilot } from '@/components/ai/ManagerAICopilot';
import { useAuth } from '@/context/AuthContext';

export interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user, scope, business, activeBranch, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${nextParam}`);
    }
  }, [isLoading, user, pathname, router]);

  if (isLoading || !user || !scope) {
    return (
      <div className="min-h-screen bg-surface-light flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4 text-center" role="status">
          <Logo variant="icon" className="h-10 w-10 animate-pulse text-brand-800" title="" />
          <p className="text-sm font-medium text-slate-600">Checking your session…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-light flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-brand-800 focus:shadow-pop"
      >
        Skip to content
      </a>
      {/* Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        userPermissions={scope.permissions}
        enabledModules={business?.modules || { restaurant: true, hotel: false, cafe: false }}
        enabledFeatures={business?.features}
        branding={business?.branding}
        businessName={business?.name}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <TopBar onToggleSidebar={() => setIsSidebarOpen(true)} />

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 p-4 focus:outline-none sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Manager-Only Operations Copilot */}
      <ManagerAICopilot
        userRole={scope.role}
        branchName={activeBranch?.name || 'Active Branch'}
      />
    </div>
  );
}
