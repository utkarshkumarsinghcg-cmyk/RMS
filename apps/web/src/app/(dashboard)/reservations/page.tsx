'use client';

import React, { useMemo, useState } from 'react';
import {
  Ban,
  BedDouble,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Clock,
  DoorOpen,
  IndianRupee,
  LogIn,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import {
  addDaysISO,
  formatDate,
  formatDateTime,
  formatRelative,
  rupeesToPaise,
  titleCase,
  todayISO,
} from '@/lib/format';
import {
  guestNameOf,
  guestOfReservation,
  guestPhoneOf,
  idProofOptions,
  nightsBetween,
  occupancyLabel,
  reservationSourceLabel,
  roomIdOf,
  roomNumberOf,
  roomTypeIdOf,
  roomTypeNameOf,
  sourceOptions,
  stayLabel,
  toDateInput,
} from '@/lib/hotel';
import type {
  ApiAvailability,
  ApiGuest,
  ApiReservation,
  ApiRoom,
  ApiRoomType,
  Paginated,
} from '@/lib/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Segmented, Tabs } from '@/components/ui/Tabs';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Kpi, Notice } from '@/components/ui/Panel';
import { DataTable, EmptyState, ErrorState, type Column } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type ReservationForm = {
  guestMode: 'new' | 'existing';
  guestId: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  idProofType: string;
  idProofNumber: string;
  roomTypeId: string;
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: string;
  children: string;
  source: string;
  advance: string;
  specialRequests: string;
};

const defaultForm = (): ReservationForm => ({
  guestMode: 'new',
  guestId: '',
  guestName: '',
  guestPhone: '',
  guestEmail: '',
  idProofType: 'aadhaar',
  idProofNumber: '',
  roomTypeId: '',
  roomId: '',
  checkInDate: todayISO(),
  checkOutDate: addDaysISO(1),
  adults: '2',
  children: '0',
  source: 'walk_in',
  advance: '',
  specialRequests: '',
});

const statusTabs = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'checked_in', label: 'In house' },
  { value: 'checked_out', label: 'Departed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const statusRank: Record<string, number> = {
  checked_in: 0,
  confirmed: 1,
  unconfirmed: 2,
  checked_out: 3,
  no_show: 4,
  cancelled: 5,
};

function sortReservations(rows: ApiReservation[]) {
  return [...rows].sort((a, b) => {
    const rank = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
    if (rank !== 0) return rank;
    const time = new Date(a.checkInDate).getTime() - new Date(b.checkInDate).getTime();
    if (statusRank[a.status] <= 2) return time;
    return -time;
  });
}

