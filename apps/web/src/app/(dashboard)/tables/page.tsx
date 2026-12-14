'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Armchair,
  ArrowUpRight,
  CircleAlert,
  LayoutGrid,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Trash2,
  Undo2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync, useNow } from '@/lib/hooks';
import type { ApiOrder, ApiTable } from '@/lib/types';
import { elapsedSince, formatDuration, formatRelative, orderTypeLabel } from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { StatusBadge } from '@/components/ui/Badge';
import { ConfirmDialog, Drawer, Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { OrderComposer } from '@/components/orders/OrderComposer';
import { cn } from '@/lib/cn';

const liveStatuses = 'placed,preparing,ready,served';

const natural = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

type StatusFilter = 'all' | 'free' | 'occupied' | 'bill_requested';

interface StatusMeta {
  label: string;
  short: string;
  dot: string;
  text: string;
  tile: string;
  stripe: string;
  hint: string;
}

const statusMeta: Record<string, StatusMeta> = {
  free: {
    label: 'Free',
    short: 'Open',
    dot: 'bg-sage',
    text: 'text-[#3D5233]',
    tile: 'border-line bg-card hover:border-sage/60',
    stripe: 'bg-sage/60',
    hint: 'Ready to seat',
  },
  occupied: {
    label: 'Seated',
    short: 'Seated',
    dot: 'bg-saffron',
    text: 'text-[#8A5B13]',
    tile: 'border-[#E3C68C] bg-amber-bg/30 hover:border-saffron/70',
    stripe: 'bg-saffron',
    hint: 'Dining',
  },
  bill_requested: {
    label: 'Bill requested',
    short: 'Bill',
    dot: 'bg-oxblood',
    text: 'text-oxblood',
    tile: 'border-[#E6C2BE] bg-red-bg/40 hover:border-oxblood/60',
    stripe: 'bg-oxblood',
    hint: 'Settle & clear',
  },
};

const fallbackMeta = statusMeta.free;

function tableStatus(table: ApiTable) {
  return statusMeta[table.status] || fallbackMeta;
}

function seats(capacity: number) {
  return `${capacity} seat${capacity === 1 ? '' : 's'}`;
}

function displayNumber(number: string) {
  const stripped = number.replace(/^T-?/i, '');
  return stripped || number;
}

interface TableFormState {
  number: string;
  capacity: string;
  floor: string;
}

export default function TablesPage() {
  const { hasPermission, formatMoney, business, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();
  const now = useNow(30000);

  const canView = hasPermission(Permissions.TABLE_VIEW);
  const canStatus = hasPermission(Permissions.TABLE_STATUS_UPDATE);
  const canManage = hasPermission(Permissions.TABLE_MANAGE);
  const canOrder = hasPermission(Permissions.ORDERS_CREATE);

  const branchId = activeBranch?.id;

  const tables = useAsync<ApiTable[]>(() => api.get('/tables'), [branchId], {
    enabled: canView,
    pollMs: 15000,
  });

  const orders = useAsync<ApiOrder[]>(
    () => api.get(`/orders${buildQuery({ status: liveStatuses, limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 15000 }
  );

  const [floorFilter, setFloorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composerTable, setComposerTable] = useState<ApiTable | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pendingClear, setPendingClear] = useState<ApiTable | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ApiTable | null>(null);
  const [form, setForm] = useState<TableFormState>({ number: '', capacity: '4', floor: 'Main Floor' });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApiTable | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tableRows = useMemo(() => tables.data || [], [tables.data]);

  const orderById = useMemo(() => {
    const map = new Map<string, ApiOrder>();
    (orders.data || []).forEach((order) => map.set(order.id, order));
    return map;
  }, [orders.data]);

  const orderByTable = useMemo(() => {
    const map = new Map<string, ApiOrder>();
    (orders.data || []).forEach((order) => {
      if (!order.tableId) return;
      const existing = map.get(order.tableId);
      if (!existing || new Date(order.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
        map.set(order.tableId, order);
      }
    });
    return map;
  }, [orders.data]);

  const floorNames = useMemo(
    () => Array.from(new Set(tableRows.map((t) => t.floor || 'Main Floor'))).sort(natural),
    [tableRows]
  );

  const counts = useMemo(
    () => ({
      free: tableRows.filter((t) => t.status === 'free').length,
      occupied: tableRows.filter((t) => t.status === 'occupied').length,
      bill_requested: tableRows.filter((t) => t.status === 'bill_requested').length,
    }),
    [tableRows]
  );

  const covered = tableRows
    .filter((t) => t.status !== 'free')
    .reduce((acc, t) => acc + (t.capacity || 0), 0);

  const openOrders = useMemo(
    () => tableRows.map((t) => orderByTable.get(t.id)).filter((o): o is ApiOrder => Boolean(o)),
    [tableRows, orderByTable]
  );
  const openValue = openOrders.reduce((acc, o) => acc + o.grandTotal, 0);
  const averageTicket = openOrders.length ? Math.round(openValue / openOrders.length) : 0;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tableRows.filter((table) => {
      if (floorFilter !== 'all' && (table.floor || 'Main Floor') !== floorFilter) return false;
      if (statusFilter !== 'all' && table.status !== statusFilter) return false;
      if (!term) return true;
      return (
        table.number.toLowerCase().includes(term) ||
        (table.floor || '').toLowerCase().includes(term)
      );
    });
  }, [tableRows, floorFilter, statusFilter, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, ApiTable[]>();
    filtered.forEach((table) => {
      const floor = table.floor || 'Main Floor';
      if (!map.has(floor)) map.set(floor, []);
      map.get(floor)!.push(table);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => natural(a, b))
      .map(([floor, rows]) => [floor, rows.sort((a, b) => natural(a.number, b.number))] as const);
  }, [filtered]);

  const selected = selectedId ? tableRows.find((t) => t.id === selectedId) || null : null;
  const selectedOrder = selected
    ? orderByTable.get(selected.id) ||
      (selected.currentOrderId ? orderById.get(selected.currentOrderId) : undefined)
    : undefined;
  const selectedMeta = selected ? tableStatus(selected) : fallbackMeta;

  const occupancyPct = tableRows.length
    ? Math.round((tableRows.filter((t) => t.status !== 'free').length / tableRows.length) * 100)
    : 0;

  const refreshAll = async (silent = true) => {
    await Promise.all([tables.refresh(silent), orders.refresh(silent)]);
  };

  const applyStatus = async (table: ApiTable, status: string, successTitle: string) => {
    setBusyAction(status);
    try {
      await api.patch(`/tables/${table.id}/status`, { status });
      success(successTitle, `Table ${table.number} · ${statusMeta[status]?.label || status}`);
      await refreshAll(true);
    } catch (err) {
      toastError('Could not update the floor', errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const clearTable = (table: ApiTable) => {
    if (table.currentOrderId || orderByTable.get(table.id)) {
      setPendingClear(table);
      return;
    }
    void applyStatus(table, 'free', 'Table cleared');
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm({
      number: '',
      capacity: '4',
      floor: floorFilter !== 'all' ? floorFilter : floorNames[0] || 'Main Floor',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (table: ApiTable) => {
    setEditTarget(table);
    setForm({ number: table.number, capacity: String(table.capacity), floor: table.floor || 'Main Floor' });
    setFormError(null);
    setFormOpen(true);
  };

  const submitForm = async () => {
    const number = form.number.trim();
    const capacity = Number(form.capacity);
    if (!number) {
      setFormError('Give the table a number or name.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
      setFormError('Capacity needs to be a whole number between 1 and 50.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = { number, capacity, floor: form.floor.trim() || 'Main Floor' };
      if (editTarget) {
        await api.patch(`/tables/${editTarget.id}`, payload);
        success('Table updated', `Table ${number} is saved.`);
      } else {
        await api.post('/tables', payload);
        success('Table added', `Table ${number} is on the floor.`);
      }
      setFormOpen(false);
      await refreshAll(true);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/tables/${deleteTarget.id}`);
      success('Table removed', `Table ${deleteTarget.number} is no longer on the floor.`);
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      await refreshAll(true);
    } catch (err) {
      toastError('Could not remove the table', errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  if (!canView) {
    return (
      <div>
        <PageHeader title="Floor plan" description="The room, table by table." />
        <Notice tone="warning">
          Your role does not include floor visibility. Ask a manager for table access.
        </Notice>
      </div>
    );
  }

  const filtersActive = statusFilter !== 'all' || floorFilter !== 'all' || search.trim() !== '';

  return (
    <div>
      <PageHeader
        title="Floor plan"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{tableRows.length} tables</span>
            <span className="text-line-strong">·</span>
            <span>{occupancyPct}% in service</span>
            <span className="text-line-strong">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sage animate-pulse-dot" /> Live
            </span>
          </span>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', tables.refreshing && 'animate-spin')} />}
              onClick={() => void refreshAll(true)}
            >
              Refresh
            </Button>
            {canManage && (
              <Button
                variant={canOrder ? 'secondary' : 'primary'}
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={openCreate}
              >
                Add table
              </Button>
            )}
            {canOrder && (
              <Link href="/qsr">
                <Button variant="dark" size="sm" icon={<UtensilsCrossed className="h-3.5 w-3.5" />}>
                  New order
                </Button>
              </Link>
            )}
          </>
        }
      />

      {(tables.error || orders.error) && (
        <div className="mb-4">
          <Notice tone="warning">
            The floor could not fully refresh. {tables.error || orders.error}
          </Notice>
        </div>
      )}

      {/* Service ledger */}
      <section className="sheet mb-4 overflow-hidden">
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {[
            { label: 'In service', value: `${counts.occupied + counts.bill_requested}/${tableRows.length}`, sub: `${counts.free} free right now` },
            { label: 'Covers seated', value: String(covered), sub: 'Across occupied tables' },
            { label: 'Bills waiting', value: String(counts.bill_requested), sub: counts.bill_requested ? 'Settle and clear' : 'None requested' },
            { label: 'Open value', value: formatMoney(openValue, { showZeroDecimals: false }), sub: `${openOrders.length} open ticket${openOrders.length === 1 ? '' : 's'} · ${formatMoney(averageTicket, { showZeroDecimals: false })} avg` },
          ].map((stat, i) => (
            <div key={stat.label} className={cn('px-4 py-4 sm:px-5', i > 0 && 'sm:border-l sm:border-line', i === 1 && 'sm:border-l-0 lg:border-l')}>
              <div className="label">{stat.label}</div>
              <div
                className={cn(
                  'mt-1.5 font-display text-[26px] leading-none tracking-[-0.03em] mono',
                  i === 2 && counts.bill_requested > 0 ? 'text-oxblood' : 'text-ink'
                )}
              >
                {stat.value}
              </div>
              <div className="mt-1 text-[11px] text-muted">{stat.sub}</div>
            </div>
          ))}
        </div>
        <div className="flex h-1 w-full gap-px bg-line" aria-hidden>
          {counts.occupied > 0 && <span className="h-full bg-saffron" style={{ width: `${(counts.occupied / Math.max(tableRows.length, 1)) * 100}%` }} />}
          {counts.bill_requested > 0 && <span className="h-full bg-oxblood" style={{ width: `${(counts.bill_requested / Math.max(tableRows.length, 1)) * 100}%` }} />}
          {counts.free > 0 && <span className="h-full bg-sage/60" style={{ width: `${(counts.free / Math.max(tableRows.length, 1)) * 100}%` }} />}
        </div>
      </section>

      {/* Controls */}
      <section className="sheet mb-4">
        <div className="flex flex-col gap-3 px-3 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="scroll-thin flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={() => setFloorFilter('all')}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                floorFilter === 'all'
                  ? 'border-bottle bg-bottle text-paper'
                  : 'border-line bg-card text-ink-soft hover:border-line-strong'
              )}
            >
              All floors
              <span className={cn('ml-1.5 font-mono text-[10px]', floorFilter === 'all' ? 'text-paper/60' : 'text-muted')}>
                {tableRows.length}
              </span>
            </button>
            {floorNames.map((floor) => {
              const count = tableRows.filter((t) => (t.floor || 'Main Floor') === floor).length;
              return (
                <button
                  key={floor}
                  onClick={() => setFloorFilter(floor)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                    floorFilter === floor
                      ? 'border-bottle bg-bottle text-paper'
                      : 'border-line bg-card text-ink-soft hover:border-line-strong'
                  )}
                >
                  {floor}
                  <span className={cn('ml-1.5 font-mono text-[10px]', floorFilter === floor ? 'text-paper/60' : 'text-muted')}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Segmented
              size="sm"
              value={statusFilter}
              onChange={(next) => setStatusFilter(next as StatusFilter)}
              options={[
                { value: 'all', label: `All ${tableRows.length}` },
                { value: 'free', label: `Free ${counts.free}` },
                { value: 'occupied', label: `Seated ${counts.occupied}` },
                { value: 'bill_requested', label: `Bill ${counts.bill_requested}` },
              ]}
            />
            <div className="relative sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a table"
                className="h-9 pl-9 pr-8 text-[12.5px]"
                aria-label="Search tables"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-3.5 py-2 text-[10.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-1.5 w-1.5 rounded-full bg-sage" /> Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-1.5 w-1.5 rounded-full bg-saffron" /> Seated
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-1.5 w-1.5 rounded-full bg-oxblood" /> Bill requested
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5">
            <LayoutGrid className="h-3 w-3" /> Tap a table to open it
          </span>
        </div>
      </section>

      {/* The room */}
      {tables.loading && tableRows.length === 0 && (
        <div className="sheet paper-texture p-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-[124px] animate-pulse rounded-xl border border-line bg-bone/70" />
            ))}
          </div>
        </div>
      )}

      {!tables.loading && tables.error && tableRows.length === 0 && (
        <ErrorState message={tables.error} onRetry={() => void tables.refresh()} />
      )}

      {!tables.loading && !tables.error && tableRows.length === 0 && (
        <div className="sheet paper-texture">
          <EmptyState
            title="The room is empty"
            description="Add the first table to start planning your floor. Tables can be grouped by area or floor."
            icon={<Armchair className="h-5 w-5" />}
            action={
              canManage ? (
                <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
                  Add the first table
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {tableRows.length > 0 && (
        <section className="sheet paper-texture overflow-hidden">
          {grouped.length === 0 ? (
            <EmptyState
              compact
              icon={<Search className="h-5 w-5" />}
              title="No tables match"
              description="Try another floor, status, or table number."
              action={
                filtersActive ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setStatusFilter('all');
                      setFloorFilter('all');
                      setSearch('');
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-6 p-3.5 sm:p-5">
              {grouped.map(([floor, rows]) => {
                const busy = rows.filter((t) => t.status !== 'free').length;
                const floorCapacity = rows.reduce((acc, t) => acc + (t.capacity || 0), 0);
                return (
                  <div key={floor}>
                    <div className="mb-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="font-display text-[19px] leading-none text-ink">{floor}</h2>
                      <span className="text-[11px] text-muted">
                        {rows.length} table{rows.length === 1 ? '' : 's'} · {busy} in service · {floorCapacity} seats
                      </span>
                      <span className="ml-auto hidden font-mono text-[10px] text-muted sm:inline">
                        {Math.round((busy / Math.max(rows.length, 1)) * 100)}% occupied
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                      {rows.map((table) => {
                        const meta = tableStatus(table);
                        const order =
                          orderByTable.get(table.id) ||
                          (table.currentOrderId ? orderById.get(table.currentOrderId) : undefined);
                        const age = order ? elapsedSince(order.createdAt) : 0;
                        const late = age > 75 * 60;
                        return (
                          <button
                            key={table.id}
                            onClick={() => setSelectedId(table.id)}
                            className={cn(
                              'group relative flex min-h-[126px] flex-col overflow-hidden rounded-xl border p-3 text-left shadow-[0_1px_0_rgba(22,33,28,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-lift',
                              meta.tile
                            )}
                            aria-label={`Table ${table.number}, ${meta.label}${order ? `, order ${order.orderNumber}` : ''}`}
                          >
                            <span className={cn('absolute inset-x-0 top-0 h-[2px]', meta.stripe)} aria-hidden />
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">
                                {floor}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[9.5px] font-medium">
                                <i className={cn('h-1.5 w-1.5 rounded-full', meta.dot, table.status === 'bill_requested' && 'animate-pulse-dot')} />
                                <span className={meta.text}>{meta.short}</span>
                              </span>
                            </span>

                            <span className="mt-2 flex items-end justify-between gap-2">
                              <span className="font-display text-[32px] leading-none tracking-[-0.04em] text-ink">
                                {displayNumber(table.number)}
                              </span>
                              <span className="flex items-center gap-1 pb-0.5 text-[10px] text-muted">
                                <Users className="h-3 w-3" />
                                {table.capacity}
                              </span>
                            </span>

                            <span className="mt-auto block pt-2">
                              {order ? (
                                <>
                                  <span className="flex items-baseline justify-between gap-2">
                                    <span className="font-mono text-[13px] text-ink">
                                      {formatMoney(order.grandTotal, { showZeroDecimals: false })}
                                    </span>
                                    <span className={cn('font-mono text-[10px]', late ? 'text-oxblood' : 'text-muted')}>
                                      {formatDuration(age)}
                                    </span>
                                  </span>
                                  <span className="mt-0.5 block truncate text-[10px] text-muted">
                                    {order.orderNumber} · {order.items.reduce((acc, i) => acc + i.quantity, 0)} item
                                    {order.items.reduce((acc, i) => acc + i.quantity, 0) === 1 ? '' : 's'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="block text-[10.5px] text-muted">{meta.hint}</span>
                                  <span className="mt-0.5 block text-[10px] text-muted/70">
                                    {canOrder ? 'Tap to seat & order' : 'Tap to open'}
                                  </span>
                                </>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Table drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `Table ${selected.number}` : 'Table'}
        description={
          selected
            ? `${selected.floor || 'Main Floor'} · ${seats(selected.capacity)}${selected.updatedAt ? ` · ${formatRelative(selected.updatedAt)}` : ''}`
            : undefined
        }
        width="max-w-lg"
        footer={
          selected ? (
            <>
              {canManage && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setDeleteTarget(selected)}
                >
                  Remove
                </Button>
              )}
              {canManage && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(selected)}
                >
                  Edit table
                </Button>
              )}
              {canOrder && selected.status === 'free' && (
                <Button
                  size="sm"
                  icon={<UtensilsCrossed className="h-3.5 w-3.5" />}
                  onClick={() => setComposerTable(selected)}
                >
                  Seat & order
                </Button>
              )}
              {canOrder && selected.status !== 'free' && !selectedOrder && (
                <Button
                  size="sm"
                  icon={<UtensilsCrossed className="h-3.5 w-3.5" />}
                  onClick={() => setComposerTable(selected)}
                >
                  Add order
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <StatusBadge status={selected.status} />
              <span className="font-mono text-[11px] text-muted">
                {selected.status === 'free' ? 'ready for guests' : selectedOrder ? formatDuration(elapsedSince(selectedOrder.createdAt)) + ' seated' : metaWord(selected.status)}
              </span>
            </div>

            {selectedOrder ? (
              <div className="rounded-xl border border-line bg-paper">
                <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] text-ink">{selectedOrder.orderNumber}</span>
                      <StatusBadge status={selectedOrder.status} />
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-muted">
                      {orderTypeLabel[selectedOrder.orderType] || selectedOrder.orderType} · {formatRelative(selectedOrder.createdAt)}
                    </div>
                  </div>
                  <Link
                    href={`/orders?focus=${selectedOrder.id}`}
                    className="inline-flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-ink"
                  >
                    Open ticket <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="divide-y divide-line/70">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={`${item.menuItemId}-${idx}`} className="flex items-start gap-2 px-3.5 py-2">
                      <span className="mt-0.5 w-5 shrink-0 font-mono text-[11px] text-muted">{item.quantity}×</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] leading-snug text-ink">{item.name}</div>
                        {item.modifiers.length > 0 && (
                          <div className="text-[10px] text-muted">
                            {item.modifiers.map((m) => m.optionName).join(' · ')}
                          </div>
                        )}
                        {item.notes && <div className="text-[10px] italic text-muted">{item.notes}</div>}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-ink-soft">
                        {formatMoney(item.priceInPaise * item.quantity, { showZeroDecimals: false })}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 border-t border-dashed border-line px-3.5 py-2.5 font-mono text-[11px]">
                  <div className="flex justify-between text-muted">
                    <span>Subtotal</span>
                    <span>{formatMoney(selectedOrder.subtotal)}</span>
                  </div>
                  {selectedOrder.taxTotal > 0 && (
                    <div className="flex justify-between text-muted">
                      <span>Tax</span>
                      <span>{formatMoney(selectedOrder.taxTotal)}</span>
                    </div>
                  )}
                  {selectedOrder.serviceCharge > 0 && (
                    <div className="flex justify-between text-muted">
                      <span>Service charge</span>
                      <span>{formatMoney(selectedOrder.serviceCharge)}</span>
                    </div>
                  )}
                  {selectedOrder.discountTotal > 0 && (
                    <div className="flex justify-between text-muted">
                      <span>Discount</span>
                      <span>-{formatMoney(selectedOrder.discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 text-[13px] font-medium text-ink">
                    <span className="font-sans">Total</span>
                    <span>{formatMoney(selectedOrder.grandTotal)}</span>
                  </div>
                </div>
                {selectedOrder.notes && (
                  <div className="border-t border-line px-3.5 py-2.5 text-[11px] leading-relaxed text-muted">
                    “{selectedOrder.notes}”
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-line bg-paper px-4 py-6 text-center">
                <Armchair className="mx-auto h-5 w-5 text-line-strong" />
                <div className="mt-2 text-[12.5px] text-ink-soft">
                  {selected.status === 'free' ? 'No one seated yet.' : 'No live ticket attached.'}
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  {selected.status === 'free'
                    ? canOrder
                      ? 'Seat the table with a new order, or mark it occupied.'
                      : 'Mark the table occupied when guests arrive.'
                    : selected.currentOrderId
                      ? 'The linked ticket has been settled or archived.'
                      : 'Add an order when the guests are ready.'}
                </div>
              </div>
            )}

            {canStatus && (
              <div>
                <div className="label mb-1.5">Move the table</div>
                <div className="flex flex-wrap gap-2">
                  {selected.status === 'free' && (
                    <Button
                      size="sm"
                      icon={<Armchair className="h-3.5 w-3.5" />}
                      loading={busyAction === 'occupied'}
                      onClick={() => void applyStatus(selected, 'occupied', 'Table seated')}
                    >
                      Mark seated
                    </Button>
                  )}
                  {selected.status === 'occupied' && (
                    <>
                      <Button
                        size="sm"
                        variant="saffron"
                        icon={<ReceiptText className="h-3.5 w-3.5" />}
                        loading={busyAction === 'bill_requested'}
                        onClick={() => void applyStatus(selected, 'bill_requested', 'Bill requested')}
                      >
                        Request the bill
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Undo2 className="h-3.5 w-3.5" />}
                        loading={busyAction === 'free'}
                        onClick={() => clearTable(selected)}
                      >
                        Clear table
                      </Button>
                    </>
                  )}
                  {selected.status === 'bill_requested' && (
                    <>
                      <Button
                        size="sm"
                        icon={<ReceiptText className="h-3.5 w-3.5" />}
                        loading={busyAction === 'free'}
                        onClick={() => clearTable(selected)}
                      >
                        Settle & clear
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Undo2 className="h-3.5 w-3.5" />}
                        loading={busyAction === 'occupied'}
                        onClick={() => void applyStatus(selected, 'occupied', 'Table reopened')}
                      >
                        Reopen
                      </Button>
                    </>
                  )}
                  {!['free', 'occupied', 'bill_requested'].includes(selected.status) && (
                    <div className="text-[11.5px] text-muted">
                      No floor actions for “{selected.status}”.
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
              {[
                ['Floor', selected.floor || 'Main Floor'],
                ['Capacity', seats(selected.capacity)],
                ['Status', statusMeta[selected.status]?.label || selected.status],
              ].map(([label, value]) => (
                <div key={label} className="bg-paper px-3 py-2.5">
                  <div className="text-[10px] text-muted">{label}</div>
                  <div className="mt-0.5 truncate text-[12px] text-ink">{value}</div>
                </div>
              ))}
            </div>

            {!canStatus && (
              <Notice>
                You can view this table, but your role cannot move it between states.
              </Notice>
            )}
          </div>
        )}
      </Drawer>

      {/* Order composer */}
      <Modal
        open={Boolean(composerTable)}
        onClose={() => setComposerTable(null)}
        title={composerTable ? `New order · Table ${composerTable.number}` : 'New order'}
        description={
          composerTable
            ? `${composerTable.floor || 'Main Floor'} · ${seats(composerTable.capacity)}. Firing the order seats the table.`
            : undefined
        }
        size="xl"
      >
        <div className="p-4">
          {composerTable && (
            <OrderComposer
              key={composerTable.id}
              initialTableId={composerTable.id}
              initialOrderType="dine_in"
              lockedType
              lockedTable
              currency={business?.currency || 'INR'}
              onCreated={() => {
                const table = composerTable;
                setComposerTable(null);
                setSelectedId(null);
                success('Order fired', `Table ${table.number} is now seated.`);
                void refreshAll(true);
              }}
            />
          )}
        </div>
      </Modal>

      {/* Add / edit table */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editTarget ? `Edit table ${editTarget.number}` : 'Add a table'}
        description={
          editTarget
            ? 'Rename it, move it to another floor, or change the seat count.'
            : 'Every table gets a number, a floor, and a seat count.'
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void submitForm()} loading={saving}>
              {editTarget ? 'Save table' : 'Add table'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 px-5 py-4">
          <Field label="Table number or name" required hint="For example 12, T-12, or Terrace 2.">
            <Input
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              placeholder="12"
              autoFocus
              maxLength={24}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Seats" required>
              <Input
                type="number"
                min={1}
                max={50}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              />
            </Field>
            <Field label="Floor or area" hint="Group tables by room.">
              <Input
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
                placeholder="Main Floor"
                list="floor-options"
                maxLength={40}
              />
              <datalist id="floor-options">
                {floorNames.map((floor) => (
                  <option key={floor} value={floor} />
                ))}
              </datalist>
            </Field>
          </div>
          {formError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {formError}
            </div>
          )}
          {!editTarget && (
            <p className="text-[11px] leading-relaxed text-muted">
              New tables start free. Seating and bills are managed from the floor plan.
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingClear)}
        onClose={() => setPendingClear(null)}
        onConfirm={async () => {
          if (!pendingClear) return;
          const table = pendingClear;
          setPendingClear(null);
          await applyStatus(table, 'free', 'Table cleared');
        }}
        title={pendingClear ? `Clear table ${pendingClear.number}?` : 'Clear table?'}
        description={
          <span>
            This table still has an open ticket. Clearing the table frees it on the floor, but the
            order stays open until it is settled from{' '}
            <Link href="/orders" className="font-medium text-ink underline decoration-line-strong underline-offset-2">
              Orders
            </Link>
            .
          </span>
        }
        confirmLabel="Clear table"
        tone="primary"
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title={deleteTarget ? `Remove table ${deleteTarget.number}?` : 'Remove table?'}
        description="Only free tables can be removed. Any orders attached to this table are kept in the ledger."
        confirmLabel="Remove table"
        loading={deleting}
      />

      {tableRows.length > 0 && (
        <p className="mt-3 px-1 text-[10.5px] text-muted">
          Table states follow service: free → seated → bill requested → free. Occupied tables can be
          reopened or cleared; a linked order is always settled from the orders ledger.
        </p>
      )}
    </div>
  );
}

function metaWord(status: string) {
  if (status === 'occupied') return 'dining';
  if (status === 'bill_requested') return 'bill requested';
  return status;
}
