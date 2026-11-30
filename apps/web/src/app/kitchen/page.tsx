'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useToast, ToastProvider } from '@/components/ui/Toast';
import {
  ChefHat,
  Radio,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Check,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  UtensilsCrossed,
  Layers,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { KotStatus } from '@rms/constants';

interface KotItem {
  name: string;
  quantity: number;
  modifiers?: string[];
  notes?: string;
  done?: boolean;
}

interface KotTicketCard {
  id: string;
  ticketNumber: string;
  station: string;
  tableNumber: string;
  orderType: 'Dine In' | 'Takeaway' | 'Delivery';
  createdAt: Date;
  items: KotItem[];
  status: KotStatus;
}

const initialTickets: KotTicketCard[] = [
  {
    id: 'kot-1',
    ticketNumber: 'KOT-8391',
    station: 'Main Kitchen',
    tableNumber: 'Table T-02',
    orderType: 'Dine In',
    createdAt: new Date(Date.now() - 3 * 60 * 1000), // 3 mins ago
    items: [
      {
        name: 'Truffle Mushroom Burger',
        quantity: 2,
        modifiers: ['Double Patty', 'Extra Cheddar Cheese'],
        notes: 'Serve piping hot with fries',
        done: false,
      },
      {
        name: 'Spicy Sriracha Tuna Melt',
        quantity: 1,
        modifiers: ['Toasted Brioche'],
        done: false,
      },
    ],
    status: KotStatus.PREPARING,
  },
  {
    id: 'kot-2',
    ticketNumber: 'KOT-8392',
    station: 'Bar & Drinks',
    tableNumber: 'Table T-02',
    orderType: 'Dine In',
    createdAt: new Date(Date.now() - 1 * 60 * 1000), // 1 min ago
    items: [
      {
        name: 'Fresh Mint Mojito',
        quantity: 2,
        modifiers: ['Less Sweet', 'Extra Crushed Ice'],
        done: false,
      },
      {
        name: 'Cold Pressed Orange Juice',
        quantity: 1,
        done: true,
      },
    ],
    status: KotStatus.NEW,
  },
  {
    id: 'kot-3',
    ticketNumber: 'KOT-8393',
    station: 'Main Kitchen',
    tableNumber: 'Table T-06',
    orderType: 'Dine In',
    createdAt: new Date(Date.now() - 7 * 60 * 1000), // 7 mins ago (Amber)
    items: [
      {
        name: 'Crispy Truffle Fries',
        quantity: 2,
        modifiers: ['Truffle Dip On Side'],
        done: false,
      },
      {
        name: 'Woodfired Margherita Pizza',
        quantity: 1,
        modifiers: ['Extra Basil', 'Thin Crust'],
        done: false,
      },
    ],
    status: KotStatus.ACCEPTED,
  },
  {
    id: 'kot-4',
    ticketNumber: 'KOT-8389',
    station: 'Main Kitchen',
    tableNumber: 'Takeaway #14',
    orderType: 'Takeaway',
    createdAt: new Date(Date.now() - 14 * 60 * 1000), // 14 mins ago (Urgent Red)
    items: [
      {
        name: 'Sizzling Garlic Pepper Steak',
        quantity: 1,
        modifiers: ['Medium Well', 'Mashed Potato'],
        notes: 'Pack in insulated box',
        done: false,
      },
      {
        name: 'Avocado Caesar Salad',
        quantity: 1,
        modifiers: ['Dressing Packed Separately'],
        done: true,
      },
    ],
    status: KotStatus.PREPARING,
  },
  {
    id: 'kot-5',
    ticketNumber: 'KOT-8387',
    station: 'Dessert Station',
    tableNumber: 'Table T-01',
    orderType: 'Dine In',
    createdAt: new Date(Date.now() - 9 * 60 * 1000),
    items: [
      {
        name: 'Warm Lava Cake with Gelato',
        quantity: 2,
        modifiers: ['Madagascar Vanilla Gelato'],
        done: true,
      },
    ],
    status: KotStatus.READY,
  },
];

function KitchenKdsContent() {
  const [tickets, setTickets] = useState<KotTicketCard[]>(initialTickets);
  const [selectedStation, setSelectedStation] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'preparing' | 'ready' | 'all'>('active');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [now, setNow] = useState<Date>(new Date());
  const { toast } = useToast();

  const stations = ['all', 'Main Kitchen', 'Bar & Drinks', 'Dessert Station'];

  // Update clock & timer every second
  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setNow(d);
      setCurrentTime(
        d.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Web Audio Synth Chime for New/Updated Orders
  const playChime = useCallback((type: 'ready' | 'start' | 'alert' = 'start') => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      if (type === 'ready') {
        osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
        gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
      } else {
        osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1); // A5
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
      }
    } catch {
      // Audio autoplay may require 1 user click
    }
  }, [soundEnabled]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const getElapsedMinutes = (date: Date) => {
    return Math.max(0, Math.floor((now.getTime() - new Date(date).getTime()) / 60000));
  };

  const toggleItemDone = (ticketId: string, itemIdx: number) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          const nextItems = t.items.map((item, idx) =>
            idx === itemIdx ? { ...item, done: !item.done } : item
          );
          return { ...t, items: nextItems };
        }
        return t;
      })
    );
  };

  const advanceStatus = (ticketId: string, nextStatus: KotStatus) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          if (nextStatus === KotStatus.READY) {
            playChime('ready');
            toast({
              type: 'success',
              title: `✅ ${t.tableNumber} Marked READY!`,
              message: `Waiter notified to serve Ticket ${t.ticketNumber}.`,
            });
          } else if (nextStatus === KotStatus.PREPARING) {
            playChime('start');
            toast({
              type: 'info',
              title: `🍳 Cooking Started: ${t.tableNumber}`,
              message: `Ticket ${t.ticketNumber} moved to active prep.`,
            });
          } else if (nextStatus === KotStatus.SERVED) {
            toast({
              type: 'success',
              title: `🚀 Order Completed`,
              message: `Ticket ${t.ticketNumber} picked up.`,
            });
          }
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
  };

  const filteredTickets = tickets.filter((t) => {
    const matchesStation =
      selectedStation === 'all' || t.station.toLowerCase() === selectedStation.toLowerCase();

    if (statusFilter === 'all') return matchesStation;
    if (statusFilter === 'active') return matchesStation && t.status !== KotStatus.SERVED;
    if (statusFilter === 'preparing') return matchesStation && (t.status === KotStatus.PREPARING || t.status === KotStatus.ACCEPTED);
    if (statusFilter === 'ready') return matchesStation && t.status === KotStatus.READY;
    return matchesStation;
  });

  const activeCount = tickets.filter((t) => t.status !== KotStatus.SERVED).length;
  const cookingCount = tickets.filter((t) => t.status === KotStatus.PREPARING || t.status === KotStatus.ACCEPTED).length;
  const readyCount = tickets.filter((t) => t.status === KotStatus.READY).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Standalone KDS Header (Domino's / Burger King QSR Style) */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 shadow-md sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-600 to-rose-600 flex items-center justify-center text-white font-black text-xl shadow-lg shadow-orange-950/50">
            🍳
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-black tracking-wide text-white uppercase">
                Kitchen Display System (KDS)
              </h1>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black tracking-wider animate-pulse">
                ● LIVE
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              Commercial Order Feed · Zero Login Wall Display
            </p>
          </div>
        </div>

        {/* Live Digital Clock & Controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="bg-slate-950 px-3.5 py-1.5 rounded-xl border border-slate-800 flex items-center gap-2 text-amber-400 font-mono font-bold text-sm tracking-widest shadow-inner">
            <Clock className="w-4 h-4 text-amber-500 animate-spin-slow" />
            <span>{currentTime || '12:00:00 PM'}</span>
          </div>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-xl border transition-all ${
              soundEnabled
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-400 hover:bg-amber-500/30'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
            }`}
            title={soundEnabled ? 'Kitchen Sound Alerts ON' : 'Muted'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            title="Toggle TV Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Link to Manager Portal */}
          <Link
            href="/dashboard"
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold transition-colors"
          >
            <span>Manager Portal</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </Link>
        </div>
      </header>

      {/* Filter Toolbar: Status Counts & Station Tabs */}
      <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        {/* Status Filters */}
        <div className="flex items-center gap-1.5 text-xs font-bold overflow-x-auto no-scrollbar">
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'active'
                ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20'
                : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            🔥 All Active ({activeCount})
          </button>
          <button
            onClick={() => setStatusFilter('preparing')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'preparing'
                ? 'bg-blue-600 text-white font-black shadow-md shadow-blue-600/20'
                : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            🍳 In Prep ({cookingCount})
          </button>
          <button
            onClick={() => setStatusFilter('ready')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'ready'
                ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20'
                : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            ✅ Ready to Serve ({readyCount})
          </button>
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'all'
                ? 'bg-slate-700 text-white font-black'
                : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            History ({tickets.length})
          </button>
        </div>

        {/* Station Filter Chips */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 font-semibold text-[11px] hidden sm:inline">Station:</span>
          {stations.map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStation(st)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                selectedStation === st
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {st === 'all' ? 'All Stations' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Main KDS Grid Area */}
      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        {filteredTickets.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-slate-500 space-y-3">
            <span className="text-5xl">👨‍🍳</span>
            <p className="text-lg font-bold text-slate-400">All Kitchen Tickets Cleared!</p>
            <p className="text-xs text-slate-600">New customer & waiter orders will chime instantly.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredTickets.map((ticket) => {
              const elapsed = getElapsedMinutes(ticket.createdAt);
              const isUrgent = elapsed >= 10;
              const isWarning = elapsed >= 5 && elapsed < 10;
              const isReady = ticket.status === KotStatus.READY;
              const isServed = ticket.status === KotStatus.SERVED;
              const isPreparing = ticket.status === KotStatus.PREPARING;

              return (
                <div
                  key={ticket.id}
                  className={`rounded-2xl border-2 flex flex-col justify-between transition-all duration-150 overflow-hidden shadow-xl ${
                    isReady
                      ? 'bg-slate-900 border-emerald-500 shadow-emerald-950/20'
                      : isUrgent
                      ? 'bg-slate-900 border-rose-500 shadow-rose-950/30'
                      : isWarning
                      ? 'bg-slate-900 border-amber-500/80 shadow-amber-950/20'
                      : 'bg-slate-900 border-slate-700'
                  }`}
                >
                  {/* Card Header: Table + Urgency Timer */}
                  <div
                    className={`p-3.5 border-b flex items-center justify-between ${
                      isReady
                        ? 'bg-emerald-950/40 border-emerald-800/60'
                        : isUrgent
                        ? 'bg-rose-950/50 border-rose-800/80'
                        : isWarning
                        ? 'bg-amber-950/40 border-amber-800/60'
                        : 'bg-slate-800/60 border-slate-700/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-black text-white tracking-wide">
                          {ticket.tableNumber}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                            ticket.orderType === 'Takeaway'
                              ? 'bg-purple-900/80 text-purple-300 border border-purple-700'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {ticket.orderType}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 font-semibold">
                        #{ticket.ticketNumber} · {ticket.station}
                      </span>
                    </div>

                    {/* Timer Badge */}
                    <div
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-black text-xs ${
                        isReady
                          ? 'bg-emerald-500 text-slate-950'
                          : isUrgent
                          ? 'bg-rose-600 text-white animate-pulse'
                          : isWarning
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{elapsed}m</span>
                    </div>
                  </div>

                  {/* Items List with Interactive Checkbox */}
                  <div className="p-4 space-y-3 flex-1">
                    {ticket.items.map((it, idx) => (
                      <div
                        key={idx}
                        onClick={() => toggleItemDone(ticket.id, idx)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                          it.done
                            ? 'bg-slate-950/60 border-slate-800 opacity-40 line-through'
                            : 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800/80'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                            it.done
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'border-slate-500 bg-slate-900'
                          }`}
                        >
                          {it.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-white">
                              <span className="text-amber-400 mr-1.5">{it.quantity}x</span>
                              {it.name}
                            </span>
                          </div>

                          {/* Modifiers & Notes */}
                          {it.modifiers && it.modifiers.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {it.modifiers.map((mod, mIdx) => (
                                <span
                                  key={mIdx}
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30"
                                >
                                  {mod}
                                </span>
                              ))}
                            </div>
                          )}

                          {it.notes && (
                            <p className="text-[11px] font-medium text-rose-300/90 mt-1 italic">
                              Note: {it.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Action Button Footer */}
                  <div className="p-3 bg-slate-950/70 border-t border-slate-800">
                    {ticket.status === KotStatus.NEW || ticket.status === KotStatus.ACCEPTED ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.PREPARING)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg shadow-orange-950/40 flex items-center justify-center gap-2 active:scale-95 transition-all"
                      >
                        <Flame className="w-4 h-4 fill-slate-950" />
                        <span>START COOKING</span>
                      </button>
                    ) : ticket.status === KotStatus.PREPARING ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 active:scale-95 transition-all"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>MARK READY TO SERVE</span>
                      </button>
                    ) : ticket.status === KotStatus.READY ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.SERVED)}
                        className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>SERVED / PICKED UP</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 font-bold text-xs border border-slate-800 flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Recall to Ready</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function KitchenPage() {
  return (
    <ToastProvider>
      <KitchenKdsContent />
    </ToastProvider>
  );
}