export default function ReservationsPage() {
  const { hasPermission, formatMoney, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();

  const canView = hasPermission(Permissions.RESERVATIONS_VIEW);
  const canManage = hasPermission(Permissions.RESERVATIONS_MANAGE);
  const canGuests = hasPermission(Permissions.GUESTS_MANAGE);
  const branchId = activeBranch?.id;

  const reservations = useAsync<Paginated<ApiReservation>>(
    () => api.get(`/hotel/reservations${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 20000 }
  );
  const roomTypes = useAsync<Paginated<ApiRoomType>>(
    () => api.get(`/hotel/room-types${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 60000 }
  );
  const rooms = useAsync<Paginated<ApiRoom>>(
    () => api.get(`/hotel/rooms${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 30000 }
  );
  const guests = useAsync<Paginated<ApiGuest>>(
    () => api.get(`/hotel/guests${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView && canGuests }
  );

  const [statusFilter, setStatusFilter] = useState('all');
  const [dateWindow, setDateWindow] = useState<'all' | 'today' | 'next7'>('all');
  const [roomTypeFilter, setRoomTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<ReservationForm>(defaultForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInRoomId, setCheckInRoomId] = useState('');
  const [checkInNotes, setCheckInNotes] = useState('');
  const [checkInBusy, setCheckInBusy] = useState(false);

  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [checkOutNotes, setCheckOutNotes] = useState('');
  const [checkOutBusy, setCheckOutBusy] = useState(false);

  const rows = useMemo(() => reservations.data?.items || [], [reservations.data]);
  const typeRows = useMemo(() => roomTypes.data?.items || [], [roomTypes.data]);
  const roomRows = useMemo(() => rooms.data?.items || [], [rooms.data]);
  const guestRows = useMemo(() => guests.data?.items || [], [guests.data]);

  const typeById = useMemo(() => {
    const map = new Map<string, ApiRoomType>();
    typeRows.forEach((type) => map.set(type.id, type));
    return map;
  }, [typeRows]);

  const today = todayISO();
  const weekAhead = addDaysISO(7);

  const counts = useMemo(
    () => ({
      all: rows.length,
      confirmed: rows.filter((reservation) => reservation.status === 'confirmed').length,
      checked_in: rows.filter((reservation) => reservation.status === 'checked_in').length,
      checked_out: rows.filter((reservation) => reservation.status === 'checked_out').length,
      cancelled: rows.filter((reservation) => reservation.status === 'cancelled').length,
      arrivals: rows.filter(
        (reservation) =>
          toDateInput(reservation.checkInDate) === today &&
          (reservation.status === 'confirmed' || reservation.status === 'unconfirmed')
      ).length,
      departures: rows.filter(
        (reservation) =>
          toDateInput(reservation.checkOutDate) === today && reservation.status === 'checked_in'
      ).length,
      unassigned: rows.filter(
        (reservation) =>
          !reservation.roomId &&
          (reservation.status === 'confirmed' || reservation.status === 'unconfirmed')
      ).length,
      pipeline: rows
        .filter((reservation) => reservation.status === 'confirmed')
        .reduce((acc, reservation) => acc + reservation.totalAmountInPaise, 0),
    }),
    [rows, today]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rowsFiltered = rows.filter((reservation) => {
      if (statusFilter !== 'all' && reservation.status !== statusFilter) return false;
      if (roomTypeFilter !== 'all' && roomTypeIdOf(reservation) !== roomTypeFilter) return false;
      const checkIn = toDateInput(reservation.checkInDate);
      if (dateWindow === 'today' && checkIn !== today) return false;
      if (dateWindow === 'next7' && (checkIn < today || checkIn > weekAhead)) return false;
      if (!term) return true;
      return (
        guestNameOf(reservation).toLowerCase().includes(term) ||
        guestPhoneOf(reservation).toLowerCase().includes(term) ||
        reservation.reservationNumber.toLowerCase().includes(term) ||
        (roomNumberOf(reservation) || '').toLowerCase().includes(term) ||
        roomTypeNameOf(reservation).toLowerCase().includes(term)
      );
    });
    return sortReservations(rowsFiltered);
  }, [rows, statusFilter, dateWindow, roomTypeFilter, search, today, weekAhead]);

  const selected = selectedId ? rows.find((reservation) => reservation.id === selectedId) || null : null;

  const checkInRooms = useMemo(() => {
    if (!selected) return [];
    const selectedRoomId = roomIdOf(selected);
    return roomRows.filter(
      (room) =>
        room.isActive &&
        room.roomTypeId === roomTypeIdOf(selected) &&
        (room.status === 'available' || room.status === 'reserved' || room.id === selectedRoomId)
    );
  }, [roomRows, selected]);

  const createEnabled = createOpen && Boolean(form.roomTypeId) && form.checkOutDate > form.checkInDate;

  const availability = useAsync<ApiAvailability>(
    () =>
      api.get(
        `/hotel/availability${buildQuery({
          checkInDate: form.checkInDate,
          checkOutDate: form.checkOutDate,
          roomTypeId: form.roomTypeId || undefined,
        })}`
      ),
    [createOpen, form.checkInDate, form.checkOutDate, form.roomTypeId],
    { enabled: createEnabled }
  );

  const selectedType = typeById.get(form.roomTypeId);
  const formNights = nightsBetween(form.checkInDate, form.checkOutDate);
  const formTotal = (selectedType?.basePriceInPaise || 0) * formNights;
  const formAdvance = rupeesToPaise(form.advance || '0');
  const formBalance = Math.max(0, formTotal - formAdvance);

  const refreshAll = async () => {
    await Promise.all([
      reservations.refresh(true),
      rooms.refresh(true),
      canGuests ? guests.refresh(true) : Promise.resolve(),
    ]);
  };

  const openCreate = () => {
    const firstType = typeRows.find((type) => type.isActive) || typeRows[0];
    setForm({
      ...defaultForm(),
      roomTypeId: firstType?.id || '',
    });
    setFormError(null);
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    if (!form.roomTypeId) return setFormError('Choose a room type for the stay.');
    if (form.checkOutDate <= form.checkInDate) return setFormError('Check-out must be after check-in.');
    if (form.guestMode === 'existing' && !form.guestId) return setFormError('Choose an existing guest.');
    if (form.guestMode === 'new') {
      if (form.guestName.trim().length < 2) return setFormError('Guest name is required.');
      if (form.guestPhone.trim().length < 10) return setFormError('A valid 10-digit phone number is required.');
    }
    if (Number(form.adults) < 1) return setFormError('At least one adult is required.');

    setSaving(true);
    setFormError(null);
    try {
      const payload: Record<string, unknown> = {
        roomTypeId: form.roomTypeId,
        roomId: form.roomId || undefined,
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        adults: Math.max(1, Number(form.adults) || 1),
        children: Math.max(0, Number(form.children) || 0),
        source: form.source,
        advancePaidInPaise: formAdvance,
        specialRequests: form.specialRequests.trim() || undefined,
      };
      if (form.guestMode === 'existing') {
        payload.guestId = form.guestId;
      } else {
        payload.guest = {
          name: form.guestName.trim(),
          phone: form.guestPhone.trim(),
          email: form.guestEmail.trim() || undefined,
          idProofType: form.idProofType || undefined,
          idProofNumber: form.idProofNumber.trim() || undefined,
        };
      }

      const created = await api.post<ApiReservation>('/hotel/reservations', payload);
      success('Reservation created', `${created.reservationNumber} · ${guestNameOf(created)}`);
      setCreateOpen(false);
      setSelectedId(created.id);
      await refreshAll();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const submitCheckIn = async () => {
    if (!selected) return;
    setCheckInBusy(true);
    try {
      await api.post(`/hotel/reservations/${selected.id}/check-in`, {
        roomId: checkInRoomId || undefined,
        notes: checkInNotes.trim() || undefined,
      });
      success('Guest checked in', `${guestNameOf(selected)} · ${checkInRoomId ? 'room assigned' : 'room auto-assigned'}`);
      setCheckInOpen(false);
      setCheckInNotes('');
      setCheckInRoomId('');
      await refreshAll();
    } catch (err) {
      toastError('Could not check in the guest', errorMessage(err));
    } finally {
      setCheckInBusy(false);
    }
  };

  const submitCheckOut = async () => {
    if (!selected) return;
    setCheckOutBusy(true);
    try {
      await api.post(`/hotel/reservations/${selected.id}/check-out`, {
        notes: checkOutNotes.trim() || undefined,
      });
      success('Guest checked out', `${guestNameOf(selected)} · room moved to housekeeping`);
      setCheckOutOpen(false);
      setCheckOutNotes('');
      await refreshAll();
    } catch (err) {
      toastError('Could not check out the guest', errorMessage(err));
    } finally {
      setCheckOutBusy(false);
    }
  };

  const submitCancel = async () => {
    if (!selected) return;
    setCancelBusy(true);
    try {
      await api.post(`/hotel/reservations/${selected.id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
      success('Reservation cancelled', selected.reservationNumber);
      setCancelOpen(false);
      setCancelReason('');
      await refreshAll();
    } catch (err) {
      toastError('Could not cancel the reservation', errorMessage(err));
    } finally {
      setCancelBusy(false);
    }
  };

  const openCheckIn = () => {
    if (!selected) return;
    const currentRoomId = roomIdOf(selected);
    const preferred =
      currentRoomId ||
      checkInRooms.find((room) => room.status === 'available')?.id ||
      '';
    setCheckInRoomId(preferred);
    setCheckInNotes('');
    setCheckInOpen(true);
  };

  const openCheckOut = () => {
    setCheckOutNotes('');
    setCheckOutOpen(true);
  };

  const openCancel = () => {
    setCancelReason('');
    setCancelOpen(true);
  };

  const columns: Column<ApiReservation>[] = [
    {
      key: 'guest',
      header: 'Guest',
      render: (reservation) => {
        const guest = guestOfReservation(reservation);
        return (
          <div className="min-w-[190px]">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-ink">{guestNameOf(reservation)}</span>
              {guest?.vipStatus && <Badge tone="saffron">VIP</Badge>}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] text-muted">
              <span>{reservation.reservationNumber}</span>
              <span className="text-line-strong">·</span>
              <span>{guestPhoneOf(reservation)}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'stay',
      header: 'Stay',
      render: (reservation) => (
        <div className="min-w-[150px]">
          <div className="text-[12px] text-ink">
            {formatDate(reservation.checkInDate)} → {formatDate(reservation.checkOutDate)}
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-muted">
            {stayLabel(reservation.checkInDate, reservation.checkOutDate)} · {occupancyLabel(reservation)}
          </div>
        </div>
      ),
    },
    {
      key: 'room',
      header: 'Room',
      render: (reservation) => {
        const roomNumber = roomNumberOf(reservation);
        return (
          <div className="min-w-[110px]">
            <div className={cn('font-mono text-[12px]', roomNumber ? 'text-ink' : 'text-oxblood')}>
              {roomNumber ? `Room ${roomNumber}` : 'Unassigned'}
            </div>
            <div className="mt-0.5 text-[10px] text-muted">{roomTypeNameOf(reservation)}</div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (reservation) => (
        <div>
          <StatusBadge status={reservation.status} />
          <div className="mt-1 text-[10px] text-muted">
            {reservationSourceLabel[reservation.source] || titleCase(reservation.source)}
          </div>
        </div>
      ),
    },
    {
      key: 'balance',
      header: 'Balance',
      align: 'right',
      render: (reservation) => (
        <div>
          <div
            className={cn(
              'font-mono text-[12px]',
              reservation.balanceAmountInPaise > 0 ? 'text-ink' : 'text-[#3D5233]'
            )}
          >
            {formatMoney(reservation.balanceAmountInPaise, { showZeroDecimals: false })}
          </div>
          <div className="mt-0.5 text-[10px] text-muted">
            of {formatMoney(reservation.totalAmountInPaise, { showZeroDecimals: false })}
          </div>
        </div>
      ),
    },
    {
      key: 'open',
      header: '',
      align: 'right',
      render: () => (
        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
          Open <ChevronRight className="h-3.5 w-3.5" />
        </span>
      ),
    },
  ];

  const loading = reservations.loading && rows.length === 0;
  const filtersActive = statusFilter !== 'all' || dateWindow !== 'all' || roomTypeFilter !== 'all' || Boolean(search.trim());

  return (
    <div className="pb-10">
      <PageHeader
        title="Reservations"
        description="The arrival book — holds, check-ins, departures, and the room assignment between them."
        meta={activeBranch ? <Badge tone="neutral">{activeBranch.name}</Badge> : undefined}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', reservations.refreshing && 'animate-spin')} />}
              onClick={() => void refreshAll()}
            >
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" icon={<CalendarPlus className="h-3.5 w-3.5" />} onClick={openCreate}>
                New reservation
              </Button>
            )}
          </>
        }
      />

      {!canView && (
        <Notice tone="warning">
          You do not have permission to view reservations. Ask an owner or manager for reservations.view.
        </Notice>
      )}

      <section className="sheet mb-4 overflow-hidden">
        <div className="grid grid-cols-2 divide-line sm:grid-cols-5 sm:divide-x">
          <div className="px-4 py-4 sm:px-5">
            <Kpi label="Arrivals today" value={counts.arrivals} tone="saffron" sub="Confirmed & expected" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="In house" value={counts.checked_in} tone="sage" sub="Currently checked in" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Departures today" value={counts.departures} sub="Due to check out" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Unassigned" value={counts.unassigned} tone="oxblood" sub="No room held yet" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Confirmed value" value={formatMoney(counts.pipeline)} sub="Booked room revenue" />
          </div>
        </div>
      </section>

      <section className="sheet mb-4">
        <div className="flex flex-col gap-3 px-3 py-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              items={statusTabs.map((tab) => ({
                ...tab,
                count: counts[tab.value as keyof typeof counts],
              }))}
              value={statusFilter}
              onChange={setStatusFilter}
              className="border-0 pb-0"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                size="sm"
                value={dateWindow}
                onChange={(next) => setDateWindow(next as typeof dateWindow)}
                options={[
                  { value: 'all', label: 'All dates' },
                  { value: 'today', label: 'Today' },
                  { value: 'next7', label: 'Next 7' },
                ]}
              />
              <Select
                value={roomTypeFilter}
                onChange={(e) => setRoomTypeFilter(e.target.value)}
                className="h-8 w-[150px] text-[11.5px]"
                aria-label="Filter by room type"
              >
                <option value="all">All room types</option>
                {typeRows.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Guest, phone, reservation, room"
                className="h-9 pl-9 pr-8 text-[12.5px]"
                aria-label="Search reservations"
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
            <span className="text-[11px] text-muted">
              {filtered.length} reservation{filtered.length === 1 ? '' : 's'} in view
            </span>
            {filtersActive && (
              <button
                onClick={() => {
                  setStatusFilter('all');
                  setDateWindow('all');
                  setRoomTypeFilter('all');
                  setSearch('');
                }}
                className="ml-auto text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {loading && (
        <div className="sheet p-4">
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-bone/80" />
            ))}
          </div>
        </div>
      )}

      {!loading && reservations.error && rows.length === 0 && (
        <ErrorState message={reservations.error} onRetry={() => void reservations.refresh()} />
      )}

      {!loading && !reservations.error && rows.length === 0 && (
        <div className="sheet paper-texture">
          <EmptyState
            title="The arrival book is empty"
            description="Create the first reservation — a walk-in, a phone hold, or a booking that came in through a channel."
            icon={<CalendarDays className="h-5 w-5" />}
            action={
              canManage ? (
                <Button size="sm" icon={<CalendarPlus className="h-3.5 w-3.5" />} onClick={openCreate}>
                  Create the first reservation
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {!loading && rows.length > 0 && (
        <section className="sheet overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState
              compact
              icon={<Search className="h-5 w-5" />}
              title="No reservations match"
              description="Try another status, date window, or search term."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter('all');
                    setDateWindow('all');
                    setRoomTypeFilter('all');
                    setSearch('');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <DataTable
              columns={columns}
              rows={filtered}
              rowKey={(reservation) => reservation.id}
              onRowClick={(reservation) => setSelectedId(reservation.id)}
            />
          )}
        </section>
      )}

      {/* Reservation drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? selected.reservationNumber : 'Reservation'}
        description={
          selected
            ? `${reservationSourceLabel[selected.source] || titleCase(selected.source)} · created ${
                selected.createdAt ? formatRelative(selected.createdAt) : 'recently'
              }`
            : undefined
        }
        width="max-w-xl"
        footer={
          selected ? (
            <>
              {canManage && selected.status !== 'checked_in' && selected.status !== 'checked_out' && selected.status !== 'cancelled' && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Ban className="h-3.5 w-3.5" />}
                  onClick={openCancel}
                >
                  Cancel
                </Button>
              )}
              {canManage && selected.status === 'checked_in' && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<LogOut className="h-3.5 w-3.5" />}
                  onClick={openCheckOut}
                >
                  Check out
                </Button>
              )}
              {canManage &&
                (selected.status === 'confirmed' ||
                  selected.status === 'unconfirmed' ||
                  selected.status === 'no_show') && (
                  <Button size="sm" icon={<LogIn className="h-3.5 w-3.5" />} onClick={openCheckIn}>
                    Check in
                  </Button>
                )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusBadge status={selected.status} />
              <span className="font-mono text-[10.5px] text-muted">
                {selected.actualCheckInAt
                  ? `In ${formatDateTime(selected.actualCheckInAt)}`
                  : `Arrives ${formatDate(selected.checkInDate)}`}
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-line bg-paper">
              <div className="flex items-start justify-between gap-3 border-b border-line px-3.5 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <UserRound className="h-3.5 w-3.5 text-muted" />
                    <span className="truncate text-[14px] font-medium text-ink">{guestNameOf(selected)}</span>
                    {guestOfReservation(selected)?.vipStatus && <Badge tone="saffron">VIP</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {guestPhoneOf(selected)}
                    </span>
                    {guestOfReservation(selected)?.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {guestOfReservation(selected)?.email}
                      </span>
                    )}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-muted">{selected.reservationNumber}</span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-line border-b border-line sm:grid-cols-4">
                <div className="px-3.5 py-2.5">
                  <div className="label">Check-in</div>
                  <div className="mt-0.5 font-mono text-[11.5px] text-ink">{formatDate(selected.checkInDate)}</div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="label">Check-out</div>
                  <div className="mt-0.5 font-mono text-[11.5px] text-ink">{formatDate(selected.checkOutDate)}</div>
                </div>
                <div className="border-t border-line px-3.5 py-2.5 sm:border-t-0">
                  <div className="label">Stay</div>
                  <div className="mt-0.5 text-[11.5px] text-ink">
                    {stayLabel(selected.checkInDate, selected.checkOutDate)}
                  </div>
                </div>
                <div className="border-t border-line px-3.5 py-2.5 sm:border-t-0">
                  <div className="label">Party</div>
                  <div className="mt-0.5 text-[11.5px] text-ink">{selected.adults + selected.children} guests</div>
                </div>
              </div>
              <div className="grid grid-cols-2 divide-x divide-line">
                <div className="px-3.5 py-2.5">
                  <div className="label">Room</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink">
                    <DoorOpen className="h-3 w-3 text-muted" />
                    {roomNumberOf(selected) ? `Room ${roomNumberOf(selected)}` : 'Not assigned'}
                  </div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="label">Room type</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink">
                    <BedDouble className="h-3 w-3 text-muted" />
                    {roomTypeNameOf(selected)}
                  </div>
                </div>
              </div>
            </div>

            {(guestOfReservation(selected)?.idProofNumber || guestOfReservation(selected)?.idProofType) && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3.5 py-2.5 text-[11.5px]">
                <span className="text-muted">
                  {idProofOptions.find((option) => option.value === guestOfReservation(selected)?.idProofType)?.label ||
                    'ID document'}
                </span>
                <span className="font-mono text-ink">{guestOfReservation(selected)?.idProofNumber || '—'}</span>
              </div>
            )}

            <div className="rounded-xl border border-line bg-card">
              <div className="border-b border-line px-3.5 py-2.5">
                <h3 className="font-display text-[16px] text-ink">Folio forecast</h3>
              </div>
              <div className="space-y-1.5 px-3.5 py-3 font-mono text-[11.5px]">
                <div className="flex justify-between text-muted">
                  <span>
                    {formatMoney(selected.roomRateInPaise)} × {selected.totalNights} night
                    {selected.totalNights === 1 ? '' : 's'}
                  </span>
                  <span>{formatMoney(selected.totalAmountInPaise)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Advance paid</span>
                  <span>-{formatMoney(selected.advancePaidInPaise)}</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-line pt-1.5 text-[13px] font-medium text-ink">
                  <span className="font-sans">Balance on room</span>
                  <span className={selected.balanceAmountInPaise > 0 ? 'text-oxblood' : 'text-[#3D5233]'}>
                    {formatMoney(selected.balanceAmountInPaise)}
                  </span>
                </div>
              </div>
              <div className="border-t border-line px-3.5 py-2 text-[10.5px] text-muted">
                Room service charges are added to the room folio and are not included above.
              </div>
            </div>

            {selected.specialRequests && (
              <div>
                <div className="label mb-1">Special requests</div>
                <p className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink-soft">
                  {selected.specialRequests}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[10.5px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3" /> Booked {selected.createdAt ? formatRelative(selected.createdAt) : '—'}
              </span>
              {selected.actualCheckOutAt && (
                <span className="inline-flex items-center gap-1.5">
                  <LogOut className="h-3 w-3" /> Departed {formatDateTime(selected.actualCheckOutAt)}
                </span>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Create reservation */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New reservation"
        description="Check availability, hold the room, and capture the guest in one pass."
        size="xl"
        footer={
          <>
            <div className="mr-auto hidden text-[11px] text-muted sm:block">
              {formNights} night{formNights === 1 ? '' : 's'} · {formatMoney(formTotal)} total ·{' '}
              <span className={formBalance > 0 ? 'text-oxblood' : 'text-[#3D5233]'}>{formatMoney(formBalance)} balance</span>
            </div>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void submitCreate()} loading={saving}>
              Create reservation
            </Button>
          </>
        }
      >
        <div className="space-y-5 px-5 py-4">
          {formError && <Notice tone="danger">{formError}</Notice>}

          <div>
            <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-ink">
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-line bg-bone font-mono text-[10px]">
                1
              </span>
              Stay
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Check-in" required>
                <Input
                  type="date"
                  value={form.checkInDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, checkInDate: e.target.value }))}
                />
              </Field>
              <Field label="Check-out" required>
                <Input
                  type="date"
                  value={form.checkOutDate}
                  min={addDaysISO(1, new Date(form.checkInDate || todayISO()))}
                  onChange={(e) => setForm((prev) => ({ ...prev, checkOutDate: e.target.value }))}
                />
              </Field>
              <Field label="Room type" required>
                <Select
                  value={form.roomTypeId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, roomTypeId: e.target.value, roomId: '' }))
                  }
                >
                  <option value="">Choose a type</option>
                  {typeRows.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name} · {formatMoney(type.basePriceInPaise)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Source">
                <Select
                  value={form.source}
                  onChange={(e) => setForm((prev) => ({ ...prev, source: e.target.value }))}
                >
                  {sourceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Adults">
                <Input
                  type="number"
                  min={1}
                  value={form.adults}
                  onChange={(e) => setForm((prev) => ({ ...prev, adults: e.target.value }))}
                  className="font-mono"
                />
              </Field>
              <Field label="Children">
                <Input
                  type="number"
                  min={0}
                  value={form.children}
                  onChange={(e) => setForm((prev) => ({ ...prev, children: e.target.value }))}
                  className="font-mono"
                />
              </Field>
              <Field label="Nightly rate">
                <div className="flex h-10 items-center rounded-lg border border-line bg-bone px-3 font-mono text-[13px] text-ink">
                  {selectedType ? formatMoney(selectedType.basePriceInPaise) : '—'}
                </div>
              </Field>
              <Field label="Stay total">
                <div className="flex h-10 items-center rounded-lg border border-line bg-bone px-3 font-mono text-[13px] text-ink">
                  {selectedType ? formatMoney(formTotal) : '—'}
                </div>
              </Field>
            </div>
          </div>

          <div className="border-t border-line pt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-medium text-ink">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-line bg-bone font-mono text-[10px]">
                  2
                </span>
                Guest
              </div>
              <Segmented
                size="sm"
                value={form.guestMode}
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, guestMode: next as 'new' | 'existing', guestId: '' }))
                }
                options={[
                  { value: 'new', label: 'New guest' },
                  { value: 'existing', label: 'Returning' },
                ]}
              />
            </div>

            {form.guestMode === 'existing' ? (
              <Field
                label="Guest profile"
                required
                hint={canGuests ? `${guestRows.length} profiles on file` : 'Guest profiles need guests.manage'}
              >
                <Select
                  value={form.guestId}
                  onChange={(e) => setForm((prev) => ({ ...prev, guestId: e.target.value }))}
                  disabled={!canGuests || guestRows.length === 0}
                >
                  <option value="">
                    {guestRows.length === 0 ? 'No guest profiles available' : 'Choose a guest'}
                  </option>
                  {guestRows.map((guest) => (
                    <option key={guest.id} value={guest.id}>
                      {guest.name} · {guest.phone}
                      {guest.vipStatus ? ' · VIP' : ''}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Full name" required>
                  <Input
                    value={form.guestName}
                    onChange={(e) => setForm((prev) => ({ ...prev, guestName: e.target.value }))}
                    placeholder="Ananya Rao"
                  />
                </Field>
                <Field label="Phone" required>
                  <Input
                    value={form.guestPhone}
                    onChange={(e) => setForm((prev) => ({ ...prev, guestPhone: e.target.value }))}
                    placeholder="98765 43210"
                    inputMode="tel"
                  />
                </Field>
                <Field label="Email">
                  <Input
                    type="email"
                    value={form.guestEmail}
                    onChange={(e) => setForm((prev) => ({ ...prev, guestEmail: e.target.value }))}
                    placeholder="guest@email.com"
                  />
                </Field>
                <Field label="ID proof">
                  <Select
                    value={form.idProofType}
                    onChange={(e) => setForm((prev) => ({ ...prev, idProofType: e.target.value }))}
                  >
                    {idProofOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="ID number" className="sm:col-span-2">
                  <Input
                    value={form.idProofNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, idProofNumber: e.target.value }))}
                    placeholder="XXXX XXXX 1234"
                    className="font-mono"
                  />
                </Field>
              </div>
            )}
          </div>

          <div className="border-t border-line pt-4">
            <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-ink">
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-line bg-bone font-mono text-[10px]">
                3
              </span>
              Room & payment
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label="Assign a room now"
                hint={
                  availability.loading
                    ? 'Checking availability…'
                    : availability.data
                      ? `${availability.data.availableCount} of ${availability.data.totalRooms} rooms free for these dates`
                      : 'Optional — a clean room is auto-assigned at check-in.'
                }
              >
                <Select
                  value={form.roomId}
                  onChange={(e) => setForm((prev) => ({ ...prev, roomId: e.target.value }))}
                  disabled={!form.roomTypeId || availability.loading}
                >
                  <option value="">Assign at check-in</option>
                  {(availability.data?.availableRooms || []).map((room) => (
                    <option key={room.id} value={room.id}>
                      Room {room.roomNumber} · {room.floor}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Advance paid" hint="Recorded against the reservation; balance stays on the folio.">
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.advance}
                    onChange={(e) => setForm((prev) => ({ ...prev, advance: e.target.value }))}
                    placeholder="0"
                    className="pl-8 font-mono"
                  />
                </div>
              </Field>
            </div>

            {availability.error && form.roomTypeId && (
              <Notice tone="warning" className="mt-3">
                Availability could not be checked: {availability.error}. You can still hold the room type.
              </Notice>
            )}

            <Field label="Special requests" className="mt-3">
              <Textarea
                value={form.specialRequests}
                onChange={(e) => setForm((prev) => ({ ...prev, specialRequests: e.target.value }))}
                placeholder="High floor, airport pickup, early check-in…"
                rows={2}
              />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Check-in */}
      <Modal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        title={selected ? `Check in ${guestNameOf(selected)}` : 'Check in'}
        description={
          selected
            ? `${selected.reservationNumber} · ${stayLabel(selected.checkInDate, selected.checkOutDate)} · ${roomTypeNameOf(selected)}`
            : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCheckInOpen(false)} disabled={checkInBusy}>
              Cancel
            </Button>
            <Button onClick={() => void submitCheckIn()} loading={checkInBusy} icon={<LogIn className="h-4 w-4" />}>
              Check in guest
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {selected && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3.5 py-2.5">
              <div className="text-[12px] text-ink">
                {guestNameOf(selected)} <span className="text-muted">· {guestPhoneOf(selected)}</span>
              </div>
              <StatusBadge status={selected.status} />
            </div>
          )}
          <Field
            label="Assign room"
            hint={
              checkInRooms.length
                ? `${checkInRooms.length} sellable room(s) of this type`
                : 'No clean room is available right now — the API may still assign one automatically.'
            }
          >
            <Select value={checkInRoomId} onChange={(e) => setCheckInRoomId(e.target.value)}>
              <option value="">Let the API assign a clean room</option>
              {checkInRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  Room {room.roomNumber} · {room.floor} · {titleCase(room.status)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Check-in notes">
            <Textarea
              value={checkInNotes}
              onChange={(e) => setCheckInNotes(e.target.value)}
              placeholder="ID verified, key issued, welcome amenities sent."
              rows={2}
            />
          </Field>
          <Notice tone="neutral">
            Check-in marks the room occupied and opens the room folio for room-service charges.
          </Notice>
        </div>
      </Modal>

      {/* Check-out */}
      <Modal
        open={checkOutOpen}
        onClose={() => setCheckOutOpen(false)}
        title={selected ? `Check out ${guestNameOf(selected)}` : 'Check out'}
        description={
          selected
            ? `Room ${roomNumberOf(selected) || '—'} · departure ${formatDate(selected.checkOutDate)}`
            : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCheckOutOpen(false)} disabled={checkOutBusy}>
              Cancel
            </Button>
            <Button onClick={() => void submitCheckOut()} loading={checkOutBusy} icon={<LogOut className="h-4 w-4" />}>
              Check out guest
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {selected && selected.balanceAmountInPaise > 0 && (
            <Notice tone="warning">
              {formatMoney(selected.balanceAmountInPaise)} is still outstanding on the reservation. Settle the folio before
              the guest leaves — check-out itself does not close the invoice.
            </Notice>
          )}
          <Field label="Check-out notes">
            <Textarea
              value={checkOutNotes}
              onChange={(e) => setCheckOutNotes(e.target.value)}
              placeholder="Minibar checked, key returned, luggage assisted."
              rows={2}
            />
          </Field>
          <Notice tone="neutral">
            Check-out releases the guest and moves the room to dirty, ready for the housekeeping turn.
          </Notice>
        </div>
      </Modal>

      {/* Cancel */}
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel reservation"
        description={selected ? `${selected.reservationNumber} · ${guestNameOf(selected)}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={cancelBusy}>
              Keep reservation
            </Button>
            <Button variant="danger" onClick={() => void submitCancel()} loading={cancelBusy}>
              Cancel reservation
            </Button>
          </>
        }
      >
        <div className="space-y-3 px-5 py-4">
          <Notice tone="warning">
            Cancelling releases any held room. Advance payments are recorded on the reservation but are not refunded by this
            action.
          </Notice>
          <Field label="Reason" hint="Optional, but useful for the handover log.">
            <Textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Guest changed travel plans."
              rows={3}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
