'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Banknote,
  CircleAlert,
  RefreshCw,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync, useNow } from '@/lib/hooks';
import type { ApiInvoice, ApiOrder, ApiPayment } from '@/lib/types';
import {
  formatDuration,
  formatRelative,
  formatTime,
  methodLabel,
  orderTypeLabel,
  paiseToRupees,
  rupeesToPaise,
  titleCase,
} from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import { Segmented } from '@/components/ui/Tabs';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type OrderType = 'dine_in' | 'takeaway' | 'delivery' | 'room_service';

const liveStatuses = ['placed', 'preparing', 'ready', 'served'];
const cancellable = ['draft', 'placed', 'preparing', 'ready'];

const statusAccent: Record<string, string> = {
  draft: 'border-l-line-strong',
  placed: 'border-l-[#E3C68C]',
  preparing: 'border-l-saffron',
  ready: 'border-l-sage',
  served: 'border-l-[#8FA9BB]',
  closed: 'border-l-line',
  cancelled: 'border-l-oxblood',
};

function kitchenTone(status?: string) {
  if (status === 'ready') return 'sage' as const;
  if (status === 'preparing') return 'amber' as const;
  if (status === 'served') return 'blue' as const;
  if (status === 'cancelled') return 'red' as const;
  return 'neutral' as const;
}

