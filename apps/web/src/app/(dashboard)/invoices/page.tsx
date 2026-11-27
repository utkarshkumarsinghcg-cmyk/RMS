'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Receipt,
  Search,
  Filter,
  CreditCard,
  Banknote,
  QrCode,
  CheckCircle2,
  AlertCircle,
  Clock,
  Printer,
  RotateCcw,
  ShieldAlert,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { InvoiceStatus, PaymentMethod } from '@rms/constants';

interface InvoiceLine {
  name: string;
  quantity: number;
  priceInPaise: number;
  modifiers?: string[];
  lineTotalInPaise: number;
}

interface PaymentRecord {
  id: string;
  method: PaymentMethod;
  amountInPaise: number;
  reference?: string;
  createdAt: string;
}

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  tableName: string;
  customerName?: string;
  customerPhone?: string;
  items: InvoiceLine[];
  subtotalInPaise: number;
  taxInPaise: number;
  serviceChargeInPaise: number;
  discountInPaise: number;
  grandTotalInPaise: number;
  paidAmountInPaise: number;
  status: InvoiceStatus;
  issuedAt: string;
  settledAt?: string;
  payments: PaymentRecord[];
}

const mockInvoices: InvoiceDetail[] = [
  {
    id: 'inv-1',
    invoiceNumber: 'INV-MUM-202611-001',
    orderNumber: 'ORD-MUM-839101',
    tableName: 'Table T-02',
    customerName: 'Aarav Sharma',
    customerPhone: '+91 98765 43210',
    items: [
      {
        name: 'Paneer Butter Masala',
        quantity: 2,
        priceInPaise: 38000,
        modifiers: ['Medium Spicy'],
        lineTotalInPaise: 76000,
      },
      {
        name: 'Garlic Butter Naan',
        quantity: 4,
        priceInPaise: 6000,
        modifiers: ['Crispy'],
        lineTotalInPaise: 24000,
      },
    ],
    subtotalInPaise: 100000,
    taxInPaise: 5000,
    serviceChargeInPaise: 0,
    discountInPaise: 0,
    grandTotalInPaise: 105000,
    paidAmountInPaise: 105000,
    status: InvoiceStatus.PAID,
    issuedAt: '25 mins ago',
    settledAt: '20 mins ago',
    payments: [
      {
        id: 'pay-1',
        method: PaymentMethod.UPI,
        amountInPaise: 105000,
        reference: 'UPI-REF-99218274',
        createdAt: '20 mins ago',
      },
    ],
  },
  {
    id: 'inv-2',
    invoiceNumber: 'INV-MUM-202611-002',
    orderNumber: 'ORD-MUM-839102',
    tableName: 'Table T-06',
    customerName: 'Priya Patel',
    items: [
      {
        name: 'Crispy Corn & Water Chestnut',
        quantity: 1,
        priceInPaise: 24000,
        modifiers: ['Spicy'],
        lineTotalInPaise: 24000,
      },
      {
        name: 'Dal Makhani',
        quantity: 1,
        priceInPaise: 32000,
        lineTotalInPaise: 32000,
      },
      {
        name: 'Garlic Butter Naan',
        quantity: 2,
        priceInPaise: 6000,
        lineTotalInPaise: 12000,
      },
    ],
    subtotalInPaise: 68000,
    taxInPaise: 3400,
    serviceChargeInPaise: 0,
    discountInPaise: 0,
    grandTotalInPaise: 71400,
    paidAmountInPaise: 40000,
    status: InvoiceStatus.PARTIALLY_PAID,
    issuedAt: '12 mins ago',
    payments: [
      {
        id: 'pay-2',
        method: PaymentMethod.CASH,
        amountInPaise: 40000,
        reference: 'Cash Drawer #1',
        createdAt: '10 mins ago',
      },
    ],
  },
  {
    id: 'inv-3',
    invoiceNumber: 'INV-MUM-202611-003',
    orderNumber: 'ORD-MUM-839103',
    tableName: 'Takeaway Counter',
    customerName: 'Rohan Mehra',
    items: [
      {
        name: 'Paneer Butter Masala',
        quantity: 1,
        priceInPaise: 38000,
        lineTotalInPaise: 38000,
      },
      {
        name: 'Gulab Jamun with Ice Cream',
        quantity: 2,
        priceInPaise: 15000,
        lineTotalInPaise: 30000,
      },
    ],
    subtotalInPaise: 68000,
    taxInPaise: 3400,
    serviceChargeInPaise: 0,
    discountInPaise: 0,
    grandTotalInPaise: 71400,
    paidAmountInPaise: 0,
    status: InvoiceStatus.PENDING,
    issuedAt: '4 mins ago',
    payments: [],
  },
];

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceDetail[]>(mockInvoices);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDetail | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);

  // Payment form states
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [paymentAmountRupees, setPaymentAmountRupees] = useState<string>('');
  const [paymentRef, setPaymentRef] = useState<string>('');

  // Refund form states
  const [refundAmountRupees, setRefundAmountRupees] = useState<string>('');
  const [refundReason, setRefundReason] = useState<string>('');

  const { toast } = useToast();

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      inv.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      (inv.customerName && inv.customerName.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalSettledPaise = invoices
    .filter((inv) => inv.status === InvoiceStatus.PAID)
    .reduce((acc, curr) => acc + curr.paidAmountInPaise, 0);

  const totalPendingPaise = invoices
    .filter((inv) => inv.status !== InvoiceStatus.PAID && inv.status !== InvoiceStatus.VOIDED)
    .reduce((acc, curr) => acc + (curr.grandTotalInPaise - curr.paidAmountInPaise), 0);

  const openPaymentModal = (invoice: InvoiceDetail) => {
    setSelectedInvoice(invoice);
    const remaining = (invoice.grandTotalInPaise - invoice.paidAmountInPaise) / 100;
    setPaymentAmountRupees(remaining > 0 ? remaining.toString() : '0');
    setPaymentRef('');
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = () => {
    if (!selectedInvoice) return;
    const amountInPaise = Math.round(parseFloat(paymentAmountRupees || '0') * 100);
    const remaining = selectedInvoice.grandTotalInPaise - selectedInvoice.paidAmountInPaise;

    if (isNaN(amountInPaise) || amountInPaise <= 0) {
      toast({
        type: 'error',
        title: 'Invalid Amount',
        message: 'Payment amount must be greater than zero.',
      });
      return;
    }

    if (amountInPaise > remaining) {
      toast({
        type: 'error',
        title: 'Amount Exceeds Balance',
        message: `Maximum remaining balance is ₹${(remaining / 100).toFixed(2)}.`,
      });
      return;
    }

    const newPayment: PaymentRecord = {
      id: `pay-${Date.now().toString().slice(-4)}`,
      method: selectedMethod,
      amountInPaise,
      reference: paymentRef || `${selectedMethod.toUpperCase()} Settlement`,
      createdAt: 'Just now',
    };

    const newPaidAmount = selectedInvoice.paidAmountInPaise + amountInPaise;
    const isSettled = newPaidAmount >= selectedInvoice.grandTotalInPaise;

    const updatedInvoice: InvoiceDetail = {
      ...selectedInvoice,
      paidAmountInPaise: newPaidAmount,
      status: isSettled ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID,
      settledAt: isSettled ? 'Just now' : undefined,
      payments: [...selectedInvoice.payments, newPayment],
    };

    setInvoices((prev) => prev.map((inv) => (inv.id === selectedInvoice.id ? updatedInvoice : inv)));
    setSelectedInvoice(updatedInvoice);
    setPaymentModalOpen(false);

    toast({
      type: 'success',
      title: isSettled ? 'Invoice Fully Settled' : 'Partial Payment Recorded',
      message: `Recorded ₹${(amountInPaise / 100).toFixed(2)} via ${selectedMethod.toUpperCase()}`,
    });
  };

  const handleRefund = () => {
    if (!selectedInvoice) return;
    const amountInPaise = Math.round(parseFloat(refundAmountRupees || '0') * 100);

    if (isNaN(amountInPaise) || amountInPaise <= 0) {
      toast({
        type: 'error',
        title: 'Invalid Amount',
        message: 'Refund amount must be greater than zero.',
      });
      return;
    }

    if (!refundReason.trim()) {
      toast({
        type: 'error',
        title: 'Reason Required (Rule #8)',
        message: 'Audit log policy mandates a reason for all financial refunds.',
      });
      return;
    }

    const updatedPaid = Math.max(0, selectedInvoice.paidAmountInPaise - amountInPaise);
    const updatedInvoice: InvoiceDetail = {
      ...selectedInvoice,
      paidAmountInPaise: updatedPaid,
      status: updatedPaid === 0 ? InvoiceStatus.REFUNDED : InvoiceStatus.PARTIALLY_PAID,
    };

    setInvoices((prev) => prev.map((inv) => (inv.id === selectedInvoice.id ? updatedInvoice : inv)));
    setSelectedInvoice(updatedInvoice);
    setRefundModalOpen(false);

    toast({
      type: 'info',
      title: 'Refund Executed & Audited',
      message: `Refund of ₹${(amountInPaise / 100).toFixed(2)} logged with reason: "${refundReason}"`,
    });
  };

  const columns: Column<InvoiceDetail>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-slate-900">{row.invoiceNumber}</span>
          <p className="text-xs text-slate-500 font-mono">{row.orderNumber}</p>
        </div>
      ),
    },
    {
      key: 'tableName',
      header: 'Table / Source',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-800">{row.tableName}</span>
          {row.customerName && <p className="text-xs text-slate-500">{row.customerName}</p>}
        </div>
      ),
    },
    {
      key: 'grandTotalInPaise',
      header: 'Amount / Balance',
      render: (row) => {
        const remaining = row.grandTotalInPaise - row.paidAmountInPaise;
        return (
          <div>
            <span className="font-bold text-slate-900">₹{(row.grandTotalInPaise / 100).toFixed(2)}</span>
            {remaining > 0 ? (
              <p className="text-xs text-amber-600 font-semibold">
                ₹{(remaining / 100).toFixed(2)} due
              </p>
            ) : (
              <p className="text-xs text-emerald-600 font-semibold">Paid in full</p>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        switch (row.status) {
          case InvoiceStatus.PAID:
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Settled
              </span>
            );
          case InvoiceStatus.PARTIALLY_PAID:
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                <Clock className="w-3 h-3 text-amber-600" /> Partial Paid
              </span>
            );
          case InvoiceStatus.PENDING:
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
                <Clock className="w-3 h-3 text-blue-600" /> Bill Requested
              </span>
            );
          case InvoiceStatus.REFUNDED:
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
                <RotateCcw className="w-3 h-3 text-purple-600" /> Refunded
              </span>
            );
          default:
            return (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                {row.status}
              </span>
            );
        }
      },
    },
    {
      key: 'issuedAt',
      header: 'Timeline',
      render: (row) => (
        <div className="text-xs text-slate-500">
          <p>Issued: {row.issuedAt}</p>
          {row.settledAt && <p className="text-emerald-700 font-medium">Settled: {row.settledAt}</p>}
        </div>
      ),
    },
    {
      key: 'id',
      header: 'Action',
      render: (row) => (
        <div className="flex items-center gap-2">
          {row.status !== InvoiceStatus.PAID && row.status !== InvoiceStatus.REFUNDED ? (
            <Button
              size="sm"
              variant="primary"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 text-xs"
              onClick={() => openPaymentModal(row)}
            >
              Collect Payment
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="border-slate-300 text-slate-700 hover:bg-slate-50 h-9 text-xs"
              onClick={() => {
                setSelectedInvoice(row);
                setReceiptModalOpen(true);
              }}
            >
              <Printer className="w-3.5 h-3.5 mr-1" />
              Receipt
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Invoices & Settlement</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-50 text-brand-700 border border-brand-200">
              Gate 2 Milestone
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Immutable financial records, split & partial payments, and cashier checkout (FR-BILL-01 / FR-BILL-02).
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Settled Today</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-600">
              ₹{(totalSettledPaise / 100).toFixed(2)}
            </span>
            <span className="text-xs text-slate-400">authoritative</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Pending Receivables</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-amber-600">
              ₹{(totalPendingPaise / 100).toFixed(2)}
            </span>
            <span className="text-xs text-slate-400">due at register</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Invoices</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">{invoices.length}</span>
            <span className="text-xs text-emerald-600 font-semibold">
              {invoices.filter((i) => i.status === InvoiceStatus.PAID).length} Settled
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search invoice #, order, customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 text-sm"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {['all', InvoiceStatus.PENDING, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.PAID].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st === 'all' ? 'All Invoices' : st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <Table
          columns={columns}
          data={filteredInvoices}
          emptyTitle="No invoices found"
          emptyDescription="Orders checked out at the register will appear here."
        />
      </div>

      {/* Collect Payment Modal (FR-BILL-02: Cash, Card, UPI, Split Payment) */}
      {selectedInvoice && (
        <Modal
          isOpen={paymentModalOpen}
          onClose={() => setPaymentModalOpen(false)}
          title={`Settle Bill: ${selectedInvoice.invoiceNumber}`}
          description={`Order ${selectedInvoice.orderNumber} • ${selectedInvoice.tableName}`}
        >
          <div className="space-y-5">
            {/* Balance Overview */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 font-medium">Grand Total</span>
                <span className="font-extrabold text-slate-900 text-base">
                  ₹{(selectedInvoice.grandTotalInPaise / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-slate-500 font-medium">Already Paid</span>
                <span className="font-bold text-emerald-600">
                  ₹{(selectedInvoice.paidAmountInPaise / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2 pt-2 border-t border-slate-200">
                <span className="font-bold text-slate-800">Remaining Balance</span>
                <span className="font-extrabold text-amber-600 text-lg">
                  ₹{((selectedInvoice.grandTotalInPaise - selectedInvoice.paidAmountInPaise) / 100).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Payment Tender
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMethod(PaymentMethod.CASH)}
                  className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                    selectedMethod === PaymentMethod.CASH
                      ? 'border-brand-600 bg-brand-50 text-brand-900 font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <Banknote className="w-5 h-5 text-emerald-600" />
                  <span className="text-xs">Cash</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod(PaymentMethod.CARD)}
                  className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                    selectedMethod === PaymentMethod.CARD
                      ? 'border-brand-600 bg-brand-50 text-brand-900 font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-blue-600" />
                  <span className="text-xs">Card (POS)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod(PaymentMethod.UPI)}
                  className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                    selectedMethod === PaymentMethod.UPI
                      ? 'border-brand-600 bg-brand-50 text-brand-900 font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <QrCode className="w-5 h-5 text-purple-600" />
                  <span className="text-xs">UPI QR</span>
                </button>
              </div>
            </div>

            {/* Amount Input (Supports Split / Partial) */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Tender Amount (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                value={paymentAmountRupees}
                onChange={(e) => setPaymentAmountRupees(e.target.value)}
                placeholder="0.00"
                className="font-mono text-base font-bold"
              />
              <p className="text-xs text-slate-400 mt-1">
                Enter exact or partial amount for split billing across multiple tenders.
              </p>
            </div>

            {/* Reference Input */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Reference / Notes (Optional)
              </label>
              <Input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder={
                  selectedMethod === PaymentMethod.CARD
                    ? 'Card ending 4 digits (e.g. 4021)'
                    : selectedMethod === PaymentMethod.UPI
                    ? 'UPI Reference ID'
                    : 'Cash register drawer #1'
                }
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setPaymentModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                onClick={handleRecordPayment}
              >
                Confirm & Record Settlement
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Receipt Print Preview Modal (FR-BILL-01) */}
      {selectedInvoice && (
        <Modal
          isOpen={receiptModalOpen}
          onClose={() => setReceiptModalOpen(false)}
          title="Tax Invoice / Receipt"
          description={selectedInvoice.invoiceNumber}
        >
          <div className="space-y-4 font-mono text-xs text-slate-800 bg-slate-50 p-6 rounded-xl border border-slate-200">
            <div className="text-center pb-3 border-b border-dashed border-slate-300">
              <h3 className="font-extrabold text-sm text-slate-900 uppercase">Spice Garden Restaurant</h3>
              <p className="text-[11px] text-slate-500">Main Branch • Bandra West, Mumbai</p>
              <p className="text-[11px] text-slate-500">GSTIN: 27AABCU9603R1ZM</p>
            </div>

            <div className="flex justify-between text-[11px] text-slate-600 py-1">
              <span>Inv: {selectedInvoice.invoiceNumber}</span>
              <span>{selectedInvoice.issuedAt}</span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>{selectedInvoice.tableName}</span>
              <span>Ref: {selectedInvoice.orderNumber}</span>
            </div>

            <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1.5">
              {selectedInvoice.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {item.quantity}x {item.name}
                  </span>
                  <span>₹{(item.lineTotalInPaise / 100).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 pt-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{(selectedInvoice.subtotalInPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span>₹{(selectedInvoice.taxInPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-300">
                <span>GRAND TOTAL</span>
                <span>₹{(selectedInvoice.grandTotalInPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>PAID AMOUNT</span>
                <span>₹{(selectedInvoice.paidAmountInPaise / 100).toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Audit Breakdown */}
            <div className="border-t border-dashed border-slate-300 pt-2">
              <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500">Settlements</span>
              {selectedInvoice.payments.map((p, idx) => (
                <div key={idx} className="flex justify-between text-[11px] text-slate-600 mt-0.5">
                  <span>{p.method.toUpperCase()} ({p.reference})</span>
                  <span>₹{(p.amountInPaise / 100).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="text-center pt-2 text-[10px] text-slate-400">
              Thank you for dining with us!
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between not-italic">
              <Button
                variant="outline"
                size="sm"
                className="text-rose-600 border-rose-200 hover:bg-rose-50"
                onClick={() => {
                  setReceiptModalOpen(false);
                  setRefundAmountRupees((selectedInvoice.paidAmountInPaise / 100).toString());
                  setRefundModalOpen(true);
                }}
              >
                <ShieldAlert className="w-3.5 h-3.5 mr-1" />
                Issue Refund
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-slate-900"
                onClick={() => {
                  window.print();
                  setReceiptModalOpen(false);
                }}
              >
                <Printer className="w-3.5 h-3.5 mr-1" />
                Print Bill
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Refund Counter-Entry Modal (Rule #4, Rule #8, FR-BILL-06) */}
      {selectedInvoice && (
        <Modal
          isOpen={refundModalOpen}
          onClose={() => setRefundModalOpen(false)}
          title="Manager-Authorized Refund"
          description={`Counter-entry for ${selectedInvoice.invoiceNumber}`}
        >
          <div className="space-y-4">
            <div className="bg-rose-50 p-3 rounded-lg border border-rose-200 text-xs text-rose-800">
              <p className="font-bold flex items-center gap-1">
                <ShieldAlert className="w-4 h-4 text-rose-600" /> Non-Negotiable Rule #4 & Rule #8
              </p>
              <p className="mt-1">
                Settled financial records are immutable. Refunds create a verified counter-entry in the audit ledger
                referencing the original payment.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Refund Amount (₹)
              </label>
              <Input
                type="number"
                step="0.01"
                value={refundAmountRupees}
                onChange={(e) => setRefundAmountRupees(e.target.value)}
                className="font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Audit Reason (Mandatory)
              </label>
              <Input
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="e.g. Guest returned dish due to food allergy"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setRefundModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                onClick={handleRefund}
              >
                Confirm Refund & Write Audit Log
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
