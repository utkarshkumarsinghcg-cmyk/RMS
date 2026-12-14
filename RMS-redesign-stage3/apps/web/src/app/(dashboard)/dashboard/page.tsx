'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { apiFetch, formatPaise } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Utensils,
  Receipt,
  TrendingUp,
  RefreshCw,
  ChefHat,
  ExternalLink,
  Camera,
  MapPin,
  Clock,
} from 'lucide-react';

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

interface RecentOrder {
  id: string;
  orderNumber: string;
  orderType: string;
  tableName?: string;
  items: unknown[];
  grandTotal: number;
  status: string;
}

interface FloorTable {
  id: string;
  number: string;
  capacity: number;
  floor: string;
  status: string;
}

interface AttendanceRecord {
  _id?: string;
  id?: string;
  staffName: string;
  staffEmail: string;
  staffRole: string;
  branchName: string;
  photoUrl?: string;
  location?: { address?: string };
  punchInTime: string;
  status: string;
  notes?: string;
}

export default function DashboardPage() {
  const { activeBranch } = useAuth();
  const [kpi, setKpi] = useState<DashboardKpiData | null>(null);
  const [tables, setTables] = useState<FloorTable[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [kpiRes, tablesRes, ordersRes, attendanceRes] = await Promise.all([
        apiFetch<DashboardKpiData>('/reports/dashboard-kpi'),
        apiFetch<FloorTable[]>('/tables'),
        apiFetch<RecentOrder[]>('/orders?limit=6'),
        apiFetch<AttendanceRecord[]>('/staff/attendance').catch(() => []),
      ]);
      setKpi(kpiRes);
      setTables(Array.isArray(tablesRes) ? tablesRes : []);
      setRecentOrders(Array.isArray(ordersRes) ? ordersRes : []);
      setAttendance(Array.isArray(attendanceRes) ? attendanceRes.slice(0, 6) : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard metrics from API');
    } finally {
      setIsLoading(false);
    }
  }, [activeBranch?.id]);

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 15000);
    return () => clearInterval(interval);
  }, [loadDashboard]);

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'ready':
        return 'bg-emerald-100 text-emerald-800';
      case 'preparing':
        return 'bg-blue-100 text-blue-800';
      case 'placed':
        return 'bg-amber-100 text-amber-800';
      case 'served':
        return 'bg-indigo-100 text-indigo-800';
      case 'cancelled':
        return 'bg-rose-100 text-rose-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Owner &amp; Manager Command Center
            </h1>
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
              {activeBranch?.name || 'Active Branch'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Live branch KPIs, table occupancy, recent orders &amp; verified staff check-ins.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Link href="/kitchen">
            <Button
              variant="primary"
              size="sm"
              className="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-extrabold shadow-sm"
            >
              <ChefHat className="w-4 h-4 mr-1.5" />
              Live Kitchen Screen (KDS)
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

      {error && (
        <ErrorState
          title="Could not load live branch metrics"
          message={error}
          onRetry={loadDashboard}
        />
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Today&apos;s Revenue</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {kpi ? formatPaise(kpi.todayRevenuePaise) : '—'}
          </div>
          <div className="text-xs text-emerald-600 font-medium mt-1">
            {kpi ? `${kpi.todayOrdersCount} orders placed today` : 'Loading...'}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Orders</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Utensils className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{kpi?.activeOrdersCount ?? '—'}</div>
          <div className="text-xs text-blue-600 font-medium mt-1">
            {kpi ? `${kpi.kitchenTickets.preparing} in prep, ${kpi.kitchenTickets.ready} ready` : 'Loading...'}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Table Occupancy</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {kpi
              ? `${kpi.tableOccupancy.occupied + kpi.tableOccupancy.billRequested} / ${kpi.tableOccupancy.total}`
              : '—'}
          </div>
          <div className="text-xs text-amber-600 font-medium mt-1">
            {kpi
              ? `${kpi.tableOccupancy.occupancyRatePercentage}% occupancy (${kpi.tableOccupancy.free} free)`
              : 'Loading...'}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Kitchen Queue</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
              <ChefHat className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{kpi?.kitchenTickets.total ?? '—'}</div>
          <div className="text-xs text-purple-600 font-medium mt-1">
            {kpi
              ? `${kpi.kitchenTickets.new} new, ${kpi.kitchenTickets.preparing} preparing`
              : 'Loading...'}
          </div>
        </div>
      </div>

      {/* Live Floor & Table Mini-Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Live Table Floor &amp; Grid</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time table states in {activeBranch?.name || 'your active branch'}
            </p>
          </div>
          <Link href="/tables">
            <Button variant="outline" size="sm" className="text-xs font-bold">
              Full Floor Manager &rarr;
            </Button>
          </Link>
        </div>

        {tables.length === 0 ? (
          <EmptyState
            title="No tables configured"
            description="Add restaurant tables in Floor & Tables to track live occupancy."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {tables.map((t) => (
              <div
                key={t.id}
                className={`p-3 rounded-xl border text-center transition-all ${
                  t.status === 'occupied'
                    ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                    : t.status === 'bill_requested'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 ring-2 ring-amber-300'
                    : 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="text-sm font-black text-slate-900">{t.number}</div>
                <div className="text-[10px] text-slate-500 font-medium">
                  {t.capacity} Guests · {t.floor}
                </div>
                <div className="mt-1.5">
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider ${
                      t.status === 'occupied'
                        ? 'bg-blue-200 text-blue-800'
                        : t.status === 'bill_requested'
                        ? 'bg-amber-300 text-amber-900 font-extrabold'
                        : 'bg-emerald-200 text-emerald-800'
                    }`}
                  >
                    {t.status === 'bill_requested' ? 'BILL REQ.' : t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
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
                <h3 className="font-bold text-slate-900">Floor &amp; Tables Map</h3>
                <p className="text-xs text-slate-500">Manage seating &amp; QR table links</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-brand-600 transition-colors" />
          </div>
        </Link>

        <Link href="/kitchen" className="group">
          <div className="bg-white p-5 rounded-xl border border-slate-200 hover:border-orange-500 hover:shadow-md transition-all flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-50 text-orange-600 rounded-xl group-hover:bg-orange-600 group-hover:text-white transition-colors">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Kitchen Display System</h3>
                <p className="text-xs text-slate-500">Live KOT bump &amp; station dispatch</p>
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
                <h3 className="font-bold text-slate-900">Billing &amp; Settlements</h3>
                <p className="text-xs text-slate-500">Cash, Card, UPI &amp; refunds</p>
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
            <h2 className="text-base font-bold text-slate-900">Recent Dine-In &amp; Takeaway Orders</h2>
            <p className="text-xs text-slate-500 mt-0.5">Server-calculated snapshots from MongoDB</p>
          </div>
          <Link href="/orders" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
            View All Orders &rarr;
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No recent orders"
              description="Placed dine-in and takeaway orders will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Order Number</th>
                  <th className="px-6 py-3">Table / Source</th>
                  <th className="px-6 py-3">Items</th>
                  <th className="px-6 py-3">Total</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-semibold text-brand-600">{ord.orderNumber}</td>
                    <td className="px-6 py-3.5 font-medium text-slate-800">
                      {ord.tableName ? `Table ${ord.tableName}` : ord.orderType.replace(/_/g, ' ')}
                    </td>
                    <td className="px-6 py-3.5">{ord.items?.length || 0} items</td>
                    <td className="px-6 py-3.5 font-bold text-slate-900">{formatPaise(ord.grandTotal)}</td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${getStatusBadge(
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
        )}
      </div>

      {/* Live Staff Attendance */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Staff Attendance Check-Ins</h2>
              <p className="text-xs text-slate-500">Authenticated &amp; branch-scoped shift punch records</p>
            </div>
          </div>
          <Link href="/staff">
            <Button variant="outline" size="sm" className="text-xs font-bold">
              Manage Staff &amp; Attendance &rarr;
            </Button>
          </Link>
        </div>

        <div className="p-6">
          {attendance.length === 0 ? (
            <EmptyState
              title="No attendance check-ins recorded yet"
              description="Staff check-ins from the Waiter mobile app or web portal appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {attendance.map((rec, idx) => (
                <div
                  key={rec._id || rec.id || idx}
                  className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{rec.staffName}</div>
                      <div className="text-slate-500 capitalize">{rec.staffRole.replace(/_/g, ' ')}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {rec.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-600 pt-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span>{new Date(rec.punchInTime).toLocaleString()}</span>
                  </div>
                  {rec.location?.address && (
                    <div className="flex items-start gap-1.5 text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <span className="break-words">{rec.location.address}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
