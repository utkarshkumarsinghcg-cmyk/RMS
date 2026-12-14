'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardPlus, Play, ShieldCheck } from 'lucide-react';
import { HousekeepingTaskPriority, HousekeepingTaskType, Permissions } from '@rms/constants';
import { apiFetch, apiFetchPage } from '@/lib/api';
import { errorMessage, fieldErrors } from '@/lib/forms';
import { useAuth } from '@/context/AuthContext';
import { useRealtime, HOTEL_EVENTS } from '@/hooks/useRealtime';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button, cn } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { ConnectionBadge } from '@/components/shared/ConnectionBadge';

interface Task {
  id: string;
  roomId: { id: string; roomNumber: string; floor: string; status: string } | string;
  taskType: string;
  priority: string;
  status: string;
  assignedTo?: { id: string; name: string } | string | null;
  checklist: { item: string; completed: boolean }[];
  notes?: string;
}
interface RoomLite { id: string; roomNumber: string; floor: string }

const COLUMNS = [
  { key: 'pending', title: 'To do', next: 'in_progress', cta: 'Start', icon: Play, hint: 'Starting a task marks the room as cleaning.' },
  { key: 'in_progress', title: 'In progress', next: 'completed', cta: 'Mark done', icon: CheckCircle2, hint: 'Completing a task makes the room available again.' },
  { key: 'completed', title: 'Ready to inspect', next: 'verified', cta: 'Verify', icon: ShieldCheck, hint: '' },
  { key: 'verified', title: 'Verified', next: null, cta: '', icon: ShieldCheck, hint: '' },
] as const;

const typeLabel = (t: string) => t.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const room = (t: Task) => (typeof t.roomId === 'object' ? t.roomId : null);

