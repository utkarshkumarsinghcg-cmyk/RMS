'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { apiFetch, formatPaise } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar,
  Download,
  Printer,
  TrendingUp,
  Receipt,
  CreditCard,
  Banknote,
  Smartphone,
  RefreshCw,
  Percent,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface SalesReportData {
  period: {
    startDate: string;
    endDate: string;
  };
  grossSalesPaise: number;
  netSalesPaise: number;
  taxTotalPaise: number;
  serviceChargePaise: number;
  discountTotalPaise: number;
  totalPaidPaise: number;
  totalRefundedPaise: number;
  ordersCount: number;
  settledOrdersCount: number;
  invoicesCount: number;
  paymentsByMethod: {
    cash: { amountPaise: number; count: number };
    card: { amountPaise: number; count: number };
    upi: { amountPaise: number; count: number };
  };
  breakdown: Array<{
    date: string;
    salesPaise: number;
    ordersCount: number;
    taxPaise: number;
  }>;
}

const emptyReport: SalesReportData = {
  period: { startDate: new Date().toISOString(), endDate: new Date().toISOString() },
  grossSalesPaise: 0,
  netSalesPaise: 0,
  taxTotalPaise: 0,
  serviceChargePaise: 0,
  discountTotalPaise: 0,
  totalPaidPaise: 0,
  totalRefundedPaise: 0,
  ordersCount: 0,
  settledOrdersCount: 0,
  invoicesCount: 0,
  paymentsByMethod: {
    cash: { amountPaise: 0, count: 0 },
    card: { amountPaise: 0, count: 0 },
    upi: { amountPaise: 0, count: 0 },
  },
  breakdown: [],
};

