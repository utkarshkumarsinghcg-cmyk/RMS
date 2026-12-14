'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCheck, CupSoda, Receipt, Sparkles, UtensilsCrossed, HandHelping } from 'lucide-react';
import { Permissions, SocketEvents } from '@rms/constants';
import type { NotificationDTO } from '@rms/types';
import { apiFetch, apiFetchPage } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { timeAgo } from '@/lib/time';
import { useAuth } from '@/context/AuthContext';
import { useRealtime } from '@/hooks/useRealtime';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { ConnectionBadge } from '@/components/shared/ConnectionBadge';

const icons: Record<string, React.ComponentType<{ className?: string }>> = {
  water: CupSoda,
  call_waiter: HandHelping,
  bill: Receipt,
  cutlery: UtensilsCrossed,
  clean: Sparkles,
};

export default function NotificationsPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canAck = hasPermission(Permissions.TABLE_STATUS_UPDATE);
  const [tab, setTab] = useState<'open' | 'acknowledged' | 'all'>('open');

  const q = useQuery({
    queryKey: ['notifications', tab],
    queryFn: () => apiFetchPage<NotificationDTO>(`/notifications?status=${tab}&limit=50`),
    refetchInterval: 20_000,
  });

  const live = useRealtime(['floor'], [SocketEvents.NOTIFICATION_CREATED, SocketEvents.NOTIFICATION_ACKNOWLEDGED], () =>
    qc.invalidateQueries({ queryKey: ['notifications'] })
  );

  const ack = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/acknowledge`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (e) => toast({ type: 'error', title: 'Could not acknowledge', message: errorMessage(e) }),
  });

  const items = q.data?.data ?? [];
  const openCount = (q.data?.meta?.openCount as number | undefined) ?? 0;

  return (
    <div>
      <PageHeader title="Guest requests" description="Requests guests send from their table. Acknowledge one once someone is on it." actions={<ConnectionBadge status={live} />} />
      <Tabs
        aria-label="Request status"
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        tabs={[{ id: 'open', label: 'Open', count: openCount }, { id: 'acknowledged', label: 'Handled' }, { id: 'all', label: 'All' }]}
        className="mb-4"
      />

      {q.isError ? (
        <ErrorState title="Couldn't load requests" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : q.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl bg-white p-8 shadow-card">
          <EmptyState title={tab === 'open' ? 'No open requests' : 'Nothing here yet'} description={tab === 'open' ? 'You\'re all caught up. New guest requests appear here instantly.' : 'Requests are kept for 7 days.'} />
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => {
            const Icon = icons[n.kind] || BellRing;
            const open = n.status === 'open';
            return (
              <li key={n.id} className="flex items-center gap-4 rounded-xl bg-white p-4 shadow-card">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${open ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}><Icon className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{n.title}</span>
                    <Badge tone={open ? 'warning' : 'neutral'} dot>{open ? 'Waiting' : 'Handled'}</Badge>
                  </div>
                  <div className="text-sm text-slate-700">Table {n.tableNumber ?? '—'}{n.floor ? ` · ${n.floor}` : ''} · <span className="num">{timeAgo(n.createdAt)}</span></div>
                  {n.body && <div className="mt-0.5 text-sm text-slate-600">“{n.body}”</div>}
                </div>
                {open && canAck && (
                  <Button size="sm" onClick={() => ack.mutate(n.id)} isLoading={ack.isPending && ack.variables === n.id}>
                    <CheckCheck className="h-4 w-4" aria-hidden="true" /> On it
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
