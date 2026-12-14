import React from 'react';
import Link from 'next/link';
import { ArrowLeft, CircleCheck } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

const notes = [
  'The floor knows before the guest asks.',
  'The pass calls the next course.',
  'The front desk sees the whole stay.',
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[1.02fr_1fr]">
      <aside className="rail-texture relative hidden min-h-screen flex-col overflow-hidden p-10 text-paper lg:flex xl:p-14">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-dot-grid opacity-30" />
        <div aria-hidden className="pointer-events-none absolute -left-24 top-1/3 h-80 w-80 rounded-full border border-paper/10" />
        <div aria-hidden className="pointer-events-none absolute -right-20 bottom-10 h-64 w-64 rounded-full border border-paper/10" />

        <div className="relative">
          <Link href="/" aria-label="Mise home" className="inline-flex">
            <Logo size={30} tone="paper" />
          </Link>
        </div>

        <div className="relative mt-auto max-w-[30rem]">
          <p className="text-[11px] tracking-[0.14em] text-paper/40">MISE EN PLACE</p>
          <h1 className="mt-4 font-display text-[42px] leading-[1.02] tracking-[-0.035em] text-paper xl:text-[52px]">
            A calmer service
            <br />
            starts before the
            <br />
            <em className="font-light italic text-[#E9C98B]">doors open.</em>
          </h1>

          <div className="mt-9 space-y-2.5">
            {notes.map((note, i) => (
              <div
                key={note}
                className="flex items-center gap-3 rounded-lg border border-paper/10 bg-cellar/50 px-3.5 py-2.5"
              >
                <span className="font-mono text-[10px] text-paper/35">0{i + 1}</span>
                <span className="text-[12.5px] text-paper/70">{note}</span>
                <CircleCheck className="ml-auto h-3.5 w-3.5 text-saffron/80" />
              </div>
            ))}
          </div>

          <div className="mt-10 flex items-center gap-3 border-t border-paper/10 pt-5 text-[10.5px] text-paper/40">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sage" /> Paise-precise
            </span>
            <span className="h-3 w-px bg-paper/15" />
            <span>Tenant-isolated</span>
            <span className="h-3 w-px bg-paper/15" />
            <span>Print-ready</span>
          </div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="lg:hidden" aria-label="Mise home">
            <Logo size={26} />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to the front
          </Link>
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pb-16 pt-4 sm:px-8 sm:pt-10">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
        <div className="px-5 pb-6 text-center text-[10.5px] text-muted sm:px-8">
          © 2026 Mise · Built for the floor
        </div>
      </main>
    </div>
  );
}
