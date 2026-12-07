'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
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
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-brand-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Verifying authenticated session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-light flex">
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

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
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
