'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, Column } from '@/components/ui/Table';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch, formatPaise } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { InvoiceStatus, PaymentMethod, Permissions } from '@rms/constants';
import { ReasonDialog } from '@/components/shared/ReasonDialog';
import {
  Search,
  CheckCircle2,
  Clock,
  CreditCard,
  Banknote,
  Smartphone,
  RotateCcw,
  RefreshCw,
  FileText,
} from 'lucide-react';

interface PaymentRecord {
  id: string;
  method: PaymentMethod;
  amount: number;
  status: string;
  reference?: string;
  createdAt: string;
}

interface InvoiceRecord {
  id: string;
  orderId: string;
  invoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  items: {
    nameSnapshot: string;
    quantity: number;
    lineTotal: number;
  }[];
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  status: InvoiceStatus;
  issuedAt: string;
  settledAt?: string;
  payments?: PaymentRecord[];
  refunds?: { id: string; paymentId: string; amount: number; reason: string; createdAt: string }[];
}

export default function InvoicesPage() {
  const { activeBranch, hasPermission } = useAuth();
  const { toast } = useToast();

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(PaymentMethod.UPI);
  const [paymentAmountRupees, setPaymentAmountRupees] = useState('');
  const [paymentRef, setPaymentRef] = useState('');

  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundAmountRupees, setRefundAmountRupees] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voidTarget, setVoidTarget] = useState<InvoiceRecord | null>(null);
  const [voidBusy, setVoidBusy] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);
  const mayVoid = hasPermission(Permissions.INVOICE_VOID);

  const loadInvoices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiFetch<InvoiceRecord[]>(`/invoices?${params.toString()}`);
      setInvoices(Array.isArray(res) ? res : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load invoices');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search, activeBranch?.id]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const fetchFullInvoice = async (id: string) => {
    const detail = await apiFetch<InvoiceRecord>(`/invoices/${id}`);
    setSelectedInvoice(detail);
    return detail;
  };

  const openPaymentModal = async (invoice: InvoiceRecord) => {
    setSelectedInvoice(invoice);
    const remaining = Math.max(0, invoice.grandTotal - invoice.paidAmount);
    setPaymentAmountRupees((remaining / 100).toFixed(2));
    setPaymentRef('');
    setPaymentModalOpen(true);
  };

  const openReceiptModal = async (invoice: InvoiceRecord) => {
    try {
      await fetchFullInvoice(invoice.id);
      setReceiptModalOpen(true);
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', message: err?.message || 'Failed to load invoice details' });
    }
  };

  const openRefundModal = async (invoice: InvoiceRecord) => {
    try {
      const detail = await fetchFullInvoice(invoice.id);
      const firstPayment = detail.payments?.[0];
      if (!firstPayment) {
        toast({
          type: 'warning',
          title: 'No Payments Found',
          message: 'Record a payment before issuing a refund.',
        });
        return;
      }
      setRefundPaymentId(firstPayment.id);
      setRefundAmountRupees((Math.min(firstPayment.amount, detail.paidAmount) / 100).toFixed(2));
      setRefundReason('');
      setRefundModalOpen(true);
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', message: err?.message || 'Failed to load payments' });
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const amountPaise = Math.round(Number(paymentAmountRupees) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      toast({ type: 'error', title: 'Invalid Amount', message: 'Enter a valid amount greater than ₹0.00' });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch(`/invoices/${selectedInvoice.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          method: selectedMethod,
          amount: amountPaise,
          reference: paymentRef.trim() || undefined,
          idempotencyKey: `pay-${selectedInvoice.id}-${Date.now()}`,
        }),
      });
      setPaymentModalOpen(false);
      await loadInvoices();
      toast({
        type: 'success',
        title: 'Payment Recorded',
        message: `${formatPaise(amountPaise)} settled via ${selectedMethod.toUpperCase()}`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Payment Failed', message: err?.message || 'Unable to record payment' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoid = async (reason: string) => {
    if (!voidTarget) return;
    setVoidBusy(true);
    setVoidError(null);
    try {
      await apiFetch(`/invoices/${voidTarget.id}/void`, { method: 'POST', body: JSON.stringify({ reason }) });
      toast({
        type: 'success',
        title: 'Invoice voided',
        message: `${voidTarget.invoiceNumber} cancelled. The order can be billed again.`,
      });
      setVoidTarget(null);
      loadInvoices();
    } catch (err: any) {
      setVoidError(
        err?.code === 'INVOICE_HAS_PAYMENTS'
          ? 'Payments were recorded on this invoice. Refund them instead of voiding.'
          : err?.message || 'Could not void this invoice'
      );
    } finally {
      setVoidBusy(false);
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || !refundPaymentId) return;
    const amountPaise = Math.round(Number(refundAmountRupees) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      toast({ type: 'error', title: 'Invalid Refund Amount', message: 'Enter a positive refund amount' });
      return;
    }
    if (refundReason.trim().length < 5) {
      toast({ type: 'error', title: 'Reason Required', message: 'Audit policy requires at least 5 characters.' });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch(`/invoices/${selectedInvoice.id}/refunds`, {
        method: 'POST',
        body: JSON.stringify({
          paymentId: refundPaymentId,
          amount: amountPaise,
          reason: refundReason.trim(),
          idempotencyKey: `ref-${selectedInvoice.id}-${Date.now()}`,
        }),
      });
      setRefundModalOpen(false);
      await loadInvoices();
      toast({
        type: 'success',
        title: 'Refund Logged',
        message: `Counter-entry refund of ${formatPaise(amountPaise)} recorded.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Refund Failed', message: err?.message || 'Unable to process refund' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalSettledPaise = invoices
    .filter((inv) => inv.status === InvoiceStatus.PAID)
    .reduce((acc, inv) => acc + inv.paidAmount, 0);

  const totalPendingPaise = invoices
    .filter((inv) => inv.status === InvoiceStatus.PENDING || inv.status === InvoiceStatus.PARTIALLY_PAID)
    .reduce((acc, inv) => acc + Math.max(0, inv.grandTotal - inv.paidAmount), 0);

  const statusBadge = (status: InvoiceStatus) => {
    const styles: Record<string, string> = {
      [InvoiceStatus.PAID]: 'bg-emerald-100 text-emerald-800',
      [InvoiceStatus.PARTIALLY_PAID]: 'bg-amber-100 text-amber-800',
      [InvoiceStatus.PENDING]: 'bg-blue-100 text-blue-800',
      [InvoiceStatus.REFUNDED]: 'bg-rose-100 text-rose-800',
      [InvoiceStatus.VOIDED]: 'bg-slate-200 text-slate-700',
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${styles[status] || 'bg-slate-100'}`}>
        {status.replace(/_/g, ' ')}
      </span>
    );
  };

  const columns: Column<InvoiceRecord>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-slate-900">{row.invoiceNumber}</span>
          <p className="text-xs text-slate-500">{row.customerName || 'Walk-in Guest'}</p>
        </div>
      ),
    },
    {
      key: 'grandTotal',
      header: 'Grand Total',
      render: (row) => <span className="font-bold text-slate-900">{formatPaise(row.grandTotal)}</span>,
    },
    {
      key: 'paidAmount',
      header: 'Paid / Due',
      render: (row) => {
        const due = Math.max(0, row.grandTotal - row.paidAmount);
        return (
          <div className="text-xs">
            <div className="font-semibold text-emerald-700">Paid: {formatPaise(row.paidAmount)}</div>
            {due > 0 && <div className="text-amber-700 font-medium">Due: {formatPaise(due)}</div>}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => statusBadge(row.status),
    },
    {
      key: 'id',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => openReceiptModal(row)}>
            <FileText className="w-3.5 h-3.5 mr-1" />
            Receipt
          </Button>
          {(row.status === InvoiceStatus.PENDING || row.status === InvoiceStatus.PARTIALLY_PAID) && (
            <Button variant="primary" size="sm" onClick={() => openPaymentModal(row)}>
              Collect Pay
            </Button>
          )}
          {mayVoid && row.status === InvoiceStatus.PENDING && row.paidAmount === 0 && (
            <Button
              variant="outline"
              size="sm"
              className="text-red-700"
              onClick={() => {
                setVoidError(null);
                setVoidTarget(row);
              }}
            >
              Void
            </Button>
          )}
          {row.paidAmount > 0 && (
            <Button variant="outline" size="sm" onClick={() => openRefundModal(row)}>
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Refund
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices &amp; Settlements</h1>
          <p className="text-sm text-slate-500">
            Immutable integer-paise invoices, split payment collection &amp; audited refunds.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadInvoices} disabled={isLoading}>
          <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">Settled Revenue</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{formatPaise(totalSettledPaise)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">Pending Collection</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{formatPaise(totalPendingPaise)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">Invoices Listed</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{invoices.length}</p>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {['all', InvoiceStatus.PENDING, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.PAID, InvoiceStatus.REFUNDED].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                statusFilter === st ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'all' ? 'All' : st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-64">
          <Input
            placeholder="Search invoice # or guest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
      </div>

      {error ? (
        <ErrorState title="Could not load invoices" message={error} onRetry={loadInvoices} />
      ) : (
        <Table
          columns={columns}
          data={invoices}
          isLoading={isLoading}
          emptyTitle="No invoices found"
          emptyDescription="Checkout an active order to generate an immutable invoice."
        />
      )}

      {/* Record Payment Modal */}
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title={`Record Payment · ${selectedInvoice?.invoiceNumber || ''}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: PaymentMethod.UPI, label: 'UPI', icon: Smartphone },
              { id: PaymentMethod.CARD, label: 'Card', icon: CreditCard },
              { id: PaymentMethod.CASH, label: 'Cash', icon: Banknote },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMethod(m.id)}
                  className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 ${
                    selectedMethod === m.id
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {m.label}
                </button>
              );
            })}
          </div>
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="0.01"
            value={paymentAmountRupees}
            onChange={(e) => setPaymentAmountRupees(e.target.value)}
            required
          />
          <Input
            label="Transaction Reference (Optional)"
            placeholder="e.g. UPI-123456"
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setPaymentModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              Confirm Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Refund Modal */}
      <Modal
        isOpen={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        title={`Issue Refund · ${selectedInvoice?.invoiceNumber || ''}`}
      >
        <form onSubmit={handleRefund} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Original Payment</label>
            <select
              value={refundPaymentId}
              onChange={(e) => setRefundPaymentId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {(selectedInvoice?.payments || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.method.toUpperCase()} · {formatPaise(p.amount)} ({p.reference || p.id.slice(-6)})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Refund Amount (₹)"
            type="number"
            step="0.01"
            min="0.01"
            value={refundAmountRupees}
            onChange={(e) => setRefundAmountRupees(e.target.value)}
            required
          />
          <Input
            label="Mandatory Audit Reason"
            placeholder="e.g. Duplicate charge / item returned"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            minLength={5}
            required
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setRefundModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting} className="bg-rose-600 hover:bg-rose-700">
              Record Refund
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipt Detail Modal */}
      <Modal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        title={`Invoice Receipt · ${selectedInvoice?.invoiceNumber || ''}`}
      >
        {selectedInvoice && (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>Status: {statusBadge(selectedInvoice.status)}</span>
              <span>Issued: {new Date(selectedInvoice.issuedAt).toLocaleString()}</span>
            </div>
            <div className="border-t border-b border-slate-200 py-3 space-y-2">
              {selectedInvoice.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.quantity}x {it.nameSnapshot}
                  </span>
                  <span className="font-semibold">{formatPaise(it.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-slate-700">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPaise(selectedInvoice.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{formatPaise(selectedInvoice.taxTotal)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 text-sm pt-1 border-t border-slate-100">
                <span>Grand Total</span>
                <span>{formatPaise(selectedInvoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Total Paid</span>
                <span>{formatPaise(selectedInvoice.paidAmount)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
      <ReasonDialog
        isOpen={!!voidTarget}
        title={`Void ${voidTarget?.invoiceNumber ?? 'invoice'}?`}
        description="Use this for an unpaid invoice that was raised in error. The order goes back to billable so you can fix it and bill again. Invoices with payments must be refunded instead."
        confirmLabel="Void invoice"
        tone="danger"
        busy={voidBusy}
        error={voidError}
        onClose={() => setVoidTarget(null)}
        onConfirm={handleVoid}
      />
    </div>
  );
}
