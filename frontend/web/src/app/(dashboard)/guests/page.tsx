'use client';

import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ChevronRight,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage, listData } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { formatDate, formatRelative, initials, titleCase } from '@/lib/format';
import {
  idProofOptions,
  roomNumberOf,
  roomTypeNameOf,
  stayLabel,
} from '@/lib/hotel';
import type { ApiGuest, ApiReservation, Paginated } from '@/lib/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea, Toggle } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Kpi, Notice } from '@/components/ui/Panel';
import { DataTable, EmptyState, ErrorState, type Column } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type GuestFilter = 'all' | 'vip' | 'regular';

interface GuestForm {
  name: string;
  phone: string;
  email: string;
  idProofType: string;
  idProofNumber: string;
  address: string;
  nationality: string;
  vipStatus: boolean;
  notes: string;
}

const emptyForm: GuestForm = {
  name: '',
  phone: '',
  email: '',
  idProofType: '',
  idProofNumber: '',
  address: '',
  nationality: 'Indian',
  vipStatus: false,
  notes: '',
};

function guestReservationId(reservation: ApiReservation) {
  return typeof reservation.guestId === 'object' && reservation.guestId
    ? reservation.guestId.id
    : reservation.guestId;
}

export default function GuestsPage() {
  const { hasPermission, formatMoney, activeBranch } = useAuth();
  const { success } = useToast();

  const canManage = hasPermission(Permissions.GUESTS_MANAGE);
  const canReservations = hasPermission(Permissions.RESERVATIONS_VIEW);
  const branchId = activeBranch?.id;

  const guests = useAsync<Paginated<ApiGuest>>(
    () => api.get(`/hotel/guests${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canManage, pollMs: 30000 }
  );
  const reservations = useAsync<Paginated<ApiReservation>>(
    () => api.get(`/hotel/reservations${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canReservations, pollMs: 30000 }
  );

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<GuestFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ApiGuest | null>(null);
  const [form, setForm] = useState<GuestForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const rows = useMemo(() => listData(guests.data), [guests.data]);
  const reservationRows = useMemo(() => listData(reservations.data), [reservations.data]);

  const historyByGuest = useMemo(() => {
    const map = new Map<string, ApiReservation[]>();
    reservationRows.forEach((reservation) => {
      const id = guestReservationId(reservation);
      if (!id) return;
      if (!map.has(id)) map.set(id, []);
      map.get(id)!.push(reservation);
    });
    map.forEach((list) => list.sort((a, b) => new Date(b.checkInDate).getTime() - new Date(a.checkInDate).getTime()));
    return map;
  }, [reservationRows]);

  const stats = useMemo(() => {
    const now = new Date();
    const vip = rows.filter((guest) => guest.vipStatus).length;
    const repeat = rows.filter((guest) => (historyByGuest.get(guest.id)?.length || 0) > 1).length;
    const thisMonth = rows.filter((guest) => {
      if (!guest.createdAt) return false;
      const date = new Date(guest.createdAt);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }).length;
    return { total: rows.length, vip, repeat, thisMonth };
  }, [rows, historyByGuest]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((guest) => {
      if (filter === 'vip' && !guest.vipStatus) return false;
      if (filter === 'regular' && guest.vipStatus) return false;
      if (!term) return true;
      return (
        guest.name.toLowerCase().includes(term) ||
        guest.phone.toLowerCase().includes(term) ||
        (guest.email || '').toLowerCase().includes(term) ||
        (guest.idProofNumber || '').toLowerCase().includes(term)
      );
    });
  }, [rows, filter, search]);

  const selected = selectedId ? rows.find((guest) => guest.id === selectedId) || null : null;
  const selectedHistory = selected ? historyByGuest.get(selected.id) || [] : [];

  const refreshAll = async () => {
    await Promise.all([
      guests.refresh(true),
      canReservations ? reservations.refresh(true) : Promise.resolve(),
    ]);
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (guest: ApiGuest) => {
    setEditTarget(guest);
    setForm({
      name: guest.name,
      phone: guest.phone,
      email: guest.email || '',
      idProofType: guest.idProofType || '',
      idProofNumber: guest.idProofNumber || '',
      address: guest.address || '',
      nationality: guest.nationality || 'Indian',
      vipStatus: Boolean(guest.vipStatus),
      notes: guest.notes || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const submit = async () => {
    if (form.name.trim().length < 2) return setFormError('Guest name is required.');
    if (form.phone.trim().length < 10) return setFormError('A valid 10-digit phone number is required.');

    setSaving(true);
    setFormError(null);
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || '',
      idProofType: form.idProofType || undefined,
      idProofNumber: form.idProofNumber.trim() || undefined,
      address: form.address.trim() || undefined,
      nationality: form.nationality.trim() || undefined,
      vipStatus: form.vipStatus,
      notes: form.notes.trim() || undefined,
    };

    try {
      if (editTarget) {
        await api.patch(`/hotel/guests/${editTarget.id}`, payload);
        success('Guest profile updated', payload.name);
      } else {
        await api.post('/hotel/guests', payload);
        success('Guest profile created', `${payload.name} is on file.`);
        setFormOpen(false);
      }
      if (editTarget) setFormOpen(false);
      await refreshAll();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<ApiGuest>[] = [
    {
      key: 'guest',
      header: 'Guest',
      render: (guest) => (
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-[10.5px]',
              guest.vipStatus
                ? 'border-[#E3C68C] bg-saffron-soft text-[#6B4710]'
                : 'border-line bg-bone text-ink-soft'
            )}
          >
            {initials(guest.name)}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium text-ink">{guest.name}</span>
              {guest.vipStatus && <Badge tone="saffron">VIP</Badge>}
            </div>
            <div className="mt-0.5 text-[10.5px] text-muted">
              {guest.nationality || '—'} · added {formatRelative(guest.createdAt)}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (guest) => (
        <div className="min-w-[150px]">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink">
            <Phone className="h-3 w-3 text-muted" /> {guest.phone}
          </div>
          {guest.email ? (
            <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
              <Mail className="h-3 w-3" /> <span className="truncate">{guest.email}</span>
            </div>
          ) : (
            <div className="mt-0.5 text-[10.5px] text-muted/70">No email</div>
          )}
        </div>
      ),
    },
    {
      key: 'id',
      header: 'ID on file',
      render: (guest) => (
        <div className="min-w-[120px]">
          {guest.idProofNumber ? (
            <>
              <div className="font-mono text-[11px] text-ink">{guest.idProofNumber}</div>
              <div className="mt-0.5 text-[10px] text-muted">
                {idProofOptions.find((option) => option.value === guest.idProofType)?.label ||
                  titleCase(guest.idProofType)}
              </div>
            </>
          ) : (
            <span className="text-[10.5px] text-muted/70">Not captured</span>
          )}
        </div>
      ),
    },
    {
      key: 'stays',
      header: 'Stays',
      align: 'center',
      render: (guest) => {
        const history = historyByGuest.get(guest.id) || [];
        const last = history[0];
        return (
          <div>
            <div className="font-mono text-[13px] text-ink">{history.length}</div>
            <div className="mt-0.5 text-[10px] text-muted">
              {last ? formatDate(last.checkInDate) : 'First visit'}
            </div>
          </div>
        );
      },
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

  const loading = guests.loading && rows.length === 0;

  return (
    <div className="pb-10">
      <PageHeader
        title="Guests"
        description="The house book — identities, preferences, and the stays that bring people back."
        meta={
          <>
            {activeBranch && <Badge tone="neutral">{activeBranch.name}</Badge>}
            {!canReservations && <Badge tone="neutral">Stay history needs reservations.view</Badge>}
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', guests.refreshing && 'animate-spin')} />}
              onClick={() => void refreshAll()}
            >
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
                New guest
              </Button>
            )}
          </>
        }
      />

      {!canManage && (
        <Notice tone="warning">
          You do not have permission to view guest profiles. Ask an owner or manager for guests.manage.
        </Notice>
      )}

      <section className="sheet mb-4 overflow-hidden">
        <div className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
          <div className="px-4 py-4 sm:px-5">
            <Kpi label="Guest profiles" value={stats.total} sub="On file for this business" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="VIP" value={stats.vip} tone="saffron" sub="Flagged for recognition" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Repeat guests" value={stats.repeat} tone="sage" sub="More than one stay" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="New this month" value={stats.thisMonth} sub="Profiles added recently" />
          </div>
        </div>
      </section>

      <section className="sheet mb-4">
        <div className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented
            size="sm"
            value={filter}
            onChange={(next) => setFilter(next as GuestFilter)}
            options={[
              { value: 'all', label: `All ${stats.total}` },
              { value: 'vip', label: `VIP ${stats.vip}` },
              { value: 'regular', label: `Regular ${stats.total - stats.vip}` },
            ]}
          />
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, phone, email, ID"
              className="h-9 pl-9 pr-8 text-[12.5px]"
              aria-label="Search guests"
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

      {!loading && guests.error && rows.length === 0 && (
        <ErrorState message={guests.error} onRetry={() => void guests.refresh()} />
      )}

      {!loading && !guests.error && rows.length === 0 && (
        <div className="sheet paper-texture">
          <EmptyState
            title="No guest profiles yet"
            description="Guest profiles hold contact details and KYC documents, and make repeat stays and reservations faster."
            icon={<Users className="h-5 w-5" />}
            action={
              canManage ? (
                <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
                  Add the first guest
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
              title="No guests match"
              description="Try a different name, phone number, or filter."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setFilter('all');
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
              rowKey={(guest) => guest.id}
              onRowClick={(guest) => setSelectedId(guest.id)}
            />
          )}
        </section>
      )}

      {/* Guest drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.name || 'Guest'}
        description={
          selected
            ? `${selected.nationality || 'Guest'} · on file ${formatRelative(selected.createdAt)}`
            : undefined
        }
        width="max-w-lg"
        footer={
          selected ? (
            <>
              {canReservations && (
                <a
                  href="/reservations"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink"
                >
                  Reservation book <ChevronRight className="h-3.5 w-3.5" />
                </a>
              )}
              {canManage && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(selected)}
                >
                  Edit profile
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3.5">
              <span
                className={cn(
                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-full border font-display text-[18px]',
                  selected.vipStatus
                    ? 'border-[#E3C68C] bg-saffron-soft text-[#6B4710]'
                    : 'border-line bg-bone text-ink-soft'
                )}
              >
                {initials(selected.name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[20px] leading-tight text-ink">{selected.name}</h2>
                  {selected.vipStatus && (
                    <Badge tone="saffron">
                      <Star className="h-3 w-3" /> VIP
                    </Badge>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {selected.phone}
                  </span>
                  {selected.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" /> {selected.email}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                  <Badge tone="neutral">{selectedHistory.length} stay{selectedHistory.length === 1 ? '' : 's'}</Badge>
                  {selectedHistory[0] && (
                    <span>Last stay {formatDate(selectedHistory[0].checkInDate)}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Nationality</div>
                <div className="mt-0.5 text-[12px] text-ink">{selected.nationality || '—'}</div>
              </div>
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">ID document</div>
                <div className="mt-0.5 text-[12px] text-ink">
                  {idProofOptions.find((option) => option.value === selected.idProofType)?.label || 'Not captured'}
                </div>
              </div>
              <div className="col-span-2 rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">ID number</div>
                <div className="mt-0.5 font-mono text-[12px] text-ink">{selected.idProofNumber || '—'}</div>
              </div>
              {selected.address && (
                <div className="col-span-2 rounded-lg border border-line bg-paper px-3 py-2.5">
                  <div className="label flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> Address
                  </div>
                  <div className="mt-1 text-[12px] leading-relaxed text-ink-soft">{selected.address}</div>
                </div>
              )}
            </div>

            {selected.notes && (
              <div>
                <div className="label mb-1">Preferences & notes</div>
                <p className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink-soft">
                  {selected.notes}
                </p>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-[17px] text-ink">Stay history</h3>
                {canReservations && (
                  <span className="text-[10px] text-muted">Up to 100 recent reservations</span>
                )}
              </div>
              {!canReservations ? (
                <p className="rounded-lg border border-line bg-bone/60 px-3 py-3 text-[11.5px] text-muted">
                  Stay history is hidden without reservations.view.
                </p>
              ) : selectedHistory.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[11.5px] text-muted">
                  No stays on record yet.
                </div>
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-card">
                  {selectedHistory.map((reservation) => (
                    <div key={reservation.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] text-ink">{reservation.reservationNumber}</span>
                          <StatusBadge status={reservation.status} />
                        </div>
                        <div className="mt-1 text-[11px] text-muted">
                          {formatDate(reservation.checkInDate)} → {formatDate(reservation.checkOutDate)} ·{' '}
                          {stayLabel(reservation.checkInDate, reservation.checkOutDate)}
                        </div>
                        <div className="mt-0.5 text-[10px] text-muted">
                          {roomTypeNameOf(reservation)}
                          {roomNumberOf(reservation) ? ` · Room ${roomNumberOf(reservation)}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-[11px] text-ink">
                          {formatMoney(reservation.totalAmountInPaise, { showZeroDecimals: false })}
                        </div>
                        <div className="mt-0.5 text-[9.5px] text-muted">
                          {reservation.source.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 border-t border-line pt-3 text-[10px] text-muted">
              <ShieldCheck className="h-3 w-3" /> Guest data is scoped to this business and branch.
            </div>
          </div>
        )}
      </Drawer>

      {/* Guest form */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editTarget ? `Edit ${editTarget.name}` : 'New guest profile'}
        description={
          editTarget
            ? 'Updating a profile does not rewrite past reservation snapshots.'
            : 'Capture the identity once; reservations and check-ins reuse it.'
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} loading={saving}>
              {editTarget ? 'Save changes' : 'Create profile'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {formError && <Notice tone="danger">{formError}</Notice>}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Ananya Rao"
                autoFocus
              />
            </Field>
            <Field label="Phone" required hint="Used to find returning guests.">
              <Input
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="98765 43210"
                inputMode="tel"
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="guest@email.com"
              />
            </Field>
            <Field label="Nationality">
              <Input
                value={form.nationality}
                onChange={(e) => setForm((prev) => ({ ...prev, nationality: e.target.value }))}
                placeholder="Indian"
              />
            </Field>
            <Field label="ID proof type">
              <Select
                value={form.idProofType}
                onChange={(e) => setForm((prev) => ({ ...prev, idProofType: e.target.value }))}
              >
                <option value="">Not captured</option>
                {idProofOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="ID number">
              <Input
                value={form.idProofNumber}
                onChange={(e) => setForm((prev) => ({ ...prev, idProofNumber: e.target.value }))}
                placeholder="XXXX XXXX 1234"
                className="font-mono"
              />
            </Field>
          </div>

          <Field label="Address">
            <Textarea
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="Flat, street, city, pin code"
              rows={2}
            />
          </Field>

          <Field label="Preferences & notes" hint="Allergies, pillow preferences, celebration dates, anything the team should remember.">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Prefers a quiet room; anniversary in February."
              rows={3}
            />
          </Field>

          <Toggle
            checked={form.vipStatus}
            onChange={(next) => setForm((prev) => ({ ...prev, vipStatus: next }))}
            label="VIP guest"
            description="Surface this guest with a VIP marker on reservations and the arrival book."
          />

          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-bone/60 px-3 py-2 text-[10.5px] text-muted">
            <BadgeCheck className="h-3.5 w-3.5" />
            Keep ID documents current for KYC compliance. Only staff with guests.manage can view them.
          </div>
        </div>
      </Modal>
    </div>
  );
}
