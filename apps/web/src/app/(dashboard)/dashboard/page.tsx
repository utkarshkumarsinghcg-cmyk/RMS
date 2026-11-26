'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Table, Column } from '@/components/ui/Table';
import { Utensils, Receipt, TrendingUp, Users } from 'lucide-react';
import Link from 'next/link';

interface RecentOrder {
  id: string;
  orderNumber: string;
  table: string;
  itemsCount: number;
  total: string;
  status: string;
}

const mockOrders: RecentOrder[] = [
  { id: '1', orderNumber: '#ORD-1001', table: 'Table 4', itemsCount: 3, total: '₹1,250', status: 'Preparing' },
  { id: '2', orderNumber: '#ORD-1002', table: 'Table 2', itemsCount: 2, total: '₹750', status: 'Ready' },
  { id: '3', orderNumber: '#ORD-1003', table: 'Takeaway', itemsCount: 4, total: '₹1,890', status: 'Served' },
];

export default function DashboardPage() {
  const columns: Column<RecentOrder>[] = [
    { key: 'orderNumber', header: 'Order #', className: 'font-semibold text-brand-600' },
    { key: 'table', header: 'Table / Source' },
    { key: 'itemsCount', header: 'Items' },
    { key: 'total', header: 'Total (Paise derived)' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
          {row.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Branch Overview</h1>
          <p className="text-sm text-slate-500">Live operational snapshot and key metrics for today.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/orders">
            <Button variant="primary" size="md">
              <Utensils className="w-4 h-4 mr-1.5" />
              New POS Order
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Today's Sales</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">₹24,850</div>
          <div className="text-xs text-emerald-600 font-medium mt-1">18 settled transactions</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Orders</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Utensils className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">6</div>
          <div className="text-xs text-blue-600 font-medium mt-1">4 in kitchen, 2 ready</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Open Tables</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">8 / 14</div>
          <div className="text-xs text-slate-500 font-medium mt-1">57% occupancy</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">On-Duty Staff</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">5</div>
          <div className="text-xs text-slate-500 font-medium mt-1">2 Waiters, 2 Chefs, 1 Cashier</div>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Live Active Orders</h2>
          <Link href="/orders" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
            View All Orders &rarr;
          </Link>
        </div>
        <Table columns={columns} data={mockOrders} />
      </div>
    </div>
  );
}
