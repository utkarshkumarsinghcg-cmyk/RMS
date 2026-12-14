'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  DoorOpen,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import type {
  ApiFolio,
  ApiHousekeepingTask,
  ApiReservation,
  ApiRoom,
  ApiRoomType,
  ApiStaffMember,
  Paginated,
} from '@/lib/types';
import { formatDate, formatRelative, formatTime, titleCase } from '@/lib/format';
import {
  floorRoomStatusOptions,
  guestNameOf,
  guestPhoneOf,
  housekeepingColumns,
  housekeepingPriorityLabel,
  housekeepingTypeLabel,
  priorityTone,
  roomFormStatusOptions,
  roomIdOf,
  roomVisual,
  standardChecklist,
  stayLabel,
} from '@/lib/hotel';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Input, Select, Textarea, Toggle } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Kpi, Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type View = 'rooms' | 'housekeeping';
type StatusFilter = 'all' | 'available' | 'occupied' | 'dirty' | 'out_of_order';

interface RoomForm {
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  status: string;
  keyCardCode: string;
  notes: string;
  isActive: boolean;
}

interface TaskForm {
  roomId: string;
  taskType: string;
  priority: string;
  assignedTo: string;
  notes: string;
  checklist: string[];
}

const emptyRoomForm: RoomForm = {
  roomNumber: '',
  floor: '',
  roomTypeId: '',
  status: 'available',
  keyCardCode: '',
  notes: '',
  isActive: true,
};

const emptyTaskForm: TaskForm = {
  roomId: '',
  taskType: 'cleaning',
  priority: 'medium',
  assignedTo: '',
  notes: '',
  checklist: ['Strip and remake bed', 'Bathroom deep clean'],
};

function roomNumberOfTask(task: ApiHousekeepingTask) {
  return typeof task.roomId === 'object' && task.roomId ? task.roomId.roomNumber : '—';
}

function roomIdOfTask(task: ApiHousekeepingTask) {
  return typeof task.roomId === 'object' && task.roomId ? task.roomId.id : task.roomId;
}

function staffNameOf(task: ApiHousekeepingTask) {
  return typeof task.assignedTo === 'object' && task.assignedTo ? task.assignedTo.name : null;
}

function nextTaskStatus(status: string) {
  if (status === 'pending') return { value: 'in_progress', label: 'Start task' };
  if (status === 'in_progress') return { value: 'completed', label: 'Mark complete' };
  if (status === 'completed') return { value: 'verified', label: 'Verify' };
  return null;
}

const natural = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

