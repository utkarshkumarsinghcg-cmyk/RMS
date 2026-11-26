'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { ChefHat, Radio } from 'lucide-react';

export default function KitchenPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Kitchen Display System (KDS)</h1>
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-green-100 text-green-800">
              <Radio className="w-3 h-3 animate-pulse text-green-600" />
              Live Feed
            </span>
          </div>
          <p className="text-sm text-slate-500">Realtime ticket queue for chefs and line stations.</p>
        </div>
        <Button variant="secondary">
          <ChefHat className="w-4 h-4 mr-1.5" />
          Full-Screen KDS Mode
        </Button>
      </div>

      {/* KDS Dark Card / Queue Placeholder */}
      <div className="bg-[#090D16] text-white p-8 rounded-xl border border-slate-800 text-center">
        <ChefHat className="w-12 h-12 text-slate-500 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-200">Kitchen Display Queue</h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto mt-1 mb-4">
          Incoming orders placed by waiters will generate KOT tickets that appear here automatically in real time without refreshing.
        </p>
        <span className="text-xs text-slate-500 bg-slate-900 px-3 py-1.5 rounded-md border border-slate-800">
          Subscribed to room: business:*:branch:*:kitchen
        </span>
      </div>
    </div>
  );
}
