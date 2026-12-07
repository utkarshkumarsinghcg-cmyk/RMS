'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useToast, ToastProvider } from '@/components/ui/Toast';
import { apiFetch, ApiClientError } from '@/lib/api';
import Link from 'next/link';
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
  ArrowLeft,
  LayoutGrid,
  RefreshCw,
} from 'lucide-react';
import { KotStatus, DefaultKitchenStations } from '@rms/constants';

interface KotItem {
  id?: string;
  name: string;
  quantity: number;
  modifiers?: { name: string; optionName: string }[] | string[];
  notes?: string;
  kitchenStatus?: KotStatus;
  done?: boolean;
}

interface KotTicketCard {
  id: string;
  ticketNumber: string;
  station: string;
  tableNumber?: string;
  orderType: string;
  createdAt: string | Date;
  items: KotItem[];
  status: KotStatus;
}

function KitchenKdsContent() {
  const [tickets, setTickets] = useState<KotTicketCard[]>([]);
  const [selectedStation, setSelectedStation] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'preparing' | 'ready' | 'all'>('active');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [now, setNow] = useState<Date>(new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState<string>('KDS');
  const [customStations, setCustomStations] = useState<{ id: string; label: string }[]>([
    ...DefaultKitchenStations,
  ]);
  const { toast } = useToast();

  const stationIconFor = (id: string) => {
    if (id.includes('bar') || id.includes('drink') || id.includes('bev') || id.includes('espresso')) return Wine;
    if (id.includes('grill') || id.includes('tandoor') || id.includes('wok')) return Flame;
    if (id.includes('bak') || id.includes('pastry') || id.includes('dessert')) return Sparkles;
    return ChefHat;
  };

  const stations = [
    { id: 'all', label: 'All Stations', icon: Utensils },
    ...customStations.map((s) => ({
      id: s.id,
      label: s.label,
      icon: stationIconFor(s.id),
    })),
  ];

  useEffect(() => {
    apiFetch<any>('/auth/me')
      .then((me) => {
        if (me?.business?.name) {
          setBusinessName(me.business.name);
        }
        if (Array.isArray(me?.business?.kitchenStations) && me.business.kitchenStations.length > 0) {
          setCustomStations(me.business.kitchenStations);
        }
      })
      .catch(() => {
        // Keep defaults if auth fails cleanly in loadTickets
      });
  }, []);

  const loadTickets = useCallback(async () => {
    try {
      setLoadError(null);
      setAuthRequired(false);
      const [activeRes, servedRes] = await Promise.all([
        apiFetch<KotTicketCard[]>('/kitchen/tickets'),
        statusFilter === 'all'
          ? apiFetch<KotTicketCard[]>(`/kitchen/tickets?status=${KotStatus.SERVED}`)
          : Promise.resolve([]),
      ]);
      const combined = [...(activeRes || []), ...(servedRes || [])];
      setTickets((prev) => {
        const doneMap = new Map<string, Set<number>>();
        prev.forEach((t) => {
          const doneIdx = new Set<number>();
          t.items.forEach((it, idx) => {
            if (it.done) doneIdx.add(idx);
          });
          doneMap.set(t.id, doneIdx);
        });
        return combined.map((tk) => ({
          ...tk,
          items: (tk.items || []).map((it, idx) => ({
            ...it,
            done: doneMap.get(tk.id)?.has(idx) || it.kitchenStatus === KotStatus.SERVED,
          })),
        }));
      });
    } catch (err: any) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setAuthRequired(true);
      } else {
        setLoadError(err?.message || 'Unable to load kitchen tickets');
      }
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadTickets();
    const interval = setInterval(loadTickets, 8000);
    return () => clearInterval(interval);
  }, [loadTickets]);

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

  const advanceStatus = async (ticketId: string, nextStatus: KotStatus) => {
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket) return;

    try {
      const updated = await apiFetch<KotTicketCard>(`/kitchen/tickets/${ticketId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });

      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: updated.status } : t))
      );

      if (nextStatus === KotStatus.READY) {
        playChime('ready');
        toast({
          type: 'success',
          title: `Order Ready: ${ticket.tableNumber || ticket.orderType}`,
          message: `Ticket #${ticket.ticketNumber} marked ready to serve. Waiter notified.`,
        });
      } else if (nextStatus === KotStatus.PREPARING) {
        playChime('start');
        toast({
          type: 'info',
          title: `Cooking Started: ${ticket.tableNumber || ticket.orderType}`,
          message: `Ticket #${ticket.ticketNumber} moved to active preparation.`,
        });
      } else if (nextStatus === KotStatus.SERVED) {
        toast({
          type: 'success',
          title: 'Order Fulfilled',
          message: `Ticket #${ticket.ticketNumber} served and completed.`,
        });
      }
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Status Update Failed',
        message: err?.message || 'Unable to transition ticket status',
      });
    }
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
      {/* 1. TOP WHITE HEADER (MATCHING REFERENCE TABLET KDS)   */}
      {/* ==================================================== */}
      <header className="bg-white border-b border-slate-200/90 px-4 py-3 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-xs">
        {/* Left: Back Navigation Button */}
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors shadow-2xs"
            title="Return to Dashboard"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </Link>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black tracking-widest">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            LIVE FEED
          </span>
        </div>

        {/* Center: Title KDS */}
        <div className="flex items-center gap-2">
          <ChefHat className="w-5 h-5 text-indigo-600" />
          <h1 className="text-xl sm:text-2xl font-black tracking-wider text-slate-900 uppercase">
            {businessName} · KDS
          </h1>
        </div>

        {/* Right: Controls & Clocks */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Digital Clock */}
          <div className="hidden md:flex bg-slate-50 px-3 py-1 rounded-xl border border-slate-200 items-center gap-2 text-slate-800 font-mono font-bold text-xs shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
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

          {/* Grid View Indicator */}
          <div className="p-2 rounded-xl bg-slate-50 text-slate-600 border border-slate-200 shadow-2xs">
            <LayoutGrid className="w-4 h-4" />
          </div>

          <button
            type="button"
            aria-label="Refresh tickets"
            onClick={loadTickets}
            className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 transition-colors shadow-2xs"
            title="Refresh tickets"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Fullscreen Button */}
          <button
            type="button"
            aria-label="Toggle TV Fullscreen"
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
        {authRequired ? (
          <div className="h-96 flex flex-col items-center justify-center text-center space-y-3 bg-white rounded-2xl border border-slate-200 p-8 max-w-md mx-auto mt-10">
            <AlertCircle className="w-10 h-10 text-amber-500" />
            <h2 className="text-base font-extrabold text-slate-900">Authentication Required</h2>
            <p className="text-xs text-slate-500">
              Please sign in as Chef, Owner, Manager, or Floor Staff to view the live KDS queue.
            </p>
            <Link
              href="/login?next=/kitchen"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700"
            >
              Sign in to KDS
            </Link>
          </div>
        ) : loadError ? (
          <div className="h-96 flex flex-col items-center justify-center text-center space-y-3 bg-white rounded-2xl border border-rose-200 p-8 max-w-md mx-auto mt-10">
            <AlertCircle className="w-10 h-10 text-rose-500" />
            <h2 className="text-base font-extrabold text-slate-900">Could not load kitchen queue</h2>
            <p className="text-xs text-slate-500">{loadError}</p>
            <button
              type="button"
              onClick={loadTickets}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Retry
            </button>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-slate-400 space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-xs">
              <ChefHat className="w-8 h-8" />
            </div>
            <p className="text-base font-extrabold text-slate-800">All Kitchen Tickets Cleared!</p>
            <p className="text-xs text-slate-500">New customer &amp; waiter orders appear automatically.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start">
            {filteredTickets.map((ticket) => {
              const elapsed = getElapsedMinutes(new Date(ticket.createdAt));
              const isReady = ticket.status === KotStatus.READY;
              const isServed = ticket.status === KotStatus.SERVED;
              const isUrgent = elapsed >= 10 && !isReady && !isServed;
              const isWarning = elapsed >= 5 && elapsed < 10 && !isReady && !isServed;

              const headerStyle = isUrgent
                ? {
                    container: 'bg-red-600 text-white',
                    badge: 'bg-red-800/70 text-white',
                    sub: 'text-red-100',
                    timer: 'bg-red-800/60 text-white',
                  }
                : isWarning || ticket.status === KotStatus.PREPARING
                ? {
                    container: 'bg-amber-400 text-slate-950',
                    badge: 'bg-amber-500/40 text-amber-950',
                    sub: 'text-amber-950/80',
                    timer: 'bg-amber-500/30 text-amber-950',
                  }
                : {
                    container: 'bg-emerald-600 text-white',
                    badge: 'bg-emerald-700/60 text-white',
                    sub: 'text-emerald-100',
                    timer: 'bg-emerald-700/50 text-white',
                  };

              const elapsedSecTotal = Math.max(0, Math.floor((now.getTime() - new Date(ticket.createdAt).getTime()) / 1000));
              const elapsedMins = Math.floor(elapsedSecTotal / 60);
              const elapsedSecs = elapsedSecTotal % 60;
              const formattedTimer = `${String(elapsedMins).padStart(2, '0')}:${String(elapsedSecs).padStart(2, '0')}`;

              return (
                <div
                  key={ticket.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-md shadow-slate-200/50 flex flex-col justify-between overflow-hidden transition-all duration-200 min-w-0"
                >
                  {/* Urgency-coded Header Block: Red (>10m) / Amber (5-10m / Preparing) / Emerald */}
                  <div className={`p-3.5 sm:p-4 flex items-start justify-between gap-3 ${headerStyle.container}`}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base sm:text-lg font-black tracking-wide truncate">
                          {ticket.tableNumber ? `Table ${ticket.tableNumber}` : ticket.orderType.replace(/_/g, ' ')}
                        </span>
                        <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${headerStyle.badge}`}>
                          {isUrgent ? 'URGENT' : ticket.orderType.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className={`text-xs font-mono font-medium mt-1 truncate ${headerStyle.sub}`}>
                        #{ticket.ticketNumber} · {ticket.station}
                      </div>
                    </div>

                    {/* Timer Badge (Digital mm:ss) */}
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-sm font-black shrink-0 ${headerStyle.timer}`}>
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formattedTimer}</span>
                    </div>
                  </div>

                  {/* Food Items List with Clean Borders */}
                  <div className="p-4 space-y-2.5 flex-1 bg-white">
                    {ticket.items.map((it, idx) => (
                      <div
                        key={idx}
                        onClick={() => toggleItemDone(ticket.id, idx)}
                        className={`py-2 px-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 select-none ${
                          it.done
                            ? 'bg-slate-50 border-slate-200 text-slate-400 line-through opacity-60'
                            : 'bg-white border-slate-100 hover:bg-slate-50 hover:border-slate-200'
                        }`}
                      >
                        {/* Custom Modern Checkbox */}
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            it.done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {it.done && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className={`text-sm font-black leading-snug break-words ${
                                it.done ? 'text-slate-400 line-through' : 'text-slate-900'
                              }`}
                            >
                              <span className="text-amber-600 font-extrabold mr-1.5">
                                {it.quantity}x
                              </span>
                              {it.name}
                            </span>
                          </div>

                          {/* Customization Modifiers */}
                          {it.modifiers && it.modifiers.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                                {it.modifiers.map((mod, mIdx) => (
                                <span
                                  key={mIdx}
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600"
                                >
                                  {typeof mod === 'string' ? mod : `${mod.name}: ${mod.optionName}`}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Chef Note */}
                          {it.notes && (
                            <p className="text-[11px] font-medium text-rose-600 italic mt-1">
                              Note: {it.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Prominent Station Tag (Matches Reference) */}
                    <div className="pt-2 text-[11px] font-black tracking-widest text-slate-400 uppercase">
                      {ticket.station.toUpperCase()}
                    </div>
                  </div>

                  {/* Order Action Buttons Footer (min 64px KDS touch target) */}
                  <div className="p-3 bg-white border-t border-slate-100">
                    {ticket.status === KotStatus.NEW || ticket.status === KotStatus.ACCEPTED ? (
                      <button
                        type="button"
                        onClick={() => advanceStatus(ticket.id, KotStatus.PREPARING)}
                        className="w-full min-h-[64px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm tracking-wider uppercase shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Flame className="w-4 h-4 fill-current" />
                        <span>START COOKING</span>
                      </button>
                    ) : ticket.status === KotStatus.PREPARING ? (
                      <button
                        type="button"
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[64px] rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs sm:text-sm tracking-wider uppercase shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>MARK READY</span>
                      </button>
                    ) : ticket.status === KotStatus.READY ? (
                      <button
                        type="button"
                        onClick={() => advanceStatus(ticket.id, KotStatus.SERVED)}
                        className="w-full min-h-[64px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm tracking-wider uppercase shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>MARK SERVED</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[64px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs uppercase border border-slate-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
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