export default function RoomsPage() {
  const { hasPermission, formatMoney, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();

  const canView = hasPermission(Permissions.ROOMS_VIEW);
  const canManage = hasPermission(Permissions.ROOMS_MANAGE);
  const canStatus = hasPermission(Permissions.ROOM_STATUS_UPDATE);
  const canHousekeeping = hasPermission(Permissions.HOUSEKEEPING_MANAGE);
  const canStaffView = hasPermission(Permissions.STAFF_VIEW);
  const canReservations = hasPermission(Permissions.RESERVATIONS_VIEW);
  const branchId = activeBranch?.id;

  const rooms = useAsync<Paginated<ApiRoom>>(
    () => api.get(`/hotel/rooms${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 20000 }
  );
  const roomTypes = useAsync<Paginated<ApiRoomType>>(
    () => api.get(`/hotel/room-types${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView, pollMs: 30000 }
  );
  const inHouse = useAsync<Paginated<ApiReservation>>(
    () =>
      api.get(
        `/hotel/reservations${buildQuery({ status: 'checked_in', limit: 100 })}`
      ),
    [branchId],
    { enabled: canReservations, pollMs: 20000 }
  );
  const tasks = useAsync<Paginated<ApiHousekeepingTask>>(
    () => api.get(`/hotel/housekeeping/tasks${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canHousekeeping, pollMs: 15000 }
  );
  const staff = useAsync<ApiStaffMember[]>(() => api.get('/staff'), [branchId], {
    enabled: canHousekeeping && canStaffView,
  });

  const [view, setView] = useState<View>('rooms');
  const [floorFilter, setFloorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);

  const [roomFormOpen, setRoomFormOpen] = useState(false);
  const [editRoom, setEditRoom] = useState<ApiRoom | null>(null);
  const [roomForm, setRoomForm] = useState<RoomForm>(emptyRoomForm);
  const [roomFormError, setRoomFormError] = useState<string | null>(null);
  const [savingRoom, setSavingRoom] = useState(false);

  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [taskForm, setTaskForm] = useState<TaskForm>(emptyTaskForm);
  const [taskFormError, setTaskFormError] = useState<string | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  const [taskId, setTaskId] = useState<string | null>(null);
  const [taskBusy, setTaskBusy] = useState<string | null>(null);
  const [taskNotes, setTaskNotes] = useState('');
  const [taskChecklist, setTaskChecklist] = useState<Array<{ item: string; completed: boolean }>>([]);
  const [taskPriorityDraft, setTaskPriorityDraft] = useState('medium');
  const [taskAssigneeDraft, setTaskAssigneeDraft] = useState('');
  const [boardPriority, setBoardPriority] = useState('all');
  const [boardSearch, setBoardSearch] = useState('');

  const roomRows = useMemo(() => rooms.data?.items || [], [rooms.data]);
  const typeRows = useMemo(() => roomTypes.data?.items || [], [roomTypes.data]);
  const taskRows = useMemo(() => tasks.data?.items || [], [tasks.data]);
  const staffRows = useMemo(() => staff.data || [], [staff.data]);

  const typeById = useMemo(() => {
    const map = new Map<string, ApiRoomType>();
    typeRows.forEach((type) => map.set(type.id, type));
    return map;
  }, [typeRows]);

  const reservationByRoom = useMemo(() => {
    const map = new Map<string, ApiReservation>();
    (inHouse.data?.items || []).forEach((reservation) => {
      const id = roomIdOf(reservation);
      if (id) map.set(id, reservation);
    });
    return map;
  }, [inHouse.data]);

  const activeTaskByRoom = useMemo(() => {
    const map = new Map<string, ApiHousekeepingTask>();
    taskRows
      .filter((task) => task.status === 'pending' || task.status === 'in_progress')
      .forEach((task) => {
        const id = roomIdOfTask(task);
        if (id && !map.has(id)) map.set(id, task);
      });
    return map;
  }, [taskRows]);

  const floors = useMemo(
    () => Array.from(new Set(roomRows.map((room) => room.floor || 'Main Floor'))).sort(natural),
    [roomRows]
  );

  const counts = useMemo(
    () => ({
      available: roomRows.filter((room) => room.status === 'available').length,
      occupied: roomRows.filter((room) => room.status === 'occupied').length,
      dirty: roomRows.filter((room) => room.status === 'dirty' || room.status === 'cleaning').length,
      outOfOrder: roomRows.filter((room) => room.status === 'out_of_order').length,
      reserved: roomRows.filter((room) => room.status === 'reserved').length,
    }),
    [roomRows]
  );

  const occupancyPct = roomRows.length
    ? Math.round(((counts.occupied + counts.reserved) / roomRows.length) * 100)
    : 0;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return roomRows.filter((room) => {
      if (floorFilter !== 'all' && (room.floor || 'Main Floor') !== floorFilter) return false;
      if (statusFilter === 'dirty' && room.status !== 'dirty' && room.status !== 'cleaning') return false;
      if (statusFilter !== 'all' && statusFilter !== 'dirty' && room.status !== statusFilter) return false;
      if (!term) return true;
      const type = typeById.get(room.roomTypeId);
      return (
        room.roomNumber.toLowerCase().includes(term) ||
        (room.floor || '').toLowerCase().includes(term) ||
        (type?.name || room.roomType?.name || '').toLowerCase().includes(term)
      );
    });
  }, [roomRows, floorFilter, statusFilter, search, typeById]);

  const grouped = useMemo(() => {
    const map = new Map<string, ApiRoom[]>();
    filtered.forEach((room) => {
      const floor = room.floor || 'Main Floor';
      if (!map.has(floor)) map.set(floor, []);
      map.get(floor)!.push(room);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => natural(a, b))
      .map(([floor, rows]) => [floor, rows.sort((a, b) => natural(a.roomNumber, b.roomNumber))] as const);
  }, [filtered]);

  const selected = selectedId ? roomRows.find((room) => room.id === selectedId) || null : null;
  const selectedReservation = selected ? reservationByRoom.get(selected.id) : undefined;
  const selectedTask = selected ? activeTaskByRoom.get(selected.id) : undefined;

  const folio = useAsync<ApiFolio>(
    () => api.get(`/hotel/rooms/${selectedId}/folio`),
    [selectedId, branchId],
    { enabled: Boolean(selectedId) && canView }
  );
  const currentFolio = folio.data && folio.data.roomId === selectedId ? folio.data : null;

  const detailTask = taskId ? taskRows.find((task) => task.id === taskId) || null : null;

  const openTask = (task: ApiHousekeepingTask) => {
    setTaskId(task.id);
    setTaskNotes(task.notes || '');
    setTaskChecklist(task.checklist || []);
    setTaskPriorityDraft(task.priority);
    setTaskAssigneeDraft(
      typeof task.assignedTo === 'object' && task.assignedTo ? task.assignedTo.id : ''
    );
  };

  const refreshAll = async () => {
    await Promise.all([
      rooms.refresh(true),
      roomTypes.refresh(true),
      inHouse.refresh(true),
      canHousekeeping ? tasks.refresh(true) : Promise.resolve(),
    ]);
  };

  const changeStatus = async (room: ApiRoom, status: string) => {
    setBusyStatus(status);
    try {
      await api.patch(`/hotel/rooms/${room.id}/status`, { status });
      success('Room condition updated', `Room ${room.roomNumber} · ${titleCase(status)}`);
      await refreshAll();
    } catch (err) {
      toastError('Could not update the room', errorMessage(err));
    } finally {
      setBusyStatus(null);
    }
  };

  const openCreateRoom = () => {
    const firstType = typeRows.find((type) => type.isActive) || typeRows[0];
    setEditRoom(null);
    setRoomForm({
      ...emptyRoomForm,
      floor: floorFilter !== 'all' ? floorFilter : floors[0] || '1st Floor',
      roomTypeId: firstType?.id || '',
    });
    setRoomFormError(null);
    setRoomFormOpen(true);
  };

  const openEditRoom = (room: ApiRoom) => {
    setEditRoom(room);
    setRoomForm({
      roomNumber: room.roomNumber,
      floor: room.floor,
      roomTypeId: room.roomTypeId,
      status: room.status,
      keyCardCode: room.keyCardCode || '',
      notes: room.notes || '',
      isActive: room.isActive,
    });
    setRoomFormError(null);
    setRoomFormOpen(true);
  };

  const submitRoom = async () => {
    if (!roomForm.roomNumber.trim()) return setRoomFormError('Room number is required.');
    if (!roomForm.floor.trim()) return setRoomFormError('Floor is required.');
    if (!roomForm.roomTypeId) return setRoomFormError('Choose a room type.');
    setSavingRoom(true);
    setRoomFormError(null);

    const payload = {
      roomNumber: roomForm.roomNumber.trim(),
      floor: roomForm.floor.trim(),
      roomTypeId: roomForm.roomTypeId,
      status: roomForm.status,
      keyCardCode: roomForm.keyCardCode.trim() || undefined,
      notes: roomForm.notes.trim() || undefined,
      isActive: roomForm.isActive,
    };

    try {
      if (editRoom) {
        await api.patch(`/hotel/rooms/${editRoom.id}`, payload);
        success('Room updated', `Room ${payload.roomNumber}`);
      } else {
        await api.post('/hotel/rooms', payload);
        success('Room added', `Room ${payload.roomNumber} is on the floor plan.`);
      }
      setRoomFormOpen(false);
      await refreshAll();
    } catch (err) {
      setRoomFormError(errorMessage(err));
    } finally {
      setSavingRoom(false);
    }
  };

  const openCreateTask = (roomId?: string) => {
    const fallbackRoom =
      roomId ||
      selected?.id ||
      (roomRows.find((room) => room.status === 'dirty') || roomRows[0])?.id ||
      '';
    setTaskForm({
      ...emptyTaskForm,
      roomId: fallbackRoom,
      assignedTo: '',
    });
    setTaskFormError(null);
    setTaskFormOpen(true);
  };

  const submitTask = async () => {
    if (!taskForm.roomId) return setTaskFormError('Choose a room for this task.');
    setSavingTask(true);
    setTaskFormError(null);
    try {
      await api.post('/hotel/housekeeping/tasks', {
        roomId: taskForm.roomId,
        taskType: taskForm.taskType,
        priority: taskForm.priority,
        assignedTo: taskForm.assignedTo || undefined,
        notes: taskForm.notes.trim() || undefined,
        checklist: taskForm.checklist.map((item) => ({ item, completed: false })),
      });
      success('Housekeeping task queued', `Room ${roomRows.find((room) => room.id === taskForm.roomId)?.roomNumber || ''}`);
      setTaskFormOpen(false);
      await refreshAll();
    } catch (err) {
      setTaskFormError(errorMessage(err));
    } finally {
      setSavingTask(false);
    }
  };

  const transitionTask = async (task: ApiHousekeepingTask, status: string, label: string) => {
    setTaskBusy(status);
    try {
      await api.patch(`/hotel/housekeeping/tasks/${task.id}/status`, { status });
      success(label, `Room ${roomNumberOfTask(task)} · ${titleCase(status)}`);
      await refreshAll();
      if (taskId === task.id) {
        setTaskChecklist((prev) => prev.map((item) => ({ ...item, completed: true })));
      }
    } catch (err) {
      toastError('Could not move the task', errorMessage(err));
    } finally {
      setTaskBusy(null);
    }
  };

  const saveTask = async (payload: Record<string, unknown>, message: string) => {
    if (!detailTask) return;
    setTaskBusy('save');
    try {
      await api.patch(`/hotel/housekeeping/tasks/${detailTask.id}`, payload);
      success(message, `Room ${roomNumberOfTask(detailTask)}`);
      await tasks.refresh(true);
    } catch (err) {
      toastError('Could not save the task', errorMessage(err));
    } finally {
      setTaskBusy(null);
    }
  };

  const boardTasks = useMemo(() => {
    const term = boardSearch.trim().toLowerCase();
    return taskRows.filter((task) => {
      if (boardPriority !== 'all' && task.priority !== boardPriority) return false;
      if (!term) return true;
      return (
        roomNumberOfTask(task).toLowerCase().includes(term) ||
        housekeepingTypeLabel[task.taskType]?.toLowerCase().includes(term) ||
        (staffNameOf(task) || '').toLowerCase().includes(term)
      );
    });
  }, [taskRows, boardPriority, boardSearch]);

  const loading = rooms.loading && roomRows.length === 0;

  return (
    <div className="pb-10">
      <PageHeader
        title="Rooms"
        description="The house at a glance — occupancy, readiness, and the housekeeping turn behind every key."
        meta={
          <>
            {activeBranch && <Badge tone="neutral">{activeBranch.name}</Badge>}
            <Badge tone={occupancyPct > 75 ? 'sage' : 'neutral'}>{occupancyPct}% committed</Badge>
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', rooms.refreshing && 'animate-spin')} />}
              onClick={() => void refreshAll()}
            >
              Refresh
            </Button>
            {canHousekeeping && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => openCreateTask()}
              >
                New task
              </Button>
            )}
            {canManage && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateRoom}>
                Add room
              </Button>
            )}
          </>
        }
      />

      {!canView && (
        <Notice tone="warning">
          You do not have permission to view the room inventory. Ask an owner or manager for rooms.view.
        </Notice>
      )}

      <section className="sheet mb-4 overflow-hidden">
        <div className="grid grid-cols-2 divide-line sm:grid-cols-5 sm:divide-x">
          <div className="px-4 py-4 sm:px-5">
            <Kpi
              label="Keys"
              value={roomRows.length}
              sub={`${floors.length} floor${floors.length === 1 ? '' : 's'} in this branch`}
            />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Available" value={counts.available} tone="sage" sub="Clean & ready to sell" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi
              label="In house"
              value={counts.occupied}
              tone="saffron"
              sub={`${occupancyPct}% of inventory`}
            />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Turnaround" value={counts.dirty} tone="oxblood" sub="Dirty or being cleaned" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Out of order" value={counts.outOfOrder} sub="Not sellable today" />
          </div>
        </div>
        <div className="flex h-1 w-full gap-px bg-line" aria-hidden>
          {[
            { count: counts.occupied, color: 'bg-saffron' },
            { count: counts.dirty, color: 'bg-oxblood' },
            { count: counts.available, color: 'bg-sage/60' },
            { count: counts.outOfOrder, color: 'bg-muted/40' },
          ].map((segment, index) =>
            segment.count > 0 ? (
              <span
                key={index}
                className={cn('h-full', segment.color)}
                style={{ width: `${(segment.count / Math.max(roomRows.length, 1)) * 100}%` }}
              />
            ) : null
          )}
        </div>
      </section>

      {canHousekeeping && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Segmented
            value={view}
            onChange={(next) => setView(next as View)}
            options={[
              { value: 'rooms', label: `Room board ${roomRows.length}` },
              {
                value: 'housekeeping',
                label: `Housekeeping ${
                  taskRows.filter((task) => task.status === 'pending' || task.status === 'in_progress').length
                }`,
              },
            ]}
          />
        </div>
      )}

      {view === 'rooms' && (
        <>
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
                    {roomRows.length}
                  </span>
                </button>
                {floors.map((floor) => {
                  const count = roomRows.filter((room) => (room.floor || 'Main Floor') === floor).length;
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
                    { value: 'all', label: `All ${roomRows.length}` },
                    { value: 'available', label: `Ready ${counts.available}` },
                    { value: 'occupied', label: `In house ${counts.occupied}` },
                    { value: 'dirty', label: `Turn ${counts.dirty}` },
                    { value: 'out_of_order', label: `OOO ${counts.outOfOrder}` },
                  ]}
                />
                <div className="relative sm:w-48">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Room, floor, type"
                    className="h-9 pl-9 pr-8 text-[12.5px]"
                    aria-label="Search rooms"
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
                <i className="h-1.5 w-1.5 rounded-full bg-sage" /> Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-1.5 w-1.5 rounded-full bg-saffron" /> Occupied
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-1.5 w-1.5 rounded-full bg-[#33546B]" /> Reserved
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-1.5 w-1.5 rounded-full bg-oxblood" /> Needs service
              </span>
              <span className="ml-auto inline-flex items-center gap-1.5">
                <DoorOpen className="h-3 w-3" /> Tap a key for the folio
              </span>
            </div>
          </section>

          {loading && (
            <div className="sheet paper-texture p-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="h-[136px] animate-pulse rounded-xl border border-line bg-bone/70" />
                ))}
              </div>
            </div>
          )}

          {!loading && rooms.error && roomRows.length === 0 && (
            <ErrorState message={rooms.error} onRetry={() => void rooms.refresh()} />
          )}

          {!loading && !rooms.error && roomRows.length === 0 && (
            <div className="sheet paper-texture">
              <EmptyState
                title="No rooms on the board"
                description="Add the first key and assign it a room type. The front desk, folio, and housekeeping all build from here."
                icon={<BedDouble className="h-5 w-5" />}
                action={
                  canManage ? (
                    <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateRoom}>
                      Add the first room
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}

          {roomRows.length > 0 && grouped.length === 0 && (
            <div className="sheet">
              <EmptyState
                compact
                icon={<Search className="h-5 w-5" />}
                title="No rooms match"
                description="Try another floor, condition, or room number."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setFloorFilter('all');
                      setStatusFilter('all');
                      setSearch('');
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            </div>
          )}

          {grouped.length > 0 && (
            <section className="sheet paper-texture overflow-hidden">
              <div className="space-y-6 p-3.5 sm:p-5">
                {grouped.map(([floor, rows]) => {
                  const busy = rows.filter((room) => room.status === 'occupied').length;
                  const dirty = rows.filter((room) => room.status === 'dirty' || room.status === 'cleaning').length;
                  const ready = rows.filter((room) => room.status === 'available').length;
                  return (
                    <div key={floor}>
                      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h2 className="font-display text-[19px] leading-none text-ink">{floor}</h2>
                        <span className="text-[11px] text-muted">
                          {rows.length} key{rows.length === 1 ? '' : 's'} · {busy} in house · {ready} ready
                          {dirty > 0 ? ` · ${dirty} turn` : ''}
                        </span>
                        <span className="ml-auto hidden font-mono text-[10px] text-muted sm:inline">
                          {Math.round((busy / Math.max(rows.length, 1)) * 100)}% occupied
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                        {rows.map((room) => {
                          const visual = roomVisual(room.status);
                          const reservation = reservationByRoom.get(room.id);
                          const task = activeTaskByRoom.get(room.id);
                          const type = typeById.get(room.roomTypeId);
                          return (
                            <button
                              key={room.id}
                              onClick={() => setSelectedId(room.id)}
                              className={cn(
                                'group relative flex min-h-[138px] flex-col overflow-hidden rounded-xl border p-3 text-left shadow-[0_1px_0_rgba(22,33,28,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-lift',
                                visual.tile,
                                !room.isActive && 'opacity-60'
                              )}
                              aria-label={`Room ${room.roomNumber}, ${visual.label}${reservation ? `, ${guestNameOf(reservation)}` : ''}`}
                            >
                              <span className={cn('absolute inset-x-0 top-0 h-[2px]', visual.stripe)} aria-hidden />
                              <span className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">
                                  {room.floor}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[9.5px] font-medium">
                                  <i
                                    className={cn(
                                      'h-1.5 w-1.5 rounded-full',
                                      visual.dot,
                                      room.status === 'occupied' && 'animate-pulse-dot'
                                    )}
                                  />
                                  <span className={visual.text}>{visual.short}</span>
                                </span>
                              </span>

                              <span className="mt-2 flex items-end justify-between gap-2">
                                <span className="font-display text-[33px] leading-none tracking-[-0.04em] text-ink">
                                  {room.roomNumber}
                                </span>
                                <span className="pb-0.5 font-mono text-[9.5px] uppercase tracking-wide text-muted">
                                  {type?.code || room.roomType?.code || '—'}
                                </span>
                              </span>

                              <span className="mt-0.5 block truncate text-[10px] text-muted">
                                {type?.name || room.roomType?.name || 'Unassigned type'}
                              </span>

                              <span className="mt-auto block space-y-1 pt-2">
                                {reservation ? (
                                  <>
                                    <span className="block truncate text-[11px] font-medium leading-snug text-ink">
                                      {guestNameOf(reservation)}
                                    </span>
                                    <span className="flex items-center justify-between gap-1 font-mono text-[9.5px] text-muted">
                                      <span>{reservation.reservationNumber}</span>
                                      <span>{stayLabel(reservation.checkInDate, reservation.checkOutDate)}</span>
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="block text-[10.5px] text-muted">{visual.hint}</span>
                                    <span className="block font-mono text-[10px] text-muted/80">
                                      {task
                                        ? `${housekeepingTypeLabel[task.taskType] || 'Task'} · ${titleCase(task.status)}`
                                        : formatMoney(type?.basePriceInPaise || room.roomType?.basePriceInPaise || 0)}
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
            </section>
          )}
        </>
      )}

      {view === 'housekeeping' && canHousekeeping && (
        <>
          <section className="sheet mb-4">
            <div className="flex flex-col gap-3 px-3 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Segmented
                  size="sm"
                  value={boardPriority}
                  onChange={setBoardPriority}
                  options={[
                    { value: 'all', label: 'All priorities' },
                    { value: 'urgent', label: 'Urgent' },
                    { value: 'high', label: 'High' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'low', label: 'Low' },
                  ]}
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="relative sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    value={boardSearch}
                    onChange={(e) => setBoardSearch(e.target.value)}
                    placeholder="Find a room or task"
                    className="h-9 pl-9 pr-8 text-[12.5px]"
                    aria-label="Search housekeeping tasks"
                  />
                  {boardSearch && (
                    <button
                      onClick={() => setBoardSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                      aria-label="Clear search"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openCreateTask()}>
                  New task
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-3.5 py-2 text-[10.5px] text-muted">
              <span>
                {boardTasks.filter((task) => task.status === 'pending').length} queued ·{' '}
                {boardTasks.filter((task) => task.status === 'in_progress').length} in progress ·{' '}
                {boardTasks.filter((task) => task.status === 'completed').length} awaiting verification
              </span>
              <span className="ml-auto inline-flex items-center gap-1.5">
                <ClipboardCheck className="h-3 w-3" /> Verified tasks hand the room back to sale
              </span>
            </div>
          </section>

          {tasks.loading && taskRows.length === 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-[280px] animate-pulse rounded-xl border border-line bg-bone/70" />
              ))}
            </div>
          )}

          {!tasks.loading && tasks.error && taskRows.length === 0 && (
            <ErrorState message={tasks.error} onRetry={() => void tasks.refresh()} />
          )}

          {!tasks.loading && !tasks.error && taskRows.length === 0 && (
            <div className="sheet paper-texture">
              <EmptyState
                title="Housekeeping is clear"
                description="Every room is accounted for. Add a task when a room needs a turn, a linen change, or maintenance."
                icon={<Sparkles className="h-5 w-5" />}
                action={
                  <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openCreateTask()}>
                    Queue a task
                  </Button>
                }
              />
            </div>
          )}

          {taskRows.length > 0 && (
            <div className="scroll-thin grid grid-cols-1 items-start gap-3 overflow-x-auto md:grid-cols-2 xl:grid-cols-4">
              {housekeepingColumns.map((column) => {
                const columnTasks = boardTasks.filter((task) => task.status === column.status);
                return (
                  <section key={column.status} className="min-w-[240px] rounded-xl border border-line bg-bone/40">
                    <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'h-2 w-2 rounded-full',
                            column.status === 'pending'
                              ? 'bg-saffron'
                              : column.status === 'in_progress'
                                ? 'bg-saffron'
                                : column.status === 'completed'
                                  ? 'bg-sage'
                                  : 'bg-muted'
                          )}
                        />
                        <h3 className="text-[12.5px] font-medium text-ink">{column.label}</h3>
                      </div>
                      <span className="rounded-full border border-line bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted">
                        {columnTasks.length}
                      </span>
                    </div>
                    <div className="space-y-2 p-2.5">
                      {columnTasks.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[11px] text-muted">
                          Nothing here
                        </div>
                      ) : (
                        columnTasks.map((task) => {
                          const next = nextTaskStatus(task.status);
                          const done = task.checklist.filter((item) => item.completed).length;
                          const percent = task.checklist.length
                            ? Math.round((done / task.checklist.length) * 100)
                            : 0;
                          return (
                            <article
                              key={task.id}
                              className="group rounded-lg border border-line bg-card p-3 shadow-[0_1px_0_rgba(22,33,28,0.03)] transition-colors hover:border-line-strong"
                            >
                              <button
                                onClick={() => openTask(task)}
                                className="block w-full text-left"
                                aria-label={`Open task for room ${roomNumberOfTask(task)}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-display text-[20px] leading-none tracking-[-0.02em] text-ink">
                                      {roomNumberOfTask(task)}
                                    </div>
                                    <div className="mt-1 text-[10.5px] text-muted">
                                      {housekeepingTypeLabel[task.taskType] || titleCase(task.taskType)}
                                    </div>
                                  </div>
                                  <Badge tone={priorityTone[task.priority] || 'neutral'}>
                                    {housekeepingPriorityLabel[task.priority] || titleCase(task.priority)}
                                  </Badge>
                                </div>

                                <div className="mt-2.5 flex items-center gap-2 text-[10.5px] text-muted">
                                  <UserRound className="h-3 w-3" />
                                  <span className="truncate">{staffNameOf(task) || 'Unassigned'}</span>
                                  <span className="ml-auto font-mono text-[9.5px]">
                                    {formatRelative(task.createdAt)}
                                  </span>
                                </div>

                                {task.checklist.length > 0 && (
                                  <div className="mt-2.5">
                                    <div className="flex items-center justify-between text-[9.5px] text-muted">
                                      <span>
                                        {done}/{task.checklist.length} checks
                                      </span>
                                      <span className="font-mono">{percent}%</span>
                                    </div>
                                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-bone">
                                      <span
                                        className={cn('block h-full rounded-full', percent === 100 ? 'bg-sage' : 'bg-saffron')}
                                        style={{ width: `${percent}%` }}
                                      />
                                    </div>
                                  </div>
                                )}
                              </button>

                              {next && (
                                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/70 pt-2">
                                  <button
                                    onClick={() => openTask(task)}
                                    className="inline-flex items-center gap-1 text-[10.5px] text-muted transition-colors hover:text-ink"
                                  >
                                    Details <ChevronRight className="h-3 w-3" />
                                  </button>
                                  <Button
                                    size="sm"
                                    variant={next.value === 'verified' ? 'primary' : 'secondary'}
                                    className="h-7 px-2 text-[11px]"
                                    loading={taskBusy === next.value}
                                    onClick={() => void transitionTask(task, next.value, next.label)}
                                  >
                                    {next.label}
                                  </Button>
                                </div>
                              )}
                            </article>
                          );
                        })
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Room drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `Room ${selected.roomNumber}` : 'Room'}
        description={
          selected
            ? `${selected.floor} · ${typeById.get(selected.roomTypeId)?.name || selected.roomType?.name || 'Room'} · ${
                selected.isActive ? 'In inventory' : 'Out of inventory'
              }`
            : undefined
        }
        width="max-w-lg"
        footer={
          selected ? (
            <>
              {canHousekeeping && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() => openCreateTask(selected.id)}
                >
                  Queue task
                </Button>
              )}
              {canManage && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEditRoom(selected)}
                >
                  Edit room
                </Button>
              )}
              {selectedReservation && (
                <Link
                  href="/reservations"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink"
                >
                  Reservation <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <StatusBadge status={selected.status} />
              <span className="font-mono text-[10.5px] text-muted">
                {selected.keyCardCode ? `Key ${selected.keyCardCode}` : 'No key code'}
              </span>
            </div>

            {selected.status === 'out_of_order' && (
              <Notice tone="warning">
                This room is out of order and excluded from availability. Release it to sale once maintenance is done.
              </Notice>
            )}

            {selectedReservation && (
              <div className="overflow-hidden rounded-xl border border-line bg-paper">
                <div className="flex items-start justify-between gap-3 border-b border-line px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <UserRound className="h-3.5 w-3.5 text-muted" />
                      <span className="truncate text-[13px] font-medium text-ink">
                        {guestNameOf(selectedReservation)}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-muted">
                      {selectedReservation.reservationNumber} · {guestPhoneOf(selectedReservation)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[10px] text-muted">In house</div>
                    <div className="font-display text-[16px] text-ink">
                      {stayLabel(selectedReservation.checkInDate, selectedReservation.checkOutDate)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 divide-x divide-line border-b border-line text-[11px]">
                  <div className="px-3.5 py-2.5">
                    <div className="label">Check-in</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-ink">
                      <CalendarDays className="h-3 w-3 text-muted" />
                      {formatDate(selectedReservation.checkInDate)}
                    </div>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <div className="label">Check-out</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-ink">
                      <CalendarDays className="h-3 w-3 text-muted" />
                      {formatDate(selectedReservation.checkOutDate)}
                    </div>
                  </div>
                </div>
                {folio.loading && !currentFolio ? (
                  <div className="px-3.5 py-4 text-[11px] text-muted">Loading folio…</div>
                ) : currentFolio && currentFolio.hasActiveGuest ? (
                  <>
                    <div className="divide-y divide-line/70">
                      {currentFolio.items.map((item) => (
                        <div key={item.id} className="flex items-start gap-2 px-3.5 py-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11.5px] leading-snug text-ink">{item.description}</div>
                            <div className="font-mono text-[9.5px] text-muted">{formatDate(item.date)}</div>
                          </div>
                          <span className="font-mono text-[11px] text-ink-soft">
                            {formatMoney(item.amountInPaise, { showZeroDecimals: false })}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1 border-t border-dashed border-line px-3.5 py-2.5 font-mono text-[11px]">
                      <div className="flex justify-between text-muted">
                        <span>Charges</span>
                        <span>{formatMoney(currentFolio.totalChargesInPaise)}</span>
                      </div>
                      <div className="flex justify-between text-muted">
                        <span>Advance</span>
                        <span>-{formatMoney(currentFolio.advancePaidInPaise)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-[13px] font-medium text-ink">
                        <span className="font-sans">Balance due</span>
                        <span className={currentFolio.balanceDueInPaise > 0 ? 'text-oxblood' : 'text-[#3D5233]'}>
                          {formatMoney(currentFolio.balanceDueInPaise)}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="px-3.5 py-3 text-[11px] text-muted">
                    The folio is empty. Room service charges will appear here.
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Room type</div>
                <div className="mt-0.5 text-[12px] text-ink">
                  {typeById.get(selected.roomTypeId)?.name || selected.roomType?.name || '—'}
                </div>
              </div>
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Nightly rate</div>
                <div className="mono mt-0.5 text-[12px] text-ink">
                  {formatMoney(
                    typeById.get(selected.roomTypeId)?.basePriceInPaise ||
                      selected.roomType?.basePriceInPaise ||
                      0
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Floor</div>
                <div className="mt-0.5 text-[12px] text-ink">{selected.floor}</div>
              </div>
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Condition</div>
                <div className="mt-0.5 text-[12px] text-ink capitalize">{selected.status.replace(/_/g, ' ')}</div>
              </div>
            </div>

            {selectedTask && (
              <div className="rounded-lg border border-line bg-bone/60 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12px] font-medium text-ink">
                      {housekeepingTypeLabel[selectedTask.taskType] || titleCase(selectedTask.taskType)}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-muted">
                      {titleCase(selectedTask.status)} · {staffNameOf(selectedTask) || 'Unassigned'}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => openTask(selectedTask)}
                  >
                    Open task
                  </Button>
                </div>
              </div>
            )}

            {selected.notes && (
              <div>
                <div className="label mb-1">Room notes</div>
                <p className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink-soft">
                  {selected.notes}
                </p>
              </div>
            )}

            {canStatus && selected.status !== 'occupied' && (
              <div className="rounded-lg border border-line bg-paper p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-ink">Set room condition</span>
                  <span className="font-mono text-[9.5px] text-muted">Rooms · status update</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {floorRoomStatusOptions.map((option) => {
                    const active = selected.status === option.value;
                    const loading = busyStatus === option.value;
                    return (
                      <Button
                        key={option.value}
                        size="sm"
                        variant={active ? 'primary' : 'secondary'}
                        className="h-8 px-2.5 text-[11.5px]"
                        loading={loading}
                        disabled={active || Boolean(busyStatus)}
                        onClick={() => void changeStatus(selected, option.value)}
                      >
                        {option.label}
                      </Button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  Marking a room clean returns it to the sellable pool. Occupancy changes come from check-in and check-out.
                </p>
              </div>
            )}

            {selected.status === 'occupied' && (
              <p className="text-[11px] leading-relaxed text-muted">
                Occupied rooms are released when the guest checks out from Reservations. Check-out automatically moves this
                room to dirty for the housekeeping turn.
              </p>
            )}
          </div>
        )}
      </Drawer>

      {/* Room form */}
      <Modal
        open={roomFormOpen}
        onClose={() => setRoomFormOpen(false)}
        title={editRoom ? `Edit room ${editRoom.roomNumber}` : 'Add a room'}
        description={
          editRoom
            ? 'Changes to the room number or type affect new stays, not past folios.'
            : 'A key joins the floor board and becomes sellable once it is clean and available.'
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoomFormOpen(false)} disabled={savingRoom}>
              Cancel
            </Button>
            <Button onClick={() => void submitRoom()} loading={savingRoom}>
              {editRoom ? 'Save changes' : 'Add room'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {roomFormError && <Notice tone="danger">{roomFormError}</Notice>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Room number" required>
              <Input
                value={roomForm.roomNumber}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, roomNumber: e.target.value }))}
                placeholder="204"
                className="font-mono"
                autoFocus
              />
            </Field>
            <Field label="Floor" required>
              <Input
                value={roomForm.floor}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, floor: e.target.value }))}
                placeholder="2nd Floor"
                list="room-floor-options"
              />
              <datalist id="room-floor-options">
                {floors.map((floor) => (
                  <option key={floor} value={floor} />
                ))}
              </datalist>
            </Field>
            <Field label="Room type" required>
              <Select
                value={roomForm.roomTypeId}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, roomTypeId: e.target.value }))}
              >
                <option value="">Choose a type</option>
                {typeRows.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name} ({type.code})
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Condition" hint="New rooms usually start clean and available.">
              <Select
                value={roomForm.status}
                onChange={(e) => setRoomForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                {roomFormStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Key card code" hint="Optional physical key or RFID reference.">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  value={roomForm.keyCardCode}
                  onChange={(e) => setRoomForm((prev) => ({ ...prev, keyCardCode: e.target.value }))}
                  placeholder="K-204-A"
                  className="pl-8 font-mono"
                />
              </div>
            </Field>
          </div>

          <Field label="Room notes" hint="Visible to the front desk and housekeeping.">
            <Textarea
              value={roomForm.notes}
              onChange={(e) => setRoomForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Quiet side, low floor, extra pillows in the wardrobe."
              rows={3}
            />
          </Field>

          <Toggle
            checked={roomForm.isActive}
            onChange={(next) => setRoomForm((prev) => ({ ...prev, isActive: next }))}
            label="In inventory"
            description="Inactive rooms stay on file but are excluded from availability and the floor board."
          />
        </div>
      </Modal>

      {/* Task creation */}
      <Modal
        open={taskFormOpen}
        onClose={() => setTaskFormOpen(false)}
        title="Queue a housekeeping task"
        description="A task moves the room through cleaning, completion, and verification."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTaskFormOpen(false)} disabled={savingTask}>
              Cancel
            </Button>
            <Button onClick={() => void submitTask()} loading={savingTask}>
              Queue task
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {taskFormError && <Notice tone="danger">{taskFormError}</Notice>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Room" required>
              <Select
                value={taskForm.roomId}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, roomId: e.target.value }))}
              >
                <option value="">Choose a room</option>
                {roomRows.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.roomNumber} · {room.floor} {room.status === 'dirty' ? '· dirty' : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Task type">
              <Select
                value={taskForm.taskType}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, taskType: e.target.value }))}
              >
                {Object.entries(housekeepingTypeLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority">
              <Select
                value={taskForm.priority}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, priority: e.target.value }))}
              >
                {Object.entries(housekeepingPriorityLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Assign to" hint={canStaffView ? undefined : 'Staff list unavailable without staff.view'}>
              <Select
                value={taskForm.assignedTo}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, assignedTo: e.target.value }))}
                disabled={!canStaffView}
              >
                <option value="">Unassigned</option>
                {staffRows.map((member) => (
                  <option key={member.id} value={member.user?.id || member.id}>
                    {member.user?.name || member.user?.email || 'Staff member'}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Notes">
            <Textarea
              value={taskForm.notes}
              onChange={(e) => setTaskForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Guest requested a late turn; replace the bath mat."
              rows={2}
            />
          </Field>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] font-medium text-ink-soft">Checklist</span>
              <button
                type="button"
                onClick={() =>
                  setTaskForm((prev) => ({
                    ...prev,
                    checklist:
                      prev.checklist.length === standardChecklist.length ? [] : [...standardChecklist],
                  }))
                }
                className="text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                {taskForm.checklist.length === standardChecklist.length ? 'Clear all' : 'Use standard list'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-line bg-paper p-3 sm:grid-cols-2">
              {standardChecklist.map((item) => (
                <Checkbox
                  key={item}
                  checked={taskForm.checklist.includes(item)}
                  onChange={(checked) =>
                    setTaskForm((prev) => ({
                      ...prev,
                      checklist: checked
                        ? [...prev.checklist, item]
                        : prev.checklist.filter((entry) => entry !== item),
                    }))
                  }
                  label={item}
                />
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Task detail */}
      <Drawer
        open={Boolean(detailTask)}
        onClose={() => setTaskId(null)}
        title={detailTask ? `Room ${roomNumberOfTask(detailTask)} · ${housekeepingTypeLabel[detailTask.taskType] || titleCase(detailTask.taskType)}` : 'Task'}
        description={detailTask ? `${titleCase(detailTask.status)} · created ${formatRelative(detailTask.createdAt)}` : undefined}
        width="max-w-lg"
        footer={
          detailTask ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTaskId(null);
                  setSelectedId(roomIdOfTask(detailTask));
                }}
              >
                Room details
              </Button>
              {nextTaskStatus(detailTask.status) && (
                <Button
                  size="sm"
                  loading={Boolean(taskBusy)}
                  onClick={() => {
                    const next = nextTaskStatus(detailTask.status)!;
                    void transitionTask(detailTask, next.value, next.label);
                  }}
                >
                  {nextTaskStatus(detailTask.status)!.label}
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {detailTask && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detailTask.status} />
              <Badge tone={priorityTone[detailTask.priority] || 'neutral'}>
                {housekeepingPriorityLabel[detailTask.priority] || titleCase(detailTask.priority)}
              </Badge>
              <Badge tone="neutral">
                {housekeepingTypeLabel[detailTask.taskType] || titleCase(detailTask.taskType)}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Priority">
                <Select
                  value={taskPriorityDraft}
                  onChange={(e) => setTaskPriorityDraft(e.target.value)}
                  disabled={Boolean(taskBusy)}
                >
                  {Object.entries(housekeepingPriorityLabel).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Assigned to">
                <Select
                  value={taskAssigneeDraft}
                  onChange={(e) => setTaskAssigneeDraft(e.target.value)}
                  disabled={Boolean(taskBusy) || !canStaffView}
                >
                  <option value="">Unassigned</option>
                  {staffRows.map((member) => (
                    <option key={member.id} value={member.user?.id || member.id}>
                      {member.user?.name || member.user?.email || 'Staff member'}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="-mt-1 flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                loading={taskBusy === 'save'}
                onClick={() =>
                  void saveTask(
                    {
                      priority: taskPriorityDraft,
                      assignedTo: taskAssigneeDraft || null,
                    },
                    'Task assignment saved'
                  )
                }
              >
                Save assignment
              </Button>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-ink-soft">Checklist</span>
                <span className="font-mono text-[10px] text-muted">
                  {taskChecklist.filter((item) => item.completed).length}/{taskChecklist.length}
                </span>
              </div>
              <div className="space-y-2 rounded-lg border border-line bg-paper p-3">
                {taskChecklist.length === 0 && (
                  <p className="text-[11.5px] text-muted">No checklist items on this task.</p>
                )}
                {taskChecklist.map((item, index) => (
                  <Checkbox
                    key={`${item.item}-${index}`}
                    checked={item.completed}
                    label={item.item}
                    disabled={Boolean(taskBusy) || detailTask.status === 'verified'}
                    onChange={(checked) => {
                      const next = taskChecklist.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, completed: checked } : entry
                      );
                      setTaskChecklist(next);
                      void saveTask({ checklist: next }, checked ? 'Checklist item done' : 'Checklist item reopened');
                    }}
                  />
                ))}
              </div>
            </div>

            <Field label="Task notes">
              <Textarea
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Anything the next shift should know."
                rows={3}
              />
            </Field>
            <div className="-mt-1 flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                loading={taskBusy === 'save'}
                onClick={() => void saveTask({ notes: taskNotes }, 'Task notes saved')}
              >
                Save notes
              </Button>
            </div>

            <div className="rounded-lg border border-line bg-bone/60 px-3.5 py-3 text-[11px] text-muted">
              <div className="flex items-center justify-between gap-2">
                <span>Started</span>
                <span className="font-mono">{detailTask.startedAt ? formatTime(detailTask.startedAt) : '—'}</span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span>Completed</span>
                <span className="font-mono">{detailTask.completedAt ? formatTime(detailTask.completedAt) : '—'}</span>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
