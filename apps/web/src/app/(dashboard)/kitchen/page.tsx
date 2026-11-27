'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import {
  ChefHat,
  Radio,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Check,
  RotateCcw,
} from 'lucide-react';
import { KotStatus } from '@rms/constants';

interface KotTicketCard {
  id: string;
  ticketNumber: string;
  station: string;
  tableNumber: string;
  orderType: string;
  elapsedMinutes: number;
  items: {
    name: string;
    quantity: number;
    modifiers?: string[];
    notes?: string;
  }[];
  status: KotStatus;
}

const initialTickets: KotTicketCard[] = [
  {
    id: 'kot-1',
    ticketNumber: 'KOT-MUM-8391',
    station: 'Main Kitchen',
    tableNumber: 'Table T-02',
    orderType: 'Dine In',
    elapsedMinutes: 4,
    items: [
      {
        name: 'Paneer Butter Masala',
        quantity: 2,
        modifiers: ['Medium Spicy', 'Extra Gravy'],
        notes: 'Serve piping hot',
      },
      {
        name: 'Garlic Butter Naan',
        quantity: 4,
        modifiers: ['Crispy'],
      },
    ],
    status: KotStatus.PREPARING,
  },
  {
    id: 'kot-2',
    ticketNumber: 'KOT-MUM-8392',
    station: 'Bar',
    tableNumber: 'Table T-02',
    orderType: 'Dine In',
    elapsedMinutes: 2,
    items: [
      {
        name: 'Fresh Mint Mojito',
        quantity: 2,
        modifiers: ['Less Sweet', 'Extra Ice'],
      },
    ],
    status: KotStatus.NEW,
  },
  {
    id: 'kot-3',
    ticketNumber: 'KOT-MUM-8393',
    station: 'Main Kitchen',
    tableNumber: 'Takeaway Counter',
    orderType: 'Takeaway',
    elapsedMinutes: 14,
    items: [
      {
        name: 'Crispy Corn & Water Chestnut',
        quantity: 1,
        modifiers: ['Spicy'],
      },
      {
        name: 'Dal Makhani',
        quantity: 1,
      },
    ],
    status: KotStatus.ACCEPTED,
  },
  {
    id: 'kot-4',
    ticketNumber: 'KOT-MUM-8388',
    station: 'Dessert Station',
    tableNumber: 'Table T-06',
    orderType: 'Dine In',
    elapsedMinutes: 18,
    items: [
      {
        name: 'Gulab Jamun with Ice Cream',
        quantity: 2,
        modifiers: ['Vanilla Ice Cream'],
      },
    ],
    status: KotStatus.READY,
  },
];

export default function KitchenPage() {
  const [tickets, setTickets] = useState<KotTicketCard[]>(initialTickets);
  const [selectedStation, setSelectedStation] = useState<string>('all');
  const { toast } = useToast();

  const stations = ['all', 'Main Kitchen', 'Bar', 'Dessert Station', 'Grill'];

  const filteredTickets = tickets.filter((t) =>
    selectedStation === 'all' ? true : t.station.toLowerCase() === selectedStation.toLowerCase()
  );

  const advanceTicketStatus = (ticketId: string, nextStatus: KotStatus) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          toast({
            type: 'success',
            title: `Ticket ${t.ticketNumber} Updated`,
            message: `Status moved to ${nextStatus.toUpperCase()}`,
          });
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
  };

  const getStatusAction = (ticket: KotTicketCard) => {
    switch (ticket.status) {
      case KotStatus.NEW:
        return (
          <Button
            variant="secondary"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold h-12 text-sm"
            onClick={() => advanceTicketStatus(ticket.id, KotStatus.ACCEPTED)}
          >
            Accept Ticket
          </Button>
        );
      case KotStatus.ACCEPTED:
        return (
          <Button
            variant="primary"
            className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold h-12 text-sm"
            onClick={() => advanceTicketStatus(ticket.id, KotStatus.PREPARING)}
          >
            <Flame className="w-4 h-4 mr-2" />
            Start Cooking
          </Button>
        );
      case KotStatus.PREPARING:
        return (
          <Button
            variant="primary"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12 text-sm"
            onClick={() => advanceTicketStatus(ticket.id, KotStatus.READY)}
          >
            <Check className="w-4 h-4 mr-2" />
            Mark Ready
          </Button>
        );
      case KotStatus.READY:
        return (
          <Button
            variant="outline"
            className="w-full border-slate-700 hover:bg-slate-800 text-slate-300 font-bold h-12 text-sm"
            onClick={() => advanceTicketStatus(ticket.id, KotStatus.SERVED)}
          >
            Picked Up / Served
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Kitchen Display System (KDS)</h1>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <Radio className="w-3 h-3 animate-pulse text-emerald-600" />
              Live KOT Feed
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Realtime station-routed tickets and cooking timers (FR-KOT-01 / FR-KDS-01).
          </p>
        </div>

        {/* Station Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto bg-slate-100 p-1.5 rounded-xl border border-slate-200">
          {stations.map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStation(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                selectedStation === st
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'all' ? 'All Stations' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Ticket Cards Grid (KDS Dark Theme) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredTickets.map((ticket) => {
          const isUrgent = ticket.elapsedMinutes >= 15;
          const isWarning = ticket.elapsedMinutes >= 10 && ticket.elapsedMinutes < 15;

          const timerBadgeColor = isUrgent
            ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
            : isWarning
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';

          return (
            <div
              key={ticket.id}
              className={`bg-slate-900 text-slate-100 rounded-xl border flex flex-col justify-between overflow-hidden shadow-md ${
                isUrgent
                  ? 'border-rose-500/60 ring-1 ring-rose-500/40'
                  : 'border-slate-800'
              }`}
            >
              {/* Ticket Header */}
              <div className="p-4 border-b border-slate-800/80 bg-slate-950/40">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base font-extrabold text-white">
                    {ticket.ticketNumber}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold border ${timerBadgeColor}`}
                  >
                    <Clock className="w-3 h-3" />
                    {ticket.elapsedMinutes}m ago
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-white font-bold text-sm bg-slate-800 px-2 py-0.5 rounded">
                    {ticket.tableNumber}
                  </span>
                  <span className="text-slate-400 uppercase tracking-wider font-semibold">
                    {ticket.station}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-72">
                {ticket.items.map((item, idx) => (
                  <div key={idx} className="border-b border-slate-800/50 pb-2.5 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-base font-bold text-white leading-tight">
                        <span className="text-amber-400 font-extrabold mr-1.5">{item.quantity}x</span>
                        {item.name}
                      </span>
                    </div>

                    {/* Modifiers */}
                    {item.modifiers && item.modifiers.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {item.modifiers.map((mod, mIdx) => (
                          <span
                            key={mIdx}
                            className="text-[11px] font-semibold bg-slate-800 text-amber-200/90 px-1.5 py-0.5 rounded"
                          >
                            + {mod}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Notes */}
                    {item.notes && (
                      <p className="mt-1 text-xs text-rose-300 bg-rose-950/40 px-2 py-1 rounded border border-rose-900/40 italic">
                        Note: {item.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Action Footer */}
              <div className="p-3 bg-slate-950/60 border-t border-slate-800/80">
                {getStatusAction(ticket)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
