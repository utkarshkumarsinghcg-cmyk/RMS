'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  QrCode,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { api, buildQuery } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { money } from '@/lib/format';
import type { PublicTableMenu } from '@/lib/types';
import { Logo } from '@/components/ui/Logo';

const featureRows = [
  { icon: QrCode, label: 'No app to install' },
  { icon: UtensilsCrossed, label: 'Order at your own pace' },
  { icon: Smartphone, label: 'Works on any phone' },
] as const;

export function GuestLanding({ code, branchId }: { code: string; branchId?: string }) {
  const router = useRouter();
  const menu = useAsync<PublicTableMenu>(
    () => api.get(`/public/table/${encodeURIComponent(code)}${buildQuery({ branchId })}`),
    [code, branchId]
  );

  const restaurant = menu.data?.restaurant;
  const table = menu.data?.table;
  const branch = menu.data?.branch;
  const tableLabel = (table?.number || '').replace(/^T-?/i, '') || '··';
  const effectiveBranchId = branchId || branch?.id;

  const [codeInput, setCodeInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current || !table?.number) return;
    initialized.current = true;
    setCodeInput(table.number);
  }, [table?.number]);

  const [matchingVenues, setMatchingVenues] = useState<
    Array<{ businessName: string; branchId: string; branchName: string; tables: Array<{ id: string; number: string; floor: string }> }>
  >([]);

  useEffect(() => {
    if (!menu.error || menu.data) {
      setMatchingVenues([]);
      return;
    }
    api
      .get<Array<{ businessName: string; branchId: string; branchName: string; tables: Array<{ id: string; number: string; floor: string }> }>>(
        `/public/venues${buildQuery({ table: code })}`
      )
      .then((res) => {
        const list = Array.isArray(res) ? res : [];
        if (list.length > 0) {
          setMatchingVenues(list);
        } else {
          api
            .get<Array<{ businessName: string; branchId: string; branchName: string; tables: Array<{ id: string; number: string; floor: string }> }>>('/public/venues')
            .then((all) => setMatchingVenues(Array.isArray(all) ? all : []))
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [menu.error, menu.data, code]);

  const resolveTarget = (raw: string) => {
    const value = raw.trim();
    if (!value) return null;

    if (/^https?:\/\//i.test(value) || value.startsWith('/t/')) {
      try {
        const url = new URL(value, 'https://mise.local');
        const match = url.pathname.match(/\/t\/([^/]+)/);
        if (match?.[1]) {
          return {
            code: decodeURIComponent(match[1]),
            branchId: url.searchParams.get('branchId') || effectiveBranchId,
          };
        }
      } catch {
        return null;
      }
    }

    if (table?.number && value.toUpperCase() === table.number.toUpperCase()) {
      return { code, branchId: effectiveBranchId };
    }
    if (/^[A-Za-z0-9_-]{1,24}$/.test(value)) {
      return { code: value, branchId: effectiveBranchId };
    }
    return null;
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const target = resolveTarget(codeInput);
    if (!target) {
      setInputError('That code does not look right. Use the table code printed under the QR, or paste the full link.');
      return;
    }
    setInputError(null);
    router.push(
      `/t/${encodeURIComponent(target.code)}/menu${
        target.branchId ? `?branchId=${encodeURIComponent(target.branchId)}` : ''
      }`
    );
  };

  const currency = restaurant?.currency || 'INR';
  const fmt = (paise: number) => money(paise, currency, { showZeroDecimals: false });
  const previewItems = (menu.data?.items || []).slice(0, 2).map((item) => ({
    name: item.name,
    tag: item.isPopular ? 'Popular' : item.categoryName,
    price: item.priceInPaise,
  }));
  const rows =
    previewItems.length > 0
      ? previewItems
      : [
          { name: 'Burnt garlic noodles', tag: 'Popular', price: 34000 },
          { name: 'Tandoori paneer', tag: 'Chef', price: 42000 },
        ];
  const previewTotal = rows.reduce((sum, row) => sum + row.price, 0);

  return (
    <main className="min-h-[100svh] bg-paper text-ink">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-5xl flex-col px-5 pb-8 pt-5 sm:px-8 sm:pt-7">
        <header className="flex items-center justify-between gap-4">
          <Logo size={24} />
          <Link
            href="/"
            className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted transition-colors hover:text-ink"
          >
            Back to Mise
          </Link>
        </header>

        <div className="grid flex-1 gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-center lg:gap-16 lg:py-10">
          <section className="mx-auto w-full max-w-md lg:mx-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-[10px] font-medium text-ink-soft">
              <Sparkles className="h-3 w-3 text-saffron" />
              Guest menu &amp; table ordering
            </span>

            <h1 className="mt-5 font-display text-[clamp(38px,10.5vw,52px)] leading-[0.98] tracking-[-0.045em] text-ink">
              Your table,{' '}
              <span className="italic text-saffron">already set.</span>
            </h1>
            <p className="mt-3 max-w-sm text-[12.5px] leading-relaxed text-ink-soft/80">
              Scan the code on your table to browse the menu, order in a few taps, and call your server for
              water, cutlery, or the bill.
            </p>

            <form onSubmit={submit} className="mt-6">
              <label htmlFor="table-code" className="text-[10.5px] font-medium text-ink-soft">
                Table code or QR link
              </label>
              <input
                id="table-code"
                value={codeInput}
                onChange={(event) => {
                  setCodeInput(event.target.value);
                  setInputError(null);
                }}
                placeholder="T-02"
                autoComplete="off"
                spellCheck={false}
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-card px-3 font-mono text-[12px] text-ink placeholder:text-muted/70 focus:border-saffron focus:outline-none focus:ring-2 focus:ring-saffron/20"
              />
              <button
                type="submit"
                className="mt-2.5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-bottle text-[13px] font-semibold text-paper transition-colors hover:bg-cellar active:translate-y-px"
              >
                <ArrowRight className="h-4 w-4" />
                Open menu
              </button>
              <p className="mt-2 text-[10.5px] leading-relaxed text-oxblood/80" aria-live="polite">
                {inputError || 'Paste the link from the QR code or enter the table code printed under it.'}
              </p>
            </form>

            <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {featureRows.map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.label} className="flex items-center gap-1.5 text-[10px] text-muted">
                    <Icon className="h-3.5 w-3.5 text-ink-soft/70" />
                    {row.label}
                  </div>
                );
              })}
            </div>

            <p className="mt-5 font-mono text-[8px] uppercase tracking-[0.16em] text-muted/70">
              {menu.error && !menu.data
                ? 'Choose your restaurant below'
                : table?.number
                  ? `Table ${tableLabel} · ${branch?.name || 'your branch'}`
                  : 'Loading your table…'}
            </p>

            {menu.error && !menu.data && matchingVenues.length > 0 && (
              <div className="mt-3 space-y-2">
                {matchingVenues.map((v) => {
                  const t = v.tables.find((x) => x.number.toUpperCase() === code.toUpperCase()) || v.tables[0];
                  if (!t) return null;
                  return (
                    <a
                      key={v.branchId}
                      href={`/t/${t.id}/menu?branchId=${encodeURIComponent(v.branchId)}`}
                      className="flex items-center justify-between rounded-xl border border-line bg-card px-3.5 py-2.5 text-left transition-colors hover:border-bottle hover:bg-bottle hover:text-paper"
                    >
                      <span>
                        <span className="block text-[13px] font-semibold">{v.businessName}</span>
                        <span className="block text-[11px] opacity-75">
                          {v.branchName} · Table {t.number}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider">Open menu →</span>
                    </a>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="mx-auto w-full max-w-[330px] lg:mx-0" aria-hidden="true">
            <div className="rounded-[26px] border border-line bg-card p-1.5 shadow-lift">
              <div className="overflow-hidden rounded-[21px] border border-line/70">
                <div className="relative bg-bottle px-5 pb-12 pt-5 text-paper">
                  <div className="absolute inset-0 bg-dot-grid opacity-30" />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-paper/55">
                      Table {tableLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-paper/20 px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em] text-paper/65">
                      <span className="h-1 w-1 rounded-full bg-sage" /> Open
                    </span>
                  </div>
                  <div className="relative mt-7 font-display text-[30px] leading-[0.98] tracking-[-0.03em]">
                    Good evening.
                    <br />
                    <span className="italic text-saffron">What sounds good?</span>
                  </div>
                  <div className="relative mt-3 font-mono text-[8px] uppercase tracking-[0.12em] text-paper/45">
                    {restaurant?.name || 'Mise'} · {branch?.name || 'Your table'}
                  </div>
                </div>
                <div className="-mt-6 rounded-t-[18px] bg-card px-4 pb-3 pt-4">
                  {rows.map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between gap-3 border-b border-line/70 py-2.5 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[11.5px] font-medium text-ink">{row.name}</div>
                        <div className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-muted">
                          {row.tag}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10.5px] text-ink-soft">{fmt(row.price)}</span>
                    </div>
                  ))}
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-bottle px-3 py-2 text-paper">
                    <span className="text-[9.5px]">
                      {rows.length} items · {fmt(previewTotal)}
                    </span>
                    <span className="rounded bg-saffron px-2 py-1 font-mono text-[7px] uppercase tracking-[0.12em] text-[#20180a]">
                      View cart
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-line pt-3 font-mono text-[7.5px] uppercase tracking-[0.18em] text-muted/60">
          <span>Mise · in place</span>
          <span>{branch?.code || ''}</span>
        </footer>
      </div>
    </main>
  );
}
