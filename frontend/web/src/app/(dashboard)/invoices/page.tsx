'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Banknote,
  CircleAlert,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import type { ApiInvoice, ApiPayment } from '@/lib/types';
import {
  formatDateTime,
  formatRelative,
  formatTime,
  methodLabel,
  paiseToRupees,
  rupeesToPaise,
  titleCase,
} from '@/lib/format';
import { printInvoiceReceipt } from '@/lib/print';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Tabs, Segmented } from '@/components/ui/Tabs';
import { StatusBadge } from '@/components/ui/Badge';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type DateWindow = 'today' | '7' | '30' | 'all';

export default function InvoicesPage() {
  const { hasPermission, formatMoney, activeBranch, business } = useAuth();
  const { success, error: toastError } = useToast();
  const branchId = activeBranch?.id;

  const canView = hasPermission(Permissions.INVOICE_VIEW);
  const canPay = hasPermission(Permissions.PAYMENTS_RECORD);
  const canRefund = hasPermission(Permissions.PAYMENTS_REFUND);

  const invoices = useAsync<ApiInvoice[]>(
    () => api.get(`/invoices${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView }
  );

  const [tab, setTab] = useState('all');
  const [period, setPeriod] = useState<DateWindow>('today');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const detail = useAsync<ApiInvoice>(
    () => api.get(`/invoices/${selectedId}`),
    [selectedId],
    { enabled: Boolean(selectedId) }
  );

  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<'cash' | 'card' | 'upi'>('cash');
  const [payAmount, setPayAmount] = useState('');
  const [payReference, setPayReference] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refunding, setRefunding] = useState(false);

  const rows = useMemo(() => invoices.data || [], [invoices.data]);
  const selected = selectedId
    ? (detail.data && detail.data.id === selectedId ? detail.data : rows.find((i) => i.id === selectedId)) || null
    : null;

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const windowStart = useMemo(() => {
    if (period === 'today') return todayStart.getTime();
    if (period === 'all') return 0;
    const d = new Date(todayStart);
    d.setDate(d.getDate() - (Number(period) - 1));
    return d.getTime();
  }, [period, todayStart]);

  const inWindow = useMemo(
    () => rows.filter((invoice) => new Date(invoice.issuedAt).getTime() >= windowStart),
    [rows, windowStart]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: rows.length };
    rows.forEach((invoice) => {
      map[invoice.status] = (map[invoice.status] || 0) + 1;
    });
    return map;
  }, [rows]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return inWindow.filter((invoice) => {
      if (tab !== 'all' && invoice.status !== tab) return false;
      if (!term) return true;
      return (
        invoice.invoiceNumber.toLowerCase().includes(term) ||
        (invoice.customerName || '').toLowerCase().includes(term) ||
        (invoice.customerPhone || '').includes(term) ||
        (invoice.orderId || '').toLowerCase().includes(term)
      );
    });
  }, [inWindow, tab, search]);

  const todayInvoices = rows.filter((invoice) => new Date(invoice.issuedAt).getTime() >= todayStart.getTime());
  const collectedToday = todayInvoices.reduce((acc, invoice) => acc + invoice.paidAmount, 0);
  const outstanding = rows
    .filter((invoice) => ['pending', 'partially_paid'].includes(invoice.status))
    .reduce((acc, invoice) => acc + Math.max(0, invoice.grandTotal - invoice.paidAmount), 0);
  const average = todayInvoices.length
    ? Math.round(todayInvoices.reduce((acc, invoice) => acc + invoice.grandTotal, 0) / todayInvoices.length)
    : 0;

  const refreshAll = async (silent = true) => {
    await invoices.refresh(silent);
    if (selectedId) await detail.refresh(silent);
  };

  const openPay = (invoice: ApiInvoice) => {
    setSelectedId(invoice.id);
    setPayMethod('cash');
    setPayAmount(paiseToRupees(Math.max(0, invoice.grandTotal - invoice.paidAmount)));
    setPayReference('');
    setPayError(null);
    setPayOpen(true);
  };

  const submitPayment = async () => {
    if (!selected) return;
    const amount = rupeesToPaise(payAmount);
    const due = selected.grandTotal - selected.paidAmount;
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
      await api.post<ApiPayment>(`/invoices/${selected.id}/payments`, {
        method: payMethod,
        amount,
        reference: payReference.trim() || undefined,
        idempotencyKey:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `web-payment-${Date.now()}`,
      });
      success('Payment recorded', `${methodLabel[payMethod] || payMethod} · ${formatMoney(amount)}`);
      setPayOpen(false);
      await refreshAll(true);
    } catch (err) {
      setPayError(errorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  const refundedFor = (invoice: ApiInvoice, payment: ApiPayment) =>
    (invoice.refunds || [])
      .filter((refund) => refund.paymentId === payment.id)
      .reduce((acc, refund) => acc + refund.amount, 0);

  const refundablePayments = selected
    ? (selected.payments || [])
        .map((payment) => ({ payment, refundable: payment.amount - refundedFor(selected, payment) }))
        .filter((entry) => entry.refundable > 0)
    : [];

  const openRefund = () => {
    if (!selected) return;
    const first = refundablePayments[0];
    setRefundPaymentId(first?.payment.id || '');
    setRefundAmount(first ? paiseToRupees(first.refundable) : '');
    setRefundReason('');
    setRefundError(null);
    setRefundOpen(true);
  };

  const submitRefund = async () => {
    if (!selected) return;
    const amount = rupeesToPaise(refundAmount);
    if (!refundPaymentId) {
      setRefundError('Choose the payment to refund.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 1) {
      setRefundError('Enter a refund amount greater than zero.');
      return;
    }
    if (refundReason.trim().length < 3) {
      setRefundError('Give a short reason — it is required for the audit trail.');
      return;
    }
    setRefunding(true);
    setRefundError(null);
    try {
      await api.post(`/invoices/${selected.id}/refunds`, {
        paymentId: refundPaymentId,
        amount,
        reason: refundReason.trim(),
        idempotencyKey:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `web-refund-${Date.now()}`,
      });
      success('Refund recorded', `${formatMoney(amount)} returned to the guest.`);
      setRefundOpen(false);
      await refreshAll(true);
    } catch (err) {
      setRefundError(errorMessage(err));
    } finally {
      setRefunding(false);
    }
  };

  const print = (invoice: ApiInvoice) => {
    const opened = printInvoiceReceipt(invoice, {
      businessName: business?.name,
      branchName: activeBranch?.name,
      branchAddress: activeBranch?.address,
      currency: business?.currency,
      taxSettings: business?.taxSettings,
      branding: business?.branding,
    });
    if (!opened) toastError('Could not open the receipt', 'Allow pop-ups for this site to print.');
  };

  if (!canView) {
    return (
      <div>
        <PageHeader title="Invoices" description="Settlement, payments, and refunds." />
        <Notice tone="warning">Your role does not include invoice visibility.</Notice>
      </div>
    );
  }

  const tabItems = [
    { value: 'all', label: 'All', count: counts.all },
    { value: 'pending', label: 'Pending', count: counts.pending || 0 },
    { value: 'partially_paid', label: 'Part paid', count: counts.partially_paid || 0 },
    { value: 'paid', label: 'Paid', count: counts.paid || 0 },
    { value: 'refunded', label: 'Refunded', count: counts.refunded || 0 },
  ];

  return (
    <div>
      <PageHeader
        title="Invoices"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{counts.all} invoices on record</span>
            <span className="text-line-strong">·</span>
            <span>{formatMoney(outstanding, { showZeroDecimals: false })} outstanding</span>
          </span>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={cn('h-3.5 w-3.5', invoices.refreshing && 'animate-spin')} />}
            onClick={() => void refreshAll(true)}
          >
            Refresh
          </Button>
        }
      />

      {invoices.error && (
        <div className="mb-4">
          <Notice tone="warning">Invoices could not refresh. {invoices.error}</Notice>
        </div>
      )}

      <section className="sheet mb-4 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {[
          { label: 'Invoices today', value: String(todayInvoices.length), sub: `${counts.paid || 0} settled overall` },
          { label: 'Collected today', value: formatMoney(collectedToday, { showZeroDecimals: false }), sub: 'Payments on today’s bills' },
          { label: 'Outstanding', value: formatMoney(outstanding, { showZeroDecimals: false }), sub: `${(counts.pending || 0) + (counts.partially_paid || 0)} open bills` },
          { label: 'Average bill', value: average ? formatMoney(average, { showZeroDecimals: false }) : '—', sub: 'Today’s average' },
        ].map((stat, i) => (
          <div key={stat.label} className={cn('px-4 py-4 sm:px-5', i > 1 && 'border-t border-line sm:border-t-0')}>
            <div className="label">{stat.label}</div>
            <div className={cn('mt-1.5 font-display text-[26px] leading-none tracking-[-0.03em] mono', i === 2 && outstanding > 0 ? 'text-[#8A5B13]' : 'text-ink')}>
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
        <Segmented
          size="sm"
          value={period}
          onChange={(next) => setPeriod(next as DateWindow)}
          options={[
            { value: 'today', label: 'Today' },
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
            { value: 'all', label: 'All time' },
          ]}
        />
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Invoice number, guest, or phone"
            className="h-9 pl-9 pr-8 text-[12.5px]"
            aria-label="Search invoices"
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

      {invoices.loading && rows.length === 0 && (
        <div className="sheet space-y-2 p-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-bone/70" />
          ))}
        </div>
      )}

      {!invoices.loading && invoices.error && rows.length === 0 && (
        <ErrorState message={invoices.error} onRetry={() => void invoices.refresh()} />
      )}

      {!invoices.loading && !invoices.error && rows.length === 0 && (
        <div className="sheet paper-texture">
          <EmptyState
            title="No invoices yet"
            description="Checkout an order and it will be snapshotted into an invoice here, ready to settle."
            icon={<ReceiptText className="h-5 w-5" />}
            action={
              <Link href="/orders">
                <Button size="sm" variant="secondary">
                  Go to orders
                </Button>
              </Link>
            }
          />
        </div>
      )}

      {rows.length > 0 && (
        <section className="sheet overflow-hidden">
          <div className="hidden grid-cols-[1.2fr_1.1fr_0.5fr_0.8fr_0.9fr_0.7fr] gap-3 border-b border-line bg-bone/40 px-4 py-2 text-[10px] uppercase tracking-[0.08em] text-muted lg:grid">
            <span>Invoice</span>
            <span>Guest</span>
            <span>Items</span>
            <span className="text-right">Total</span>
            <span className="text-right">Paid</span>
            <span className="text-right">Status</span>
          </div>

          {filtered.length === 0 && (
            <EmptyState
              compact
              icon={<Search className="h-5 w-5" />}
              title="No invoices match"
              description="Try another status, time window, or search."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setTab('all');
                    setPeriod('all');
                    setSearch('');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}

          <div className="divide-y divide-line/70">
            {filtered.map((invoice) => {
              const balance = invoice.grandTotal - invoice.paidAmount;
              const paidPct = invoice.grandTotal > 0 ? Math.min(100, Math.round((invoice.paidAmount / invoice.grandTotal) * 100)) : 0;
              return (
                <button
                  key={invoice.id}
                  onClick={() => setSelectedId(invoice.id)}
                  className="block w-full text-left transition-colors hover:bg-bone/40"
                >
                  <div className="hidden grid-cols-[1.2fr_1.1fr_0.5fr_0.8fr_0.9fr_0.7fr] items-center gap-3 px-4 py-3 lg:grid">
                    <div className="min-w-0">
                      <div className="font-mono text-[11.5px] text-ink">{invoice.invoiceNumber}</div>
                      <div className="text-[10px] text-muted">
                        {formatTime(invoice.issuedAt)} · {formatRelative(invoice.issuedAt)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] text-ink-soft">{invoice.customerName || 'Walk-in guest'}</div>
                      <div className="truncate text-[10px] text-muted">{invoice.customerPhone || '—'}</div>
                    </div>
                    <div className="font-mono text-[11px] text-ink-soft">
                      {invoice.items.reduce((acc, item) => acc + item.quantity, 0)}
                    </div>
                    <div className="text-right font-mono text-[11.5px] text-ink">
                      {formatMoney(invoice.grandTotal, { showZeroDecimals: false })}
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[11px] text-ink-soft">
                        {formatMoney(invoice.paidAmount, { showZeroDecimals: false })}
                      </div>
                      <div className="ml-auto mt-1 flex h-1 w-16 overflow-hidden rounded-full bg-bone">
                        <span className={cn('h-full', paidPct >= 100 ? 'bg-sage' : 'bg-saffron')} style={{ width: `${paidPct}%` }} />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <StatusBadge status={invoice.status} />
                    </div>
                  </div>

                  <div className="px-3.5 py-3 lg:hidden">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] text-ink">{invoice.invoiceNumber}</span>
                      <StatusBadge status={invoice.status} />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] text-ink-soft">{invoice.customerName || 'Walk-in guest'}</span>
                      <span className="shrink-0 font-mono text-[12px] text-ink">
                        {formatMoney(invoice.grandTotal, { showZeroDecimals: false })}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
                      <span>
                        {formatDateTime(invoice.issuedAt)} · paid {formatMoney(invoice.paidAmount, { showZeroDecimals: false })}
                      </span>
                      {balance > 0 && <span className="shrink-0 font-mono text-oxblood">due {formatMoney(balance, { showZeroDecimals: false })}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <p className="mt-3 px-1 text-[10.5px] text-muted">
        Invoices are immutable snapshots of the ticket. Payments and refunds are appended to the
        audit trail, never edited.
      </p>

      {/* Invoice drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.invoiceNumber : 'Invoice'}
        description={
          selected
            ? `${selected.customerName || 'Walk-in guest'} · issued ${formatDateTime(selected.issuedAt)}`
            : undefined
        }
        width="max-w-xl"
        footer={
          selected ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="mr-auto"
                icon={<Printer className="h-3.5 w-3.5" />}
                onClick={() => print(selected)}
              >
                Print
              </Button>
              {canRefund && (selected.payments || []).length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={openRefund}
                  disabled={!refundablePayments.length}
                >
                  Refund
                </Button>
              )}
              {canPay && selected.grandTotal - selected.paidAmount > 0 && (
                <Button
                  size="sm"
                  icon={<Banknote className="h-3.5 w-3.5" />}
                  onClick={() => openPay(selected)}
                >
                  Record payment
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={selected.status} />
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-muted">
                  {selected.items.reduce((acc, item) => acc + item.quantity, 0)} items
                </span>
                <Button size="sm" variant="secondary" icon={<Printer className="h-3 w-3" />} onClick={() => print(selected)}>
                  Print receipt
                </Button>
              </div>
            </div>

            {detail.loading && !detail.data && (
              <div className="h-24 animate-pulse rounded-xl bg-bone" />
            )}

            <div className="rounded-xl border border-line bg-paper">
              <div className="divide-y divide-line/70">
                {selected.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`} className="flex items-start gap-2 px-3.5 py-2.5">
                    <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] text-muted">{item.quantity}×</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] text-ink">{item.nameSnapshot}</div>
                      {item.modifiers.length > 0 && (
                        <div className="text-[10px] text-muted">{item.modifiers.map((m) => m.optionName).join(' · ')}</div>
                      )}
                      <div className="text-[9.5px] text-muted">GST {item.taxRateSnapshot}%</div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-ink-soft">
                      {formatMoney(item.lineTotal, { showZeroDecimals: false })}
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
                <div className="flex justify-between text-muted">
                  <span>Paid</span>
                  <span>{formatMoney(selected.paidAmount)}</span>
                </div>
                <div className={cn('flex justify-between text-[12px] font-medium', selected.grandTotal - selected.paidAmount > 0 ? 'text-oxblood' : 'text-[#3D5233]')}>
                  <span className="font-sans">{selected.grandTotal - selected.paidAmount > 0 ? 'Balance due' : 'Settled in full'}</span>
                  <span>{formatMoney(Math.max(0, selected.grandTotal - selected.paidAmount))}</span>
                </div>
              </div>
            </div>

            {(selected.customerName || selected.customerPhone) && (
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
                <div className="bg-paper px-3 py-2.5">
                  <div className="text-[10px] text-muted">Guest</div>
                  <div className="mt-0.5 text-[12px] text-ink">{selected.customerName || '—'}</div>
                </div>
                <div className="bg-paper px-3 py-2.5">
                  <div className="text-[10px] text-muted">Phone</div>
                  <div className="mt-0.5 text-[12px] text-ink">{selected.customerPhone || '—'}</div>
                </div>
              </div>
            )}

            {(selected.payments || []).length > 0 && (
              <div className="rounded-xl border border-line">
                <div className="border-b border-line bg-bone/40 px-3.5 py-2 text-[10px] uppercase tracking-[0.08em] text-muted">
                  Payments
                </div>
                <div className="divide-y divide-line/70">
                  {(selected.payments || []).map((payment) => {
                    const refunded = refundedFor(selected, payment);
                    return (
                      <div key={payment.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="text-[11.5px] text-ink-soft">
                            {methodLabel[payment.method] || titleCase(payment.method)}
                            {payment.reference ? ` · ${payment.reference}` : ''}
                          </div>
                          <div className="text-[10px] text-muted">
                            {formatTime(payment.createdAt)}
                            {refunded > 0 ? ` · ${formatMoney(refunded)} refunded` : ''}
                          </div>
                        </div>
                        <span className="font-mono text-[11.5px] text-ink">{formatMoney(payment.amount)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(selected.refunds || []).length > 0 && (
              <div className="rounded-xl border border-[#E6C2BE] bg-red-bg/20">
                <div className="border-b border-[#E6C2BE] px-3.5 py-2 text-[10px] uppercase tracking-[0.08em] text-[#6E2427]">
                  Refunds
                </div>
                <div className="divide-y divide-[#E6C2BE]/70">
                  {(selected.refunds || []).map((refund) => (
                    <div key={refund.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-[11.5px] text-[#6E2427]">{refund.reason}</div>
                        <div className="text-[10px] text-[#6E2427]/70">{formatRelative(refund.createdAt)}</div>
                      </div>
                      <span className="font-mono text-[11.5px] text-[#6E2427]">−{formatMoney(refund.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
              <Link href={`/orders?focus=${selected.orderId}`} className="inline-flex items-center gap-1 transition-colors hover:text-ink">
                View the source ticket <ArrowUpRight className="h-3 w-3" />
              </Link>
              <span className="text-line-strong">·</span>
              <span>Issued {formatDateTime(selected.issuedAt)}</span>
              {selected.settledAt && (
                <>
                  <span className="text-line-strong">·</span>
                  <span>Settled {formatDateTime(selected.settledAt)}</span>
                </>
              )}
            </div>

            {!canPay && selected.grandTotal - selected.paidAmount > 0 && (
              <Notice tone="warning">Your role cannot record payments. Hand this bill to a cashier.</Notice>
            )}
          </div>
        )}
      </Drawer>

      {/* Payment modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record a payment"
        description={selected ? `${selected.invoiceNumber} · balance ${formatMoney(Math.max(0, selected.grandTotal - selected.paidAmount))}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)} disabled={paying}>
              Cancel
            </Button>
            <Button onClick={() => void submitPayment()} loading={paying} icon={<Banknote className="h-3.5 w-3.5" />}>
              Record payment
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 px-5 py-4">
          <div>
            <div className="label mb-1.5">Method</div>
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
          <Field label="Amount" hint={selected ? `Balance ${formatMoney(Math.max(0, selected.grandTotal - selected.paidAmount))}` : undefined}>
            <Input
              inputMode="decimal"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="font-mono"
              autoFocus
            />
          </Field>
          <Field label="Reference" hint="Optional — card last 4, UPI reference.">
            <Input value={payReference} onChange={(e) => setPayReference(e.target.value)} placeholder="—" />
          </Field>
          {payError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {payError}
            </div>
          )}
        </div>
      </Modal>

      {/* Refund modal */}
      <Modal
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        title="Record a refund"
        description="Refunds are appended to the audit trail and cannot be edited."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefundOpen(false)} disabled={refunding}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void submitRefund()} loading={refunding} icon={<RotateCcw className="h-3.5 w-3.5" />}>
              Refund
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 px-5 py-4">
          <div>
            <div className="label mb-1.5">Refund against</div>
            <div className="space-y-1.5">
              {refundablePayments.map(({ payment, refundable }) => (
                <label
                  key={payment.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 transition-colors',
                    refundPaymentId === payment.id ? 'border-saffron bg-saffron-soft/20' : 'border-line bg-card hover:border-line-strong'
                  )}
                >
                  <input
                    type="radio"
                    name="refund-payment"
                    checked={refundPaymentId === payment.id}
                    onChange={() => {
                      setRefundPaymentId(payment.id);
                      setRefundAmount(paiseToRupees(refundable));
                    }}
                    className="accent-bottle"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] text-ink">
                      {methodLabel[payment.method] || titleCase(payment.method)}
                      {payment.reference ? ` · ${payment.reference}` : ''}
                    </span>
                    <span className="block text-[10px] text-muted">{formatDateTime(payment.createdAt)}</span>
                  </span>
                  <span className="font-mono text-[11.5px] text-ink">{formatMoney(refundable)}</span>
                </label>
              ))}
            </div>
          </div>
          <Field label="Amount" required>
            <Input
              inputMode="decimal"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="Reason" required hint="Required for the audit log — at least 3 characters.">
            <Textarea
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Wrong dish, guest complaint, double charge…"
              className="min-h-[64px] text-[12.5px]"
              maxLength={200}
            />
          </Field>
          {refundError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {refundError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
