'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useAsync, useMounted } from '@/lib/hooks';
import type { ApiTable } from '@/lib/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type CardSize = 'compact' | 'standard';

const qrSrc = (data: string, size: number) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;

const natural = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

function displayNumber(number: string) {
  const stripped = number.replace(/^T-?/i, '');
  return stripped || number;
}

export default function QrPage() {
  const { hasPermission, business, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();
  const mounted = useMounted();

  const canView = hasPermission(Permissions.TABLE_VIEW);
  const branchId = activeBranch?.id;

  const tables = useAsync<ApiTable[]>(() => api.get('/tables'), [branchId], {
    enabled: canView,
    pollMs: 30000,
  });

  const [search, setSearch] = React.useState('');
  const [floorFilter, setFloorFilter] = React.useState('all');
  const [cardSize, setCardSize] = useState<CardSize>('standard');
  const [selected, setSelected] = useState<string[] | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [baseUrl, setBaseUrl] = useState('');

  useEffect(() => {
    if (!mounted) return;
    const saved = window.localStorage.getItem('mise:qr-base-url');
    setBaseUrl(saved || process.env.NEXT_PUBLIC_CUSTOMER_APP_URL || window.location.origin);
  }, [mounted]);

  useEffect(() => {
    if (!mounted || !baseUrl) return;
    window.localStorage.setItem('mise:qr-base-url', baseUrl);
  }, [baseUrl, mounted]);

  const rows = useMemo(() => tables.data || [], [tables.data]);
  const origin = baseUrl.replace(/\/+$/, '');

  const floors = useMemo(
    () => Array.from(new Set(rows.map((table) => table.floor || 'Main Floor'))).sort(natural),
    [rows]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows
      .filter((table) => {
        if (floorFilter !== 'all' && (table.floor || 'Main Floor') !== floorFilter) return false;
        if (!term) return true;
        return table.number.toLowerCase().includes(term) || (table.floor || '').toLowerCase().includes(term);
      })
      .sort((a, b) => natural(a.number, b.number));
  }, [rows, floorFilter, search]);

  const selectedIds = useMemo(() => {
    if (selected === null) return filtered.map((table) => table.id);
    return selected.filter((id) => filtered.some((table) => table.id === id));
  }, [selected, filtered]);

  const selectedSet = new Set(selectedIds);
  const printing = filtered.filter((table) => selectedSet.has(table.id));

  const linkFor = (table: ApiTable) =>
    `${origin || 'https://your-venue'}/t/${table.id}${branchId ? `?branchId=${branchId}` : ''}`;

  const toggle = (id: string) => {
    const base = selected === null ? filtered.map((table) => table.id) : selected;
    setSelected(base.includes(id) ? base.filter((entry) => entry !== id) : [...base, id]);
  };

  const selectAll = () => setSelected(filtered.map((table) => table.id));
  const selectNone = () => setSelected([]);

  const copy = async (table: ApiTable) => {
    try {
      await navigator.clipboard.writeText(linkFor(table));
      setCopiedId(table.id);
      success('Link copied', `Table ${table.number} QR link`);
      window.setTimeout(() => setCopiedId((current) => (current === table.id ? null : current)), 1600);
    } catch {
      toastError('Could not copy', 'Select and copy the link manually.');
    }
  };

  const printCards = () => {
    if (!printing.length) {
      toastError('Nothing to print', 'Select at least one table.');
      return;
    }
    window.print();
  };

  const loading = tables.loading && rows.length === 0;

  return (
    <div className="pb-10">
      <PageHeader
        title="QR menu hub"
        description="Guest-facing table codes. Print a sheet, stick a standee, and let the table order for itself."
        meta={
          <>
            {activeBranch && <Badge tone="neutral">{activeBranch.name}</Badge>}
            <Badge tone="sage" dot>
              {printing.length} selected
            </Badge>
          </>
        }
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', tables.refreshing && 'animate-spin')} />}
              onClick={() => void tables.refresh(true)}
            >
              Refresh
            </Button>
            <Button size="sm" icon={<Printer className="h-3.5 w-3.5" />} onClick={printCards}>
              Print {printing.length || ''}
            </Button>
          </div>
        }
      />

      {!canView && (
        <Notice tone="warning">
          You need table.view to see the QR codes for this branch.
        </Notice>
      )}

      {canView && !business?.features?.qrOrdering && (
        <Notice tone="warning" className="mb-4">
          QR ordering is switched off for this business. Codes still open the guest menu, but ordering will be refused.
          Enable it in Settings → Modules &amp; features.
        </Notice>
      )}

      <section className="no-print sheet mb-4">
        <div className="flex flex-col gap-3 px-3 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="scroll-thin flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={() => setFloorFilter('all')}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                floorFilter === 'all'
                  ? 'border-bottle bg-bottle text-paper'
                  : 'border-line bg-card text-ink-soft hover:border-line-strong'
              )}
            >
              All floors
              <span className={cn('ml-1.5 font-mono text-[10px]', floorFilter === 'all' ? 'text-paper/60' : 'text-muted')}>
                {rows.length}
              </span>
            </button>
            {floors.map((floor) => {
              const count = rows.filter((table) => (table.floor || 'Main Floor') === floor).length;
              return (
                <button
                  key={floor}
                  onClick={() => setFloorFilter(floor)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                    floorFilter === floor
                      ? 'border-bottle bg-bottle text-paper'
                      : 'border-line bg-card text-ink-soft hover:border-line-strong'
                  )}
                >
                  {floor}
                  <span className={cn('ml-1.5 font-mono text-[10px]', floorFilter === floor ? 'text-paper/60' : 'text-muted')}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Segmented
              size="sm"
              value={cardSize}
              onChange={(next) => setCardSize(next as CardSize)}
              options={[
                { value: 'compact', label: 'Compact' },
                { value: 'standard', label: 'Standee' },
              ]}
            />
            <div className="relative sm:w-48">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a table"
                className="h-9 pl-9 pr-8 text-[12.5px]"
                aria-label="Search tables"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line/70 pt-2.5">
            <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              <Link2 className="h-3 w-3" /> Guest app URL
            </span>
            <Input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://menu.yourdomain.com"
              className="h-8 min-w-[220px] flex-1 font-mono text-[10.5px]"
              aria-label="Guest app base URL used in QR codes"
            />
            <Button
              variant="secondary"
              size="sm"
              className="h-8 px-2.5 text-[11px]"
              onClick={() => setBaseUrl(window.location.origin)}
            >
              Use this origin
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-3.5 py-2 text-[10.5px] text-muted">
          <button onClick={selectAll} className="underline-offset-2 hover:text-ink hover:underline">
            Select all
          </button>
          <button onClick={selectNone} className="underline-offset-2 hover:text-ink hover:underline">
            Select none
          </button>
          <span className="hidden h-3 w-px bg-line sm:block" />
          <span className="inline-flex items-center gap-1.5">
            <QrCode className="h-3 w-3" /> Codes point to the live guest menu at this table
          </span>
          <span className="ml-auto hidden font-mono text-[9.5px] sm:inline">
            {origin || 'origin resolves in the browser'}
          </span>
        </div>
      </section>

      <section className="no-print mb-5 grid gap-3 sm:grid-cols-3">
        {[
          {
            title: 'Staff Mobile App (Android APK)',
            subtitle: 'Scan to download Mise Staff on a waiter phone',
            url: 'https://github.com/utkarshkumarsinghcg-cmyk/RMS/releases/latest/download/mise-staff-android.apk',
            badge: 'Android APK',
          },
          {
            title: 'Customer QR Menu Portal',
            subtitle: 'Direct-to-menu phone ordering experience',
            url: 'https://rms-customer-qr.vercel.app',
            badge: 'Guest PWA',
          },
          {
            title: 'Owner & Kitchen Web App',
            subtitle: 'Installable dashboard & dark KDS pass',
            url: 'https://rms-web-delta.vercel.app/login',
            badge: 'Manager / KDS',
          },
        ].map((appCard) => (
          <div
            key={appCard.title}
            className="flex items-center gap-3.5 rounded-xl border border-line bg-card p-3.5"
          >
            <div className="shrink-0 overflow-hidden rounded-lg border border-line bg-paper p-1">
              <img
                src={qrSrc(appCard.url, 120)}
                alt={`QR code for ${appCard.title}`}
                width={76}
                height={76}
                className="h-[76px] w-[76px]"
                loading="lazy"
              />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-full border border-line bg-bone px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ink-soft">
                {appCard.badge}
              </span>
              <h2 className="mt-1.5 truncate text-[13px] font-semibold text-ink">{appCard.title}</h2>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">{appCard.subtitle}</p>
              <a
                href={appCard.url}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-bottle underline underline-offset-2 hover:text-ink"
              >
                Open / Download <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </div>
        ))}
      </section>

      {loading && (
        <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-56 animate-pulse rounded-xl border border-line bg-bone/70" />
          ))}
        </div>
      )}

      {!loading && tables.error && rows.length === 0 && (
        <ErrorState message={tables.error} onRetry={() => void tables.refresh()} />
      )}

      {!loading && !tables.error && rows.length === 0 && (
        <div className="no-print sheet paper-texture">
          <EmptyState
            title="No tables to code yet"
            description="QR codes are tied to tables. Add your floor plan first, then come back to print the codes."
            icon={<QrCode className="h-5 w-5" />}
          />
        </div>
      )}

      {filtered.length > 0 && (
        <div
          className={cn(
            'print-sheet grid gap-3',
            cardSize === 'compact'
              ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
              : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
          )}
        >
          {filtered.map((table) => {
            const active = selectedSet.has(table.id);
            const link = linkFor(table);
            return (
              <article
                key={table.id}
                className={cn(
                  'group relative overflow-hidden rounded-xl border bg-card transition-colors',
                  active ? 'border-ink/25' : 'border-line opacity-60'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(table.id)}
                  className="absolute right-2 top-2 z-10 rounded-md border border-line bg-card p-1.5 text-muted transition-colors hover:text-ink"
                  aria-label={active ? `Deselect table ${table.number}` : `Select table ${table.number}`}
                  aria-pressed={active}
                >
                  <span
                    className={cn(
                      'flex h-3.5 w-3.5 items-center justify-center rounded border',
                      active ? 'border-bottle bg-bottle text-paper' : 'border-line-strong bg-card'
                    )}
                  >
                    {active && <Check className="h-2.5 w-2.5" />}
                  </span>
                </button>

                <div className={cn('flex flex-col items-center text-center', cardSize === 'compact' ? 'p-3' : 'p-5')}>
                  <div className="w-full">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-muted">
                        {business?.name || 'Mise'}
                      </span>
                      <span className="font-mono text-[8.5px] text-muted">{table.floor}</span>
                    </div>
                  </div>

                  <div
                    className={cn(
                      'mt-2 overflow-hidden rounded-lg border border-line bg-paper p-1.5',
                      cardSize === 'compact' ? 'h-28 w-28' : 'h-40 w-40'
                    )}
                  >
                    {origin ? (
                      <img
                        src={qrSrc(link, cardSize === 'compact' ? 160 : 240)}
                        alt={`QR code for table ${table.number}`}
                        width={cardSize === 'compact' ? 160 : 240}
                        height={cardSize === 'compact' ? 160 : 240}
                        className="h-full w-full"
                        loading="lazy"
                      />
                    ) : (
                      <div className="h-full w-full animate-pulse rounded bg-bone" />
                    )}
                  </div>

                  <div className="mt-2.5 w-full">
                    <div className="font-display text-[10px] uppercase tracking-[0.22em] text-saffron">Table</div>
                    <div
                      className={cn(
                        'font-display leading-none tracking-[-0.04em] text-ink',
                        cardSize === 'compact' ? 'text-[34px]' : 'text-[48px]'
                      )}
                    >
                      {displayNumber(table.number)}
                    </div>
                    <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">
                      Scan · order · relax
                    </div>
                  </div>

                  <div className="mt-2 flex w-full items-center justify-between gap-2 border-t border-dashed border-line pt-2">
                    <span className="inline-flex items-center gap-1 text-[8.5px] text-muted">
                      <Sparkles className="h-2.5 w-2.5 text-saffron" /> {table.capacity} seats
                    </span>
                    <span className="font-mono text-[8.5px] text-muted">Mise · in place</span>
                  </div>
                </div>

                <div className="no-print flex items-center justify-between gap-1 border-t border-line bg-bone/40 px-2 py-1.5">
                  <span className="truncate font-mono text-[9px] text-muted">{link.replace(/^https?:\/\//, '')}</span>
                  <span className="flex shrink-0 items-center gap-0.5">
                    <button
                      onClick={() => void copy(table)}
                      className="rounded p-1.5 text-muted transition-colors hover:bg-card hover:text-ink"
                      aria-label={`Copy link for table ${table.number}`}
                    >
                      {copiedId === table.id ? <Check className="h-3 w-3 text-sage" /> : <Copy className="h-3 w-3" />}
                    </button>
                    <a
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded p-1.5 text-muted transition-colors hover:bg-card hover:text-ink"
                      aria-label={`Open menu for table ${table.number}`}
                    >
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filtered.length > 0 && filtered.length < rows.length && (
        <div className="no-print mt-3 flex items-center gap-2 text-[11px] text-muted">
          <ExternalLink className="h-3 w-3" />
          Showing {filtered.length} of {rows.length} tables on this filter.
        </div>
      )}
    </div>
  );
}
