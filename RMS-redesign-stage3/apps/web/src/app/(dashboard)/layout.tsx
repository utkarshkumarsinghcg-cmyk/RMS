import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { QueryProvider } from '@/lib/query';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <QueryProvider>
        <AuthProvider>
        <AppShell>{children}</AppShell>
      </AuthProvider>
      </QueryProvider>
    </ToastProvider>
  );
}
