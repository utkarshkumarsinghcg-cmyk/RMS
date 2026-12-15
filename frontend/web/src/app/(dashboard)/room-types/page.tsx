'use client';

import React, { useMemo, useState } from 'react';
import {
  BedDouble,
  Building2,
  DoorOpen,
  ImageIcon,
  IndianRupee,
  Layers,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage, listData } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { paiseToRupees, rupeesToPaise } from '@/lib/format';
import type { ApiRoom, ApiRoomType, Paginated } from '@/lib/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea, Toggle } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type ActiveFilter = 'all' | 'active' | 'paused';

interface RoomTypeForm {
  name: string;
  code: string;
  description: string;
  price: string;
  maxAdults: string;
  maxChildren: string;
  amenities: string[];
  photos: string[];
  isActive: boolean;
}

const emptyForm: RoomTypeForm = {
  name: '',
  code: '',
  description: '',
  price: '',
  maxAdults: '2',
  maxChildren: '0',
  amenities: [],
  photos: [],
  isActive: true,
};

function amenityList(amenities: string[]) {
  return amenities.filter(Boolean);
}

function typeInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export default function RoomTypesPage() {
  const { hasPermission, formatMoney, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();

  const canView = hasPermission(Permissions.ROOMS_VIEW);
  const canManage = hasPermission(Permissions.ROOMS_MANAGE);
  const branchId = activeBranch?.id;

  const types = useAsync<Paginated<ApiRoomType>>(
    () => api.get(`/hotel/room-types${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 30000 }
  );
  const rooms = useAsync<Paginated<ApiRoom>>(
    () => api.get(`/hotel/rooms${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 30000 }
  );

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ActiveFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ApiRoomType | null>(null);
  const [form, setForm] = useState<RoomTypeForm>(emptyForm);
  const [amenityDraft, setAmenityDraft] = useState('');
  const [photoDraft, setPhotoDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ApiRoomType | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const typeRows = useMemo(() => listData(types.data), [types.data]);
  const roomRows = useMemo(() => listData(rooms.data), [rooms.data]);

  const roomsByType = useMemo(() => {
    const map = new Map<string, ApiRoom[]>();
    roomRows.forEach((room) => {
      if (!map.has(room.roomTypeId)) map.set(room.roomTypeId, []);
      map.get(room.roomTypeId)!.push(room);
    });
    return map;
  }, [roomRows]);

  const activeTypes = typeRows.filter((type) => type.isActive);
  const sellableRooms = roomRows.filter((room) => room.isActive);
  const averageRate = typeRows.length
    ? Math.round(typeRows.reduce((acc, type) => acc + type.basePriceInPaise, 0) / typeRows.length)
    : 0;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return typeRows.filter((type) => {
      if (filter === 'active' && !type.isActive) return false;
      if (filter === 'paused' && type.isActive) return false;
      if (!term) return true;
      return (
        type.name.toLowerCase().includes(term) ||
        type.code.toLowerCase().includes(term) ||
        (type.description || '').toLowerCase().includes(term)
      );
    });
  }, [typeRows, filter, search]);

  const openCreate = () => {
    setEditTarget(null);
    setForm(emptyForm);
    setAmenityDraft('');
    setPhotoDraft('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (type: ApiRoomType) => {
    setEditTarget(type);
    setForm({
      name: type.name,
      code: type.code,
      description: type.description || '',
      price: paiseToRupees(type.basePriceInPaise),
      maxAdults: String(type.maxAdults),
      maxChildren: String(type.maxChildren),
      amenities: type.amenities || [],
      photos: type.photos || [],
      isActive: type.isActive,
    });
    setAmenityDraft('');
    setPhotoDraft('');
    setFormError(null);
    setFormOpen(true);
  };

  const addAmenity = () => {
    const value = amenityDraft.trim();
    if (!value) return;
    if (form.amenities.some((a) => a.toLowerCase() === value.toLowerCase())) {
      setAmenityDraft('');
      return;
    }
    setForm((prev) => ({ ...prev, amenities: [...prev.amenities, value] }));
    setAmenityDraft('');
  };

  const addPhoto = () => {
    const value = photoDraft.trim();
    if (!value) return;
    if (!/^https?:\/\//i.test(value)) {
      setFormError('Photo URLs must start with http:// or https://');
      return;
    }
    if (form.photos.includes(value)) {
      setPhotoDraft('');
      return;
    }
    setForm((prev) => ({ ...prev, photos: [...prev.photos, value] }));
    setPhotoDraft('');
    setFormError(null);
  };

  const submit = async () => {
    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();
    const price = rupeesToPaise(form.price);

    if (!name) return setFormError('Give this room type a name.');
    if (!code) return setFormError('A short code is required (for example DLX).');
    if (price <= 0) return setFormError('Base price must be greater than zero.');

    setSaving(true);
    setFormError(null);
    const payload = {
      name,
      code,
      description: form.description.trim() || undefined,
      basePriceInPaise: price,
      maxAdults: Math.max(1, Number(form.maxAdults) || 1),
      maxChildren: Math.max(0, Number(form.maxChildren) || 0),
      amenities: amenityList(form.amenities),
      photos: form.photos,
      isActive: form.isActive,
    };

    try {
      if (editTarget) {
        await api.patch(`/hotel/room-types/${editTarget.id}`, payload);
        success('Room type updated', `${name} · ${code}`);
      } else {
        await api.post('/hotel/room-types', payload);
        success('Room type created', `${name} is ready to be assigned to rooms.`);
      }
      setFormOpen(false);
      await Promise.all([types.refresh(true), rooms.refresh(true)]);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (type: ApiRoomType) => {
    setBusyId(type.id);
    try {
      await api.patch(`/hotel/room-types/${type.id}`, { isActive: !type.isActive });
      success(type.isActive ? 'Room type paused' : 'Room type activated', type.name);
      await types.refresh(true);
    } catch (err) {
      toastError('Could not change availability', errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/hotel/room-types/${deleteTarget.id}`);
      success('Room type deleted', deleteTarget.name);
      setDeleteTarget(null);
      await Promise.all([types.refresh(true), rooms.refresh(true)]);
    } catch (err) {
      toastError('Could not delete room type', errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const loading = types.loading && typeRows.length === 0;

  return (
    <div className="pb-10">
      <PageHeader
        title="Room types"
        description="The room product you sell — rates, occupancy, amenities, and photography, all in one place."
        meta={activeBranch ? <Badge tone="neutral">{activeBranch.name}</Badge> : undefined}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', types.refreshing && 'animate-spin')} />}
              onClick={() => void Promise.all([types.refresh(true), rooms.refresh(true)])}
            >
              Refresh
            </Button>
            {canManage && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
                New room type
              </Button>
            )}
          </>
        }
      />

      {!canView && (
        <Notice tone="warning">
          You do not have permission to view rooms. Ask an owner or manager for the rooms.view permission.
        </Notice>
      )}

      <section className="sheet mb-4 overflow-hidden">
        <div className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
          {[
            { label: 'Room types', value: typeRows.length, sub: `${activeTypes.length} active` },
            { label: 'Sellable rooms', value: sellableRooms.length, sub: `${roomRows.length} total keys` },
            { label: 'Average rate', value: formatMoney(averageRate), sub: 'Base rate across types' },
            {
              label: 'Largest capacity',
              value: typeRows.length
                ? Math.max(...typeRows.map((t) => (t.maxAdults || 0) + (t.maxChildren || 0)))
                : 0,
              sub: 'Guests per room',
            },
          ].map((stat, index) => (
            <div key={stat.label} className={cn('px-4 py-4 sm:px-5', index > 1 && 'border-t border-line sm:border-t-0')}>
              <div className="label">{stat.label}</div>
              <div className="mono mt-1 font-display text-[28px] leading-none tracking-[-0.03em] text-ink">
                {stat.value}
              </div>
              <div className="mt-1.5 text-[11px] text-muted">{stat.sub}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="sheet mb-4">
        <div className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented
            size="sm"
            value={filter}
            onChange={(next) => setFilter(next as ActiveFilter)}
            options={[
              { value: 'all', label: `All ${typeRows.length}` },
              { value: 'active', label: `Active ${activeTypes.length}` },
              { value: 'paused', label: `Paused ${typeRows.length - activeTypes.length}` },
            ]}
          />
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, detail"
              className="h-9 pl-9 pr-8 text-[12.5px]"
              aria-label="Search room types"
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
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[260px] animate-pulse rounded-xl border border-line bg-bone/70" />
          ))}
        </div>
      )}

      {!loading && types.error && typeRows.length === 0 && (
        <ErrorState message={types.error} onRetry={() => void types.refresh()} />
      )}

      {!loading && !types.error && typeRows.length === 0 && (
        <div className="sheet paper-texture">
          <EmptyState
            title="No room types yet"
            description="Start with the room product itself — a deluxe king, a twin, a suite. Rooms are then assigned to a type."
            icon={<DoorOpen className="h-5 w-5" />}
            action={
              canManage ? (
                <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>
                  Create the first type
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {!loading && typeRows.length > 0 && filtered.length === 0 && (
        <div className="sheet">
          <EmptyState
            compact
            icon={<Search className="h-5 w-5" />}
            title="No room types match"
            description="Try a different search or filter."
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
        </div>
      )}

      {filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((type) => {
            const assigned = roomsByType.get(type.id) || [];
            const activeRooms = assigned.filter((room) => room.isActive).length;
            const photo = type.photos?.[0];
            const occupancy = (type.maxAdults || 1) + (type.maxChildren || 0);
            return (
              <article
                key={type.id}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-xl border bg-card shadow-[0_1px_0_rgba(22,33,28,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-lift',
                  type.isActive ? 'border-line' : 'border-line-strong/60 bg-bone/40'
                )}
              >
                <div className="relative h-[104px] overflow-hidden border-b border-line bg-bottle">
                  {photo ? (
                    <>
                      <div
                        className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-[1.03]"
                        style={{ backgroundImage: `url(${photo})` }}
                        role="img"
                        aria-label={`${type.name} photograph`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
                    </>
                  ) : (
                    <div className="absolute inset-0 bg-dot-grid opacity-60" />
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-paper/60">
                        {type.code}
                      </div>
                      <h2 className="mt-0.5 truncate font-display text-[22px] leading-none text-paper">
                        {type.name}
                      </h2>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-paper/20 bg-paper/10 font-mono text-[11px] text-paper backdrop-blur-sm">
                      {typeInitials(type.name) || <BedDouble className="h-4 w-4" />}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-display text-[23px] leading-none tracking-[-0.02em] text-ink">
                        {formatMoney(type.basePriceInPaise)}
                        <span className="ml-1 font-sans text-[11px] font-normal tracking-normal text-muted">
                          / night
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" /> {occupancy} guests
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3 w-3" /> {assigned.length} rooms
                        </span>
                        {activeRooms !== assigned.length && (
                          <span className="text-muted/70">{activeRooms} live</span>
                        )}
                      </div>
                    </div>
                    <Badge tone={type.isActive ? 'sage' : 'neutral'} dot>
                      {type.isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </div>

                  {type.description && (
                    <p className="mt-2.5 line-clamp-2 text-[12px] leading-relaxed text-ink-soft/80">
                      {type.description}
                    </p>
                  )}

                  {type.amenities?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {type.amenities.slice(0, 4).map((amenity) => (
                        <span
                          key={amenity}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-bone/70 px-2 py-0.5 text-[10.5px] text-ink-soft"
                        >
                          <Sparkles className="h-2.5 w-2.5 text-saffron" /> {amenity}
                        </span>
                      ))}
                      {type.amenities.length > 4 && (
                        <span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[10.5px] text-muted">
                          +{type.amenities.length - 4} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-3">
                    <div className="flex items-center gap-1.5 text-[10.5px] text-muted">
                      {type.photos?.length ? (
                        <>
                          <ImageIcon className="h-3 w-3" /> {type.photos.length} photo
                          {type.photos.length === 1 ? '' : 's'}
                        </>
                      ) : (
                        <>
                          <Layers className="h-3 w-3" /> No photography yet
                        </>
                      )}
                    </div>
                    {canManage ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title={type.isActive ? 'Pause this room type' : 'Activate this room type'}
                          aria-label={type.isActive ? 'Pause room type' : 'Activate room type'}
                          loading={busyId === type.id}
                          onClick={() => void toggleActive(type)}
                        >
                          {type.isActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Edit room type"
                          aria-label={`Edit ${type.name}`}
                          onClick={() => openEdit(type)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted hover:text-oxblood"
                          title="Delete room type"
                          aria-label={`Delete ${type.name}`}
                          onClick={() => setDeleteTarget(type)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <StatusBadge status={type.isActive ? 'active' : 'suspended'} />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editTarget ? `Edit ${editTarget.name}` : 'New room type'}
        description={
          editTarget
            ? 'Changes apply to the room product, not to existing reservations.'
            : 'Define the room product. You can assign rooms to it right after.'
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} loading={saving}>
              {editTarget ? 'Save changes' : 'Create room type'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {formError && <Notice tone="danger">{formError}</Notice>}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Room type name" required className="sm:col-span-2">
              <Input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Deluxe King"
                autoFocus
              />
            </Field>
            <Field label="Code" required hint="Shown on keys and boards">
              <Input
                value={form.code}
                onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                placeholder="DLX"
                maxLength={12}
                className="font-mono uppercase"
              />
            </Field>
          </div>

          <Field label="Description" hint="A line or two for the front desk and booking channels.">
            <Textarea
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Corner room with a city view, king bed, and a reading nook."
              rows={3}
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Base rate / night" required>
              <div className="relative">
                <IndianRupee className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="4500"
                  className="pl-8 font-mono"
                />
              </div>
            </Field>
            <Field label="Max adults" required>
              <Input
                type="number"
                min={1}
                value={form.maxAdults}
                onChange={(e) => setForm((prev) => ({ ...prev, maxAdults: e.target.value }))}
                className="font-mono"
              />
            </Field>
            <Field label="Max children">
              <Input
                type="number"
                min={0}
                value={form.maxChildren}
                onChange={(e) => setForm((prev) => ({ ...prev, maxChildren: e.target.value }))}
                className="font-mono"
              />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] font-medium text-ink-soft">Amenities</span>
              <span className="text-[11px] text-muted">{form.amenities.length} added</span>
            </div>
            <div className="flex gap-2">
              <Input
                value={amenityDraft}
                onChange={(e) => setAmenityDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addAmenity();
                  }
                }}
                placeholder="Air conditioning, balcony, breakfast…"
              />
              <Button variant="secondary" onClick={addAmenity} disabled={!amenityDraft.trim()}>
                Add
              </Button>
            </div>
            {form.amenities.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.amenities.map((amenity) => (
                  <span
                    key={amenity}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bone/80 py-1 pl-2.5 pr-1.5 text-[11.5px] text-ink-soft"
                  >
                    {amenity}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          amenities: prev.amenities.filter((a) => a !== amenity),
                        }))
                      }
                      className="rounded-full p-0.5 text-muted transition-colors hover:bg-line hover:text-ink"
                      aria-label={`Remove ${amenity}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] font-medium text-ink-soft">Photography</span>
              <span className="text-[11px] text-muted">{form.photos.length} photo{form.photos.length === 1 ? '' : 's'}</span>
            </div>
            <div className="flex gap-2">
              <Input
                value={photoDraft}
                onChange={(e) => setPhotoDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPhoto();
                  }
                }}
                placeholder="https://…"
                type="url"
              />
              <Button variant="secondary" onClick={addPhoto} disabled={!photoDraft.trim()}>
                Add
              </Button>
            </div>
            {form.photos.length > 0 && (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {form.photos.map((photo) => (
                  <div key={photo} className="group relative h-16 overflow-hidden rounded-lg border border-line bg-bone">
                    <div
                      className="absolute inset-0 bg-cover bg-center"
                      style={{ backgroundImage: `url(${photo})` }}
                      role="img"
                      aria-label="Room photograph preview"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, photos: prev.photos.filter((p) => p !== photo) }))}
                      className="absolute right-1 top-1 rounded-full bg-ink/70 p-1 text-paper opacity-0 transition-opacity group-hover:opacity-100"
                      aria-label="Remove photo"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Toggle
            checked={form.isActive}
            onChange={(next) => setForm((prev) => ({ ...prev, isActive: next }))}
            label="Available for sale"
            description="Paused room types stay on file but cannot be assigned to new reservations."
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title={`Delete ${deleteTarget?.name || 'room type'}?`}
        description={
          deleteTarget && (roomsByType.get(deleteTarget.id)?.length || 0) > 0
            ? `${roomsByType.get(deleteTarget.id)?.length} room(s) are assigned to this type. Reassign them first — the API will refuse the deletion.`
            : 'This removes the room product permanently. Existing reservation snapshots are not affected.'
        }
        confirmLabel="Delete room type"
        loading={deleting}
      />
    </div>
  );
}
