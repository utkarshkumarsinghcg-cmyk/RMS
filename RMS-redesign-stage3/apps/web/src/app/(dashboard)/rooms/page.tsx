'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search } from 'lucide-react';
import { Permissions, RoomStatus } from '@rms/constants';
import { apiFetch, apiFetchPage } from '@/lib/api';
import { errorMessage, fieldErrors } from '@/lib/forms';
import { useAuth } from '@/context/AuthContext';
import { useRealtime, HOTEL_EVENTS } from '@/hooks/useRealtime';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button, cn } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { StatusBadge, statusLabel } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { ConnectionBadge } from '@/components/shared/ConnectionBadge';

interface RoomRow {
  id: string;
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  roomType?: { id: string; name: string; code: string; basePriceInPaise: number };
  status: string;
  keyCardCode?: string;
  notes?: string;
  isActive: boolean;
}
interface RoomTypeLite {
  id: string;
  name: string;
  isActive: boolean;
}
interface Folio {
  hasActiveGuest: boolean;
  reservationNumber?: string;
  guestName?: string;
  guestPhone?: string;
  totalChargesInPaise?: number;
  advancePaidInPaise?: number;
  balanceDueInPaise?: number;
  items?: { id: string; type: string; description: string; amountInPaise: number; date: string }[];
}

const STATUSES = Object.values(RoomStatus) as string[];

/** Border/ring cue per status, paired with the text badge (never colour alone). */
const tileTone: Record<string, string> = {
  available: 'border-emerald-300 hover:border-emerald-500',
  occupied: 'border-brand-300 hover:border-brand-500',
  reserved: 'border-blue-300 hover:border-blue-500',
  dirty: 'border-amber-300 hover:border-amber-500',
  cleaning: 'border-sky-300 hover:border-sky-500',
  out_of_order: 'border-red-300 hover:border-red-500',
};

