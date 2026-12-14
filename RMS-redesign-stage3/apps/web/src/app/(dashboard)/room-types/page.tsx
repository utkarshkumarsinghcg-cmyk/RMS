'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Pencil, Plus, Trash2 } from 'lucide-react';
import { Permissions } from '@rms/constants';
import { apiFetch, paiseToRupeeText, rupeesToPaise } from '@/lib/api';
import { errorMessage, fieldErrors } from '@/lib/forms';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { ErrorState } from '@/components/ui/ErrorState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

interface RoomTypeRow {
  id: string;
  name: string;
  code: string;
  description?: string;
  basePriceInPaise: number;
  maxAdults: number;
  maxChildren: number;
  amenities: string[];
  isActive: boolean;
}

interface FormState {
  name: string;
  code: string;
  description: string;
  price: string;
  maxAdults: string;
  maxChildren: string;
  amenities: string;
  isActive: boolean;
}

const emptyForm: FormState = {
  name: '',
  code: '',
  description: '',
  price: '',
  maxAdults: '2',
  maxChildren: '0',
  amenities: '',
  isActive: true,
};

export default function RoomTypesPage() {
  const { hasPermission, formatMoney } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canManage = hasPermission(Permissions.ROOMS_MANAGE);

  const [editing, setEditing] = useState<RoomTypeRow | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<RoomTypeRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['hotel', 'room-types'],
    queryFn: () => apiFetch<RoomTypeRow[]>('/hotel/room-types'),
  });

  const open = (row: RoomTypeRow | 'new') => {
    setErrors({});
    setEditing(row);
    setForm(
      row === 'new'
        ? emptyForm
        : {
            name: row.name,
            code: row.code,
            description: row.description || '',
            price: paiseToRupeeText(row.basePriceInPaise),
            maxAdults: String(row.maxAdults),
            maxChildren: String(row.maxChildren),
            amenities: row.amenities.join(', '),
            isActive: row.isActive,
          }
    );
  };

  const save = useMutation({
    mutationFn: async () => {
      const basePriceInPaise = rupeesToPaise(form.price);
      const local: Record<string, string> = {};
      if (!form.name.trim()) local.name = 'Name is required';
      if (!form.code.trim()) local.code = 'Code is required';
      if (basePriceInPaise === null || basePriceInPaise < 1) local.basePriceInPaise = 'Enter a price like 4500 or 4500.50';
      if (!(Number(form.maxAdults) >= 1)) local.maxAdults = 'At least 1 adult';
      if (!(Number(form.maxChildren) >= 0)) local.maxChildren = 'Cannot be negative';
      if (Object.keys(local).length) {
        setErrors(local);
        throw new Error('validation');
      }
      const body = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || undefined,
        basePriceInPaise,
        maxAdults: Number(form.maxAdults),
        maxChildren: Number(form.maxChildren),
        amenities: form.amenities.split(',').map((a) => a.trim()).filter(Boolean),
        isActive: form.isActive,
      };
      return editing === 'new'
        ? apiFetch('/hotel/room-types', { method: 'POST', body: JSON.stringify(body) })
        : apiFetch(`/hotel/room-types/${(editing as RoomTypeRow).id}`, { method: 'PATCH', body: JSON.stringify(body) });
    },
    onSuccess: () => {
      toast({ type: 'success', title: editing === 'new' ? 'Room type created' : 'Room type updated' });
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['hotel'] });
    },
    onError: (err) => {
      if ((err as Error).message === 'validation') return;
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else toast({ type: 'error', title: 'Could not save', message: errorMessage(err) });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiFetch(`/hotel/room-types/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast({ type: 'success', title: 'Room type removed' });
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ['hotel'] });
    },
    onError: (err) => setDeleteError(errorMessage(err)),
  });

  const columns: Column<RoomTypeRow>[] = [
    {
      key: 'name',
      header: 'Room type',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.name}</div>
          <div className="num text-xs text-slate-600">{r.code}</div>
        </div>
      ),
    },
    { key: 'price', header: 'Rate / night', render: (r) => <span className="num font-medium">{formatMoney(r.basePriceInPaise)}</span> },
    { key: 'occ', header: 'Sleeps', render: (r) => `${r.maxAdults} adults${r.maxChildren ? ` + ${r.maxChildren} children` : ''}` },
    {
      key: 'amenities',
      header: 'Amenities',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.amenities.length === 0 ? <span className="text-slate-500">—</span> : r.amenities.slice(0, 4).map((a) => <Badge key={a}>{a}</Badge>)}
          {r.amenities.length > 4 && <Badge>+{r.amenities.length - 4}</Badge>}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={r.isActive ? 'success' : 'neutral'} dot>{r.isActive ? 'Active' : 'Inactive'}</Badge> },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (r) =>
        canManage ? (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" aria-label={`Edit ${r.name}`} onClick={(e) => { e.stopPropagation(); open(r); }}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" aria-label={`Remove ${r.name}`} onClick={(e) => { e.stopPropagation(); setDeleteError(null); setDeleting(r); }}>
              <Trash2 className="h-4 w-4 text-red-700" />
            </Button>
          </div>
        ) : null,
    },
  ];

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <PageHeader
        title="Room types"
        description="The categories guests book. Each room belongs to one type, and the type sets the nightly rate."
        actions={
          canManage && (
            <Button onClick={() => open('new')}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New room type
            </Button>
          )
        }
      />

      {list.isError ? (
        <ErrorState title="Couldn't load room types" message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : (
        <Table
          caption="Room types"
          columns={columns}
          data={list.data || []}
          isLoading={list.isLoading}
          emptyTitle="No room types yet"
          emptyDescription="Create your first room type, then add rooms to it."
          emptyAction={canManage ? <Button onClick={() => open('new')}><BedDouble className="h-4 w-4" /> Create room type</Button> : undefined}
          onRowClick={canManage ? open : undefined}
        />
      )}

      <Modal
        isOpen={editing !== null}
        onClose={() => !save.isPending && setEditing(null)}
        title={editing === 'new' ? 'New room type' : 'Edit room type'}
        maxWidth="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={save.isPending}>Cancel</Button>
            <Button onClick={() => save.mutate()} isLoading={save.isPending}>{editing === 'new' ? 'Create' : 'Save changes'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" required value={form.name} onChange={set('name')} error={errors.name} placeholder="Deluxe King" />
          <Input label="Code" required value={form.code} onChange={set('code')} error={errors.code} placeholder="DLX" />
          <Input label="Rate per night (₹)" required inputMode="decimal" value={form.price} onChange={set('price')} error={errors.basePriceInPaise} placeholder="4500" />
          <Input label="Amenities" value={form.amenities} onChange={set('amenities')} helperText="Comma separated" placeholder="WiFi, AC, Minibar" />
          <Input label="Max adults" type="number" min={1} value={form.maxAdults} onChange={set('maxAdults')} error={errors.maxAdults} />
          <Input label="Max children" type="number" min={0} value={form.maxChildren} onChange={set('maxChildren')} error={errors.maxChildren} />
          <div className="sm:col-span-2">
            <Textarea label="Description" value={form.description} onChange={set('description')} error={errors.description} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-800 sm:col-span-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            Available for booking
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        title={`Remove ${deleting?.name ?? 'room type'}?`}
        description="Room types that still have rooms or reservations can't be removed. Mark it inactive instead."
        confirmLabel="Remove"
        tone="danger"
        busy={remove.isPending}
        error={deleteError}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
