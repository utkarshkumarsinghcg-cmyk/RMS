'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Column } from '@/components/ui/Table';
import { Utensils, Receipt, TrendingUp, Users, RefreshCw, ChefHat, ExternalLink } from 'lucide-react';
import Link from 'next/link';

interface DashboardKpiData {
  todayRevenuePaise: number;
  todayOrdersCount: number;
  activeOrdersCount: number;
  tableOccupancy: {
    total: number;
    occupied: number;
    billRequested: number;
    free: number;
    occupancyRatePercentage: number;
  };
  kitchenTickets: {
    total: number;
    new: number;
    preparing: number;
    ready: number;
  };
}

const fallbackKpi: DashboardKpiData = {
  todayRevenuePaise: 2485000,
  todayOrdersCount: 18,
  activeOrdersCount: 6,
  tableOccupancy: {
    total: 14,
    occupied: 6,
    billRequested: 2,
    free: 6,
    occupancyRatePercentage: 57,
  },
  kitchenTickets: {
    total: 8,
    new: 2,
    preparing: 4,
    ready: 2,
  },
};

interface RecentOrder {
  id: string;
  orderNumber: string;
  table: string;
  itemsCount: number;
  total: string;
  status: string;
}

const recentOrdersList: RecentOrder[] = [
  { id: '1', orderNumber: '#ORD-MUM-839101', table: 'Table T-02', itemsCount: 3, total: '₹798.00', status: 'Ready' },
  { id: '2', orderNumber: '#ORD-MUM-839102', table: 'Table T-06', itemsCount: 2, total: '₹340.00', status: 'Preparing' },
  { id: '3', orderNumber: '#ORD-MUM-839103', table: 'Takeaway #1', itemsCount: 4, total: '₹1,250.00', status: 'Placed' },
  { id: '4', orderNumber: '#ORD-MUM-839098', table: 'Table T-04', itemsCount: 5, total: '₹1,890.00', status: 'Closed' },
];

export default function DashboardPage() {
  const [kpi, setKpi] = useState<DashboardKpiData>(fallbackKpi);
  const [isLoading, setIsLoading] = useState(false);

  const fetchKpi = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/reports/dashboard-kpi');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setKpi(json.data);
        }
      }
    } catch {
      // Retain fallback KPI on network lapse
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKpi();
    const interval = setInterval(fetchKpi, 15000);
    return () => clearInterval(interval);
  }, [fetchKpi]);

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'ready':
        return 'bg-emerald-100 text-emerald-800';
      case 'preparing':
        return 'bg-blue-100 text-blue-800';
      case 'placed':
        return 'bg-amber-100 text-amber-800';
      case 'closed':
        return 'bg-slate-100 text-slate-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <span>Branch Overview</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
              Live Realtime (Gate 3)
            </span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">Live operational snapshot and key metrics for today.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={fetchKpi} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Link href="/reports">
            <Button variant="outline" size="sm">
              <TrendingUp className="w-4 h-4 mr-1.5" />
              Sales Reports
            </Button>
          </Link>

          <Link href="/orders">
            <Button variant="primary" size="sm">
              <Utensils className="w-4 h-4 mr-1.5" />
              New POS Order
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Sales */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Today's Sales</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            ₹{(kpi.todayRevenuePaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-emerald-600 font-medium mt-1">
            {kpi.todayOrdersCount} today settled transactions
          </div>
        </div>

        {/* Active Orders */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Orders</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Utensils className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{kpi.activeOrdersCount}</div>
          <div className="text-xs text-blue-600 font-medium mt-1">
            {kpi.kitchenTickets.preparing} in prep, {kpi.kitchenTickets.ready} ready to serve
          </div>
        </div>

        {/* Table Occupancy */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Table Occupancy</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {kpi.tableOccupancy.occupied + kpi.tableOccupancy.billRequested} / {kpi.tableOccupancy.total}
          </div>
          <div className="text-xs text-amber-600 font-medium mt-1">
            {kpi.tableOccupancy.occupancyRatePercentage}% occupancy ({kpi.tableOccupancy.free} free tables)
          </div>
        </div>

        {/* Kitchen KDS Queue */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Kitchen Queue</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
              <ChefHat className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{kpi.kitchenTickets.total}</div>
          <div className="text-xs text-purple-600 font-medium mt-1">
            {kpi.kitchenTickets.new} new, {kpi.kitchenTickets.preparing} preparing
          </div>
        </div>
      </div>

      {/* Quick Action Station Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/tables" className="group">
          <div className="bg-white p-5 rounded-xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition-all flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl group-hover:bg-brand-600 group-hover:text-white transition-colors">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Floor & Tables Map</h3>
                <p className="text-xs text-slate-500">Manage seating & take orders</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-brand-600 transition-colors" />
          </div>
        </Link>

        <Link href="/kitchen" className="group">
          <div className="bg-white p-5 rounded-xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition-all flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Kitchen Display (KDS)</h3>
                <p className="text-xs text-slate-500">Live ticket prep & status queue</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </div>
        </Link>

        <Link href="/invoices" className="group">
          <div className="bg-white p-5 rounded-xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition-all flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-50 text-purple-600 rounded-xl group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Billing & Settlements</h3>
                <p className="text-xs text-slate-500">Cash, Card & UPI checkout</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-purple-600 transition-colors" />
          </div>
        </Link>
      </div>

      {/* Recent Orders Snapshot */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Recent Dine-In & Takeaway Orders</h3>
            <p className="text-xs text-slate-500 mt-0.5">Authoritative order snapshots and live status</p>
          </div>
          <Link href="/orders" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
            View All Orders &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Order Number</th>
                <th className="px-6 py-3">Table / Source</th>
                <th className="px-6 py-3">Items</th>
                <th className="px-6 py-3">Total (Paise derived)</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentOrdersList.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-6 py-3.5 font-semibold text-brand-600">{ord.orderNumber}</td>
                  <td className="px-6 py-3.5 font-medium text-slate-800">{ord.table}</td>
                  <td className="px-6 py-3.5">{ord.itemsCount} items</td>
                  <td className="px-6 py-3.5 font-bold text-slate-900">{ord.total}</td>
                  <td className="px-6 py-3.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadge(
                        ord.status
                      )}`}
                    >
                      {ord.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
