import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-surface-light px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/login" className="inline-block text-brand-800" aria-label="RMS – sign in">
          <Logo variant="lockup" className="h-10 w-auto" title="RMS" />
        </Link>
        <p className="mt-3 text-sm text-slate-600">Restaurant, hotel and café operations in one workspace.</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl bg-white px-6 py-8 shadow-card sm:px-10">{children}</div>
      </div>
    </div>
  );
}
