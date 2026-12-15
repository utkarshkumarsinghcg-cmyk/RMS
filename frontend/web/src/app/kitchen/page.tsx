'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  ChefHat,
  Clock,
  Flame,
  Maximize2,
  Minimize2,
  RefreshCw,
  Soup,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage, listData } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { elapsedSince, formatDuration, orderTypeLabel, titleCase } from '@/lib/format';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import type { ApiTicket } from '@/lib/types';

const columns = [
  { status: 'new', label: 'New', hint: 'Just fired', accent: 'bg-saffron' },
  { status: 'accepted', label: 'Accepted', hint: 'Seen by the line', accent: 'bg-[#5E87A3]' },
  { status: 'preparing', label: 'On the fire', hint: 'Cooking', accent: 'bg-oxblood' },
  { status: 'ready', label: 'Pass', hint: 'Ready to run', accent: 'bg-sage' },
] as const;

const nextAction: Record<string, { status: string; label: string; tone: 'primary' | 'saffron' | 'dark' }> = {
  new: { status: 'preparing', label: 'Start cooking', tone: 'saffron' },
  accepted: { status: 'preparing', label: 'Start cooking', tone: 'saffron' },
  preparing: { status: 'ready', label: 'Mark ready', tone: 'primary' },
  ready: { status: 'served', label: 'Bump · served', tone: 'dark' },
};

function ageTone(seconds: number) {
  if (seconds > 20 * 60) return { text: 'text-[#F0B4AE]', bg: 'bg-[#4A2325]', bar: 'bg-[#B65A5E]' };
  if (seconds > 10 * 60) return { text: 'text-[#F2CFA0]', bg: 'bg-[#46331C]', bar: 'bg-saffron' };
  return { text: 'text-paper/70', bg: 'bg-cellar', bar: 'bg-sage' };
}

