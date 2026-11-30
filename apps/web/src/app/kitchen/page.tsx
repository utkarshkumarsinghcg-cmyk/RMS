'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useToast, ToastProvider } from '@/components/ui/Toast';
import {
  ChefHat,
  Clock,
  CheckCircle2,
  Flame,
  Check,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Utensils,
  Wine,
  Sparkles,
  ClipboardList,
  AlertCircle,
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
    createdAt: new Date(Date.now() - 7 * 60 * 1000), // 7 mins ago (Amber Delayed)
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
    createdAt: new Date(Date.now() - 14 * 60 * 1000), // 14 mins ago (Critical Red)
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
    createdAt: new Date(Date.now() - 9 * 60 * 1000), // Ready to serve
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

  const stations = [
    { id: 'all', label: 'All Stations', icon: Utensils },
    { id: 'Main Kitchen', label: 'Main Kitchen', icon: ChefHat },
    { id: 'Bar & Drinks', label: 'Bar & Drinks', icon: Wine },
    { id: 'Dessert Station', label: 'Dessert Station', icon: Sparkles },
  ];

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
              title: `Order Ready: ${t.tableNumber}`,
              message: `Ticket #${t.ticketNumber} marked ready to serve. Waiter notified.`,
            });
          } else if (nextStatus === KotStatus.PREPARING) {
            playChime('start');
            toast({
              type: 'info',
              title: `Cooking Started: ${t.tableNumber}`,
              message: `Ticket #${t.ticketNumber} moved to active preparation.`,
            });
          } else if (nextStatus === KotStatus.SERVED) {
            toast({
              type: 'success',
              title: `Order Fulfilled`,
              message: `Ticket #${t.ticketNumber} served and completed.`,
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
  const totalCount = tickets.length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans select-none antialiased">
      {/* ==================================================== */}
      {/* 1. TOP WHITE HEADER (COMMERCIAL KITCHEN OPERATIONS)  */}
      {/* ==================================================== */}
      <header className="bg-white border-b border-slate-200/90 px-4 py-3 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm sm:text-base font-black tracking-wider text-slate-900 uppercase truncate">
                Kitchen Display System
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black tracking-widest shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                LIVE
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              Commercial Kitchen Production Feed · Live KOT Screen
            </p>
          </div>
        </div>

        {/* Live Digital Clock & Header Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Digital Clock */}
          <div className="bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200 flex items-center gap-2 text-slate-800 font-mono font-bold text-xs sm:text-sm tracking-wider shadow-2xs">
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
            <span>{currentTime || '12:00:00 PM'}</span>
          </div>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-xl border transition-all ${
              soundEnabled
                ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
            }`}
            title={soundEnabled ? 'Kitchen Sound Alerts ON' : 'Muted'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 transition-colors shadow-2xs"
            title="Toggle TV Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ==================================================== */}
      {/* 2. WHITE FILTER & STATION NAVIGATION TOOLBAR         */}
      {/* ==================================================== */}
      <div className="bg-white/90 border-b border-slate-200 px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-3 shadow-2xs backdrop-blur-sm">
        {/* Order Status Filters */}
        <div className="flex items-center gap-2 text-xs font-bold overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setStatusFilter('active')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'active'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 border border-indigo-600'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>All Active ({activeCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('preparing')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'preparing'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 border border-indigo-600'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>In Preparation ({cookingCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('ready')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'ready'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 border border-indigo-600'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Ready to Serve ({readyCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('all')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 border border-indigo-600'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>History ({totalCount})</span>
          </button>
        </div>

        {/* Kitchen Station Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-slate-400 font-bold text-[11px] uppercase tracking-wider mr-1 hidden md:inline">
            Station:
          </span>
          {stations.map((st) => {
            const Icon = st.icon;
            const isSelected = selectedStation === st.id;
            return (
              <button
                key={st.id}
                onClick={() => setSelectedStation(st.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs border border-indigo-600'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900 shadow-2xs'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================================================== */}
      {/* 3. ORDER CARDS GRID (WHITE & LIGHT PALETTE)          */}
      {/* ==================================================== */}
      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        {filteredTickets.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-slate-400 space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-xs">
              <ChefHat className="w-8 h-8" />
            </div>
            <p className="text-base font-extrabold text-slate-800">All Kitchen Tickets Cleared!</p>
            <p className="text-xs text-slate-500">New customer & waiter orders will chime instantly.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start">
            {filteredTickets.map((ticket) => {
              const elapsed = getElapsedMinutes(ticket.createdAt);
              const isUrgent = elapsed >= 10;
              const isWarning = elapsed >= 5 && elapsed < 10;
              const isReady = ticket.status === KotStatus.READY;
              const isServed = ticket.status === KotStatus.SERVED;

              // Visual Border & State Styling for White Theme
              const borderClass = isReady
                ? 'border-2 border-emerald-500 shadow-[0_4px_20px_rgba(16,185,129,0.12)]'
                : isUrgent
                ? 'border-2 border-rose-500 shadow-[0_4px_20px_rgba(244,63,94,0.14)] ring-1 ring-rose-200'
                : isWarning
                ? 'border-2 border-amber-400 shadow-[0_4px_20px_rgba(245,158,11,0.12)] ring-1 ring-amber-200'
                : 'border border-slate-200/90 shadow-sm hover:shadow-md';

              // Timer Badge Styling
              const timerBadgeClass = isReady
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold'
                : isUrgent
                ? 'bg-rose-50 text-rose-800 border border-rose-200 font-black animate-pulse'
                : isWarning
                ? 'bg-amber-50 text-amber-900 border border-amber-300 font-black'
                : 'bg-slate-100 text-slate-700 border border-slate-200';

              return (
                <div
                  key={ticket.id}
                  className={`bg-white rounded-[18px] ${borderClass} flex flex-col justify-between overflow-hidden transition-all duration-200 min-w-0`}
                >
                  {/* Order Header */}
                  <div className="bg-slate-50/90 p-4 border-b border-slate-200/80 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-slate-900 tracking-wide truncate">
                          {ticket.tableNumber}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                            ticket.orderType === 'Takeaway'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-white text-slate-700 border-slate-200 shadow-2xs'
                          }`}
                        >
                          {ticket.orderType}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono font-medium mt-1 truncate">
                        #{ticket.ticketNumber} · {ticket.station}
                      </div>
                    </div>

                    {/* Timer Badge */}
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs font-bold shrink-0 ${timerBadgeClass}`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{elapsed}m</span>
                    </div>
                  </div>

                  {/* Food Items List */}
                  <div className="p-3.5 space-y-2 flex-1">
                    {ticket.items.map((it, idx) => (
                      <div
                        key={idx}
                        onClick={() => toggleItemDone(ticket.id, idx)}
                        className={`rounded-xl border p-3 transition-all cursor-pointer flex items-start gap-3 select-none ${
                          it.done
                            ? 'bg-slate-100/60 border-slate-200 text-slate-400 line-through opacity-60'
                            : 'bg-slate-50/70 border-slate-200/90 hover:bg-slate-100/80 hover:border-slate-300'
                        }`}
                      >
                        {/* Custom Modern Checkbox */}
                        <div
                          className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            it.done
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {it.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className={`text-sm font-extrabold leading-snug break-words ${
                                it.done
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900'
                              }`}
                            >
                              <span className="text-amber-600 font-black mr-1.5">
                                {it.quantity}x
                              </span>
                              {it.name}
                            </span>
                          </div>

                          {/* Customization Tags */}
                          {it.modifiers && it.modifiers.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              {it.modifiers.map((mod, mIdx) => (
                                <span
                                  key={mIdx}
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                    it.done
                                      ? 'bg-slate-100 text-slate-400 border-slate-200'
                                      : 'bg-white text-slate-700 border-slate-200 shadow-2xs'
                                  }`}
                                >
                                  {mod}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Special Chef Preparation Notes */}
                          {it.notes && (
                            <p className="text-[11px] font-medium text-rose-600 italic flex items-center gap-1 mt-1.5">
                              <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
                              <span className="break-words">Note: {it.notes}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Action Buttons Footer */}
                  <div className="p-3 bg-slate-50/80 border-t border-slate-200/80">
                    {ticket.status === KotStatus.NEW || ticket.status === KotStatus.ACCEPTED ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.PREPARING)}
                        className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs tracking-wider uppercase shadow-md shadow-orange-900/15 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Flame className="w-4 h-4 fill-current" />
                        <span>START COOKING</span>
                      </button>
                    ) : ticket.status === KotStatus.PREPARING ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs tracking-wider uppercase shadow-md shadow-emerald-900/15 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>MARK READY TO SERVE</span>
                      </button>
                    ) : ticket.status === KotStatus.READY ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.SERVED)}
                        className="w-full min-h-[48px] py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-extrabold text-xs tracking-wider uppercase border border-slate-300 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>SERVED / PICKED UP</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[44px] py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 font-extrabold text-xs tracking-wider uppercase border border-slate-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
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
