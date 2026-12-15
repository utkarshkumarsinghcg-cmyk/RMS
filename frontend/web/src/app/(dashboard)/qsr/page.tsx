'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import type { ApiOrder } from '@/lib/types';
import {
  formatRelative,
  formatTime,
  orderTypeLabel,
  statusTone,
} from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { Notice } from '@/components/ui/Panel';
import { EmptyState } from '@/components/ui/DataTable';
import { OrderComposer } from '@/components/orders/OrderComposer';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

const liveStatuses = ['placed', 'preparing', 'ready', 'served'];

export default function QsrPage() {
  const { hasPermission, feature, activeBranch, business, formatMoney } = useAuth();
  const { success } = useToast();

  const canCreate = hasPermission(Permissions.ORDERS_CREATE);
  const canView = hasPermission(Permissions.ORDERS_VIEW);
  const canBill = hasPermission(Permissions.INVOICE_CREATE);
  const branchId = activeBranch?.id;

  const orders = useAsync<ApiOrder[]>(
    () => api.get(`/orders${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 20000 }
  );

  const [lastOrder, setLastOrder] = useState<ApiOrder | null>(null);

  const today = new Date().toDateString();

  const counterOrders = useMemo(
    () => (orders.data || []).filter((order) => ['takeaway', 'delivery'].includes(order.orderType)),
    [orders.data]
  );

  const todayCounter = counterOrders.filter(
    (order) => new Date(order.createdAt).toDateString() === today && order.status !== 'cancelled'
  );
  const todayRevenue = todayCounter.reduce((acc, order) => acc + order.grandTotal, 0);
  const liveCounter = counterOrders.filter(
    (order) => liveStatuses.includes(order.status) && new Date(order.createdAt).toDateString() === today
  );
  const completed = todayCounter.filter((order) => ['served', 'closed'].includes(order.status)).length;

  if (!canCreate) {
    return (
      <div>
        <PageHeader title="Counter" description="The point of sale for takeaway and delivery." />
        <Notice tone="warning">
          Your role does not include order creation. A cashier or manager can take counter orders.
        </Notice>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Counter"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{activeBranch?.name}</span>
            <span className="text-line-strong">·</span>
            <span>Walk-up orders, takeaway, and delivery</span>
            {feature('qsr') && (
              <>
                <span className="text-line-strong">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-sage animate-pulse-dot" /> Counter open
                </span>
              </>
            )}
          </span>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', orders.refreshing && 'animate-spin')} />}
              onClick={() => void orders.refresh(true)}
            >
              Refresh
            </Button>
            <Link href="/orders">
              <Button variant="secondary" size="sm" icon={<ShoppingBag className="h-3.5 w-3.5" />}>
                All tickets
              </Button>
            </Link>
          </>
        }
      />

      {orders.error && (
        <div className="mb-4">
          <Notice tone="warning">Counter activity could not refresh. {orders.error}</Notice>
        </div>
      )}

      <section className="sheet mb-4 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {[
          { label: 'Counter orders today', value: String(todayCounter.length), sub: `${liveCounter.length} still live` },
          { label: 'Counter sales', value: formatMoney(todayRevenue, { showZeroDecimals: false }), sub: 'Excludes cancelled tickets' },
          { label: 'Served at the counter', value: String(completed), sub: 'Ready or settled' },
          {
            label: 'Average ticket',
            value: todayCounter.length ? formatMoney(Math.round(todayRevenue / todayCounter.length), { showZeroDecimals: false }) : '—',
            sub: 'Per counter order',
          },
        ].map((stat, i) => (
          <div key={stat.label} className={cn('px-4 py-4 sm:px-5', i > 1 && 'border-t border-line sm:border-t-0')}>
            <div className="label">{stat.label}</div>
            <div className="mt-1.5 font-display text-[26px] leading-none tracking-[-0.03em] mono text-ink">
              {stat.value}
            </div>
            <div className="mt-1 text-[11px] text-muted">{stat.sub}</div>
          </div>
        ))}
      </section>

      {lastOrder && (
        <div className="sheet mb-4 flex flex-wrap items-center gap-3 border-sage/40 bg-sage-bg/30 px-4 py-3">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3D5233]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] text-ink">{lastOrder.orderNumber}</span>
              <StatusBadge status={lastOrder.status} />
              <span className="text-[11px] text-muted">{orderTypeLabel[lastOrder.orderType]}</span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-muted">
              {lastOrder.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
            </div>
          </div>
          <span className="font-mono text-[15px] text-ink">{formatMoney(lastOrder.grandTotal)}</span>
          <Link href={`/orders?focus=${lastOrder.id}`}>
            <Button size="sm" variant="secondary">
              View ticket
            </Button>
          </Link>
        </div>
      )}

      <OrderComposer
        initialOrderType="takeaway"
        currency={business?.currency || 'INR'}
        onCreated={(order) => {
          setLastOrder(order);
          success('Ticket fired', `${order.orderNumber} is with the kitchen.`);
          void orders.refresh(true);
        }}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="sheet overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <h2 className="font-display text-[18px] text-ink">Recent counter tickets</h2>
              <p className="text-[11px] text-muted">The last walk-up, takeaway, and delivery orders.</p>
            </div>
            <Link href="/orders" className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-ink">
              All orders <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-line/70">
            {counterOrders.slice(0, 7).map((order) => (
              <Link
                key={order.id}
                href={`/orders?focus=${order.id}`}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-bone/40"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-paper">
                  {order.orderType === 'delivery' ? (
                    <Store className="h-3 w-3 text-muted" />
                  ) : (
                    <ShoppingBag className="h-3 w-3 text-muted" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-ink">{order.orderNumber}</span>
                    <Badge tone={statusTone[order.status] || 'neutral'}>{orderTypeLabel[order.orderType]}</Badge>
                  </div>
                  <div className="truncate text-[10.5px] text-muted">
                    {order.items.reduce((acc, i) => acc + i.quantity, 0)} items · {formatRelative(order.createdAt)}
                  </div>
                </div>
                <span className="font-mono text-[11.5px] text-ink">
                  {formatMoney(order.grandTotal, { showZeroDecimals: false })}
                </span>
              </Link>
            ))}
            {counterOrders.length === 0 && !orders.loading && (
              <EmptyState
                compact
                icon={<ShoppingBag className="h-5 w-5" />}
                title="No counter tickets yet"
                description="The first takeaway of the day will appear here."
              />
            )}
          </div>
        </section>

        <section className="sheet flex flex-col overflow-hidden">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-display text-[18px] text-ink">Take payment</h2>
            <p className="text-[11px] text-muted">Settle a served ticket without leaving the counter.</p>
          </div>
          <div className="divide-y divide-line/70">
            {liveCounter
              .filter((order) => ['served', 'ready'].includes(order.status))
              .slice(0, 4)
              .map((order) => (
                <div key={order.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11.5px] text-ink">{order.orderNumber}</span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="text-[10.5px] text-muted">
                      {formatTime(order.createdAt)} · {order.items.reduce((acc, i) => acc + i.quantity, 0)} items
                    </div>
                  </div>
                  <span className="font-mono text-[12px] text-ink">{formatMoney(order.grandTotal)}</span>
                  <Link href={`/orders?focus=${order.id}`}>
                    <Button size="sm" variant={canBill ? 'primary' : 'secondary'}>
                      {canBill ? 'Checkout' : 'Open'}
                    </Button>
                  </Link>
                </div>
              ))}
            {liveCounter.filter((order) => ['served', 'ready'].includes(order.status)).length === 0 && (
              <div className="px-4 py-8 text-center">
                <UtensilsCrossed className="mx-auto h-5 w-5 text-line-strong" />
                <div className="mt-2 text-[12.5px] text-ink-soft">Nothing waiting to settle.</div>
                <div className="text-[11px] text-muted">Served counter tickets will queue up here.</div>
              </div>
            )}
          </div>
          <div className="mt-auto border-t border-line bg-bone/40 px-4 py-3">
            <div className="flex items-center gap-2 text-[11px] text-muted">
              <Banknote className="h-3.5 w-3.5" /> Cash, card, and UPI are recorded on the invoice.
            </div>
            {!canBill && (
              <p className="mt-1.5 text-[10.5px] text-muted">
                Your role can fire orders but not create invoices.
              </p>
            )}
          </div>
        </section>
      </div>

      <p className="mt-3 px-1 text-[10.5px] text-muted">
        Counter orders skip the floor but still print in the kitchen. Use the ticket to add a table
        only when the guest sits down.
      </p>
    </div>
  );
}