export default function KitchenPage() {
  const { user, business, activeBranch, hasPermission, isLoading, feature } = useAuth();
  const { success, error: toastError } = useToast();

  const canView = hasPermission(Permissions.KITCHEN_VIEW);
  const canUpdate = hasPermission(Permissions.KITCHEN_STATUS_UPDATE);

  const [station, setStation] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const tickets = useAsync<ApiTicket[]>(
    () =>
      api.get(
        `/kitchen/tickets${buildQuery({
          station: station === 'all' ? undefined : station,
          limit: 100,
        })}`
      ),
    [station, activeBranch?.id],
    { enabled: canView, pollMs: 8000 }
  );

  const rows = useMemo(() => listData(tickets.data), [tickets.data]);
  const stations = business?.kitchenStations || [];

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    rows.forEach((ticket) => {
      map[ticket.status] = (map[ticket.status] || 0) + 1;
    });
    return map;
  }, [rows]);

  const oldest = rows.length
    ? rows.reduce((acc, ticket) =>
        elapsedSince(ticket.createdAt) > elapsedSince(acc.createdAt) ? ticket : acc
      )
    : null;

  const move = async (ticket: ApiTicket, status: string, label: string) => {
    setBusy(`${ticket.id}:${status}`);
    try {
      await api.patch(`/kitchen/tickets/${ticket.id}/status`, { status });
      success(label, `${ticket.ticketNumber} · ${ticket.station}`);
      await tickets.refresh(true);
    } catch (err) {
      toastError('Could not update the ticket', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      setFullscreen((prev) => !prev);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bottle">
        <div className="flex flex-col items-center gap-4 text-paper">
          <Logo tone="paper" />
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-paper/50">Opening the pass…</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-bottle px-6 text-center">
        <Logo tone="paper" />
        <div>
          <h1 className="font-display text-[30px] text-paper">Kitchen display</h1>
          <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-paper/60">
            Sign in to see the tickets routed to this kitchen. The display stays live once you are on the line.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-saffron px-5 text-[14px] font-medium text-[#20180a] transition-colors hover:bg-[#b57815]"
        >
          Sign in to the line
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bottle text-paper">
      <header className="border-b border-paper/10 bg-cellar/60 px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-3">
            <Logo tone="paper" showWord={false} size={26} />
            <div className="h-7 w-px bg-paper/15" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-[18px] leading-none text-paper">The pass</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-sage/30 bg-sage/15 px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-wider text-[#BFD3B2]">
                  <span className="h-1 w-1 rounded-full bg-sage" /> live
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10.5px] text-paper/45">
                {activeBranch?.name || business?.name || 'Kitchen'} · {rows.length} active ticket
                {rows.length === 1 ? '' : 's'}
                {!feature('kitchenDisplay') ? ' · display feature off' : ''}
              </div>
            </div>
          </div>

          <div className="scroll-thin ml-auto flex items-center gap-1.5 overflow-x-auto">
            <button
              onClick={() => setStation('all')}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors',
                station === 'all'
                  ? 'border-paper/40 bg-paper text-bottle'
                  : 'border-paper/15 text-paper/60 hover:border-paper/30 hover:text-paper'
              )}
            >
              All stations
            </button>
            {stations.map((entry) => (
              <button
                key={entry.id}
                onClick={() => setStation(entry.id)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors',
                  station === entry.id
                    ? 'border-paper/40 bg-paper text-bottle'
                    : 'border-paper/15 text-paper/60 hover:border-paper/30 hover:text-paper'
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setSound((prev) => !prev)}
              className="rounded-md p-2 text-paper/50 transition-colors hover:bg-paper/10 hover:text-paper"
              aria-label={sound ? 'Mute ticket alerts' : 'Unmute ticket alerts'}
              title={sound ? 'Ticket alerts on' : 'Ticket alerts off'}
            >
              {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={() => void toggleFullscreen()}
              className="rounded-md p-2 text-paper/50 transition-colors hover:bg-paper/10 hover:text-paper"
              aria-label="Toggle full screen"
              title="Full screen"
            >
              {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              onClick={() => void tickets.refresh(true)}
              className="rounded-md p-2 text-paper/50 transition-colors hover:bg-paper/10 hover:text-paper"
              aria-label="Refresh tickets"
              title="Refresh"
            >
              <RefreshCw className={cn('h-4 w-4', tickets.refreshing && 'animate-spin')} />
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-paper/10 px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-paper/40 sm:px-4">
        <span className="inline-flex items-center gap-1.5">
          <Bell className="h-3 w-3" /> {counts.new || 0} waiting
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Flame className="h-3 w-3 text-saffron" /> {counts.preparing || 0} on the fire
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Soup className="h-3 w-3 text-sage" /> {counts.ready || 0} at the pass
        </span>
        {oldest && (
          <span className="inline-flex items-center gap-1.5 text-paper/50">
            <Clock className="h-3 w-3" /> oldest {formatDuration(elapsedSince(oldest.createdAt))}
          </span>
        )}
        <span className="ml-auto hidden items-center gap-1.5 sm:inline-flex">
          <span className="h-1 w-1 rounded-full bg-sage animate-pulse-dot" /> polling every 8s
        </span>
      </div>

      {!canView ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <WifiOff className="h-7 w-7 text-paper/40" />
          <h2 className="font-display text-[24px] text-paper">No kitchen access</h2>
          <p className="max-w-md text-[13px] leading-relaxed text-paper/50">
            Your role does not include kitchen.view. Ask a manager to grant it, or use the orders screen if you only need
            to read tickets.
          </p>
          <Link href="/dashboard" className="text-[12px] text-saffron underline-offset-4 hover:underline">
            Back to the dashboard
          </Link>
        </div>
      ) : tickets.error && rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <WifiOff className="h-7 w-7 text-paper/40" />
          <h2 className="font-display text-[24px] text-paper">The line is out of reach</h2>
          <p className="max-w-md text-[13px] leading-relaxed text-paper/50">{tickets.error}</p>
          <Button variant="saffron" size="sm" onClick={() => void tickets.refresh()}>
            Try again
          </Button>
        </div>
      ) : (
        <main className="scroll-thin flex-1 overflow-x-auto p-2.5 sm:p-3">
          <div className="grid min-w-[980px] grid-cols-4 items-start gap-2.5">
            {columns.map((column) => {
              const columnTickets = rows
                .filter((ticket) => ticket.status === column.status)
                .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
              return (
                <section key={column.status} className="rounded-lg border border-paper/10 bg-cellar/25">
                  <div className="flex items-center justify-between gap-2 border-b border-paper/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className={cn('h-1.5 w-1.5 rounded-full', column.accent)} />
                      <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-paper/70">{column.label}</h2>
                    </div>
                    <span className="rounded-full border border-paper/15 px-1.5 py-0.5 font-mono text-[9px] text-paper/50">
                      {columnTickets.length}
                    </span>
                  </div>

                  <div className="space-y-2 p-2">
                    {columnTickets.length === 0 && (
                      <div className="flex flex-col items-center gap-1.5 rounded-md border border-dashed border-paper/10 px-3 py-8 text-center">
                        <ChefHat className="h-5 w-5 text-paper/20" />
                        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper/30">
                          {column.hint}
                        </span>
                      </div>
                    )}

                    {columnTickets.map((ticket) => {
                      const age = elapsedSince(ticket.createdAt);
                      const tone = ageTone(age);
                      const action = nextAction[ticket.status];
                      const itemCount = ticket.items.reduce((acc, item) => acc + item.quantity, 0);
                      return (
                        <article
                          key={ticket.id}
                          className="overflow-hidden rounded-md border border-paper/10 bg-[#FBF9F3] text-ink shadow-[0_10px_24px_-16px_rgba(0,0,0,0.6)]"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-line/80 bg-bone/70 px-2.5 py-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate font-mono text-[9px] uppercase tracking-wider text-ink-soft">
                                {ticket.ticketNumber}
                              </span>
                            </div>
                            <span
                              className={cn(
                                'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] tabular-nums',
                                tone.bg,
                                tone.text
                              )}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {formatDuration(age)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 px-2.5 pt-2">
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-display text-[24px] leading-none tracking-[-0.03em] text-ink">
                                {ticket.tableNumber || 'Takeaway'}
                              </span>
                              {ticket.tableNumber && (
                                <span className="font-mono text-[8px] uppercase tracking-wider text-muted">table</span>
                              )}
                            </div>
                            <span className="rounded-full border border-line bg-card px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-wider text-muted">
                              {orderTypeLabel[ticket.orderType || ''] || titleCase(ticket.orderType || 'dine in')}
                            </span>
                          </div>

                          <div className="divide-y divide-line/70 px-2.5 py-1.5">
                            {ticket.items.map((item, index) => (
                              <div key={`${item.menuItemId}-${index}`} className="flex items-start gap-2 py-1.5">
                                <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded bg-ink font-mono text-[10px] text-paper">
                                  {item.quantity}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12px] font-medium leading-snug text-ink">{item.name}</div>
                                  {item.modifiers.length > 0 && (
                                    <div className="mt-0.5 text-[9.5px] leading-snug text-muted">
                                      {item.modifiers.map((modifier) => modifier.optionName).join(' · ')}
                                    </div>
                                  )}
                                  {item.notes && (
                                    <div className="mt-0.5 rounded bg-amber-bg px-1.5 py-0.5 text-[9px] italic leading-snug text-[#6B4710]">
                                      {item.notes}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-line/80 bg-bone/40 px-2.5 py-1.5">
                            <div className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-wider text-muted">
                              <UtensilsCrossed className="h-2.5 w-2.5" /> {itemCount} item
                              {itemCount === 1 ? '' : 's'} · {ticket.station}
                            </div>
                            {action && canUpdate && (
                              <button
                                onClick={() => void move(ticket, action.status, action.label)}
                                disabled={busy === `${ticket.id}:${action.status}`}
                                className={cn(
                                  'inline-flex h-6 items-center rounded px-2 font-mono text-[9px] font-medium uppercase tracking-wider transition-colors disabled:opacity-50',
                                  action.tone === 'saffron'
                                    ? 'bg-saffron text-[#20180a] hover:bg-[#b57815]'
                                    : action.tone === 'primary'
                                      ? 'bg-bottle text-paper hover:bg-cellar'
                                      : 'bg-ink text-paper hover:bg-bottle'
                                )}
                              >
                                {busy === `${ticket.id}:${action.status}` ? '…' : action.label}
                              </button>
                            )}
                          </div>

                          {column.status === 'ready' && (
                            <div className="flex items-center gap-1 border-t border-dashed border-line px-2.5 py-1 font-mono text-[8px] uppercase tracking-wider text-[#3D5233]">
                              <span className="h-1 w-1 rounded-full bg-sage" /> waiting for a runner
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </main>
      )}

      <footer className="border-t border-paper/10 px-3 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.18em] text-paper/30 sm:px-4">
        Mise · kitchen display · tickets refresh every 8 seconds
      </footer>
    </div>
  );
}
