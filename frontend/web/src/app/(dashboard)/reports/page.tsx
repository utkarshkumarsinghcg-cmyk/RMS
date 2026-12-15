'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Download,
  ReceiptText,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import type { ApiSalesReport } from '@/lib/types';
import {
  addDaysISO,
  downloadCsv,
  formatShortDate,
  monthStartISO,
  paiseToRupees,
  todayISO,
} from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Panel, PanelHeader, PanelBody, Notice } from '@/components/ui/Panel';
import { BarChart, Donut } from '@/components/charts/Charts';
import { EmptyState } from '@/components/ui/DataTable';
import { cn } from '@/lib/cn';

type Preset = 'today' | 'yesterday' | '7' | '30' | 'month' | 'custom';

const paymentColors: Record<string, string> = {
  cash: '#5C7250',
  card: '#13251F',
  upi: '#C6861F',
};

const paymentLabels: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  upi: 'UPI',
};

function rangeFor(preset: Exclude<Preset, 'custom'>) {
  const today = todayISO();
  if (preset === 'today') return { start: today, end: today };
  if (preset === 'yesterday') {
    const yesterday = addDaysISO(-1);
    return { start: yesterday, end: yesterday };
  }
  if (preset === '30') return { start: addDaysISO(-29), end: today };
  if (preset === 'month') return { start: monthStartISO(), end: today };
  return { start: addDaysISO(-6), end: today };
}