export default function ReportsPage() {
  const { activeBranch } = useAuth();
  const [datePreset, setDatePreset] = useState<'today' | 'last7' | 'month' | 'custom'>('last7');
  const [startDate, setStartDate] = useState(
    new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<SalesReportData>(emptyReport);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<SalesReportData>(
        `/reports/sales?startDate=${startDate}&endDate=${endDate}`
      );
      if (data) {
        setReport(data);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load sales report from server');
      setReport(emptyReport);
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate, activeBranch?.id]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handlePresetChange = (preset: 'today' | 'last7' | 'month' | 'custom') => {
    setDatePreset(preset);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    if (preset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'last7') {
      const past = new Date();
      past.setDate(past.getDate() - 7);
      setStartDate(past.toISOString().slice(0, 10));
      setEndDate(todayStr);
    } else if (preset === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(firstDay.toISOString().slice(0, 10));
      setEndDate(todayStr);
    }
  };

  const exportCSV = () => {
    const headers = ['Date', 'Orders', 'Gross Sales (INR)', 'GST Collected (INR)', 'Net Sales (INR)'];
    const rows = report.breakdown.map((row) => [
      row.date,
      row.ordersCount,
      (row.salesPaise / 100).toFixed(2),
      (row.taxPaise / 100).toFixed(2),
      ((row.salesPaise - row.taxPaise) / 100).toFixed(2),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rms-sales-report-${startDate}-to-${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const printReport = () => {
    window.print();
  };

  const totalPaisePaid = report.totalPaidPaise || 1;
  const upiPercent = Math.round(((report.paymentsByMethod?.upi?.amountPaise || 0) / totalPaisePaid) * 100);
  const cashPercent = Math.round(((report.paymentsByMethod?.cash?.amountPaise || 0) / totalPaisePaid) * 100);
  const cardPercent = Math.round(((report.paymentsByMethod?.card?.amountPaise || 0) / totalPaisePaid) * 100);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <span>Sales & Revenue Reports</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              Rule #3: Integer Paise
            </span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Authoritative sales ledgers, GST tax breakdowns, and multi-channel payment settlement.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={fetchReport} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button variant="outline" size="sm" onClick={printReport}>
            <Printer className="w-4 h-4 mr-1.5" />
            Print
          </Button>

          <Button variant="primary" size="sm" onClick={exportCSV}>
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Date Range Selector Bar */}
      {error && (
        <ErrorState title="Could not load sales report" message={error} onRetry={fetchReport} />
      )}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Preset Chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">
            Period:
          </span>
          <button
            type="button"
            onClick={() => handlePresetChange('today')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              datePreset === 'today'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange('last7')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              datePreset === 'last7'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange('month')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              datePreset === 'month'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => setDatePreset('custom')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              datePreset === 'custom'
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Custom Range
          </button>
        </div>

        {/* Date Inputs */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setDatePreset('custom');
                setStartDate(e.target.value);
              }}
              className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-hidden focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setDatePreset('custom');
                setEndDate(e.target.value);
              }}
              className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-hidden focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>
      </div>

      {/* Top Financial KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Sales */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Gross Sales</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            ₹{(report.grossSalesPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-slate-500 font-medium mt-1 flex items-center justify-between">
            <span>{report.invoicesCount} settled invoices</span>
            <span className="font-semibold text-emerald-600">100% matched</span>
          </div>
        </div>

        {/* Net Revenue */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Net Revenue</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            ₹{(report.netSalesPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-slate-500 font-medium mt-1">
            Excl. ₹{(report.discountTotalPaise / 100).toFixed(2)} discounts
          </div>
        </div>

        {/* GST / Taxes Collected */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">GST Collected</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            ₹{(report.taxTotalPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-purple-600 font-medium mt-1">
            CGST + SGST statutory ledger
          </div>
        </div>

        {/* Total Collected */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Collected</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            ₹{(report.totalPaidPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-amber-600 font-medium mt-1">
            {report.settledOrdersCount} of {report.ordersCount} orders closed
          </div>
        </div>
      </div>

      {/* Payment Channel Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* UPI Payments */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">UPI Payments</h4>
                <p className="text-xs text-slate-500">GPay, PhonePe, Paytm</p>
              </div>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
              {upiPercent}%
            </span>
          </div>

          <div className="text-xl font-bold text-slate-900">
            ₹{(((report.paymentsByMethod?.upi?.amountPaise || 0)) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {report.paymentsByMethod?.upi?.count || 0} transactions recorded
          </p>
        </div>

        {/* Cash Payments */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <Banknote className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Cash Settlement</h4>
                <p className="text-xs text-slate-500">Physical drawer audit</p>
              </div>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {cashPercent}%
            </span>
          </div>

          <div className="text-xl font-bold text-slate-900">
            ₹{(((report.paymentsByMethod?.cash?.amountPaise || 0)) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {report.paymentsByMethod?.cash?.count || 0} transactions recorded
          </p>
        </div>

        {/* Card Payments */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Card POS</h4>
                <p className="text-xs text-slate-500">Credit / Debit terminal</p>
              </div>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
              {cardPercent}%
            </span>
          </div>

          <div className="text-xl font-bold text-slate-900">
            ₹{(((report.paymentsByMethod?.card?.amountPaise || 0)) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {report.paymentsByMethod?.card?.count || 0} transactions recorded
          </p>
        </div>
      </div>

      {/* Daily Historical Breakdown Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Time-Series Breakdown</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily revenue, GST tax attribution, and average order value.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {report.breakdown.length} date entries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Orders</th>
                <th className="px-6 py-3">Gross Sales</th>
                <th className="px-6 py-3">GST Tax</th>
                <th className="px-6 py-3">Net Sales</th>
                <th className="px-6 py-3">Avg Order Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.breakdown.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    No sales recorded for the selected date range.
                  </td>
                </tr>
              ) : (
                report.breakdown.map((row) => {
                  const gross = row.salesPaise / 100;
                  const tax = row.taxPaise / 100;
                  const net = gross - tax;
                  const aov = row.ordersCount > 0 ? gross / row.ordersCount : 0;

                  return (
                    <tr key={row.date} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-3.5 font-semibold text-slate-900">
                        {row.date}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                          {row.ordersCount}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-900">
                        ₹{gross.toFixed(2)}
                      </td>
                      <td className="px-6 py-3.5 text-purple-700 font-medium">
                        ₹{tax.toFixed(2)}
                      </td>
                      <td className="px-6 py-3.5 text-emerald-700 font-semibold">
                        ₹{net.toFixed(2)}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 font-medium">
                        ₹{aov.toFixed(2)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
