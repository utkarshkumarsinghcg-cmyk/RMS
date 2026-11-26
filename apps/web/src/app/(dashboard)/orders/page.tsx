'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Plus, Search, Filter, UtensilsCrossed } from 'lucide-react';

interface OrderRow {
  id: string;
  orderNumber: string;
  table: string;
  type: string;
  itemsCount: number;
  totalInPaise: number;
  status: string;
  time: string;
}

export default function OrdersPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState('');

  const columns: Column<OrderRow>[] = [
    { key: 'orderNumber', header: 'Order #', className: 'font-semibold text-brand-600' },
    { key: 'table', header: 'Table / Source' },
    { key: 'type', header: 'Type' },
    { key: 'itemsCount', header: 'Items' },
    {
      key: 'totalInPaise',
      header: 'Total',
      render: (row) => `₹${(row.totalInPaise / 100).toFixed(2)}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
          {row.status}
        </span>
      ),
    },
    { key: 'time', header: 'Time' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders & POS</h1>
          <p className="text-sm text-slate-500">Manage live dine-in, takeaway, and delivery orders.</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          Create Order
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="w-full sm:max-w-xs">
          <Input
            placeholder="Search order number or table..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Button variant="outline" size="sm">
            <Filter className="w-3.5 h-3.5 mr-1.5" />
            Filter Status
          </Button>
        </div>
      </div>

      {/* Orders List / Empty State */}
      <Table
        columns={columns}
        data={[]}
        emptyTitle="No active orders"
        emptyDescription="Orders placed by waiters or cashier POS will appear here live via Socket.IO."
      />

      {/* Order Creation Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create New Order"
        description="Select order type and table to begin adding items."
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setIsModalOpen(false)}>
              Continue to Menu
            </Button>
          </>
        }
      >
        <div className="space-y-4 py-2">
          <Input label="Table Number" placeholder="e.g. Table 5" />
          <Input label="Customer / Order Notes" placeholder="e.g. Less spicy, outdoor seating" />
        </div>
      </Modal>
    </div>
  );
}
