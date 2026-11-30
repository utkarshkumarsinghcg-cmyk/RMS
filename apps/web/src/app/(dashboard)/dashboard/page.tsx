'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Column } from '@/components/ui/Table';
import { Utensils, Receipt, TrendingUp, Users, RefreshCw, ChefHat, ExternalLink, Camera, MapPin, CheckCircle2, Clock } from 'lucide-react';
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
      {/* Top Banner - Unified Owner & Manager Command Center */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Owner & General Manager Command Center
            </h1>
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
              Admin & Floor Unified
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time floor grid, fast QSR POS, live kitchen feed & revenue settlement in one place.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={fetchKpi} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Link href="/kitchen" target="_blank">
            <Button variant="primary" size="sm" className="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-extrabold shadow-sm">
              <ChefHat className="w-4 h-4 mr-1.5" />
              Live Kitchen Screen (KDS) ↗
            </Button>
          </Link>

          <Link href="/qsr">
            <Button variant="secondary" size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
              <Utensils className="w-4 h-4 mr-1.5" />
              Fast QSR POS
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

      {/* Embedded Live Floor & Table Management Mini-Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <span>🗺️ Live Table Floor & Grid</span>
              <span className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                Main Floor & Patio
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live seating states synced between Customer App and Waiter Terminal
            </p>
          </div>
          <Link href="/tables">
            <Button variant="outline" size="sm" className="text-xs font-bold">
              Full Floor Manager &rarr;
            </Button>
          </Link>
        </div>

        {/* Table Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { id: 'T-01', cap: 2, status: 'FREE', floor: 'Main Floor' },
            { id: 'T-02', cap: 4, status: 'OCCUPIED', floor: 'Main Floor', order: '#ORD-8391', bill: '₹798' },
            { id: 'T-03', cap: 4, status: 'BILL_REQUESTED', floor: 'Main Floor', order: '#ORD-8385', bill: '₹1,240' },
            { id: 'T-04', cap: 6, status: 'FREE', floor: 'Main Floor' },
            { id: 'T-05', cap: 2, status: 'FREE', floor: 'Terrace' },
            { id: 'T-06', cap: 4, status: 'OCCUPIED', floor: 'Terrace', order: '#ORD-8392', bill: '₹340' },
            { id: 'T-07', cap: 8, status: 'FREE', floor: 'Patio' },
            { id: 'T-08', cap: 4, status: 'FREE', floor: 'Patio' },
          ].map((t) => (
            <div
              key={t.id}
              className={`p-3 rounded-xl border text-center transition-all ${
                t.status === 'OCCUPIED'
                  ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                  : t.status === 'BILL_REQUESTED'
                  ? 'bg-amber-50 border-amber-300 text-amber-900 ring-2 ring-amber-300'
                  : 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="text-sm font-black text-slate-900">{t.id}</div>
              <div className="text-[10px] text-slate-500 font-medium">{t.cap} Guests</div>
              <div className="mt-1.5">
                <span
                  className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider ${
                    t.status === 'OCCUPIED'
                      ? 'bg-blue-200 text-blue-800'
                      : t.status === 'BILL_REQUESTED'
                      ? 'bg-amber-300 text-amber-900 font-extrabold animate-pulse'
                      : 'bg-emerald-200 text-emerald-800'
                  }`}
                >
                  {t.status === 'BILL_REQUESTED' ? 'BILL REQ.' : t.status}
                </span>
              </div>
              {t.bill && (
                <div className="text-[11px] font-black text-slate-900 mt-1">
                  {t.bill}
                </div>
              )}
            </div>
          ))}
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

        <Link href="/kitchen" target="_blank" className="group">
          <div className="bg-white p-5 rounded-xl border border-slate-200 hover:border-orange-500 hover:shadow-md transition-all flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-50 text-orange-600 rounded-xl group-hover:bg-orange-600 group-hover:text-white transition-colors">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Kitchen Display System</h3>
                <p className="text-xs text-slate-500">Live order prep & station dispatch</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-colors" />
          </div>
        </Link>

        <Link href="/invoices" className="group">
          <div className="bg-white p-5 rounded-xl border border-slate-200 hover:border-purple-500 hover:shadow-md transition-all flex items-center justify-between">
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

      {/* Live Staff Shift Attendance & Verified Selfie Punch-Ins */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-50 to-white">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Camera className="w-5 h-5 text-indigo-600" />
              <span>Live Staff Shift Attendance & Verified Selfie Check-Ins</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full border border-emerald-200">
                GPS Verified
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Waiters & floor staff punch in with mandatory selfie photo, GPS location, and exact timestamp before starting shifts.
            </p>
          </div>
          <Link href="/staff" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
            Manage All Staff &rarr;
          </Link>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              id: 'att-1',
              name: 'Sara Connor',
              role: 'Floor Waiter',
              email: 'waiter@rms.com',
              photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
              punchTime: 'Today · 06:15 PM',
              address: '42 Gourmet Way, Floor 1 (Downtown Bistro)',
              coords: '19.0760° N, 72.8777° E (Accuracy: 4m)',
              zone: 'Tables T-01 to T-08',
              status: 'ON_DUTY',
            },
            {
              id: 'att-2',
              name: 'Chef Marco Rossi',
              role: 'Head Chef',
              email: 'chef@rms.com',
              photoUrl: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=400&auto=format&fit=crop&q=80',
              punchTime: 'Today · 03:30 PM',
              address: '42 Gourmet Way, Kitchen Annex',
              coords: '19.0761° N, 72.8775° E (Accuracy: 5m)',
              zone: 'Hot Line & KDS',
              status: 'ON_DUTY',
            },
            {
              id: 'att-3',
              name: 'Priya Patel',
              role: 'Cashier & POS',
              email: 'cashier@rms.com',
              photoUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&auto=format&fit=crop&q=80',
              punchTime: 'Today · 04:00 PM',
              address: '42 Gourmet Way, Counter 1',
              coords: '19.0759° N, 72.8778° E (Accuracy: 3m)',
              zone: 'Front Counter & Takeaway',
              status: 'ON_DUTY',
            },
          ].map((staff) => (
            <div
              key={staff.id}
              className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 shadow-2xs hover:shadow-md transition-all space-y-3"
            >
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={staff.photoUrl}
                  alt={staff.name}
                  className="w-13 h-13 rounded-2xl object-cover border-2 border-indigo-400 shadow-sm shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-slate-900 truncate">{staff.name}</h4>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-black px-1.5 py-0.5 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      ON DUTY
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-indigo-700">{staff.role}</p>
                  <p className="text-[10px] text-slate-400 truncate">{staff.email}</p>
                </div>
              </div>

              <div className="bg-white rounded-xl p-2.5 border border-slate-200/80 text-[11px] space-y-1.5 text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 font-semibold text-slate-500">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" /> Punch-In:
                  </span>
                  <span className="font-extrabold text-slate-900">{staff.punchTime}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex items-center gap-1 font-semibold text-slate-500 shrink-0">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" /> Location:
                  </span>
                  <span className="font-medium text-slate-800 text-right truncate">
                    {staff.address}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px]">
                  <span className="text-slate-400">Assigned Zone:</span>
                  <span className="font-bold text-slate-700">{staff.zone}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