export default function RoomsPage() {
  const { hasPermission, formatMoney } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canManage = hasPermission(Permissions.ROOMS_MANAGE);
  const canSetStatus = hasPermission(Permissions.ROOM_STATUS_UPDATE);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<RoomRow | 'new' | null>(null);

  const rooms = useQuery({
    queryKey: ['hotel', 'rooms'],
    queryFn: () => apiFetchPage<RoomRow>('/hotel/rooms?limit=100'),
    refetchInterval: 30_000,
  });
  const types = useQuery({ queryKey: ['hotel', 'room-types'], queryFn: () => apiFetch<RoomTypeLite[]>('/hotel/room-types') });

  const live = useRealtime(['hotel'], HOTEL_EVENTS, () =>
    qc.invalidateQueries({ queryKey: ['hotel'] })
  );

  const all = rooms.data?.data ?? [];
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    all.forEach((r) => (c[r.status] = (c[r.status] || 0) + 1));
    return c;
  }, [all]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (r) =>
        (statusFilter === 'all' || r.status === statusFilter) &&
        (!q || r.roomNumber.toLowerCase().includes(q) || (r.roomType?.name || '').toLowerCase().includes(q))
    );
  }, [all, statusFilter, search]);

  const byFloor = useMemo(() => {
    const m = new Map<string, RoomRow[]>();
    visible.forEach((r) => m.set(r.floor, [...(m.get(r.floor) || []), r]));
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  }, [visible]);

  const selected = all.find((r) => r.id === selectedId) || null;

  return (
    <div>
      <PageHeader
        title="Rooms"
        description="Live status of every room. Tap a room to change its status or see the guest's folio."
        actions={
          <>
            <ConnectionBadge status={live} />
            {canManage && (
              <Button onClick={() => setEditing('new')}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add room
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
        {[['all', 'All', all.length] as const, ...STATUSES.map((s) => [s, statusLabel('room', s), counts[s] || 0] as const)].map(
          ([key, label, n]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium ring-1 ring-inset transition-colors',
                statusFilter === key ? 'bg-brand-800 text-white ring-brand-800' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'
              )}
            >
              {label}
              <span className="num text-xs opacity-80">{n}</span>
            </button>
          )
        )}
        <div className="ml-auto w-full sm:w-64">
          <Input aria-label="Search rooms" placeholder="Search room or type" leftIcon={<Search className="h-4 w-4" />} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {rooms.isError ? (
        <ErrorState title="Couldn't load rooms" message={errorMessage(rooms.error)} onRetry={() => rooms.refetch()} />
      ) : rooms.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : all.length === 0 ? (
        <div className="rounded-xl bg-white p-8 shadow-card">
          <EmptyState
            title="No rooms yet"
            description="Add room types first, then create the rooms guests can be assigned to."
            action={canManage ? <Button onClick={() => setEditing('new')}>Add a room</Button> : undefined}
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl bg-white p-8 shadow-card">
          <EmptyState title="No rooms match" description="Try a different status or search." />
        </div>
      ) : (
        <div className="space-y-6">
          {byFloor.map(([floor, list]) => (
            <section key={floor} aria-label={floor}>
              <h2 className="mb-2 text-sm font-semibold text-slate-700">{floor} <span className="num font-normal text-slate-600">· {list.length}</span></h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {list.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={cn('flex flex-col items-start gap-1.5 rounded-xl border-2 bg-white p-3 text-left shadow-card transition-colors', tileTone[r.status] || 'border-slate-200', !r.isActive && 'opacity-60')}
                  >
                    <span className="num text-xl font-semibold text-slate-900">{r.roomNumber}</span>
                    <span className="truncate text-xs text-slate-600">{r.roomType?.name || '—'}</span>
                    <StatusBadge kind="room" value={r.status} />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <RoomDrawer
        room={selected}
        canSetStatus={canSetStatus}
        canManage={canManage}
        formatMoney={formatMoney}
        onClose={() => setSelectedId(null)}
        onEdit={(r) => setEditing(r)}
        onChanged={() => qc.invalidateQueries({ queryKey: ['hotel'] })}
        toast={toast}
      />

      <RoomFormModal
        editing={editing}
        types={(types.data || []).filter((t) => t.isActive)}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          qc.invalidateQueries({ queryKey: ['hotel'] });
        }}
        toast={toast}
      />
    </div>
  );
}

function RoomDrawer({
  room,
  canSetStatus,
  canManage,
  formatMoney,
  onClose,
  onEdit,
  onChanged,
  toast,
}: {
  room: RoomRow | null;
  canSetStatus: boolean;
  canManage: boolean;
  formatMoney: (p: number) => string;
  onClose: () => void;
  onEdit: (r: RoomRow) => void;
  onChanged: () => void;
  toast: ReturnType<typeof useToast>['toast'];
}) {
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  React.useEffect(() => {
    if (room) {
      setStatus(room.status);
      setNotes('');
    }
  }, [room?.id, room?.status]);

  const folio = useQuery({
    queryKey: ['hotel', 'folio', room?.id],
    queryFn: () => apiFetch<Folio>(`/hotel/rooms/${room!.id}/folio`),
    enabled: !!room,
  });

  const change = useMutation({
    mutationFn: () => apiFetch(`/hotel/rooms/${room!.id}/status`, { method: 'PATCH', body: JSON.stringify({ status, notes: notes.trim() || undefined }) }),
    onSuccess: () => {
      toast({ type: 'success', title: `Room ${room!.roomNumber} is now ${statusLabel('room', status).toLowerCase()}` });
      onChanged();
    },
    onError: (err) => toast({ type: 'error', title: 'Status not changed', message: errorMessage(err) }),
  });

  return (
    <Drawer
      isOpen={!!room}
      onClose={onClose}
      title={room ? `Room ${room.roomNumber}` : ''}
      description={room ? `${room.roomType?.name || 'Room'} · ${room.floor}` : undefined}
      footer={room && canManage ? <Button variant="outline" onClick={() => onEdit(room)}><Pencil className="h-4 w-4" /> Edit details</Button> : undefined}
    >
      {room && (
        <div className="space-y-6">
          <section aria-label="Status">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Status</h3>
              <StatusBadge kind="room" value={room.status} />
            </div>
            {canSetStatus ? (
              <div className="space-y-3">
                <Select label="Change to" value={status} onChange={(e) => setStatus(e.target.value)}>
                  {STATUSES.map((s) => <option key={s} value={s}>{statusLabel('room', s)}</option>)}
                </Select>
                <Textarea label="Note (optional)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                <Button onClick={() => change.mutate()} isLoading={change.isPending} disabled={status === room.status}>Update status</Button>
              </div>
            ) : (
              <p className="text-sm text-slate-600">You can view this room but not change its status.</p>
            )}
          </section>

          <section aria-label="Guest folio">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Guest folio</h3>
            {folio.isLoading ? (
              <Skeleton className="h-24" />
            ) : folio.isError ? (
              <p className="text-sm text-red-700">{errorMessage(folio.error)}</p>
            ) : !folio.data?.hasActiveGuest ? (
              <p className="text-sm text-slate-600">No guest is checked in to this room.</p>
            ) : (
              <div className="rounded-lg border border-slate-200">
                <div className="border-b border-slate-200 p-3">
                  <div className="font-medium text-slate-900">{folio.data.guestName}</div>
                  <div className="num text-xs text-slate-600">{folio.data.reservationNumber} · {folio.data.guestPhone}</div>
                </div>
                <ul className="divide-y divide-slate-100">
                  {(folio.data.items || []).map((it) => (
                    <li key={it.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                      <span className="text-slate-800">{it.description}</span>
                      <span className="num shrink-0 font-medium">{formatMoney(it.amountInPaise)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="space-y-1 border-t border-slate-200 bg-slate-50 p-3 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-600">Total charges</dt><dd className="num">{formatMoney(folio.data.totalChargesInPaise || 0)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-600">Advance paid</dt><dd className="num">− {formatMoney(folio.data.advancePaidInPaise || 0)}</dd></div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold"><dt>Balance due</dt><dd className="num">{formatMoney(folio.data.balanceDueInPaise || 0)}</dd></div>
                </dl>
              </div>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}

function RoomFormModal({
  editing,
  types,
  onClose,
  onSaved,
  toast,
}: {
  editing: RoomRow | 'new' | null;
  types: RoomTypeLite[];
  onClose: () => void;
  onSaved: () => void;
  toast: ReturnType<typeof useToast>['toast'];
}) {
  const [form, setForm] = useState({ roomNumber: '', floor: '1st Floor', roomTypeId: '', keyCardCode: '', notes: '', isActive: true });
  const [errors, setErrors] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!editing) return;
    setErrors({});
    setForm(
      editing === 'new'
        ? { roomNumber: '', floor: '1st Floor', roomTypeId: types[0]?.id || '', keyCardCode: '', notes: '', isActive: true }
        : { roomNumber: editing.roomNumber, floor: editing.floor, roomTypeId: editing.roomTypeId, keyCardCode: editing.keyCardCode || '', notes: editing.notes || '', isActive: editing.isActive }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const save = useMutation({
    mutationFn: async () => {
      const local: Record<string, string> = {};
      if (!form.roomNumber.trim()) local.roomNumber = 'Room number is required';
      if (!form.floor.trim()) local.floor = 'Floor is required';
      if (!form.roomTypeId) local.roomTypeId = 'Choose a room type';
      if (Object.keys(local).length) {
        setErrors(local);
        throw new Error('validation');
      }
      const body = { ...form, roomNumber: form.roomNumber.trim(), floor: form.floor.trim(), keyCardCode: form.keyCardCode.trim() || undefined, notes: form.notes.trim() || undefined };
      return editing === 'new'
        ? apiFetch('/hotel/rooms', { method: 'POST', body: JSON.stringify(body) })
        : apiFetch(`/hotel/rooms/${(editing as RoomRow).id}`, { method: 'PATCH', body: JSON.stringify(body) });
    },
    onSuccess: () => {
      toast({ type: 'success', title: editing === 'new' ? 'Room added' : 'Room updated' });
      onSaved();
    },
    onError: (err) => {
      if ((err as Error).message === 'validation') return;
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else toast({ type: 'error', title: 'Could not save room', message: errorMessage(err) });
    },
  });

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal
      isOpen={editing !== null}
      onClose={() => !save.isPending && onClose()}
      title={editing === 'new' ? 'Add room' : 'Edit room'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button onClick={() => save.mutate()} isLoading={save.isPending}>{editing === 'new' ? 'Add room' : 'Save changes'}</Button>
        </>
      }
    >
      {types.length === 0 && editing === 'new' ? (
        <p className="text-sm text-slate-700">Create an active room type first, then you can add rooms to it.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Room number" required value={form.roomNumber} onChange={set('roomNumber')} error={errors.roomNumber} placeholder="101" />
          <Input label="Floor" required value={form.floor} onChange={set('floor')} error={errors.floor} />
          <div className="sm:col-span-2">
            <Select label="Room type" required value={form.roomTypeId} onChange={set('roomTypeId')} error={errors.roomTypeId}>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
          <Input label="Key card code" value={form.keyCardCode} onChange={set('keyCardCode')} />
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-800">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            In service
          </label>
          <div className="sm:col-span-2"><Textarea label="Notes" value={form.notes} onChange={set('notes')} rows={2} /></div>
        </div>
      )}
    </Modal>
  );
}
