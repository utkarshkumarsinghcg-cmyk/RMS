'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { Download, Calendar, BarChart3 } from 'lucide-react';

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Reports & Analytics</h1>
          <p className="text-sm text-slate-500">Aggregated revenue, payment method breakdowns, and tax analytics.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Calendar className="w-4 h-4 mr-1.5" />
            Date Range: Today
          </Button>
          <Button variant="primary" size="sm">
            <Download className="w-4 h-4 mr-1.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">
        <BarChart3 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-slate-800">Aggregated Sales Query Ready</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-4">
          All financial calculations are derived from integer paise stored on the backend.
        </p>
      </div>
    </div>
  );
}