export default function ReportsPage() {
  const { hasPermission, formatMoney, activeBranch, feature } = useAuth();

  const canReports = hasPermission(Permissions.REPORTS_SALES_VIEW) && feature('reports');
  const branchId = activeBranch?.id;

  const initial = rangeFor('7');
  const [preset, setPreset] = useState<Preset>('7');
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);

  const validRange = Boolean(start && end) && start <= end;

  const report = useAsync<ApiSalesReport>(
    () =>
      api.get(
        `/reports/sales${buildQuery({
          startDate: start,
          endDate: end,
          groupBy: 'day',
        })}`
      ),
    [branchId, start, end],
    { enabled: canReports && validRange }
  );

  const data = report.data;

  const applyPreset = (next: Preset) => {
    setPreset(next);
    if (next !== 'custom') {
      const range = rangeFor(next);
      setStart(range.start);
      setEnd(range.end);
    }
  };

  const days = useMemo(() => {
    if (!start || !end) return 0;
    const diff = new Date(end).getTime() - new Date(start).getTime();
    return Math.max(1, Math.round(diff / 86400000) + 1);
  }, [start, end]);

  const chart = useMemo(
    () =>
      (data?.breakdown || []).map((point) => {
        const date = new Date(point.date);
        const label =
          days <= 7
            ? date.toLocaleDateString('en-IN', { weekday: 'short' })
            : days <= 14
              ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
              : String(date.getDate());
        return {
          label,
          value: point.salesPaise / 100,
          detail: `${point.ordersCount} orders · ${formatShortDate(point.date)}`,
        };
      }),
    [data?.breakdown, days]
  );

  const paymentSegments = useMemo(
    () =>
      Object.entries(data?.paymentsByMethod || {}).map(([method, stat]) => ({
        label: paymentLabels[method] || method,
        value: stat.amountPaise,
        color: paymentColors[method] || '#8A9089',
      })),
    [data?.paymentsByMethod]
  );

  const paymentRows = useMemo(
    () =>
      Object.entries(data?.paymentsByMethod || {})
        .map(([method, stat]) => ({ method, ...stat }))
        .sort((a, b) => b.amountPaise - a.amountPaise),
    [data?.paymentsByMethod]
  );

  const bestDay = useMemo(() => {
    const rows = data?.breakdown || [];
    return rows.reduce<{ date: string; salesPaise: number; ordersCount: number } | null>(
      (best, row) => (!best || row.salesPaise > best.salesPaise ? row : best),
      null
    );
  }, [data?.breakdown]);

  const averageOrder = data?.ordersCount ? Math.round(data.netSalesPaise / data.ordersCount) : 0;
  const settledRate = data?.ordersCount ? Math.round((data.settledOrdersCount / data.ordersCount) * 100) : 0;
  const refundRate = data?.totalPaidPaise ? (data.totalRefundedPaise / data.totalPaidPaise) * 100 : 0;

  const exportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      ['Date', 'Orders', 'Net sales', 'Tax', 'Average order'],
      ...(data.breakdown || []).map((row) => [
        row.date,
        row.ordersCount,
        paiseToRupees(row.salesPaise),
        paiseToRupees(row.taxPaise),
        row.ordersCount ? paiseToRupees(Math.round(row.salesPaise / row.ordersCount)) : '0.00',
      ]),
      [],
      ['Summary', 'Value'],
      ['Gross sales', paiseToRupees(data.grossSalesPaise)],
      ['Discounts', paiseToRupees(data.discountTotalPaise)],
      ['Net sales', paiseToRupees(data.netSalesPaise)],
      ['Tax', paiseToRupees(data.taxTotalPaise)],
      ['Service charge', paiseToRupees(data.serviceChargePaise)],
      ['Payments collected', paiseToRupees(data.totalPaidPaise)],
      ['Refunds', paiseToRupees(data.totalRefundedPaise)],
      ['Orders', data.ordersCount],
      ['Settled orders', data.settledOrdersCount],
      ['Invoices', data.invoicesCount],
    ];
    downloadCsv(`mise-sales-${start}-to-${end}.csv`, rows);
  };

  if (!canReports) {
    return (
      <div>
        <PageHeader title="Reports" description="The numbers behind the service." />
        <Notice tone="warning">
          Your role does not include sales reports, or the reports feature is turned off for this
          business.
        </Notice>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{activeBranch?.name}</span>
            <span className="text-line-strong">·</span>
            <span>
              {formatShortDate(start)} → {formatShortDate(end)}
            </span>
            <span className="text-line-strong">·</span>
            <span>{days} day{days === 1 ? '' : 's'}</span>
          </span>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', report.refreshing && 'animate-spin')} />}
              onClick={() => void report.refresh(true)}
            >
              Refresh
            </Button>
            <Button
              variant="dark"
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={exportCsv}
              disabled={!data}
            >
              Export CSV
            </Button>
          </>
        }
      />

      {report.error && (
        <div className="mb-4">
          <Notice tone="warning">The report could not load. {report.error}</Notice>
        </div>
      )}
      {!validRange && (
        <div className="mb-4">
          <Notice tone="warning">The start date must be on or before the end date.</Notice>
        </div>
      )}

      {/* Controls */}
      <section className="sheet mb-4 flex flex-col gap-3 p-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="label mb-1.5">Period</div>
          <Segmented
            value={preset}
            onChange={(next) => applyPreset(next as Preset)}
            options={[
              { value: 'today', label: 'Today' },
              { value: 'yesterday', label: 'Yesterday' },
              { value: '7', label: '7 days' },
              { value: '30', label: '30 days' },
              { value: 'month', label: 'This month' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="From" className="sm:w-40">
            <Input
              type="date"
              value={start}
              max={end || undefined}
              onChange={(e) => {
                setStart(e.target.value);
                setPreset('custom');
              }}
              className="h-9 text-[12.5px]"
            />
          </Field>
          <Field label="To" className="sm:w-40">
            <Input
              type="date"
              value={end}
              min={start || undefined}
              onChange={(e) => {
                setEnd(e.target.value);
                setPreset('custom');
              }}
              className="h-9 text-[12.5px]"
            />
          </Field>
        </div>
      </section>

      {/* KPI strip */}
      <section className="sheet mb-4 grid grid-cols-2 divide-line lg:grid-cols-4 lg:divide-x">
        {[
          {
            label: 'Net sales',
            value: formatMoney(data?.netSalesPaise ?? 0, { showZeroDecimals: false }),
            sub: `${data?.ordersCount ?? 0} orders in period`,
            tone: 'saffron',
          },
          {
            label: 'Average order',
            value: averageOrder ? formatMoney(averageOrder, { showZeroDecimals: false }) : '—',
            sub: `${data?.settledOrdersCount ?? 0} settled`,
            tone: 'ink',
          },
          {
            label: 'Collected',
            value: formatMoney(data?.totalPaidPaise ?? 0, { showZeroDecimals: false }),
            sub: `${data?.invoicesCount ?? 0} invoices raised`,
            tone: 'sage',
          },
          {
            label: 'Refunded',
            value: formatMoney(data?.totalRefundedPaise ?? 0, { showZeroDecimals: false }),
            sub: data?.totalRefundedPaise ? `${refundRate.toFixed(1)}% of collected` : 'No refunds',
            tone: data?.totalRefundedPaise ? 'oxblood' : 'ink',
          },
        ].map((stat, i) => (
          <div key={stat.label} className={cn('px-4 py-4 lg:px-5', i > 1 && 'border-t border-line lg:border-t-0')}>
            <div className="label">{stat.label}</div>
            <div
              className={cn(
                'mt-1.5 font-display text-[28px] leading-none tracking-[-0.03em] mono',
                stat.tone === 'saffron'
                  ? 'text-[#8A5B13]'
                  : stat.tone === 'sage'
                    ? 'text-[#3D5233]'
                    : stat.tone === 'oxblood'
                      ? 'text-oxblood'
                      : 'text-ink'
              )}
            >
              {stat.value}
            </div>
            <div className="mt-1 text-[11px] text-muted">{stat.sub}</div>
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel>
          <PanelHeader
            title="Sales by day"
            description={`${formatMoney(data?.grossSalesPaise ?? 0, { showZeroDecimals: false })} gross · ${formatMoney(data?.discountTotalPaise ?? 0, { showZeroDecimals: false })} discounts`}
            actions={
              data?.breakdown?.length ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                  <BarChart3 className="h-3 w-3" /> Net of discounts
                </span>
              ) : undefined
            }
          />
          <PanelBody className="pb-2">
            {report.loading && !data ? (
              <div className="h-[240px] animate-pulse rounded-lg bg-bone" />
            ) : chart.length ? (
              <BarChart
                data={chart}
                height={252}
                formatValue={(v) => formatMoney(Math.round(v * 100), { showZeroDecimals: false })}
                accentLast
              />
            ) : (
              <div className="flex h-[252px] items-center justify-center">
                <EmptyState
                  compact
                  title="No sales in this window"
                  description="Try a wider date range or check that invoices are being settled."
                />
              </div>
            )}
          </PanelBody>
          <div className="grid grid-cols-3 gap-px border-t border-line bg-line">
            {[
              ['Gross', data?.grossSalesPaise ?? 0],
              ['Tax', data?.taxTotalPaise ?? 0],
              ['Service', data?.serviceChargePaise ?? 0],
            ].map(([label, value]) => (
              <div key={label as string} className="bg-card px-4 py-2.5">
                <div className="text-[10px] text-muted">{label}</div>
                <div className="mt-0.5 font-mono text-[12px] text-ink">
                  {formatMoney(value as number, { showZeroDecimals: false })}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="How guests paid" description="Payments recorded in this period" />
            <PanelBody>
              {paymentRows.length && data?.totalPaidPaise ? (
                <>
                  <Donut
                    segments={paymentSegments}
                    centerValue={formatMoney(data.totalPaidPaise, { showZeroDecimals: false })}
                    centerLabel="collected"
                  />
                  <div className="mt-4 space-y-2 border-t border-line pt-3">
                    {paymentRows.map((row) => (
                      <div key={row.method} className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="inline-flex items-center gap-2 text-muted">
                          <i className="h-2 w-2 rounded-full" style={{ background: paymentColors[row.method] || '#8A9089' }} />
                          {paymentLabels[row.method] || row.method}
                          <span className="font-mono text-[10px] text-muted/70">{row.count}×</span>
                        </span>
                        <span className="font-mono text-[11.5px] text-ink">
                          {formatMoney(row.amountPaise, { showZeroDecimals: false })}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="py-8 text-center">
                  <Wallet className="mx-auto h-5 w-5 text-line-strong" />
                  <div className="mt-2 text-[12.5px] text-ink-soft">No payments collected.</div>
                  <div className="text-[11px] text-muted">Settled invoices will show their mix here.</div>
                </div>
              )}
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Reconciliation" description="Where the money went" />
            <PanelBody className="space-y-1.5 font-mono text-[11.5px]">
              <div className="flex justify-between text-muted">
                <span className="font-sans">Gross sales</span>
                <span>{formatMoney(data?.grossSalesPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span className="font-sans">Discounts</span>
                <span>−{formatMoney(data?.discountTotalPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-line pt-1.5 text-[13px] text-ink">
                <span className="font-sans font-medium">Net sales</span>
                <span>{formatMoney(data?.netSalesPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between pt-1 text-muted">
                <span className="font-sans">Tax collected</span>
                <span>{formatMoney(data?.taxTotalPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span className="font-sans">Service charge</span>
                <span>{formatMoney(data?.serviceChargePaise ?? 0)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span className="font-sans">Payments</span>
                <span>{formatMoney(data?.totalPaidPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between text-[#6E2427]">
                <span className="font-sans">Refunds</span>
                <span>−{formatMoney(data?.totalRefundedPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-1.5 text-[13px] font-medium text-ink">
                <span className="font-sans">Net collected</span>
                <span>{formatMoney(Math.max(0, (data?.totalPaidPaise ?? 0) - (data?.totalRefundedPaise ?? 0)))}</span>
              </div>
            </PanelBody>
          </Panel>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel>
          <PanelHeader
            title="The period, day by day"
            description="Every day with a settled or issued invoice"
            actions={
              <Button variant="secondary" size="sm" icon={<Download className="h-3 w-3" />} onClick={exportCsv} disabled={!data}>
                CSV
              </Button>
            }
          />
          {report.loading && !data ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded bg-bone" />
              ))}
            </div>
          ) : (data?.breakdown || []).length ? (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[520px] text-[12px]">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-[0.08em] text-muted">
                    <th className="px-4 py-2 text-left font-medium">Date</th>
                    <th className="px-3 py-2 text-right font-medium">Orders</th>
                    <th className="px-3 py-2 text-right font-medium">Net sales</th>
                    <th className="px-3 py-2 text-right font-medium">Tax</th>
                    <th className="px-4 py-2 text-right font-medium">Average</th>
                  </tr>
                </thead>
                <tbody>
                  {[...(data?.breakdown || [])].reverse().map((row) => (
                    <tr key={row.date} className="border-b border-line/60 last:border-0">
                      <td className="px-4 py-2.5 text-ink">
                        {formatShortDate(row.date)}
                        <span className="ml-2 text-[10px] text-muted">
                          {new Date(row.date).toLocaleDateString('en-IN', { weekday: 'short' })}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-ink-soft">{row.ordersCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-ink">{formatMoney(row.salesPaise)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-muted">{formatMoney(row.taxPaise)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-muted">
                        {row.ordersCount ? formatMoney(Math.round(row.salesPaise / row.ordersCount), { showZeroDecimals: false }) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState compact title="Nothing to show" description="No invoices fall in this window." icon={<ReceiptText className="h-5 w-5" />} />
          )}
        </Panel>

        <Panel className="bg-bone/40">
          <PanelHeader title="Reading the room" description="A few signals from this period" />
          <PanelBody className="space-y-3">
            {bestDay ? (
              <div className="rounded-lg border border-line bg-card px-3.5 py-3">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-muted">
                  <ArrowUpRight className="h-3 w-3 text-sage" /> Best day
                </div>
                <div className="mt-1 font-display text-[19px] text-ink">{formatShortDate(bestDay.date)}</div>
                <div className="text-[11.5px] text-muted">
                  {formatMoney(bestDay.salesPaise, { showZeroDecimals: false })} across {bestDay.ordersCount} orders
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-line bg-card px-3.5 py-6 text-center text-[12px] text-muted">
                No sales to rank yet.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line bg-card px-3 py-2.5">
                <div className="text-[10px] text-muted">Settled rate</div>
                <div className="mt-0.5 font-mono text-[18px] text-ink">{settledRate}%</div>
                <div className="text-[10px] text-muted">
                  {data?.settledOrdersCount ?? 0}/{data?.ordersCount ?? 0} orders
                </div>
              </div>
              <div className="rounded-lg border border-line bg-card px-3 py-2.5">
                <div className="text-[10px] text-muted">Refund rate</div>
                <div className={cn('mt-0.5 font-mono text-[18px]', refundRate > 2 ? 'text-oxblood' : 'text-ink')}>
                  {refundRate.toFixed(1)}%
                </div>
                <div className="flex items-center gap-1 text-[10px] text-muted">
                  {refundRate > 2 ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                  of collected
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-card px-3.5 py-3">
              <div className="text-[10px] uppercase tracking-[0.08em] text-muted">Average day</div>
              <div className="mt-1 font-display text-[21px] text-ink">
                {formatMoney(days ? Math.round((data?.netSalesPaise ?? 0) / days) : 0, { showZeroDecimals: false })}
              </div>
              <div className="text-[11px] text-muted">
                {(data?.ordersCount ?? 0) / Math.max(days, 1) >= 1
                  ? `${((data?.ordersCount ?? 0) / Math.max(days, 1)).toFixed(1)} orders a day`
                  : 'Fewer than one order a day'}
              </div>
            </div>

            <p className="px-0.5 text-[10.5px] leading-relaxed text-muted">
              Reports are built from immutable invoices at the moment they are issued. Refunds and
              payments are counted on the day they are recorded.
            </p>

            {hasPermission(Permissions.INVOICE_VIEW) && (
              <Link
                href="/invoices"
                className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
              >
                Open the invoice ledger <ArrowUpRight className="h-3 w-3" />
              </Link>
            )}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
