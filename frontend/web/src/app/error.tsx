'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-5 py-16">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E6C2BE] bg-red-bg text-oxblood">
          <TriangleAlert className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-[30px] leading-tight tracking-[-0.03em] text-ink">
          Something fell out of place
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          {error.message || 'The page hit an unexpected error. Nothing was lost.'}
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted/70">
            Trace {error.digest}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={reset}>
            Try again
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to the dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
