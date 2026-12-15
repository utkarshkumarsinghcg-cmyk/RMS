'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  ChefHat,
  Clock3,
  Plus,
  ReceiptText,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { useAsync, useNow } from '@/lib/hooks';
import { api, buildQuery } from '@/lib/api';
import type {
  ApiDashboardKpi,
  ApiOrder,
  ApiReservation,
  ApiSalesReport,
  ApiTable,
  ApiTicket,
} from '@/lib/types';
import {
  addDaysISO,
  elapsedSince,
  formatDuration,
  formatRelative,
  formatShortDate,
  formatTime,
  orderTypeLabel,
  todayISO,
} from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Panel, PanelHeader, PanelBody, Notice } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { BarChart, OccupancyMeter } from '@/components/charts/Charts';
import { cn } from '@/lib/cn';

const liveStatuses = 'placed,preparing,ready,served';

export default function DashboardPage() {
  const { user, business, activeBranch, formatMoney, hasPermission, feature } = useAuth();
  const canReports = hasPermission(Permissions.REPORTS_SALES_VIEW) && feature('reports');
  const canOrders = hasPermission(Permissions.ORDERS_VIEW);
  const canTables = hasPermission(Permissions.TABLE_VIEW);
  const canKitchen = hasPermission(Permissions.KITCHEN_VIEW);
  const canHotel = Boolean(business?.modules?.hotel) && hasPermission(Permissions.RESERVATIONS_VIEW);

  const branchId = activeBranch?.id;

  const kpi = useAsync<ApiDashboardKpi>(() => api.get('/reports/dashboard-kpi'), [branchId], {
    enabled: canReports,
    pollMs: 30000,
  });

  const sales = useAsync<ApiSalesReport>(
    () =>
      api.get(
        `/reports/sales${buildQuery({
          startDate: addDaysISO(-6),
          endDate: todayISO(),
          groupBy: 'day',
        })}`
      ),
    [branchId],
    { enabled: canReports, pollMs: 60000 }
  );

  const orders = useAsync<ApiOrder[]>(
    () => api.get(`/orders${buildQuery({ status: liveStatuses, limit: 10 })}`),
    [branchId],
    { enabled: canOrders, pollMs: 15000 }
  );

  const tickets = useAsync<ApiTicket[]>(
    () => api.get(`/kitchen/tickets${buildQuery({ limit: 50 })}`),
    [branchId],
    { enabled: canKitchen, pollMs: 10000 }
  );

  const tables = useAsync<ApiTable[]>(() => api.get('/tables'), [branchId], {
    enabled: canTables,
    pollMs: 30000,
  });

  const arrivals = useAsync<ApiReservation[]>(
    () =>
      api.get(
        `/hotel/reservations${buildQuery({
          startDate: todayISO(),
          endDate: todayISO(),
          limit: 8,
        })}`
      ),
    [branchId],
    { enabled: canHotel, pollMs: 60000 }
  );

  const now = useNow(30000);

  const greeting = useMemo(() => {
    const hour = new Date(now).getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, [now]);

  const liveOrders = orders.data || [];
  const activeTickets = (tickets.data || []).filter((t) =>
    ['new', 'accepted', 'preparing', 'ready'].includes(t.status)
  );
  const readyTickets = activeTickets.filter((t) => t.status === 'ready');
  const tableRows = tables.data || [];
  const occupied = tableRows.filter((t) => t.status !== 'free').length;
  const billRequested = tableRows.filter((t) => t.status === 'bill_requested').length;

  const chartData = (sales.data?.breakdown || []).map((d) => ({
    label: new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short' }),
    value: d.salesPaise / 100,
    detail: `${d.ordersCount} orders`,
  }));

  const floors = useMemo(() => {
    const map = new Map<string, ApiTable[]>();
    tableRows.forEach((t) => {
      const key = t.floor || 'Main floor';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    });
    return Array.from(map.entries());
  }, [tableRows]);

  const revenue = kpi.data?.todayRevenuePaise ?? 0;
  const todayOrders = kpi.data?.todayOrdersCount ?? 0;

  const kpis = [
    canReports
      ? {
          label: 'Revenue today',
          value: formatMoney(revenue, { showZeroDecimals: false }),
          sub: `${todayOrders} orders settled or open`,
          tone: 'saffron' as const,
        }
      : {
          label: 'Open orders',
          value: String(liveOrders.length),
          sub: 'Across the floor and counter',
          tone: 'saffron' as const,
        },
    {
      label: 'Seated tables',
      value: canTables ? `${occupied}/${tableRows.length}` : `${liveOrders.length}`,
      sub: canTables ? `${billRequested} asking for the bill` : 'Live service',
      tone: 'ink' as const,
    },
    {
      label: 'In the pass',
      value: String(activeTickets.length),
      sub: `${activeTickets.filter((t) => t.status === 'new').length} new · ${activeTickets.filter((t) => t.status === 'preparing').length} cooking`,
      tone: 'ink' as const,
    },
    {
      label: 'Ready to serve',
      value: String(readyTickets.length),
      sub: readyTickets.length ? 'Call the pass' : 'Nothing waiting',
      tone: readyTickets.length ? ('sage' as const) : ('ink' as const),
    },
  ];

  return (
    <div>
      <PageHeader
        title={`${greeting}, ${user?.name?.split(' ')[0] || 'there'}.`}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{formatShortDate(new Date(now))}</span>
            <span className="text-line-strong">·</span>
            <span>{activeBranch?.name}</span>
            <span className="text-line-strong">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sage" /> Service is live
            </span>
          </span>
        }
        actions={
          <>
            {hasPermission(Permissions.ORDERS_CREATE) && (
              <Link href="/qsr">
                <Button variant="secondary" size="sm" icon={<Plus className="h-3.5 w-3.5" />}>
                  New order
                </Button>
              </Link>
            )}
            {hasPermission(Permissions.KITCHEN_VIEW) && (
              <Link href="/kitchen">
                <Button variant="dark" size="sm" icon={<ChefHat className="h-3.5 w-3.5" />}>
                  Open the pass
                </Button>
              </Link>
            )}
          </>
        }
      />

      {(orders.error || tables.error || kpi.error) && (
        <Notice tone="warning" className="mb-4">
          Some parts of the board could not refresh. {orders.error || tables.error || kpi.error}
        </Notice>
      )}

      {/* KPI strip */}
      <section className="sheet grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
        {kpis.map((item, i) => (
          <div
            key={item.label}
            className={cn(
              'px-4 py-4 sm:px-5 sm:py-5',
              i > 0 && 'sm:border-l sm:border-line',
              i === 1 && 'sm:border-l-0 lg:border-l',
              i < 2 && 'sm:border-b lg:border-b-0',
              i === 3 && 'sm:border-l-0 lg:border-l'
            )}
          >
            <div className="label">{item.label}</div>
            <div
              className={cn(
                'mt-1.5 font-display text-[30px] leading-none tracking-[-0.03em] mono',
                item.tone === 'saffron' ? 'text-[#8A5B13]' : item.tone === 'sage' ? 'text-[#3D5233]' : 'text-ink'
              )}
            >
              {item.value}
            </div>
            <div className="mt-1.5 text-[11.5px] text-muted">{item.sub}</div>
          </div>
        ))}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          {canReports ? (
            <Panel>
              <PanelHeader
                title="The week so far"
                description={`${formatMoney(sales.data?.netSalesPaise ?? 0, { showZeroDecimals: false })} net · ${sales.data?.ordersCount ?? 0} orders`}
                actions={
                  <Link
                    href="/reports"
                    className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
                  >
                    Reports <ArrowUpRight className="h-3 w-3" />
                  </Link>
                }
              />
              <PanelBody className="pb-2">
                {chartData.length ? (
                  <BarChart
                    data={chartData}
                    height={196}
                    formatValue={(v) => formatMoney(Math.round(v * 100), { showZeroDecimals: false })}
                    accentLast
                  />
                ) : (
                  <div className="flex h-[196px] items-center justify-center text-[12.5px] text-muted">
                    {sales.loading ? 'Reading the ledger…' : 'No settled sales in this window yet.'}
                  </div>
                )}
              </PanelBody>
              <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
                {[
                  ['Gross', sales.data?.grossSalesPaise ?? 0],
                  ['Tax', sales.data?.taxTotalPaise ?? 0],
                  ['Discounts', sales.data?.discountTotalPaise ?? 0],
                  ['Refunds', sales.data?.totalRefundedPaise ?? 0],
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
          ) : (
            <Panel>
              <PanelHeader title="Service pulse" description="Everything moving through the house right now" />
              <PanelBody className="space-y-3">
                {[
                  { icon: UtensilsCrossed, label: 'Orders on the floor', value: liveOrders.length, href: '/orders' },
                  { icon: ChefHat, label: 'Tickets with the kitchen', value: activeTickets.length, href: '/kitchen' },
                  { icon: ReceiptText, label: 'Tables asking for the bill', value: billRequested, href: '/tables' },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <Link
                      key={row.label}
                      href={row.href}
                      className="flex items-center gap-3 rounded-lg border border-line bg-paper px-3.5 py-3 transition-colors hover:border-line-strong"
                    >
                      <Icon className="h-4 w-4 text-muted" />
                      <span className="text-[12.5px] text-ink-soft">{row.label}</span>
                      <span className="ml-auto font-mono text-[18px] text-ink">{row.value}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted" />
                    </Link>
                  );
                })}
              </PanelBody>
            </Panel>
          )}

          <Panel>
            <PanelHeader
              title="Live orders"
              description="Open tickets, newest first"
              actions={
                canOrders ? (
                  <Link
                    href="/orders"
                    className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
                  >
                    All orders <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ) : undefined
              }
            />
            {canOrders ? (
              <div className="divide-y divide-line">
                {orders.loading && (
                  <div className="space-y-3 p-4 sm:p-5">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-10 animate-pulse rounded bg-bone" />
                    ))}
                  </div>
                )}
                {!orders.loading && liveOrders.length === 0 && (
                  <div className="px-5 py-10 text-center">
                    <div className="font-display text-[19px] text-ink">The floor is quiet.</div>
                    <p className="mt-1 text-[12.5px] text-muted">New orders will land here the moment they fire.</p>
                    {hasPermission(Permissions.ORDERS_CREATE) && (
                      <Link href="/qsr" className="mt-3 inline-block">
                        <Button size="sm" variant="secondary">
                          Start an order
                        </Button>
                      </Link>
                    )}
                  </div>
                )}
                {liveOrders.slice(0, 7).map((order) => (
                  <Link
                    key={order.id}
                    href={`/orders?focus=${order.id}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-bone/40 sm:px-5"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-[10px] font-medium text-ink-soft">
                      {order.tableName ? order.tableName.replace(/[^0-9]/g, '') || order.tableName.slice(0, 2) : 'TA'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11.5px] text-ink">{order.orderNumber}</span>
                        <StatusBadge status={order.status} />
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-muted">
                        {order.tableName ? `Table ${order.tableName}` : orderTypeLabel[order.orderType]} ·{' '}
                        {order.items.reduce((acc, i) => acc + i.quantity, 0)} items · {formatRelative(order.createdAt)}
                      </div>
                    </div>
                    <span className="ml-auto font-mono text-[12.5px] text-ink">
                      {formatMoney(order.grandTotal, { showZeroDecimals: false })}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <PanelBody className="text-[12.5px] text-muted">
                Your role does not include order visibility. Ask a manager for access.
              </PanelBody>
            )}
          </Panel>

          {canHotel && (
            <Panel>
              <PanelHeader
                title="Arrivals today"
                description="Guests expected at the front desk"
                actions={
                  <Link
                    href="/reservations"
                    className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
                  >
                    Front desk <ArrowUpRight className="h-3 w-3" />
                  </Link>
                }
              />
              <div className="divide-y divide-line">
                {(arrivals.data || []).slice(0, 5).map((res) => (
                  <div key={res.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-bone text-[9px] font-medium text-ink-soft">
                      {res.guestSnapshot?.name
                        ?.split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-ink">{res.guestSnapshot?.name}</div>
                      <div className="text-[10.5px] text-muted">
                        {res.totalNights} night{res.totalNights === 1 ? '' : 's'} ·{' '}
                        {typeof res.roomTypeId === 'object' ? res.roomTypeId.name : 'Room'}
                      </div>
                    </div>
                    <span className="ml-auto text-right">
                      <StatusBadge status={res.status} />
                      <div className="mt-1 font-mono text-[10px] text-muted">
                        {typeof res.roomId === 'object' ? `#${res.roomId.roomNumber}` : 'Unassigned'}
                      </div>
                    </span>
                  </div>
                ))}
                {!arrivals.loading && (arrivals.data || []).length === 0 && (
                  <div className="px-5 py-8 text-center text-[12.5px] text-muted">
                    No check-ins booked for today.
                  </div>
                )}
                {arrivals.loading && <div className="h-24 animate-pulse bg-bone/40" />}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="The pass"
              description={activeTickets.length ? `${activeTickets.length} tickets moving` : 'All quiet'}
              actions={
                canKitchen ? (
                  <Link
                    href="/kitchen"
                    className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
                  >
                    Open <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ) : undefined
              }
            />
            <div className="space-y-2 p-3 sm:p-4">
              {!canKitchen && (
                <div className="rounded-lg border border-line bg-paper px-3 py-6 text-center text-[12px] text-muted">
                  Kitchen tickets are not part of your role.
                </div>
              )}
              {canKitchen &&
                activeTickets.slice(0, 5).map((ticket) => {
                  const age = elapsedSince(ticket.createdAt);
                  const tone = age > 15 * 60 ? 'red' : age > 8 * 60 ? 'amber' : 'sage';
                  return (
                    <div key={ticket.id} className="rounded-lg border border-line bg-paper p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-muted">{ticket.ticketNumber}</span>
                        <Badge tone={tone}>{ticket.station}</Badge>
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-[12px] font-medium text-ink">
                          {ticket.tableNumber ? `Table ${ticket.tableNumber}` : orderTypeLabel[ticket.orderType || '']}
                        </span>
                        <span
                          className={cn(
                            'font-mono text-[11px]',
                            tone === 'red' ? 'text-oxblood' : tone === 'amber' ? 'text-[#8A5B13]' : 'text-muted'
                          )}
                        >
                          {formatDuration(age)}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[10.5px] text-muted">
                        {ticket.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}
                      </div>
                    </div>
                  );
                })}
              {canKitchen && !tickets.loading && activeTickets.length === 0 && (
                <div className="rounded-lg border border-dashed border-line px-4 py-9 text-center">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-sage-bg text-[#3D5233]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="mt-2 font-display text-[17px] text-ink">Nothing on the pass.</div>
                  <div className="text-[11.5px] text-muted">A rare and beautiful thing.</div>
                </div>
              )}
            </div>
            {readyTickets.length > 0 && (
              <div className="border-t border-line bg-sage-bg/40 px-4 py-2.5 text-[11.5px] text-[#3D5233]">
                {readyTickets.length} ticket{readyTickets.length === 1 ? '' : 's'} ready — call the pass.
              </div>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="The floor"
              description={canTables ? `${tableRows.length} tables across ${floors.length} areas` : 'Table map'}
              actions={
                canTables ? (
                  <Link
                    href="/tables"
                    className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
                  >
                    Floor plan <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ) : undefined
              }
            />
            <PanelBody className="space-y-4">
              {canTables ? (
                floors.map(([floor, rows]) => {
                  const busy = rows.filter((t) => t.status !== 'free').length;
                  return (
                    <div key={floor}>
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-ink-soft">{floor}</span>
                        <span className="font-mono text-[10.5px] text-muted">
                          {busy}/{rows.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-6 gap-1.5">
                        {rows.map((t) => (
                          <div
                            key={t.id}
                            title={`Table ${t.number} · ${t.status}`}
                            className={cn(
                              'flex h-7 items-center justify-center rounded border font-mono text-[9.5px]',
                              t.status === 'free'
                                ? 'border-line bg-paper text-muted'
                                : t.status === 'bill_requested'
                                  ? 'border-[#E6C2BE] bg-red-bg text-[#6E2427]'
                                  : 'border-[#E3C68C] bg-amber-bg text-[#7A5310]'
                            )}
                          >
                            {t.number.replace(/^T-?/i, '')}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-[12px] text-muted">The floor plan is not part of your role.</div>
              )}
              {canTables && tableRows.length === 0 && !tables.loading && (
                <div className="text-[12px] text-muted">No tables have been set up yet.</div>
              )}
              {canTables && tableRows.length > 0 && (
                <div className="border-t border-line pt-3">
                  <OccupancyMeter occupied={occupied} total={tableRows.length} />
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[10px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-1.5 w-1.5 rounded-full bg-sage" /> Free
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-1.5 w-1.5 rounded-full bg-saffron" /> Seated
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-1.5 w-1.5 rounded-full bg-oxblood" /> Bill
                    </span>
                  </div>
                </div>
              )}
            </PanelBody>
          </Panel>

          <Panel className="bg-bone/50">
            <PanelBody>
              <div className="flex items-center gap-2 text-[11.5px] text-muted">
                <ReceiptText className="h-3.5 w-3.5" /> End of day
              </div>
              <div className="mt-2 font-display text-[19px] leading-snug text-ink">
                Close the ledger honestly.
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                Review settlement, refunds, and voids before the night is filed away.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {hasPermission(Permissions.INVOICE_VIEW) && (
                  <Link href="/invoices">
                    <Button size="sm" variant="secondary" icon={<ReceiptText className="h-3.5 w-3.5" />}>
                      Invoices
                    </Button>
                  </Link>
                )}
                {canReports && (
                  <Link href="/reports">
                    <Button size="sm" variant="ghost" icon={<Clock3 className="h-3.5 w-3.5" />}>
                      Daily report
                    </Button>
                  </Link>
                )}
              </div>
            </PanelBody>
          </Panel>

          {business?.modules?.hotel && (
            <div className="flex items-center gap-2 px-1 text-[10.5px] text-muted">
              <BedDouble className="h-3 w-3" /> Hotel module active · front desk shares this ledger
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
