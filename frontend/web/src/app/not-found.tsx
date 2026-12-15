import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

export default function NotFound() {
  return (
    <main className="flex min-h-[80vh] flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto w-fit rounded-2xl border border-line bg-card p-6 shadow-lift">
          <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line bg-bone text-ink-soft">
            <Compass className="h-6 w-6" />
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-saffron px-1 font-mono text-[9px] text-[#20180a]">
              404
            </span>
          </div>
          <h1 className="mt-4 font-display text-[30px] leading-tight tracking-[-0.03em] text-ink">
            Off the floor plan
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            That page is not on the menu. Check the address, or head back to somewhere useful.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-bottle px-4 text-[13px] font-medium text-paper transition-colors hover:bg-cellar"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-lg border border-line bg-card px-4 text-[13px] font-medium text-ink transition-colors hover:border-ink"
            >
              The Mise home page
            </Link>
          </div>
        </div>
        <div className="mt-8 flex justify-center opacity-60">
          <Logo />
        </div>
      </div>
    </main>
  );
}
