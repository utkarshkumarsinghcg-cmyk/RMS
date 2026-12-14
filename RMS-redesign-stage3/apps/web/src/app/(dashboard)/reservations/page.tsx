'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, LogIn, LogOut, Search, XCircle } from 'lucide-react';
import { Permissions, ReservationSource, ReservationStatus } from '@rms/constants';
import { apiFetch, apiFetchPage, paiseToRupeeText, rupeesToPaise } from '@/lib/api';
import { errorMessage, fieldErrors } from '@/lib/forms';
import { useAuth } from '@/context/AuthContext';
import { useRealtime, HOTEL_EVENTS } from '@/hooks/useRealtime';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge, statusLabel } from '@/components/ui/StatusBadge';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ReasonDialog } from '@/components/shared/ReasonDialog';
import { ConnectionBadge } from '@/components/shared/ConnectionBadge';

interface ReservationRow {
  id: string;
  reservationNumber: string;
  guestId: { id: string; name: string; phone: string } | string;
  guestSnapshot: { name: string; phone: string; email?: string };
  roomTypeId: { id: string; name: string; code: string; basePriceInPaise: number } | string;
  roomId?: { id: string; roomNumber: string } | string | null;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  status: string;
  source: string;
  roomRateInPaise: number;
  totalNights: number;
  totalAmountInPaise: number;
  advancePaidInPaise: number;
  balanceAmountInPaise: number;
  specialRequests?: string;
}
interface RoomTypeLite { id: string; name: string; basePriceInPaise: number; isActive: boolean; maxAdults: number; maxChildren: number }
interface GuestLite { id: string; name: string; phone: string }
interface Availability { availableCount: number; availableRooms: { id: string; roomNumber: string; floor: string; roomTypeId: string; roomTypeName: string }[] }

const PAGE_SIZE = 15;
const sourceLabels: Record<string, string> = { walk_in: 'Walk-in', phone: 'Phone', direct_web: 'Website', ota: 'Online agent' };

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const todayISO = () => isoDay(new Date());
const nights = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const typeName = (r: ReservationRow) => (typeof r.roomTypeId === 'object' ? r.roomTypeId.name : '—');
const typeId = (r: ReservationRow) => (typeof r.roomTypeId === 'object' ? r.roomTypeId.id : r.roomTypeId);
const roomNo = (r: ReservationRow) => (r.roomId && typeof r.roomId === 'object' ? r.roomId.roomNumber : null);

