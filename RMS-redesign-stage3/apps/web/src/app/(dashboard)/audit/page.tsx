'use client';

import React, { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table, Column } from '@/components/ui/Table';
import { Select } from '@/components/ui/Select';
import { Pagination } from '@/components/ui/Pagination';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge, BadgeTone } from '@/components/ui/Badge';

interface AuditItem {
  id: string;
  actor: { id: string; name?: string; email?: string } | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
  createdAt: string;
}
interface AuditResponse {
  items: AuditItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** Friendly names for the actions the backend writes. Unknown actions fall back to the raw key. */
const ACTIONS: Record<string, { label: string; tone: BadgeTone }> = {
  'order.discount.apply': { label: 'Discount applied', tone: 'warning' },
  'order.discount.remove': { label: 'Discount removed', tone: 'neutral' },
  'invoice.void': { label: 'Invoice voided', tone: 'danger' },
  PAYMENT_REFUND: { label: 'Refund issued', tone: 'danger' },
  'attendance.close_shift': { label: 'Shift closed by manager', tone: 'info' },
  'business.settings.update': { label: 'Settings changed', tone: 'brand' },
  'staff.invite': { label: 'Staff invited', tone: 'info' },
  'staff.reinvite': { label: 'Staff re-invited', tone: 'info' },
  'staff.role_change': { label: 'Role changed', tone: 'warning' },
  'staff.remove': { label: 'Staff removed', tone: 'danger' },
};
const actionInfo = (a: string) => ACTIONS[a] || { label: a, tone: 'neutral' as BadgeTone };

const PAGE_SIZE = 20;

export default function AuditPage() {
  const { activeBranch } = useAuth();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [open, setOpen] = useState<AuditItem | null>(null);

  const q = useQuery({
    queryKey: ['audit', page, action, activeBranch?.id],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (action) p.set('action', action);
      return apiFetch<AuditResponse>(`/audit-logs?${p}`);
    },
    placeholderData: keepPreviousData,
  });

  const columns: Column<AuditItem>[] = [
    { key: 'when', header: 'When', render: (r) => <span className="num whitespace-nowrap">{new Date(r.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> },
    { key: 'who', header: 'Who', render: (r) => <div><div className="font-medium text-slate-900">{r.actor?.name || 'System'}</div>{r.actor?.email && <div className="text-xs text-slate-600">{r.actor.email}</div>}</div> },
    { key: 'what', header: 'What', render: (r) => <Badge tone={actionInfo(r.action).tone}>{actionInfo(r.action).label}</Badge> },
    { key: 'target', header: 'On', render: (r) => <span className="capitalize">{r.entityType}</span> },
    { key: 'reason', header: 'Reason', render: (r) => r.reason || <span className="text-slate-500">—</span> },
  ];

  return (
    <div>
      <PageHeader title="Audit log" description="Who changed what, and why. Entries can't be edited or deleted." />
      <div className="mb-4 w-full sm:w-72">
        <Select aria-label="Filter by activity" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          <option value="">All activity</option>
          {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>

      {q.isError ? (
        <ErrorState title="Couldn't load the audit log" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : (
        <>
          <Table caption="Audit log" columns={columns} data={q.data?.items ?? []} isLoading={q.isLoading} emptyTitle="No activity recorded" emptyDescription={action ? 'Nothing matches this filter.' : 'Sensitive actions such as refunds, voids and discounts will appear here.'} onRowClick={setOpen} />
          {q.data && <Pagination page={q.data.pagination.page} limit={q.data.pagination.limit} total={q.data.pagination.total} onPageChange={setPage} />}
        </>
      )}

      <Drawer isOpen={!!open} onClose={() => setOpen(null)} title={open ? actionInfo(open.action).label : ''} description={open ? `${open.actor?.name || 'System'} · ${new Date(open.createdAt).toLocaleString()}` : undefined}>
        {open && (
          <div className="space-y-5 text-sm">
            {open.reason && <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Reason</div><p className="text-slate-900">{open.reason}</p></div>}
            <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Record</div><p className="font-mono text-xs text-slate-700">{open.entityType} · {open.entityId}</p></div>
            {(['before', 'after'] as const).map((k) => (
              <div key={k}>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{k === 'before' ? 'Before' : 'After'}</div>
                <pre className="scrollbar-thin max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-800">{open[k] === undefined || open[k] === null ? '—' : JSON.stringify(open[k], null, 2)}</pre>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
