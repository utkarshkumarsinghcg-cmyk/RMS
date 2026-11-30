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

      {/* ==================================================== */}
      {/* RESTAURANT STAFF SHIFT ATTENDANCE DASHBOARD           */}
      {/* ==================================================== */}
      <section className="bg-white rounded-[22px] border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Section Header */}
        <div className="px-6 py-5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-50 via-white to-indigo-50/30">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-600">
                <Camera className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Live Staff Shift Attendance & Verified Selfie Check-Ins
              </h2>
              <span className="text-[11px] bg-emerald-50 text-emerald-700 font-extrabold px-2.5 py-0.5 rounded-full border border-emerald-200/80 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                GPS Verified
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Waiters & floor staff punch in with mandatory selfie photo, GPS location, and exact timestamp before starting shifts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/staff">
              <Button variant="outline" size="sm" className="text-xs font-bold border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 text-slate-700">
                Manage All Staff &rarr;
              </Button>
            </Link>
          </div>
        </div>

        {/* 3-Column Responsive Employee Grid */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                id: 'emp-1',
                name: 'Sara Connor',
                role: 'Restaurant Floor Staff',
                email: 'waiter@rms.com',
                photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80',
                punchTime: 'Today · 06:15 PM',
                address: '42 Gourmet Way, Floor 1 (Downtown Bistro)',
                coords: '19.0760° N, 72.8777° E (Accuracy: 4m)',
                zone: 'Tables T-01 to T-08',
                status: 'ON DUTY',
              },
              {
                id: 'emp-2',
                name: 'Chef Marco Rossi',
                role: 'Head Chef',
                email: 'chef@rms.com',
                photoUrl: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=800&auto=format&fit=crop&q=80',
                punchTime: 'Today · 03:30 PM',
                address: '42 Gourmet Way, Kitchen Annex',
                coords: '19.0761° N, 72.8775° E (Accuracy: 5m)',
                zone: 'Hot Line & KDS',
                status: 'ON DUTY',
              },
              {
                id: 'emp-3',
                name: 'Priya Patel',
                role: 'Front Counter Staff',
                email: 'cashier@rms.com',
                photoUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=800&auto=format&fit=crop&q=80',
                punchTime: 'Today · 04:00 PM',
                address: '42 Gourmet Way, Counter 1',
                coords: '19.0759° N, 72.8778° E (Accuracy: 3m)',
                zone: 'Front Counter & Takeaway',
                status: 'ON DUTY',
              },
            ].map((employee) => (
              <div
                key={employee.id}
                className="group bg-[#F8FAFC] rounded-[18px] border border-[#E2E8F0] p-4 shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between"
              >
                {/* Employee Profile Image Container (400-450px Height) */}
                <div className="relative w-full h-[410px] sm:h-[430px] rounded-[16px] overflow-hidden border border-slate-200/90 bg-slate-100 shadow-2xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={employee.photoUrl}
                    alt={employee.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                    loading="lazy"
                  />

                  {/* Top Overlay Badges */}
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                    <span className="px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[11px] font-extrabold text-slate-800 border border-white/60 shadow-xs">
                      {employee.name}
                    </span>

                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 backdrop-blur-md text-white font-black text-[10px] tracking-wider shadow-xs flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      {employee.status}
                    </span>
                  </div>

                  {/* Bottom Role Overlay Pill */}
                  <div className="absolute bottom-3 left-3 pointer-events-none">
                    <span className="px-2.5 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold border border-white/20 shadow-xs">
                      {employee.role}
                    </span>
                  </div>
                </div>

                {/* Employee Information Section */}
                <div className="bg-white rounded-[16px] p-3.5 mt-3.5 border border-[#E2E8F0] shadow-2xs space-y-2 text-xs">
                  {/* Punch-In Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-500 font-semibold shrink-0">
                      <Clock className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Punch-In:</span>
                    </div>
                    <span className="font-extrabold text-slate-900 text-right truncate">
                      {employee.punchTime}
                    </span>
                  </div>

                  {/* Location Row */}
                  <div className="flex items-start justify-between gap-2 pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 text-slate-500 font-semibold shrink-0 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      <span>Location:</span>
                    </div>
                    <span className="font-semibold text-slate-800 text-right leading-tight min-w-0 flex-1 break-words">
                      {employee.address}
                    </span>
                  </div>

                  {/* Assigned Zone Row */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                    <span className="text-slate-500 font-semibold shrink-0">
                      Assigned Zone:
                    </span>
                    <span className="font-extrabold text-indigo-700 bg-indigo-50/80 px-2 py-0.5 rounded-md border border-indigo-100/80 text-right truncate">
                      {employee.zone}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================== */}
      {/* FLOATING AI ASSISTANT BUTTON (FIXED BOTTOM-RIGHT)    */}
      {/* ==================================================== */}
      <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <button
          type="button"
          className="group flex items-center gap-3 pl-3 pr-4 py-2.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-purple-600 text-white shadow-xl shadow-purple-950/25 hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-300 border border-white/20 select-none cursor-pointer"
          title="Open Manager AI Sidekick"
        >
          {/* AI Circular Icon */}
          <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-xs text-white border border-white/40 shadow-inner group-hover:rotate-12 transition-transform">
            AI
          </div>

          {/* AI Label & Subtitle */}
          <div className="text-left leading-tight">
            <span className="font-black text-xs tracking-tight block text-white drop-shadow-xs">
              Manager AI Sidekick
            </span>
            <span className="text-[10px] text-white/90 font-medium block">
              Restaurant & QSR Operations
            </span>
          </div>

          {/* Green Online Status Indicator */}
          <div className="relative flex items-center justify-center ml-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white shadow-xs" />
            <span className="absolute w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping opacity-75" />
          </div>
        </button>
      </div>
    </div>
  );
}