export default function ReservationsPage() {
  const { hasPermission, formatMoney } = useAuth();
  const qc = useQueryClient();
  const canManage = hasPermission(Permissions.RESERVATIONS_MANAGE);

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const list = useQuery({
    queryKey: ['hotel', 'reservations', page, status, search],
    queryFn: () => {
      const q = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (status) q.set('status', status);
      if (search) q.set('search', search);
      return apiFetchPage<ReservationRow>(`/hotel/reservations?${q}`);
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const live = useRealtime(['hotel'], HOTEL_EVENTS, () => qc.invalidateQueries({ queryKey: ['hotel'] }));
  const open = list.data?.data.find((r) => r.id === openId) || null;

  const columns: Column<ReservationRow>[] = [
    { key: 'no', header: 'Booking', render: (r) => <span className="num font-medium text-slate-900">{r.reservationNumber}</span> },
    { key: 'guest', header: 'Guest', render: (r) => <div><div className="font-medium text-slate-900">{r.guestSnapshot.name}</div><div className="num text-xs text-slate-600">{r.guestSnapshot.phone}</div></div> },
    { key: 'room', header: 'Room', render: (r) => <div><div>{typeName(r)}</div><div className="text-xs text-slate-600">{roomNo(r) ? `Room ${roomNo(r)}` : 'Not assigned'}</div></div> },
    { key: 'dates', header: 'Stay', render: (r) => <span className="num">{fmtDate(r.checkInDate)} → {fmtDate(r.checkOutDate)} <span className="text-slate-600">· {r.totalNights}n</span></span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge kind="reservation" value={r.status} /> },
    { key: 'bal', header: 'Balance', className: 'text-right', render: (r) => <span className="num font-medium">{formatMoney(r.balanceAmountInPaise)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="Reservations"
        description="Bookings, arrivals and departures."
        actions={
          <>
            <ConnectionBadge status={live} />
            {canManage && <Button onClick={() => setCreating(true)}><CalendarPlus className="h-4 w-4" aria-hidden="true" /> New reservation</Button>}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-72">
          <Input aria-label="Search reservations" placeholder="Booking no. or guest" leftIcon={<Search className="h-4 w-4" />} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </div>
        <div className="w-full sm:w-48">
          <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {Object.values(ReservationStatus).map((s) => <option key={s} value={s}>{statusLabel('reservation', s)}</option>)}
          </Select>
        </div>
      </div>

      {list.isError ? (
        <ErrorState title="Couldn't load reservations" message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : (
        <>
          <Table
            caption="Reservations"
            columns={columns}
            data={list.data?.data ?? []}
            isLoading={list.isLoading}
            emptyTitle={status || search ? 'No reservations match' : 'No reservations yet'}
            emptyDescription={status || search ? 'Try clearing the filters.' : 'New bookings will appear here.'}
            emptyAction={canManage && !status && !search ? <Button onClick={() => setCreating(true)}>Create the first reservation</Button> : undefined}
            onRowClick={(r) => setOpenId(r.id)}
          />
          {list.data && <Pagination page={list.data.meta.page || page} limit={list.data.meta.limit || PAGE_SIZE} total={list.data.meta.total || 0} onPageChange={setPage} />}
        </>
      )}

      <ReservationDrawer reservation={open} canManage={canManage} formatMoney={formatMoney} onClose={() => setOpenId(null)} />
      <NewReservationModal isOpen={creating} onClose={() => setCreating(false)} formatMoney={formatMoney} />
    </div>
  );
}

/* ----------------------------- detail drawer ----------------------------- */

function ReservationDrawer({ reservation: r, canManage, formatMoney, onClose }: { reservation: ReservationRow | null; canManage: boolean; formatMoney: (p: number) => string; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<'checkin' | 'checkout' | 'cancel' | null>(null);
  const [roomId, setRoomId] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => { setDialog(null); setActionError(null); setRoomId(''); }, [r?.id]);

  const avail = useQuery({
    queryKey: ['hotel', 'availability-for-checkin', r?.id],
    queryFn: () => apiFetch<Availability>(`/hotel/availability?checkInDate=${r!.checkInDate.slice(0, 10)}&checkOutDate=${r!.checkOutDate.slice(0, 10)}&roomTypeId=${typeId(r!)}`),
    enabled: dialog === 'checkin' && !!r && !roomNo(r),
  });

  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) => apiFetch(`/hotel/reservations/${r!.id}/${path}`, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: (_d, v) => {
      toast({ type: 'success', title: v.path === 'check-in' ? 'Guest checked in' : v.path === 'check-out' ? 'Guest checked out' : 'Reservation cancelled' });
      setDialog(null);
      qc.invalidateQueries({ queryKey: ['hotel'] });
    },
    onError: (err) => setActionError(errorMessage(err)),
  });

  const can = {
    checkIn: canManage && (r?.status === 'confirmed' || r?.status === 'unconfirmed'),
    checkOut: canManage && r?.status === 'checked_in',
    cancel: canManage && (r?.status === 'confirmed' || r?.status === 'unconfirmed'),
  };

  return (
    <>
      <Drawer
        isOpen={!!r}
        onClose={onClose}
        title={r ? `${r.reservationNumber} · ${r.guestSnapshot.name}` : ''}
        description={r ? `${typeName(r)}${roomNo(r) ? ` · Room ${roomNo(r)}` : ''}` : undefined}
        footer={
          r && (can.checkIn || can.checkOut || can.cancel) ? (
            <>
              {can.cancel && <Button variant="outline" onClick={() => { setActionError(null); setDialog('cancel'); }}><XCircle className="h-4 w-4" /> Cancel booking</Button>}
              {can.checkIn && <Button onClick={() => { setActionError(null); setDialog('checkin'); }}><LogIn className="h-4 w-4" /> Check in</Button>}
              {can.checkOut && <Button onClick={() => { setActionError(null); setDialog('checkout'); }}><LogOut className="h-4 w-4" /> Check out</Button>}
            </>
          ) : undefined
        }
      >
        {r && (
          <div className="space-y-6">
            <div className="flex items-center justify-between"><StatusBadge kind="reservation" value={r.status} /><span className="text-sm text-slate-600">{sourceLabels[r.source] || r.source}</span></div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <Fact label="Check-in" value={fmtDate(r.checkInDate)} />
              <Fact label="Check-out" value={fmtDate(r.checkOutDate)} />
              <Fact label="Nights" value={String(r.totalNights)} />
              <Fact label="Guests" value={`${r.adults} adult${r.adults === 1 ? '' : 's'}${r.children ? `, ${r.children} child${r.children === 1 ? '' : 'ren'}` : ''}`} />
              <Fact label="Phone" value={r.guestSnapshot.phone} />
              <Fact label="Email" value={r.guestSnapshot.email || '—'} />
            </dl>
            {r.specialRequests && <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800"><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Special requests</div>{r.specialRequests}</div>}
            <dl className="space-y-1.5 rounded-lg border border-slate-200 p-3 text-sm">
              <Row label={`Room rate × ${r.totalNights}`} value={`${formatMoney(r.roomRateInPaise)} × ${r.totalNights}`} />
              <Row label="Total" value={formatMoney(r.totalAmountInPaise)} />
              <Row label="Advance paid" value={`− ${formatMoney(r.advancePaidInPaise)}`} />
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold"><dt>Balance due</dt><dd className="num">{formatMoney(r.balanceAmountInPaise)}</dd></div>
            </dl>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={dialog === 'checkin'}
        onClose={() => !act.isPending && setDialog(null)}
        title="Check in guest"
        description={r ? `${r.guestSnapshot.name} · ${r.reservationNumber}` : undefined}
        maxWidth="md"
        footer={<><Button variant="outline" onClick={() => setDialog(null)} disabled={act.isPending}>Not yet</Button><Button onClick={() => act.mutate({ path: 'check-in', body: roomId ? { roomId } : {} })} isLoading={act.isPending}>Check in</Button></>}
      >
        <div className="space-y-3">
          {r && roomNo(r) ? (
            <p className="text-sm text-slate-800">Room {roomNo(r)} is assigned to this booking.</p>
          ) : avail.isLoading ? (
            <p className="text-sm text-slate-600">Finding available rooms…</p>
          ) : avail.isError ? (
            <p className="text-sm text-red-700">{errorMessage(avail.error)}</p>
          ) : (
            <Select label="Room" value={roomId} onChange={(e) => setRoomId(e.target.value)} helperText={`${avail.data?.availableCount ?? 0} available for these dates`}>
              <option value="">Assign automatically</option>
              {(avail.data?.availableRooms || []).map((rm) => <option key={rm.id} value={rm.id}>Room {rm.roomNumber} · {rm.floor}</option>)}
            </Select>
          )}
          {actionError && <p role="alert" className="text-sm font-medium text-red-700">{actionError}</p>}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={dialog === 'checkout'}
        title="Check out guest?"
        description={r ? `${r.guestSnapshot.name} leaves Room ${roomNo(r) ?? ''}. The room will be marked dirty for housekeeping. Balance due: ${formatMoney(r.balanceAmountInPaise)}.` : undefined}
        confirmLabel="Check out"
        busy={act.isPending}
        error={actionError}
        onClose={() => setDialog(null)}
        onConfirm={() => act.mutate({ path: 'check-out', body: {} })}
      />

      <ReasonDialog
        isOpen={dialog === 'cancel'}
        title="Cancel this reservation?"
        description={r ? `${r.reservationNumber} for ${r.guestSnapshot.name} will be cancelled and the room released.` : undefined}
        confirmLabel="Cancel booking"
        tone="danger"
        minLength={2}
        busy={act.isPending}
        error={actionError}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => act.mutate({ path: 'cancel', body: { reason } })}
      />
    </>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div><dt className="text-xs text-slate-600">{label}</dt><dd className="num font-medium text-slate-900">{value}</dd></div>
);
const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between"><dt className="text-slate-600">{label}</dt><dd className="num">{value}</dd></div>
);

/* ----------------------------- new reservation ----------------------------- */

function NewReservationModal({ isOpen, onClose, formatMoney }: { isOpen: boolean; onClose: () => void; formatMoney: (p: number) => string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const tomorrow = isoDay(new Date(Date.now() + 86_400_000));
  const initial = { mode: 'new' as 'new' | 'existing', guestId: '', gName: '', gPhone: '', gEmail: '', roomTypeId: '', checkIn: todayISO(), checkOut: tomorrow, adults: '1', children: '0', source: ReservationSource.WALK_IN as string, advance: '', requests: '' };
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [guestSearch, setGuestSearch] = useState('');

  const types = useQuery({ queryKey: ['hotel', 'room-types'], queryFn: () => apiFetch<RoomTypeLite[]>('/hotel/room-types'), enabled: isOpen });
  const activeTypes = useMemo(() => (types.data || []).filter((t) => t.isActive), [types.data]);
  const guests = useQuery({
    queryKey: ['hotel', 'guest-picker', guestSearch],
    queryFn: () => apiFetchPage<GuestLite>(`/hotel/guests?limit=8${guestSearch ? `&search=${encodeURIComponent(guestSearch)}` : ''}`),
    enabled: isOpen && f.mode === 'existing',
  });

  useEffect(() => {
    if (isOpen) { setF({ ...initial, roomTypeId: '' }); setErrors({}); setGuestSearch(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  useEffect(() => {
    if (isOpen && !f.roomTypeId && activeTypes[0]) setF((x) => ({ ...x, roomTypeId: activeTypes[0].id }));
  }, [isOpen, activeTypes, f.roomTypeId]);

  const n = nights(f.checkIn, f.checkOut);
  const datesOk = !!f.checkIn && !!f.checkOut && n >= 1;
  const type = activeTypes.find((t) => t.id === f.roomTypeId);

  const avail = useQuery({
    queryKey: ['hotel', 'availability', f.checkIn, f.checkOut, f.roomTypeId],
    queryFn: () => apiFetch<Availability>(`/hotel/availability?checkInDate=${f.checkIn}&checkOutDate=${f.checkOut}&roomTypeId=${f.roomTypeId}`),
    enabled: isOpen && datesOk && !!f.roomTypeId,
  });

  const total = type && datesOk ? type.basePriceInPaise * n : 0;
  const advance = f.advance.trim() ? rupeesToPaise(f.advance) : 0;

  const save = useMutation({
    mutationFn: async () => {
      const local: Record<string, string> = {};
      if (f.mode === 'existing' && !f.guestId) local.guestId = 'Choose a guest';
      if (f.mode === 'new') {
        if (f.gName.trim().length < 2) local['guest.name'] = 'Enter the guest\'s name';
        if (f.gPhone.replace(/\D/g, '').length < 10) local['guest.phone'] = 'Enter a 10+ digit phone number';
        if (f.gEmail.trim() && !/^\S+@\S+\.\S+$/.test(f.gEmail.trim())) local['guest.email'] = 'Enter a valid email address';
      }
      if (!f.roomTypeId) local.roomTypeId = 'Choose a room type';
      if (!datesOk) local.checkOutDate = 'Check-out must be after check-in';
      else if (f.checkIn < todayISO()) local.checkInDate = 'Check-in can\'t be in the past';
      if (!(Number(f.adults) >= 1)) local.adults = 'At least 1 adult';
      if (advance === null) local.advancePaidInPaise = 'Enter an amount like 1000 or 1000.50';
      else if (advance > total && total > 0) local.advancePaidInPaise = 'Advance can\'t exceed the stay total';
      if (Object.keys(local).length) { setErrors(local); throw new Error('validation'); }
      const body: Record<string, unknown> = {
        roomTypeId: f.roomTypeId, checkInDate: f.checkIn, checkOutDate: f.checkOut,
        adults: Number(f.adults), children: Number(f.children) || 0, source: f.source,
        advancePaidInPaise: advance ?? 0, specialRequests: f.requests.trim() || undefined,
      };
      if (f.mode === 'existing') body.guestId = f.guestId;
      else body.guest = { name: f.gName.trim(), phone: f.gPhone.trim(), email: f.gEmail.trim() || undefined };
      return apiFetch<ReservationRow>('/hotel/reservations', { method: 'POST', body: JSON.stringify(body) });
    },
    onSuccess: (res) => {
      toast({ type: 'success', title: 'Reservation booked', message: res?.reservationNumber });
      qc.invalidateQueries({ queryKey: ['hotel'] });
      onClose();
    },
    onError: (err) => {
      if ((err as Error).message === 'validation') return;
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else toast({ type: 'error', title: 'Could not book', message: errorMessage(err) });
    },
  });

  const set = (k: keyof typeof initial) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const soldOut = avail.data && avail.data.availableCount === 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !save.isPending && onClose()}
      title="New reservation"
      maxWidth="xl"
      footer={<><Button variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button><Button onClick={() => save.mutate()} isLoading={save.isPending} disabled={!!soldOut}>Book</Button></>}
    >
      <div className="space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Guest</legend>
          <div className="mb-3 inline-flex rounded-lg bg-slate-100 p-0.5 text-sm" role="radiogroup" aria-label="Guest type">
            {(['new', 'existing'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={f.mode === m} onClick={() => setF((x) => ({ ...x, mode: m }))} className={`rounded-md px-3 py-1.5 font-medium ${f.mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
                {m === 'new' ? 'New guest' : 'Existing guest'}
              </button>
            ))}
          </div>
          {f.mode === 'new' ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Name" required value={f.gName} onChange={set('gName')} error={errors['guest.name']} />
              <Input label="Phone" required inputMode="tel" value={f.gPhone} onChange={set('gPhone')} error={errors['guest.phone']} />
              <Input label="Email" type="email" value={f.gEmail} onChange={set('gEmail')} error={errors['guest.email']} />
            </div>
          ) : (
            <div className="space-y-3">
              <Input aria-label="Search guests" placeholder="Search name or phone" leftIcon={<Search className="h-4 w-4" />} value={guestSearch} onChange={(e) => setGuestSearch(e.target.value)} />
              <Select aria-label="Guest" value={f.guestId} onChange={set('guestId')} error={errors.guestId}>
                <option value="">{guests.isLoading ? 'Loading…' : 'Choose a guest'}</option>
                {(guests.data?.data || []).map((g) => <option key={g.id} value={g.id}>{g.name} · {g.phone}</option>)}
              </Select>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Stay</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Room type" required value={f.roomTypeId} onChange={set('roomTypeId')} error={errors.roomTypeId}>
              {activeTypes.length === 0 && <option value="">No active room types</option>}
              {activeTypes.map((t) => <option key={t.id} value={t.id}>{t.name} — {formatMoney(t.basePriceInPaise)}/night</option>)}
            </Select>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Adults" type="number" min={1} value={f.adults} onChange={set('adults')} error={errors.adults} />
              <Input label="Children" type="number" min={0} value={f.children} onChange={set('children')} error={errors.children} />
            </div>
            <Input label="Check-in" type="date" required min={todayISO()} value={f.checkIn} onChange={set('checkIn')} error={errors.checkInDate} />
            <Input label="Check-out" type="date" required min={f.checkIn} value={f.checkOut} onChange={set('checkOut')} error={errors.checkOutDate} />
          </div>
          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm" aria-live="polite">
            {!datesOk ? <span className="text-slate-700">Choose valid dates to see availability.</span>
              : avail.isLoading ? <span className="text-slate-600">Checking availability…</span>
              : avail.isError ? <span className="text-red-700">{errorMessage(avail.error)}</span>
              : soldOut ? <span className="font-medium text-red-700">No {type?.name} rooms free for these dates. Try other dates or another room type.</span>
              : <span className="text-slate-800"><strong className="num">{avail.data?.availableCount}</strong> room{avail.data?.availableCount === 1 ? '' : 's'} available · <strong className="num">{n}</strong> night{n === 1 ? '' : 's'} · estimated total <strong className="num">{formatMoney(total)}</strong></span>}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Payment & notes</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Advance paid (₹)" inputMode="decimal" value={f.advance} onChange={set('advance')} error={errors.advancePaidInPaise} helperText={advance ? `Balance after advance: ${formatMoney(Math.max(0, total - advance))}` : undefined} placeholder="0" />
            <Select label="Booking source" value={f.source} onChange={set('source')}>
              {Object.values(ReservationSource).map((s) => <option key={s} value={s}>{sourceLabels[s] || s}</option>)}
            </Select>
            <div className="sm:col-span-2"><Textarea label="Special requests" rows={2} value={f.requests} onChange={set('requests')} /></div>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
