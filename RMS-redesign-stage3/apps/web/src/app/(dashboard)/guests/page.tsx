'use client';

import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Star } from 'lucide-react';
import { GuestIdProofType, Permissions } from '@rms/constants';
import { apiFetch, apiFetchPage } from '@/lib/api';
import { errorMessage, fieldErrors } from '@/lib/forms';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Pagination } from '@/components/ui/Pagination';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';

interface GuestRow {
  id: string;
  name: string;
  phone: string;
  email?: string;
  idProofType?: string;
  idProofNumber?: string;
  address?: string;
  nationality?: string;
  vipStatus?: boolean;
  notes?: string;
}

const PAGE_SIZE = 20;
const idLabels: Record<string, string> = { aadhaar: 'Aadhaar', passport: 'Passport', driving_license: 'Driving licence', voter_id: 'Voter ID', other: 'Other' };
const blank = { name: '', phone: '', email: '', idProofType: '', idProofNumber: '', address: '', nationality: 'Indian', vipStatus: false, notes: '' };

export default function GuestsPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canManage = hasPermission(Permissions.GUESTS_MANAGE);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [vipOnly, setVipOnly] = useState(false);
  const [editing, setEditing] = useState<GuestRow | 'new' | null>(null);
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Debounce typing so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const list = useQuery({
    queryKey: ['hotel', 'guests', page, search, vipOnly],
    queryFn: () => {
      const q = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (search) q.set('search', search);
      if (vipOnly) q.set('vipStatus', 'true');
      return apiFetchPage<GuestRow>(`/hotel/guests?${q}`);
    },
    placeholderData: keepPreviousData,
  });

  const open = (g: GuestRow | 'new') => {
    setErrors({});
    setEditing(g);
    setForm(g === 'new' ? blank : { name: g.name, phone: g.phone, email: g.email || '', idProofType: g.idProofType || '', idProofNumber: g.idProofNumber || '', address: g.address || '', nationality: g.nationality || 'Indian', vipStatus: !!g.vipStatus, notes: g.notes || '' });
  };

  const save = useMutation({
    mutationFn: async () => {
      const local: Record<string, string> = {};
      if (form.name.trim().length < 2) local.name = 'Enter the guest\'s name';
      if (form.phone.replace(/\D/g, '').length < 10) local.phone = 'Enter a 10+ digit phone number';
      if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) local.email = 'Enter a valid email address';
      if (Object.keys(local).length) {
        setErrors(local);
        throw new Error('validation');
      }
      const body = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        idProofType: form.idProofType || undefined,
        idProofNumber: form.idProofNumber.trim() || undefined,
        address: form.address.trim() || undefined,
        nationality: form.nationality.trim() || undefined,
        vipStatus: form.vipStatus,
        notes: form.notes.trim() || undefined,
      };
      return editing === 'new'
        ? apiFetch('/hotel/guests', { method: 'POST', body: JSON.stringify(body) })
        : apiFetch(`/hotel/guests/${(editing as GuestRow).id}`, { method: 'PATCH', body: JSON.stringify(body) });
    },
    onSuccess: () => {
      toast({ type: 'success', title: editing === 'new' ? 'Guest added' : 'Guest updated' });
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['hotel', 'guests'] });
    },
    onError: (err) => {
      if ((err as Error).message === 'validation') return;
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else toast({ type: 'error', title: 'Could not save guest', message: errorMessage(err) });
    },
  });

  const columns: Column<GuestRow>[] = [
    {
      key: 'name',
      header: 'Guest',
      render: (g) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-900">{g.name}</span>
          {g.vipStatus && <Badge tone="warning"><Star className="h-3 w-3" aria-hidden="true" /> VIP</Badge>}
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (g) => <span className="num">{g.phone}</span> },
    { key: 'email', header: 'Email', render: (g) => g.email || <span className="text-slate-500">—</span> },
    { key: 'id', header: 'ID proof', render: (g) => (g.idProofType ? `${idLabels[g.idProofType] || g.idProofType}${g.idProofNumber ? ` ···${g.idProofNumber.slice(-4)}` : ''}` : <span className="text-slate-500">Not recorded</span>) },
    { key: 'nat', header: 'Nationality', render: (g) => g.nationality || '—' },
  ];

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <PageHeader
        title="Guests"
        description="Guest profiles and KYC details, reused across reservations."
        actions={canManage && <Button onClick={() => open('new')}><Plus className="h-4 w-4" aria-hidden="true" /> Add guest</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-80">
          <Input aria-label="Search guests" placeholder="Search name, phone or email" leftIcon={<Search className="h-4 w-4" />} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" checked={vipOnly} onChange={(e) => { setVipOnly(e.target.checked); setPage(1); }} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
          VIP only
        </label>
      </div>

      {list.isError ? (
        <ErrorState title="Couldn't load guests" message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : (
        <>
          <Table
            caption="Guests"
            columns={columns}
            data={list.data?.data ?? []}
            isLoading={list.isLoading}
            emptyTitle={search || vipOnly ? 'No guests match' : 'No guests yet'}
            emptyDescription={search || vipOnly ? 'Try a different search.' : 'Guests are added here or while creating a reservation.'}
            onRowClick={canManage ? open : undefined}
          />
          {list.data && <Pagination page={list.data.meta.page || page} limit={list.data.meta.limit || PAGE_SIZE} total={list.data.meta.total || 0} onPageChange={setPage} />}
        </>
      )}

      <Modal
        isOpen={editing !== null}
        onClose={() => !save.isPending && setEditing(null)}
        title={editing === 'new' ? 'Add guest' : 'Edit guest'}
        maxWidth="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={save.isPending}>Cancel</Button>
            <Button onClick={() => save.mutate()} isLoading={save.isPending}>{editing === 'new' ? 'Add guest' : 'Save changes'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required value={form.name} onChange={set('name')} error={errors.name} />
          <Input label="Phone" required inputMode="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
          <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
          <Input label="Nationality" value={form.nationality} onChange={set('nationality')} error={errors.nationality} />
          <Select label="ID proof" value={form.idProofType} onChange={set('idProofType')} error={errors.idProofType}>
            <option value="">Not recorded</option>
            {Object.values(GuestIdProofType).map((t) => <option key={t} value={t}>{idLabels[t] || t}</option>)}
          </Select>
          <Input label="ID number" value={form.idProofNumber} onChange={set('idProofNumber')} error={errors.idProofNumber} />
          <div className="sm:col-span-2"><Textarea label="Address" rows={2} value={form.address} onChange={set('address')} /></div>
          <div className="sm:col-span-2"><Textarea label="Notes" rows={2} value={form.notes} onChange={set('notes')} helperText="Preferences, allergies, anything staff should know." /></div>
          <label className="flex items-center gap-2 text-sm text-slate-800 sm:col-span-2">
            <input type="checkbox" checked={form.vipStatus} onChange={(e) => setForm((f) => ({ ...f, vipStatus: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            VIP guest
          </label>
        </div>
      </Modal>
    </div>
  );
}
