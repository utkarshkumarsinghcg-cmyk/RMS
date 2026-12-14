'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  RefreshCw,
} from 'lucide-react';
import { KotStatus, DefaultKitchenStations, SocketEvents } from '@rms/constants';
import { useToast, ToastProvider } from '@/components/ui/Toast';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useRealtimeRooms } from '@/hooks/useRealtime';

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
  const [flashingIds, setFlashingIds] = useState<Set<string>>(new Set());
  const knownTicketIdsRef = useRef<Set<string> | null>(null);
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

  const [roomIds, setRoomIds] = useState<{ businessId?: string; branchId?: string }>({});

  useEffect(() => {
    apiFetch<any>('/auth/me')
      .then((me) => {
        if (me?.business?.name) {
          setBusinessName(me.business.name);
        }
        if (me?.scope?.businessId && me?.scope?.activeBranchId) {
          setRoomIds({ businessId: me.scope.businessId, branchId: me.scope.activeBranchId });
        }
        if (Array.isArray(me?.business?.kitchenStations) && me.business.kitchenStations.length > 0) {
          setCustomStations(me.business.kitchenStations);
        }
      })
      .catch(() => {
        // loadTickets handles 401/403 explicitly
      });
  }, []);

  const playChime = useCallback(
    (type: 'ready' | 'start' | 'alert' = 'start') => {
      if (!soundEnabled) return;
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        if (type === 'ready') {
          osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
          osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
          osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2);
          gain.gain.setValueAtTime(0.35, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.5);
        } else {
          osc.frequency.setValueAtTime(440, audioCtx.currentTime);
          osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1);
          gain.gain.setValueAtTime(0.28, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.3);
        }
      } catch {
        // Audio autoplay may require initial user interaction
      }
    },
    [soundEnabled]
  );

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

      const incomingNewIds: string[] = [];
      if (knownTicketIdsRef.current !== null) {
        for (const tk of combined) {
          if (!knownTicketIdsRef.current.has(tk.id) && tk.status !== KotStatus.SERVED) {
            incomingNewIds.push(tk.id);
          }
        }
      }
      knownTicketIdsRef.current = new Set(combined.map((t) => t.id));

      if (incomingNewIds.length > 0) {
        playChime('start');
        setFlashingIds((prev) => {
          const next = new Set(prev);
          incomingNewIds.forEach((id) => next.add(id));
          return next;
        });
        setTimeout(() => {
          setFlashingIds((prev) => {
            const next = new Set(prev);
            incomingNewIds.forEach((id) => next.delete(id));
            return next;
          });
        }, 3000);
      }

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
  }, [statusFilter, playChime]);

  const liveStatus = useRealtimeRooms(
    roomIds,
    ['kitchen'],
    [SocketEvents.KITCHEN_TICKET_CREATED, SocketEvents.KITCHEN_TICKET_STATUS_CHANGED],
    () => {
      void loadTickets();
    }
  );

  useEffect(() => {
    void loadTickets();
    const interval = setInterval(() => void loadTickets(), liveStatus === 'live' ? 30_000 : 8_000);
    return () => clearInterval(interval);
  }, [loadTickets, liveStatus]);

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

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  };

  const getElapsedMinutes = (date: Date) =>
    Math.max(0, Math.floor((now.getTime() - new Date(date).getTime()) / 60000));

  const toggleItemDone = (ticketId: string, itemIdx: number) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          items: t.items.map((item, idx) => (idx === itemIdx ? { ...item, done: !item.done } : item)),
        };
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

      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status: updated.status } : t)));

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
    if (statusFilter === 'preparing') {
      return matchesStation && (t.status === KotStatus.PREPARING || t.status === KotStatus.ACCEPTED);
    }
    if (statusFilter === 'ready') return matchesStation && t.status === KotStatus.READY;
    return matchesStation;
  });

  const activeCount = tickets.filter((t) => t.status !== KotStatus.SERVED).length;
  const cookingCount = tickets.filter(
    (t) => t.status === KotStatus.PREPARING || t.status === KotStatus.ACCEPTED
  ).length;
  const readyCount = tickets.filter((t) => t.status === KotStatus.READY).length;
  const totalCount = tickets.length;

  const liveBadge = {
    live: { label: 'LIVE', dot: 'bg-emerald-400 animate-pulse', box: 'border-emerald-700/80 bg-emerald-950/70 text-emerald-200' },
    connecting: { label: 'CONNECTING', dot: 'bg-amber-400', box: 'border-amber-700/80 bg-amber-950/70 text-amber-200' },
    offline: { label: 'RECONNECTING · 8S', dot: 'bg-amber-400', box: 'border-amber-700/80 bg-amber-950/70 text-amber-200' },
  }[liveStatus];

  return (
    <div className="min-h-screen bg-kds-bg text-ink-50 flex flex-col font-sans select-none antialiased">
      {/* High-contrast dark KDS top bar */}
      <header className="bg-kds-card border-b border-kds-line px-4 py-3 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            aria-label="Return to Dashboard"
            className="w-10 h-10 rounded-full bg-kds-bg hover:bg-kds-line border border-kds-line flex items-center justify-center text-ink-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            title="Return to Dashboard"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </Link>
          <span
            role="status"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold tracking-wider ${liveBadge.box}`}
          >
            <span className={`w-2 h-2 rounded-full ${liveBadge.dot}`} aria-hidden="true" />
            {liveBadge.label}
          </span>
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <ChefHat className="w-5 h-5 text-brand-300 shrink-0" aria-hidden="true" />
          <h1 className="text-lg sm:text-2xl font-bold tracking-wide text-white uppercase truncate">
            {businessName} · KDS
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden md:flex bg-kds-bg px-3 py-1.5 rounded-xl border border-kds-line items-center gap-2 text-ink-100 font-mono font-semibold text-xs">
            <Clock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span className="num">{currentTime || '12:00:00 PM'}</span>
          </div>

          <button
            type="button"
            aria-label={soundEnabled ? 'Mute kitchen sound alerts' : 'Unmute kitchen sound alerts'}
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              soundEnabled
                ? 'bg-amber-950/70 border-amber-700/80 text-amber-200 hover:bg-amber-900/70'
                : 'bg-kds-bg border-kds-line text-ink-300 hover:text-white'
            }`}
            title={soundEnabled ? 'Kitchen Sound Alerts ON' : 'Muted'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="Refresh tickets"
            onClick={() => void loadTickets()}
            className="p-2.5 rounded-xl bg-kds-bg hover:bg-kds-line text-ink-200 hover:text-white border border-kds-line transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            title="Refresh tickets"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            aria-label="Toggle TV Fullscreen"
            aria-pressed={isFullscreen}
            onClick={toggleFullscreen}
            className="p-2.5 rounded-xl bg-kds-bg hover:bg-kds-line text-ink-200 hover:text-white border border-kds-line transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            title="Toggle TV Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Dark filter & station bar */}
      <div className="bg-kds-card/95 border-b border-kds-line px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold overflow-x-auto no-scrollbar py-0.5">
          {[
            { id: 'active' as const, label: `All Active (${activeCount})`, icon: ClipboardList, iconCls: '' },
            { id: 'preparing' as const, label: `In Preparation (${cookingCount})`, icon: Flame, iconCls: 'text-amber-400' },
            { id: 'ready' as const, label: `Ready to Serve (${readyCount})`, icon: CheckCircle2, iconCls: 'text-emerald-400' },
            { id: 'all' as const, label: `History (${totalCount})`, icon: RotateCcw, iconCls: '' },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-full transition-colors text-xs font-semibold whitespace-nowrap border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  active
                    ? 'bg-brand-600 text-white border-brand-500 shadow-sm'
                    : 'bg-kds-bg text-ink-200 border-kds-line hover:bg-kds-line hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : tab.iconCls}`} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-ink-300 font-bold text-[11px] uppercase tracking-wider mr-1 hidden md:inline">
            Station:
          </span>
          {stations.map((st) => {
            const Icon = st.icon;
            const isSelected = selectedStation === st.id;
            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedStation(st.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  isSelected
                    ? 'bg-brand-600 text-white border-brand-500'
                    : 'bg-kds-bg text-ink-200 border-kds-line hover:bg-kds-line hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Dark KDS Queue */}
      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        {authRequired ? (
          <div className="h-96 flex flex-col items-center justify-center text-center space-y-3 bg-kds-card rounded-2xl border border-kds-line p-8 max-w-md mx-auto mt-10">
            <AlertCircle className="w-10 h-10 text-amber-400" />
            <h2 className="text-base font-bold text-white">Authentication Required</h2>
            <p className="text-xs text-ink-300">
              Please sign in as Chef, Owner, Manager, or Floor Staff to view the live KDS queue.
            </p>
            <Link
              href="/login?next=/kitchen"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-500"
            >
              Sign in to KDS
            </Link>
          </div>
        ) : loadError ? (
          <div className="h-96 flex flex-col items-center justify-center text-center space-y-3 bg-kds-card rounded-2xl border border-red-800 p-8 max-w-md mx-auto mt-10">
            <AlertCircle className="w-10 h-10 text-red-400" />
            <h2 className="text-base font-bold text-white">Could not load kitchen queue</h2>
            <p className="text-xs text-ink-300">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadTickets()}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-ink-300 space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-kds-card border border-kds-line flex items-center justify-center text-brand-300">
              <ChefHat className="w-8 h-8" />
            </div>
            <p className="text-base font-bold text-white">All Kitchen Tickets Cleared!</p>
            <p className="text-xs text-ink-300">New customer &amp; waiter orders appear automatically.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start">
            {filteredTickets.map((ticket) => {
              const elapsed = getElapsedMinutes(new Date(ticket.createdAt));
              const isReady = ticket.status === KotStatus.READY;
              const isServed = ticket.status === KotStatus.SERVED;
              const isUrgent = elapsed >= 10 && !isReady && !isServed;
              const isWarning = elapsed >= 5 && elapsed < 10 && !isReady && !isServed;
              const isFlashing = flashingIds.has(ticket.id);

              const headerStyle = isUrgent
                ? {
                    container: 'bg-kds-late text-white',
                    badge: 'bg-black/30 text-white',
                    sub: 'text-red-100',
                    timer: 'bg-black/30 text-white',
                  }
                : isWarning || ticket.status === KotStatus.PREPARING
                ? {
                    container: 'bg-kds-warn text-white',
                    badge: 'bg-black/25 text-white',
                    sub: 'text-amber-100',
                    timer: 'bg-black/25 text-white',
                  }
                : {
                    container: 'bg-kds-fresh text-white',
                    badge: 'bg-black/25 text-white',
                    sub: 'text-emerald-100',
                    timer: 'bg-black/25 text-white',
                  };

              const elapsedSecTotal = Math.max(
                0,
                Math.floor((now.getTime() - new Date(ticket.createdAt).getTime()) / 1000)
              );
              const elapsedMins = Math.floor(elapsedSecTotal / 60);
              const elapsedSecs = elapsedSecTotal % 60;
              const formattedTimer = `${String(elapsedMins).padStart(2, '0')}:${String(elapsedSecs).padStart(2, '0')}`;

              return (
                <article
                  key={ticket.id}
                  className={`bg-kds-card rounded-2xl border border-kds-line flex flex-col justify-between overflow-hidden transition-all duration-200 min-w-0 ${
                    isFlashing ? 'animate-ticket-flash ring-2 ring-brand-300' : ''
                  }`}
                >
                  {/* Urgency Header Block (Fresh green / Warning amber / Late crimson) */}
                  <div className={`p-3.5 sm:p-4 flex items-start justify-between gap-3 ${headerStyle.container}`}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-lg sm:text-xl font-extrabold tracking-wide truncate">
                          {ticket.tableNumber
                            ? `Table ${ticket.tableNumber}`
                            : ticket.orderType.replace(/_/g, ' ')}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${headerStyle.badge}`}
                        >
                          {isUrgent ? 'URGENT' : ticket.orderType.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className={`text-xs font-mono font-medium mt-1 truncate ${headerStyle.sub}`}>
                        #{ticket.ticketNumber} · {ticket.station}
                      </div>
                    </div>

                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-sm font-bold num shrink-0 ${headerStyle.timer}`}
                    >
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{formattedTimer}</span>
                    </div>
                  </div>

                  {/* Items Checklist (keyboard-accessible buttons) */}
                  <div className="p-4 space-y-2.5 flex-1">
                    {ticket.items.map((it, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-pressed={!!it.done}
                        onClick={() => toggleItemDone(ticket.id, idx)}
                        className={`w-full text-left py-2.5 px-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                          it.done
                            ? 'bg-kds-bg/50 border-kds-line/60 text-ink-300 opacity-65'
                            : 'bg-kds-bg border-kds-line hover:border-ink-500 text-ink-50'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            it.done
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'border-ink-500 bg-kds-card'
                          }`}
                        >
                          {it.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>

                        <span className="flex-1 min-w-0">
                          <span
                            className={`block text-sm font-bold leading-snug break-words ${
                              it.done ? 'line-through text-ink-300' : 'text-white'
                            }`}
                          >
                            <span className="text-amber-300 font-extrabold mr-1.5 num">
                              {it.quantity}x
                            </span>
                            {it.name}
                          </span>

                          {it.modifiers && it.modifiers.length > 0 && (
                            <span className="flex flex-wrap gap-1 mt-1.5">
                              {it.modifiers.map((mod, mIdx) => (
                                <span
                                  key={mIdx}
                                  className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-kds-card border border-kds-line text-ink-200"
                                >
                                  {typeof mod === 'string' ? mod : `${mod.name}: ${mod.optionName}`}
                                </span>
                              ))}
                            </span>
                          )}

                          {it.notes && (
                            <span className="block text-[11px] font-medium text-red-300 italic mt-1">
                              Note: {it.notes}
                            </span>
                          )}
                        </span>
                      </button>
                    ))}

                    <div className="pt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold tracking-widest text-ink-300 uppercase">
                        {ticket.station.toUpperCase()}
                      </span>
                      <StatusBadge kind="kot" value={ticket.status} />
                    </div>
                  </div>

                  {/* Action Footer (64px+ KDS bump targets) */}
                  <div className="p-3 border-t border-kds-line bg-kds-bg/40">
                    {ticket.status === KotStatus.NEW || ticket.status === KotStatus.ACCEPTED ? (
                      <button
                        type="button"
                        onClick={() => void advanceStatus(ticket.id, KotStatus.PREPARING)}
                        className="w-full min-h-[64px] rounded-xl bg-kds-fresh hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                      >
                        <Flame className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>START COOKING</span>
                      </button>
                    ) : ticket.status === KotStatus.PREPARING ? (
                      <button
                        type="button"
                        onClick={() => void advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[64px] rounded-xl bg-amber-400 hover:bg-amber-300 text-ink-950 font-extrabold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>MARK READY</span>
                      </button>
                    ) : ticket.status === KotStatus.READY ? (
                      <button
                        type="button"
                        onClick={() => void advanceStatus(ticket.id, KotStatus.SERVED)}
                        className="w-full min-h-[64px] rounded-xl bg-kds-fresh hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>MARK SERVED</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void advanceStatus(ticket.id, KotStatus.READY)}
                        className="w-full min-h-[64px] rounded-xl bg-kds-bg hover:bg-kds-line text-ink-100 font-bold text-xs uppercase border border-kds-line flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Recall to Ready</span>
                      </button>
                    )}
                  </div>
                </article>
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
