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
  Layers,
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
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col font-sans select-none antialiased">
      {/* ==================================================== */}
      {/* 1. TOP HEADER (COMMERCIAL KITCHEN OPERATIONS)        */}
      {/* ==================================================== */}
      <header className="bg-[#111827] border-b border-[#2D3B52] px-4 py-3 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#818CF8] flex items-center justify-center text-white shadow-lg shadow-indigo-950/40 shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm sm:text-base font-black tracking-wider text-[#F8FAFC] uppercase truncate">
                Kitchen Display System
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30 text-[10px] font-black tracking-widest shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                LIVE
              </span>
            </div>
            <p className="text-[11px] text-[#94A3B8] font-medium truncate">
              Commercial Kitchen Production Feed · Live KOT Screen
            </p>
          </div>
        </div>

        {/* Live Digital Clock & Header Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Digital Clock */}
          <div className="bg-[#0B1120] px-3.5 py-1.5 rounded-xl border border-[#2D3B52] flex items-center gap-2 text-[#F8FAFC] font-mono font-bold text-xs sm:text-sm tracking-wider shadow-inner">
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F59E0B]" />
            <span>{currentTime || '12:00:00 PM'}</span>
          </div>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-xl border transition-all ${
              soundEnabled
                ? 'bg-[#1E293B] border-[#2D3B52] text-[#F59E0B] hover:bg-[#253349]'
                : 'bg-[#1E293B]/50 border-[#2D3B52]/50 text-[#64748B] hover:text-[#94A3B8]'
            }`}
            title={soundEnabled ? 'Kitchen Sound Alerts ON' : 'Muted'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-[#1E293B] hover:bg-[#253349] text-[#94A3B8] hover:text-[#F8FAFC] border border-[#2D3B52] transition-colors"
            title="Toggle TV Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ==================================================== */}
      {/* 2. ORDER FILTER & STATION NAVIGATION TOOLBAR          */}
      {/* ==================================================== */}
      <div className="bg-[#111827]/95 border-b border-[#2D3B52] px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        {/* Order Status Filters */}
        <div className="flex items-center gap-2 text-xs font-bold overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setStatusFilter('active')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'active'
                ? 'bg-[#6366F1] text-white shadow-lg shadow-indigo-500/25 border border-indigo-400/40'
                : 'bg-[#1E293B]/70 text-[#94A3B8] border border-[#2D3B52] hover:bg-[#1E293B] hover:text-[#F8FAFC]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>All Active ({activeCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('preparing')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'preparing'
                ? 'bg-[#6366F1] text-white shadow-lg shadow-indigo-500/25 border border-indigo-400/40'
                : 'bg-[#1E293B]/70 text-[#94A3B8] border border-[#2D3B52] hover:bg-[#1E293B] hover:text-[#F8FAFC]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>In Preparation ({cookingCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('ready')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'ready'
                ? 'bg-[#6366F1] text-white shadow-lg shadow-indigo-500/25 border border-indigo-400/40'
                : 'bg-[#1E293B]/70 text-[#94A3B8] border border-[#2D3B52] hover:bg-[#1E293B] hover:text-[#F8FAFC]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Ready to Serve ({readyCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('all')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-all text-xs font-extrabold whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-[#6366F1] text-white shadow-lg shadow-indigo-500/25 border border-indigo-400/40'
                : 'bg-[#1E293B]/70 text-[#94A3B8] border border-[#2D3B52] hover:bg-[#1E293B] hover:text-[#F8FAFC]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>History ({totalCount})</span>
          </button>
        </div>

        {/* Kitchen Station Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-[#94A3B8] font-bold text-[11px] uppercase tracking-wider mr-1 hidden md:inline">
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
                    ? 'bg-[#6366F1] text-white shadow-sm border border-indigo-400/40'
                    : 'bg-[#1E293B] text-[#94A3B8] border border-[#2D3B52] hover:bg-[#253349] hover:text-[#F8FAFC]'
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
      {/* 3. ORDER CARDS GRID                                  */}
      {/* ==================================================== */}
      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        {filteredTickets.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-[#94A3B8] space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[#151F32] border border-[#2D3B52] flex items-center justify-center text-[#6366F1]">
              <ChefHat className="w-8 h-8" />
            </div>
            <p className="text-base font-extrabold text-[#F8FAFC]">All Kitchen Tickets Cleared!</p>
            <p className="text-xs text-[#94A3B8]">New customer & waiter orders will chime instantly.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start">
            {filteredTickets.map((ticket) => {
              const elapsed = getElapsedMinutes(ticket.createdAt);
              const isUrgent = elapsed >= 10;
              const isWarning = elapsed >= 5 && elapsed < 10;
              const isReady = ticket.status === KotStatus.READY;
              const isServed = ticket.status === KotStatus.SERVED;

              // Visual Border & Glow States
              const borderClass = isReady
                ? 'border-[#10B981] shadow-[0_0_20px_rgba(16,185,129,0.16)]'
                : isUrgent
                ? 'border-[#F43F5E] shadow-[0_0_20px_rgba(244,63,94,0.18)]'
                : isWarning
                ? 'border-[#F59E0B]/80 shadow-[0_0_15px_rgba(245,158,11,0.12)]'
                : 'border-[#2D3B52] shadow-md shadow-black/20';

              // Timer Badge Styling
              const timerBadgeClass = isReady
                ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40'
                : isUrgent
                ? 'bg-[#F43F5E]/20 text-[#F43F5E] border border-[#F43F5E]/40 font-black'
                : isWarning
                ? 'bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40'
                : 'bg-[#1E293B] text-[#94A3B8] border border-[#2D3B52]';

              return (
                <div
                  key={ticket.id}
                  className={`bg-[#151F32] rounded-[16px] border ${borderClass} flex flex-col justify-between overflow-hidden transition-all duration-200 min-w-0`}
                >
                  {/* Order Header */}
                  <div className="bg-[#1E293B]/90 p-4 border-b border-[#2D3B52] flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-[#F8FAFC] tracking-wide truncate">
                          {ticket.tableNumber}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                            ticket.orderType === 'Takeaway'
                              ? 'bg-purple-950/70 text-purple-300 border-purple-800'
                              : 'bg-[#0B1120] text-[#94A3B8] border-[#2D3B52]'
                          }`}
                        >
                          {ticket.orderType}
                        </span>
                      </div>
                      <div className="text-xs text-[#94A3B8] font-mono font-medium mt-1 truncate">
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
                  <div className="p-3.5 space-y-2.5 flex-1">
                    {ticket.items.map((it, idx) => (
                      <div
                        key={idx}
                        onClick={() => toggleItemDone(ticket.id, idx)}
                        className={`rounded-xl border p-3 transition-all cursor-pointer flex items-start gap-3 select-none ${
                          it.done
                            ? 'bg-[#0B1120]/60 border-[#1E293B] opacity-50'
                            : 'bg-[#1E293B]/70 border-[#2D3B52]/80 hover:bg-[#1E293B] hover:border-[#384863]'
                        }`}
                      >
                        {/* Custom Modern Checkbox */}
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            it.done
                              ? 'bg-[#10B981] border-[#10B981] text-white shadow-xs'
                              : 'border-[#475569] bg-[#0B1120]'
                          }`}
                        >
                          {it.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className={`text-sm font-extrabold leading-snug break-words ${
                                it.done
                                  ? 'text-[#64748B] line-through'
                                  : 'text-[#F8FAFC]'
                              }`}
                            >
                              <span className="text-[#F59E0B] font-black mr-1.5">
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
                                      ? 'bg-[#0B1120]/40 text-[#64748B] border-[#1E293B]'
                                      : 'bg-[#0B1120]/80 text-[#94A3B8] border-[#2D3B52]'
                                  }`}
                                >
                                  {mod}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Special Chef Preparation Notes */}
                          {it.notes && (
                            <p className="text-[11px] font-medium text-amber-300/90 italic flex items-center gap-1 mt-1.5">
                              <AlertCircle className="w-3 h-3 text-[#F59E0B] shrink-0" />
                              <span className="break-words">Note: {it.notes}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Action Buttons Footer */}
                  <div className="p-3 bg-[#0B1120]/80 border-t border-[#2D3B52]">
                    {ticket.status === KotStatus.NEW || ticket.status === KotStatus.ACCEPTED ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.PREPARING)}
                        className="w-full min-h-[48px] py-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0B1120] font-black text-xs tracking-wider uppercase shadow-lg shadow-amber-950/40 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Flame className="w-4 h-4 fill-current" />
                        <span>START COOKING</span>
                      </button>
                    ) : ticket.status === KotStatus.PREPARING ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[48px] py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-black text-xs tracking-wider uppercase shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>MARK READY TO SERVE</span>
                      </button>
                    ) : ticket.status === KotStatus.READY ? (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.SERVED)}
                        className="w-full min-h-[48px] py-3 rounded-xl bg-[#1E293B] hover:bg-[#253349] text-[#94A3B8] hover:text-[#F8FAFC] font-extrabold text-xs tracking-wider uppercase border border-[#2D3B52] flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                        <span>SERVED / PICKED UP</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#151F32] hover:bg-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC] font-extrabold text-xs tracking-wider uppercase border border-[#2D3B52] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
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
