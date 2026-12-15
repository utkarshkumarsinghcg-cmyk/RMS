'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, QrCode, ScanLine, Sparkles, UtensilsCrossed } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

interface PublicVenue {
  businessId: string;
  businessName: string;
  branchId: string;
  branchName: string;
  tables: Array<{ id: string; number: string; floor: string }>;
}

function parseCode(raw: string): { code: string; branchId?: string } | null {
  const value = raw.trim();
  if (!value) return null;

  if (/^https?:\/\//i.test(value) || value.startsWith('/t/')) {
    try {
      const url = new URL(value, 'https://mise.local');
      const match = url.pathname.match(/\/t\/([^/]+)/);
      if (match?.[1]) {
        return { code: decodeURIComponent(match[1]), branchId: url.searchParams.get('branchId') || undefined };
      }
    } catch {
      return null;
    }
  }

  if (/^[a-f0-9]{24}$/i.test(value)) return { code: value };
  if (/^[A-Za-z0-9_-]{1,20}$/.test(value)) return { code: value };
  return null;
}

export default function CustomerEntryPage() {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [venues, setVenues] = useState<PublicVenue[]>([]);

  useEffect(() => {
    api
      .get<PublicVenue[]>('/public/venues')
      .then((list) => setVenues(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const go = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseCode(value);
    if (!parsed) {
      setError('Paste the link from the QR code or enter a table code like T-02.');
      return;
    }
    setError(null);
    const query = parsed.branchId ? `?branchId=${encodeURIComponent(parsed.branchId)}` : '';
    router.push(`/t/${encodeURIComponent(parsed.code)}${query}`);
  };

  return (
    <main className="min-h-screen bg-paper">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <Logo />
        <Link href="/" className="text-[12px] text-muted underline-offset-4 transition-colors hover:text-ink hover:underline">
          Back to Mise
        </Link>
      </header>

      <section className="mx-auto grid w-full max-w-5xl items-center gap-8 px-5 pb-16 pt-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:pt-16">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[11px] text-muted">
            <Sparkles className="h-3 w-3 text-saffron" /> Guest menu &amp; table ordering
          </div>
          <h1 className="mt-5 max-w-xl font-display text-[40px] leading-[0.98] tracking-[-0.035em] text-ink sm:text-[52px]">
            Your table, <span className="italic text-saffron">already set.</span>
          </h1>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ink-soft">
            Scan the code on your table to browse the menu, order in a few taps, and call your server for water, cutlery,
            or the bill.
          </p>

          <form onSubmit={go} className="mt-7 max-w-md">
            <label htmlFor="table-code" className="label">
              Table code or QR link
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <Input
                id="table-code"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setError(null);
                }}
                placeholder="Paste the link, e.g. /t/65f…?branchId=…"
                className="font-mono text-[12px]"
                autoComplete="off"
              />
              <Button type="submit" icon={<ArrowRight className="h-4 w-4" />}>
                Open menu
              </Button>
            </div>
            {error ? (
              <p className="mt-2 text-[12px] text-oxblood">{error}</p>
            ) : (
              <p className="mt-2 text-[11.5px] text-muted">
                Enter a table code (e.g. T-02) or paste the QR link.
              </p>
            )}
          </form>

          {venues.length > 0 && (
            <div className="mt-6 max-w-md space-y-2 rounded-xl border border-line bg-card p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Or open a restaurant menu directly
              </p>
              <div className="flex flex-wrap gap-1.5">
                {venues.map((v) => {
                  const preferred = v.tables.find((t) => t.number === 'T-02') || v.tables[0];
                  if (!preferred) return null;
                  return (
                    <Link
                      key={v.branchId}
                      href={`/t/${preferred.id}?branchId=${encodeURIComponent(v.branchId)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-bottle hover:bg-bottle hover:text-paper"
                    >
                      <span>{v.businessName}</span>
                      <span className="font-mono text-[10px] opacity-70">{preferred.number}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="h-3.5 w-3.5" /> No app to install
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UtensilsCrossed className="h-3.5 w-3.5" /> Order at your own pace
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ScanLine className="h-3.5 w-3.5" /> Works on any phone
            </span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[320px]">
          <div className="absolute -inset-3 rounded-[28px] border border-line/60 bg-bone/40" aria-hidden />
          <div className="relative overflow-hidden rounded-[24px] border border-line bg-card shadow-lift">
            <div className="relative bg-bottle px-5 pb-8 pt-6 text-paper">
              <div className="absolute inset-0 bg-dot-grid opacity-40" aria-hidden />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-paper/60">Table 07</span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-sage/30 bg-sage/15 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-[#BFD3B2]">
                    <span className="h-1 w-1 rounded-full bg-sage" /> open
                  </span>
                </div>
                <div className="mt-5 font-display text-[30px] leading-[1.02] tracking-[-0.03em]">
                  Good evening.
                  <br />
                  <span className="italic text-saffron">What sounds good?</span>
                </div>
                <div className="mt-3 text-[10.5px] text-paper/60">Saffron &amp; Sage · Indiranagar</div>
              </div>
            </div>
            <div className="relative -mt-4 rounded-t-[20px] bg-card px-4 pb-4 pt-4">
              {[
                { name: 'Burnt garlic noodles', price: '₹340', tag: 'Popular' },
                { name: 'Tandoori paneer', price: '₹420', tag: 'Chef' },
                { name: 'Saffron kulfi', price: '₹180', tag: 'Sweet' },
              ].map((dish) => (
                <div key={dish.name} className="flex items-center justify-between gap-3 border-b border-line/70 py-2.5 last:border-0">
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-medium text-ink">{dish.name}</div>
                    <div className="font-mono text-[9px] uppercase tracking-wider text-muted">{dish.tag}</div>
                  </div>
                  <span className="font-mono text-[11px] text-ink-soft">{dish.price}</span>
                </div>
              ))}
              <div className="mt-3 flex items-center justify-between rounded-lg bg-bottle px-3 py-2.5 text-paper">
                <span className="text-[11px]">2 items · ₹760</span>
                <span className="rounded bg-saffron px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[#20180a]">
                  View cart
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-line px-5 py-6">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 text-[11px] text-muted">
          <span>Powered by Mise · Every table, ticket, and room in place.</span>
          <span className="font-mono text-[10px]">Guest view · no sign-in needed</span>
        </div>
      </footer>
    </main>
  );
}