export default function OrdersPage() {
  const { hasPermission, formatMoney, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();
  const now = useNow(15000);
  const branchId = activeBranch?.id;

  const canView = hasPermission(Permissions.ORDERS_VIEW);
  const canUpdate = hasPermission(Permissions.ORDERS_UPDATE);
  const canCancel = hasPermission(Permissions.ORDERS_CANCEL);
  const canBill = hasPermission(Permissions.INVOICE_CREATE);
  const canPay = hasPermission(Permissions.PAYMENTS_RECORD);
  const canCreate = hasPermission(Permissions.ORDERS_CREATE);

  const orders = useAsync<ApiOrder[]>(() => api.get(`/orders${buildQuery({ limit: 100 })}`), [branchId], {
    enabled: canView,
    pollMs: 12000,
  });

  const [tab, setTab] = useState('live');
  const [orderType, setOrderType] = useState<'all' | OrderType>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [cancelOrder, setCancelOrder] = useState<ApiOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [checkoutOrder, setCheckoutOrder] = useState<ApiOrder | null>(null);
  const [checkoutForm, setCheckoutForm] = useState({ customerName: '', customerPhone: '' });
  const [checkoutInvoice, setCheckoutInvoice] = useState<ApiInvoice | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [payMethod, setPayMethod] = useState<'cash' | 'card' | 'upi'>('cash');
  const [payAmount, setPayAmount] = useState('');
  const [payReference, setPayReference] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const focus = new URLSearchParams(window.location.search).get('focus');
    if (focus) setSelectedId(focus);
  }, []);

  const rows = useMemo(() => orders.data || [], [orders.data]);

  const ageOf = (order: ApiOrder) =>
    Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 1000));

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: rows.length, live: 0 };
    rows.forEach((order) => {
      map[order.status] = (map[order.status] || 0) + 1;
      if (liveStatuses.includes(order.status)) map.live += 1;
    });
    return map;
  }, [rows]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((order) => {
      if (tab === 'live' && !liveStatuses.includes(order.status)) return false;
      if (tab !== 'all' && tab !== 'live' && order.status !== tab) return false;
      if (orderType !== 'all' && order.orderType !== orderType) return false;
      if (!term) return true;
      return (
        order.orderNumber.toLowerCase().includes(term) ||
        (order.tableName || '').toLowerCase().includes(term) ||
        order.items.some((item) => item.name.toLowerCase().includes(term))
      );
    });
  }, [rows, tab, orderType, search]);

  const live = rows.filter((order) => liveStatuses.includes(order.status));
  const openValue = live.reduce((acc, order) => acc + order.grandTotal, 0);
  const inKitchen = live.filter((order) => ['placed', 'preparing'].includes(order.status)).length;
  const ready = live.filter((order) => order.status === 'ready').length;

  const selected = selectedId ? rows.find((order) => order.id === selectedId) || null : null;

  const refresh = async (silent = true) => {
    await orders.refresh(silent);
  };

  const moveOrder = async (order: ApiOrder, status: string, label: string) => {
    setBusy(status);
    try {
      await api.patch(`/orders/${order.id}/status`, { status });
      success(label, `${order.orderNumber} · ${titleCase(status)}`);
      await refresh(true);
    } catch (err) {
      toastError('Could not move the order', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const openCancel = (order: ApiOrder) => {
    setCancelOrder(order);
    setCancelReason('');
    setCancelError(null);
  };

  const submitCancel = async () => {
    if (!cancelOrder) return;
    setCancelling(true);
    setCancelError(null);
    try {
      await api.patch(`/orders/${cancelOrder.id}/status`, {
        status: 'cancelled',
        reason: cancelReason.trim() || undefined,
      });
      success('Order cancelled', `${cancelOrder.orderNumber} is off the pass.`);
      setCancelOrder(null);
      setSelectedId(null);
      await refresh(true);
    } catch (err) {
      setCancelError(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const openCheckout = (order: ApiOrder) => {
    setCheckoutOrder(order);
    setCheckoutForm({ customerName: '', customerPhone: '' });
    setCheckoutInvoice(null);
    setCheckoutError(null);
    setPayMethod('cash');
    setPayAmount(paiseToRupees(order.grandTotal));
    setPayReference('');
    setPayError(null);
  };

  const createInvoice = async () => {
    if (!checkoutOrder) return;
    setCheckingOut(true);
    setCheckoutError(null);
    try {
      const invoice = await api.post<ApiInvoice>(`/orders/${checkoutOrder.id}/checkout`, {
        customerName: checkoutForm.customerName.trim() || undefined,
        customerPhone: checkoutForm.customerPhone.trim() || undefined,
        idempotencyKey:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `web-checkout-${Date.now()}`,
      });
      setCheckoutInvoice(invoice);
      setPayAmount(paiseToRupees(Math.max(0, invoice.grandTotal - invoice.paidAmount)));
      success('Invoice created', `${invoice.invoiceNumber} · ${formatMoney(invoice.grandTotal)}`);
      await refresh(true);
    } catch (err) {
      setCheckoutError(errorMessage(err));
    } finally {
      setCheckingOut(false);
    }
  };

  const recordPayment = async () => {
    if (!checkoutInvoice) return;
    const amount = rupeesToPaise(payAmount);
    const due = checkoutInvoice.grandTotal - checkoutInvoice.paidAmount;
    if (!Number.isFinite(amount) || amount < 1) {
      setPayError('Enter a payment amount greater than zero.');
      return;
    }
    if (amount > due) {
      setPayError(`The balance due is ${formatMoney(due)}.`);
      return;
    }
    setPaying(true);
    setPayError(null);
    try {
      await api.post<ApiPayment>(`/invoices/${checkoutInvoice.id}/payments`, {
        method: payMethod,
        amount,
        reference: payReference.trim() || undefined,
        idempotencyKey:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `web-payment-${Date.now()}`,
      });
      const updated = await api.get<ApiInvoice>(`/invoices/${checkoutInvoice.id}`);
      setCheckoutInvoice(updated);
      setPayReference('');
      const balance = updated.grandTotal - updated.paidAmount;
      setPayAmount(paiseToRupees(Math.max(0, balance)));
      success(
        balance <= 0 ? 'Invoice settled' : 'Payment recorded',
        `${methodLabel[payMethod] || payMethod} · ${formatMoney(amount)}`
      );
      await refresh(true);
    } catch (err) {
      setPayError(errorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  if (!canView) {
    return (
      <div>
        <PageHeader title="Orders" description="Every ticket, from fire to settlement." />
        <Notice tone="warning">Your role does not include order visibility.</Notice>
      </div>
    );
  }

  const tabItems = [
    { value: 'live', label: 'Live', count: counts.live },
    { value: 'placed', label: 'Placed', count: counts.placed || 0 },
    { value: 'preparing', label: 'Preparing', count: counts.preparing || 0 },
    { value: 'ready', label: 'Ready', count: counts.ready || 0 },
    { value: 'served', label: 'Served', count: counts.served || 0 },
    { value: 'closed', label: 'Closed', count: counts.closed || 0 },
    { value: 'cancelled', label: 'Cancelled', count: counts.cancelled || 0 },
    { value: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div>
      <PageHeader
        title="Orders"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{live.length} live tickets</span>
            <span className="text-line-strong">·</span>
            <span>{formatMoney(openValue, { showZeroDecimals: false })} on the floor</span>
            <span className="text-line-strong">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sage animate-pulse-dot" /> Updating live
            </span>
          </span>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', orders.refreshing && 'animate-spin')} />}
              onClick={() => void refresh(true)}
            >
              Refresh
            </Button>
            {canCreate && (
              <Link href="/qsr">
                <Button variant="dark" size="sm" icon={<UtensilsCrossed className="h-3.5 w-3.5" />}>
                  New order
                </Button>
              </Link>
            )}
          </>
        }
      />

      {orders.error && (
        <div className="mb-4">
          <Notice tone="warning">The order book could not refresh. {orders.error}</Notice>
        </div>
      )}

      <section className="sheet mb-4 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {[
          { label: 'Live tickets', value: String(live.length), sub: `${counts.served || 0} served, awaiting bill` },
          { label: 'In the kitchen', value: String(inKitchen), sub: `${counts.placed || 0} new · ${counts.preparing || 0} cooking` },
          { label: 'Ready to serve', value: String(ready), sub: ready ? 'Call the pass' : 'Nothing waiting' },
          { label: 'Open value', value: formatMoney(openValue, { showZeroDecimals: false }), sub: 'Before settlement' },
        ].map((stat, i) => (
          <div key={stat.label} className={cn('px-4 py-4 sm:px-5', i > 1 && 'border-t border-line sm:border-t-0')}>
            <div className="label">{stat.label}</div>
            <div className={cn('mt-1.5 font-display text-[26px] leading-none tracking-[-0.03em] mono', i === 2 && ready > 0 ? 'text-[#3D5233]' : 'text-ink')}>
              {stat.value}
            </div>
            <div className="mt-1 text-[11px] text-muted">{stat.sub}</div>
          </div>
        ))}
      </section>

      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} items={tabItems} />
      </div>

      <div className="sheet mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            value={orderType}
            onChange={(next) => setOrderType(next as 'all' | OrderType)}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'dine_in', label: 'Dine-in' },
              { value: 'takeaway', label: 'Takeaway' },
              { value: 'delivery', label: 'Delivery' },
              { value: 'room_service', label: 'Room' },
            ]}
          />
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order number, table, or dish"
            className="h-9 pl-9 pr-8 text-[12.5px]"
            aria-label="Search orders"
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

      {orders.loading && rows.length === 0 && (
        <div className="sheet space-y-2 p-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-bone/70" />
          ))}
        </div>
      )}

      {!orders.loading && orders.error && rows.length === 0 && (
        <ErrorState message={orders.error} onRetry={() => void orders.refresh()} />
      )}

      {!orders.loading && !orders.error && rows.length === 0 && (
        <div className="sheet paper-texture">
          <EmptyState
            title="No orders yet"
            description="Tickets land here the moment they fire — from the floor, the counter, or a guest's phone."
            icon={<UtensilsCrossed className="h-5 w-5" />}
            action={
              canCreate ? (
                <Link href="/qsr">
                  <Button size="sm">Start an order</Button>
                </Link>
              ) : undefined
            }
          />
        </div>
      )}

      {rows.length > 0 && (
        <section className="sheet overflow-hidden">
          <div className="hidden grid-cols-[1.5fr_1.1fr_0.9fr_0.9fr_0.7fr] gap-3 border-b border-line bg-bone/40 px-4 py-2 text-[10px] uppercase tracking-[0.08em] text-muted md:grid">
            <span>Ticket</span>
            <span>Where</span>
            <span>Items</span>
            <span className="text-right">Total</span>
            <span className="text-right">Status</span>
          </div>

          {filtered.length === 0 && (
            <EmptyState
              compact
              icon={<Search className="h-5 w-5" />}
              title="No tickets match"
              description="Try another status, order type, or search term."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setTab('all');
                    setOrderType('all');
                    setSearch('');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}

          <div className="divide-y divide-line/70">
            {filtered.map((order) => {
              const age = ageOf(order);
              const late = liveStatuses.includes(order.status) && age > 45 * 60;
              const itemCount = order.items.reduce((acc, item) => acc + item.quantity, 0);
              return (
                <button
                  key={order.id}
                  onClick={() => setSelectedId(order.id)}
                  className={cn(
                    'group block w-full border-l-2 text-left transition-colors hover:bg-bone/40',
                    statusAccent[order.status] || 'border-l-line'
                  )}
                >
                  {/* Desktop ledger row */}
                  <div className="hidden grid-cols-[1.5fr_1.1fr_0.9fr_0.9fr_0.7fr] items-center gap-3 px-4 py-3 md:grid">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-ink">{order.orderNumber}</span>
                        <span className={cn('font-mono text-[10px]', late ? 'text-oxblood' : 'text-muted')}>
                          {formatDuration(age)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-muted">{formatRelative(order.createdAt)}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] text-ink-soft">
                        {order.tableName ? `Table ${order.tableName}` : orderTypeLabel[order.orderType]}
                      </div>
                      <div className="text-[10px] text-muted">
                        {order.tableName ? `${orderTypeLabel[order.orderType]} · ${order.tableFloor || 'Floor'}` : titleCase(order.orderType)}
                      </div>
                    </div>
                    <div className="min-w-0 text-[11.5px] text-ink-soft">
                      <span className="font-mono">{itemCount}</span> item{itemCount === 1 ? '' : 's'}
                      <div className="truncate text-[10px] text-muted">
                        {order.items.slice(0, 2).map((item) => `${item.quantity}× ${item.name}`).join(' · ') || '—'}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[12px] text-ink">
                      {formatMoney(order.grandTotal, { showZeroDecimals: false })}
                    </div>
                    <div className="flex justify-end">
                      <StatusBadge status={order.status} />
                    </div>
                  </div>

                  {/* Mobile row */}
                  <div className="px-3.5 py-3 md:hidden">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] text-ink">{order.orderNumber}</span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] text-ink-soft">
                        {order.tableName ? `Table ${order.tableName}` : orderTypeLabel[order.orderType]} · {itemCount} items
                      </span>
                      <span className="shrink-0 font-mono text-[12px] text-ink">
                        {formatMoney(order.grandTotal, { showZeroDecimals: false })}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
                      <span className="truncate">{order.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}</span>
                      <span className={cn('shrink-0 font-mono', late && 'text-oxblood')}>{formatDuration(age)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <p className="mt-3 px-1 text-[10.5px] text-muted">
        Showing the latest {rows.length} tickets for {activeBranch?.name}. Statuses follow service:
        placed → preparing → ready → served → settled.
      </p>

      {/* Order drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.orderNumber : 'Order'}
        description={
          selected
            ? `${selected.tableName ? `Table ${selected.tableName} · ` : ''}${orderTypeLabel[selected.orderType]} · ${formatTime(selected.createdAt)}`
            : undefined
        }
        width="max-w-xl"
        footer={
          selected ? (
            <>
              {canCancel && cancellable.includes(selected.status) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mr-auto text-oxblood hover:bg-red-bg"
                  onClick={() => openCancel(selected)}
                >
                  Cancel order
                </Button>
              )}
              {selected.status === 'placed' && canUpdate && (
                <Button
                  size="sm"
                  loading={busy === 'preparing'}
                  onClick={() => void moveOrder(selected, 'preparing', 'Cooking started')}
                >
                  Start preparing
                </Button>
              )}
              {selected.status === 'preparing' && canUpdate && (
                <Button
                  size="sm"
                  loading={busy === 'ready'}
                  onClick={() => void moveOrder(selected, 'ready', 'Order ready')}
                >
                  Mark ready
                </Button>
              )}
              {selected.status === 'ready' && canUpdate && (
                <Button
                  size="sm"
                  loading={busy === 'served'}
                  onClick={() => void moveOrder(selected, 'served', 'Order served')}
                >
                  Mark served
                </Button>
              )}
              {selected.status === 'served' && canBill && (
                <Button
                  size="sm"
                  icon={<Banknote className="h-3.5 w-3.5" />}
                  onClick={() => openCheckout(selected)}
                >
                  Checkout
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={selected.status} />
              <span className="font-mono text-[11px] text-muted">
                opened {formatRelative(selected.createdAt)} · {formatDuration(ageOf(selected))}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {liveStatuses.map((status, idx) => {
                const currentIdx = liveStatuses.indexOf(selected.status);
                const done = currentIdx >= idx && currentIdx !== -1;
                return (
                  <span
                    key={status}
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[10px]',
                      done ? 'border-line-strong bg-bone text-ink-soft' : 'border-line bg-card text-muted/60'
                    )}
                  >
                    {titleCase(status)}
                  </span>
                );
              })}
              {!liveStatuses.includes(selected.status) && <StatusBadge status={selected.status} />}
            </div>

            <div className="rounded-xl border border-line bg-paper">
              <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2.5">
                <div className="text-[11px] font-medium text-ink-soft">
                  {selected.tableName ? `Table ${selected.tableName}` : orderTypeLabel[selected.orderType]}
                </div>
                <div className="font-mono text-[10.5px] text-muted">
                  {selected.items.reduce((acc, i) => acc + i.quantity, 0)} items
                </div>
              </div>
              <div className="divide-y divide-line/70">
                {selected.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`} className="flex items-start gap-2 px-3.5 py-2.5">
                    <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] text-muted">{item.quantity}×</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] leading-snug text-ink">{item.name}</span>
                        {item.kitchenStatus && (
                          <Badge tone={kitchenTone(item.kitchenStatus)}>{titleCase(item.kitchenStatus)}</Badge>
                        )}
                      </div>
                      {item.modifiers.length > 0 && (
                        <div className="text-[10px] text-muted">
                          {item.modifiers.map((m) => m.optionName).join(' · ')}
                        </div>
                      )}
                      {item.notes && <div className="text-[10px] italic text-muted">“{item.notes}”</div>}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-ink-soft">
                      {formatMoney(item.priceInPaise * item.quantity, { showZeroDecimals: false })}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-dashed border-line px-3.5 py-2.5 font-mono text-[11px]">
                <div className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span>{formatMoney(selected.subtotal)}</span>
                </div>
                {selected.taxTotal > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Tax</span>
                    <span>{formatMoney(selected.taxTotal)}</span>
                  </div>
                )}
                {selected.serviceCharge > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Service charge</span>
                    <span>{formatMoney(selected.serviceCharge)}</span>
                  </div>
                )}
                {selected.discountTotal > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Discount</span>
                    <span>-{formatMoney(selected.discountTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-[13px] font-medium text-ink">
                  <span className="font-sans">Total</span>
                  <span>{formatMoney(selected.grandTotal)}</span>
                </div>
              </div>
            </div>

            {selected.notes && (
              <div className="rounded-lg border border-[#EAD3A1] bg-amber-bg/50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#6B4710]">
                <span className="font-medium">Note for the kitchen · </span>
                {selected.notes}
              </div>
            )}

            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
              {[
                ['Order type', orderTypeLabel[selected.orderType]],
                ['Created', formatTime(selected.createdAt)],
                ['Last update', formatRelative(selected.updatedAt)],
                ['Ticket', selected.id.slice(-6).toUpperCase()],
              ].map(([label, value]) => (
                <div key={label} className="bg-paper px-3 py-2.5">
                  <div className="text-[10px] text-muted">{label}</div>
                  <div className="mt-0.5 text-[12px] text-ink">{value}</div>
                </div>
              ))}
            </div>

            {selected.status === 'served' && canBill && (
              <Button className="w-full" onClick={() => openCheckout(selected)}>
                Checkout & settle
              </Button>
            )}
            {selected.status === 'served' && !canBill && (
              <Notice>Your role can't create invoices. Ask a cashier or manager to settle this ticket.</Notice>
            )}
            {selected.status === 'cancelled' && (
              <Notice tone="danger">This ticket was cancelled. The kitchen and floor have been released.</Notice>
            )}
            {selected.status === 'closed' && (
              <Notice tone="success">This ticket is closed and settled.</Notice>
            )}
            {selected.tableName && (
              <Link
                href="/tables"
                className="inline-flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink"
              >
                Back to the floor plan <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}
      </Drawer>

      {/* Cancel modal */}
      <Modal
        open={Boolean(cancelOrder)}
        onClose={() => setCancelOrder(null)}
        title={cancelOrder ? `Cancel ${cancelOrder.orderNumber}?` : 'Cancel order?'}
        description="This pulls the ticket from the kitchen and frees the table. It cannot be undone."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOrder(null)} disabled={cancelling}>
              Keep the order
            </Button>
            <Button variant="danger" onClick={() => void submitCancel()} loading={cancelling}>
              Cancel order
            </Button>
          </>
        }
      >
        <div className="space-y-3 px-5 py-4">
          {cancelOrder && (
            <div className="rounded-lg border border-line bg-paper px-3 py-2.5 text-[12px] text-ink-soft">
              {cancelOrder.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
              <div className="mt-1 font-mono text-[11px] text-muted">{formatMoney(cancelOrder.grandTotal)}</div>
            </div>
          )}
          <Field label="Reason" hint="Optional, but useful for the audit trail.">
            <Textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Guest left, wrong table, duplicate ticket…"
              className="min-h-[64px] text-[12.5px]"
              maxLength={240}
            />
          </Field>
          {cancelError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {cancelError}
            </div>
          )}
        </div>
      </Modal>

      {/* Checkout / settle modal */}
      <Modal
        open={Boolean(checkoutOrder)}
        onClose={() => {
          setCheckoutOrder(null);
          setCheckoutInvoice(null);
        }}
        title={
          checkoutInvoice
            ? `Invoice ${checkoutInvoice.invoiceNumber}`
            : checkoutOrder
              ? `Checkout ${checkoutOrder.orderNumber}`
              : 'Checkout'
        }
        description={
          checkoutInvoice
            ? checkoutInvoice.status === 'paid'
              ? 'Settled in full. The table and ticket are closed.'
              : 'The invoice is open. Record a payment to settle the balance.'
            : 'Checkout snapshots the ticket into an invoice. The guest details are optional.'
        }
        size="md"
        footer={
          !checkoutInvoice ? (
            <>
              <Button variant="secondary" onClick={() => setCheckoutOrder(null)} disabled={checkingOut}>
                Cancel
              </Button>
              <Button onClick={() => void createInvoice()} loading={checkingOut} icon={<Banknote className="h-3.5 w-3.5" />}>
                Create invoice
              </Button>
            </>
          ) : (
            <>
              <Link href={`/invoices?focus=${checkoutInvoice.id}`} className="mr-auto">
                <Button variant="ghost" size="sm">
                  Open in invoices
                </Button>
              </Link>
              {checkoutInvoice.grandTotal - checkoutInvoice.paidAmount > 0 && canPay ? (
                <Button onClick={() => void recordPayment()} loading={paying} icon={<Banknote className="h-3.5 w-3.5" />}>
                  Record payment
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setCheckoutOrder(null);
                    setCheckoutInvoice(null);
                    setSelectedId(null);
                  }}
                >
                  Done
                </Button>
              )}
            </>
          )
        }
      >
        <div className="space-y-4 px-5 py-4">
          {!checkoutInvoice && checkoutOrder && (
            <>
              <div className="rounded-xl border border-line bg-paper px-4 py-3">
                <div className="flex items-center justify-between text-[12px] text-ink-soft">
                  <span>{checkoutOrder.tableName ? `Table ${checkoutOrder.tableName}` : orderTypeLabel[checkoutOrder.orderType]}</span>
                  <span className="font-mono">{checkoutOrder.orderNumber}</span>
                </div>
                <div className="mt-2 space-y-1 border-t border-dashed border-line pt-2 font-mono text-[11px]">
                  <div className="flex justify-between text-muted">
                    <span>Subtotal</span>
                    <span>{formatMoney(checkoutOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Tax & service</span>
                    <span>{formatMoney(checkoutOrder.taxTotal + checkoutOrder.serviceCharge)}</span>
                  </div>
                  <div className="flex justify-between pt-1 text-[13px] font-medium text-ink">
                    <span className="font-sans">Amount due</span>
                    <span>{formatMoney(checkoutOrder.grandTotal)}</span>
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Guest name" hint="Optional.">
                  <Input
                    value={checkoutForm.customerName}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, customerName: e.target.value })}
                    placeholder="For the invoice"
                  />
                </Field>
                <Field label="Phone" hint="Optional.">
                  <Input
                    value={checkoutForm.customerPhone}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, customerPhone: e.target.value })}
                    placeholder="+91…"
                    inputMode="tel"
                  />
                </Field>
              </div>
              {checkoutError && (
                <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {checkoutError}
                </div>
              )}
            </>
          )}

          {checkoutInvoice && (
            <>
              <div className="rounded-xl border border-line bg-paper">
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <div>
                    <div className="font-mono text-[12px] text-ink">{checkoutInvoice.invoiceNumber}</div>
                    <div className="text-[10.5px] text-muted">
                      Issued {formatTime(checkoutInvoice.issuedAt)}
                      {checkoutInvoice.customerName ? ` · ${checkoutInvoice.customerName}` : ''}
                    </div>
                  </div>
                  <StatusBadge status={checkoutInvoice.status} />
                </div>
                <div className="grid grid-cols-3 divide-x divide-line">
                  {[
                    ['Total', formatMoney(checkoutInvoice.grandTotal)],
                    ['Paid', formatMoney(checkoutInvoice.paidAmount)],
                    ['Balance', formatMoney(checkoutInvoice.grandTotal - checkoutInvoice.paidAmount)],
                  ].map(([label, value], i) => (
                    <div key={label} className="px-3 py-2.5">
                      <div className="text-[10px] text-muted">{label}</div>
                      <div className={cn('mt-0.5 font-mono text-[12px]', i === 2 && checkoutInvoice.grandTotal - checkoutInvoice.paidAmount > 0 ? 'text-oxblood' : 'text-ink')}>
                        {value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {checkoutInvoice.payments && checkoutInvoice.payments.length > 0 && (
                <div className="rounded-lg border border-line">
                  <div className="border-b border-line px-3.5 py-2 text-[10px] uppercase tracking-[0.08em] text-muted">
                    Payments
                  </div>
                  <div className="divide-y divide-line/70">
                    {checkoutInvoice.payments.map((payment) => (
                      <div key={payment.id} className="flex items-center justify-between px-3.5 py-2 text-[11.5px]">
                        <span className="text-ink-soft">
                          {methodLabel[payment.method] || payment.method}
                          {payment.reference ? ` · ${payment.reference}` : ''}
                        </span>
                        <span className="font-mono text-ink">{formatMoney(payment.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {checkoutInvoice.grandTotal - checkoutInvoice.paidAmount > 0 ? (
                canPay ? (
                  <div className="space-y-3">
                    <div>
                      <div className="label mb-1.5">Payment method</div>
                      <Segmented
                        value={payMethod}
                        onChange={(next) => setPayMethod(next as 'cash' | 'card' | 'upi')}
                        options={[
                          { value: 'cash', label: 'Cash' },
                          { value: 'card', label: 'Card' },
                          { value: 'upi', label: 'UPI' },
                        ]}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Amount" hint={`Balance ${formatMoney(checkoutInvoice.grandTotal - checkoutInvoice.paidAmount)}`}>
                        <Input
                          inputMode="decimal"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="font-mono"
                        />
                      </Field>
                      <Field label="Reference" hint="Optional — card last 4, UPI ref.">
                        <Input
                          value={payReference}
                          onChange={(e) => setPayReference(e.target.value)}
                          placeholder="—"
                        />
                      </Field>
                    </div>
                    {payError && (
                      <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
                        <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {payError}
                      </div>
                    )}
                  </div>
                ) : (
                  <Notice tone="warning">
                    The invoice is open. Your role can't record payments — hand this to the cashier.
                  </Notice>
                )
              ) : (
                <Notice tone="success">Paid in full. Nothing else to collect.</Notice>
              )}
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