export default function HousekeepingPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(Permissions.HOUSEKEEPING_MANAGE);
  const [creating, setCreating] = useState(false);

  const tasks = useQuery({
    queryKey: ['hotel', 'housekeeping'],
    queryFn: () => apiFetchPage<Task>('/hotel/housekeeping/tasks?limit=100'),
    refetchInterval: 30_000,
  });
  const live = useRealtime(['hotel'], HOTEL_EVENTS, () => qc.invalidateQueries({ queryKey: ['hotel'] }));

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiFetch(`/hotel/housekeeping/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hotel'] }),
    onError: (err) => toast({ type: 'error', title: 'Could not update task', message: errorMessage(err) }),
  });

  const toggle = useMutation({
    mutationFn: ({ task, index }: { task: Task; index: number }) =>
      apiFetch(`/hotel/housekeeping/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ checklist: task.checklist.map((c, i) => (i === index ? { ...c, completed: !c.completed } : c)) }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hotel', 'housekeeping'] }),
    onError: (err) => toast({ type: 'error', title: 'Could not update checklist', message: errorMessage(err) }),
  });

  const all = tasks.data?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Housekeeping"
        description="Cleaning and maintenance tasks, moving from to-do to verified."
        actions={<><ConnectionBadge status={live} />{canManage && <Button onClick={() => setCreating(true)}><ClipboardPlus className="h-4 w-4" aria-hidden="true" /> New task</Button>}</>}
      />

      {tasks.isError ? (
        <ErrorState title="Couldn't load tasks" message={errorMessage(tasks.error)} onRetry={() => tasks.refetch()} />
      ) : tasks.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = all.filter((t) => t.status === col.key);
            return (
              <section key={col.key} aria-label={col.title} className="flex min-h-[8rem] flex-col rounded-xl bg-slate-100/70 p-3">
                <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold text-slate-800">
                  {col.title}<span className="num rounded-full bg-white px-2 text-xs font-medium text-slate-700">{items.length}</span>
                </h2>
                <ul className="flex flex-1 flex-col gap-2">
                  {items.length === 0 && <li className="px-1 py-4 text-center text-sm text-slate-600">Nothing here</li>}
                  {items.map((t) => {
                    const r = room(t);
                    const done = t.checklist.filter((c) => c.completed).length;
                    const busy = move.isPending && move.variables?.id === t.id;
                    return (
                      <li key={t.id} className="rounded-lg bg-white p-3 shadow-card">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="num text-lg font-semibold text-slate-900">Room {r?.roomNumber ?? '—'}</div>
                            <div className="text-xs text-slate-600">{typeLabel(t.taskType)}{r ? ` · ${r.floor}` : ''}</div>
                          </div>
                          <StatusBadge kind="priority" value={t.priority} />
                        </div>
                        {t.checklist.length > 0 && (
                          <details className="mt-2">
                            <summary className="num cursor-pointer text-xs font-medium text-slate-700">Checklist {done}/{t.checklist.length}</summary>
                            <ul className="mt-1.5 space-y-1">
                              {t.checklist.map((c, i) => (
                                <li key={i}>
                                  <label className="flex items-start gap-2 text-sm text-slate-800">
                                    <input type="checkbox" checked={c.completed} disabled={!canManage || t.status === 'verified' || toggle.isPending} onChange={() => toggle.mutate({ task: t, index: i })} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600" />
                                    <span className={cn(c.completed && 'text-slate-500 line-through')}>{c.item}</span>
                                  </label>
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                        {t.notes && <p className="mt-2 text-xs text-slate-700">{t.notes}</p>}
                        {canManage && col.next && (
                          <Button className="mt-3 w-full" size="sm" variant={col.key === 'pending' ? 'primary' : 'outline'} isLoading={busy} onClick={() => move.mutate({ id: t.id, status: col.next! })} title={col.hint || undefined}>
                            <col.icon className="h-4 w-4" aria-hidden="true" /> {col.cta}
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <NewTaskModal isOpen={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function NewTaskModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({ roomId: '', taskType: HousekeepingTaskType.CLEANING as string, priority: HousekeepingTaskPriority.MEDIUM as string, notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const rooms = useQuery({ queryKey: ['hotel', 'rooms-lite'], queryFn: () => apiFetchPage<RoomLite>('/hotel/rooms?limit=100'), enabled: isOpen });

  React.useEffect(() => { if (isOpen) { setF({ roomId: '', taskType: 'cleaning', priority: 'medium', notes: '' }); setErrors({}); } }, [isOpen]);

  const save = useMutation({
    mutationFn: () => {
      if (!f.roomId) { setErrors({ roomId: 'Choose a room' }); throw new Error('validation'); }
      return apiFetch('/hotel/housekeeping/tasks', { method: 'POST', body: JSON.stringify({ ...f, notes: f.notes.trim() || undefined }) });
    },
    onSuccess: () => { toast({ type: 'success', title: 'Task created' }); qc.invalidateQueries({ queryKey: ['hotel'] }); onClose(); },
    onError: (err) => {
      if ((err as Error).message === 'validation') return;
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe); else toast({ type: 'error', title: 'Could not create task', message: errorMessage(err) });
    },
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <Modal isOpen={isOpen} onClose={() => !save.isPending && onClose()} title="New housekeeping task" footer={<><Button variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button><Button onClick={() => save.mutate()} isLoading={save.isPending}>Create task</Button></>}>
      <div className="space-y-4">
        <Select label="Room" required value={f.roomId} onChange={set('roomId')} error={errors.roomId}>
          <option value="">{rooms.isLoading ? 'Loading rooms…' : 'Choose a room'}</option>
          {(rooms.data?.data || []).map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber} · {r.floor}</option>)}
        </Select>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Task" value={f.taskType} onChange={set('taskType')}>{Object.values(HousekeepingTaskType).map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</Select>
          <Select label="Priority" value={f.priority} onChange={set('priority')}>{Object.values(HousekeepingTaskPriority).map((p) => <option key={p} value={p}>{typeLabel(p)}</option>)}</Select>
        </div>
        <Textarea label="Notes" rows={2} value={f.notes} onChange={set('notes')} />
      </div>
    </Modal>
  );
}
