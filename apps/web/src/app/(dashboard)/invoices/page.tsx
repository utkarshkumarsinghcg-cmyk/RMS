'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Plus, Receipt } from 'lucide-react';

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  grandTotalInPaise: number;
  status: string;
  settledAt?: string;
}

export default function InvoicesPage() {
  const columns: Column<InvoiceRow>[] = [
    { key: 'invoiceNumber', header: 'Invoice #', className: 'font-semibold text-brand-600' },
    { key: 'orderNumber', header: 'Order Ref' },
    {
      key: 'grandTotalInPaise',
      header: 'Total Settled',
      render: (row) => `₹${(row.grandTotalInPaise / 100).toFixed(2)}`,
    },
    {
      key: 'status',
      header: 'Payment Status',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
          {row.status}
        </span>
      ),
    },
    { key: 'settledAt', header: 'Settled At' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices & Settlement</h1>
          <p className="text-sm text-slate-500">Immutable financial bill records, split payments, and manual settlement.</p>
        </div>
      </div>

      <Table
        columns={columns}
        data={[]}
        emptyTitle="No invoices recorded"
        emptyDescription="When orders are checked out and settled at the register, invoices will be preserved here."
      />
    </div>
  );
}
