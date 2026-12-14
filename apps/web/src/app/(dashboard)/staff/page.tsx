'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Permissions, SystemRoles } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { formatDate, formatDateTime, formatRelative, formatTime, initials, roleLabel } from '@/lib/format';
import type { ApiAttendance, ApiBranch, ApiStaffMember } from '@/lib/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { ConfirmDialog, Drawer, Modal } from '@/components/ui/Modal';
import { Kpi, Notice } from '@/components/ui/Panel';
import { DataTable, EmptyState, ErrorState, type Column } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type StaffView = 'team' | 'attendance';
type StaffFilter = 'all' | 'active' | 'invited';

interface InviteForm {
  name: string;
  email: string;
  phone: string;
  role: string;
  branchIds: string[];
  initialPassword: string;
}

interface RoleForm {
  role: string;
  branchIds: string[];
  reason: string;
}

const roleOptions = [
  { value: SystemRoles.OWNER, label: 'Owner' },
  { value: SystemRoles.BRANCH_MANAGER, label: 'Branch manager' },
  { value: SystemRoles.CASHIER, label: 'Cashier' },
  { value: SystemRoles.WAITER, label: 'Waiter' },
  { value: SystemRoles.CHEF, label: 'Chef' },
  { value: SystemRoles.RECEPTIONIST, label: 'Receptionist' },
  { value: SystemRoles.HOUSEKEEPING, label: 'Housekeeping' },
  { value: SystemRoles.INVENTORY_STAFF, label: 'Inventory staff' },
];

function todayKey(value?: string) {
  if (!value) return '';
  return new Date(value).toDateString();
}

export default function StaffPage() {
  const { hasPermission, scope, activeBranch, user, branches: sessionBranches } = useAuth();
  const { success, error: toastError } = useToast();

  const canView = hasPermission(Permissions.STAFF_VIEW);
  const canInvite = hasPermission(Permissions.STAFF_INVITE);
  const canChangeRole = hasPermission(Permissions.STAFF_UPDATE_ROLE);
  const canRemove = hasPermission(Permissions.STAFF_REMOVE);
  const canAttendanceView = hasPermission(Permissions.STAFF_ATTENDANCE_VIEW);
  const canAttendance = hasPermission(Permissions.STAFF_ATTENDANCE_MANAGE);
  const branchId = activeBranch?.id;

  const staff = useAsync<ApiStaffMember[]>(() => api.get('/staff'), [branchId], {
    enabled: canView,
    pollMs: 30000,
  });
  const branches = useAsync<ApiBranch[]>(() => api.get('/branches'), [branchId], {
    enabled: canView,
  });
  const attendance = useAsync<ApiAttendance[]>(
    () => api.get(`/staff/attendance${buildQuery({ branchId: branchId || undefined })}`),
    [branchId],
    { enabled: canAttendanceView, pollMs: 30000 }
  );

  const [view, setView] = useState<StaffView>('team');
  const [statusFilter, setStatusFilter] = useState<StaffFilter>('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState<InviteForm>({
    name: '',
    email: '',
    phone: '',
    role: SystemRoles.WAITER,
    branchIds: [],
    initialPassword: '',
  });
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ email: string; inviteUrl?: string } | null>(null);

  const [roleOpen, setRoleOpen] = useState(false);
  const [roleForm, setRoleForm] = useState<RoleForm>({ role: '', branchIds: [], reason: '' });
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);

  const [suspendTarget, setSuspendTarget] = useState<ApiStaffMember | null>(null);
  const [suspending, setSuspending] = useState(false);

  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [selfieName, setSelfieName] = useState('');
  const [attendanceNotes, setAttendanceNotes] = useState('');
  const [attendanceBranchId, setAttendanceBranchId] = useState('');
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const rows = useMemo(() => staff.data || [], [staff.data]);
  const branchRows = useMemo(
    () => (branches.data?.length ? branches.data : sessionBranches),
    [branches.data, sessionBranches]
  );
  const attendanceRows = useMemo(() => attendance.data || [], [attendance.data]);
  const today = new Date().toDateString();
  const onDuty = attendanceRows.filter(
    (record) => record.status === 'ON_DUTY' && todayKey(record.punchInTime) === today
  );

  const counts = useMemo(
    () => ({
      active: rows.filter((member) => member.status === 'active').length,
      invited: rows.filter((member) => member.status === 'invited').length,
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((member) => {
      if (statusFilter !== 'all' && member.status !== statusFilter) return false;
      if (roleFilter !== 'all' && member.role !== roleFilter) return false;
      if (!term) return true;
      return (
        (member.user?.name || '').toLowerCase().includes(term) ||
        (member.user?.email || '').toLowerCase().includes(term) ||
        (member.user?.phone || '').toLowerCase().includes(term) ||
        roleLabel[member.role]?.toLowerCase().includes(term)
      );
    });
  }, [rows, statusFilter, roleFilter, search]);

  const selected = selectedId ? rows.find((member) => member.id === selectedId) || null : null;
  const isSelf = Boolean(selected && user && selected.user?.id === user.id);

  const availableRoles = roleOptions.filter(
    (role) => role.value !== SystemRoles.OWNER || scope?.role === SystemRoles.OWNER || scope?.role === 'platform_admin'
  );

  const refreshAll = async () => {
    await Promise.all([
      staff.refresh(true),
      canAttendanceView ? attendance.refresh(true) : Promise.resolve(),
    ]);
  };

  const openInvite = () => {
    setInviteForm({
      name: '',
      email: '',
      phone: '',
      role: SystemRoles.WAITER,
      branchIds: branchId ? [branchId] : branchRows[0] ? [branchRows[0].id] : [],
      initialPassword: '',
    });
    setInviteError(null);
    setInviteOpen(true);
  };

  const submitInvite = async () => {
    if (inviteForm.name.trim().length < 2) return setInviteError('Name is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteForm.email.trim())) {
      return setInviteError('Enter a valid email address.');
    }
    if (!inviteForm.branchIds.length) return setInviteError('Assign at least one branch.');
    if (inviteForm.initialPassword && inviteForm.initialPassword.length < 8) {
      return setInviteError('The initial password must be at least 8 characters.');
    }

    setInviting(true);
    setInviteError(null);
    try {
      const result = await api.post<{ inviteUrl?: string }>('/staff/invite', {
        name: inviteForm.name.trim(),
        email: inviteForm.email.trim(),
        phone: inviteForm.phone.trim() || undefined,
        role: inviteForm.role,
        assignedBranchIds: inviteForm.branchIds,
        initialPassword: inviteForm.initialPassword || undefined,
      });
      success('Invitation created', inviteForm.email.trim());
      setInviteOpen(false);
      if (result?.inviteUrl) {
        setInviteResult({ email: inviteForm.email.trim(), inviteUrl: result.inviteUrl });
      }
      await refreshAll();
    } catch (err) {
      setInviteError(errorMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const openRole = (member: ApiStaffMember) => {
    setRoleForm({
      role: member.role,
      branchIds: member.assignedBranches.map((branch) => branch.id),
      reason: '',
    });
    setRoleError(null);
    setRoleOpen(true);
  };

  const submitRole = async () => {
    if (!selected) return;
    if (roleForm.reason.trim().length < 3) return setRoleError('Add a short audit reason (3+ characters).');
    if (!roleForm.branchIds.length) return setRoleError('Assign at least one branch.');
    setRoleBusy(true);
    setRoleError(null);
    try {
      await api.patch(`/staff/${selected.id}/role`, {
        role: roleForm.role,
        assignedBranchIds: roleForm.branchIds,
        reason: roleForm.reason.trim(),
      });
      success('Role updated', selected.user?.name || selected.user?.email || 'Staff member');
      setRoleOpen(false);
      await refreshAll();
    } catch (err) {
      setRoleError(errorMessage(err));
    } finally {
      setRoleBusy(false);
    }
  };

  const confirmSuspend = async () => {
    if (!suspendTarget) return;
    setSuspending(true);
    try {
      await api.delete(`/staff/${suspendTarget.id}`);
      success('Staff member suspended', suspendTarget.user?.name || suspendTarget.user?.email || '');
      setSuspendTarget(null);
      setSelectedId(null);
      await refreshAll();
    } catch (err) {
      toastError('Could not suspend this staff member', errorMessage(err));
    } finally {
      setSuspending(false);
    }
  };

  const openAttendance = () => {
    const currentBranch = branchId || branchRows[0]?.id || '';
    setAttendanceBranchId(currentBranch);
    setSelfie(null);
    setSelfieName('');
    setAttendanceNotes('');
    setAttendanceError(null);
    setAttendanceOpen(true);
  };

  const handleSelfie = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAttendanceError('Choose an image file for the selfie.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setAttendanceError('The selfie must be smaller than 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSelfie(typeof reader.result === 'string' ? reader.result : null);
      setSelfieName(file.name);
      setAttendanceError(null);
    };
    reader.onerror = () => setAttendanceError('The selfie could not be read. Try another photo.');
    reader.readAsDataURL(file);
  };

  const submitAttendance = async () => {
    if (!selfie) return setAttendanceError('Take or upload a selfie before checking in.');
    setCheckingIn(true);
    setAttendanceError(null);
    try {
      await api.post('/staff/attendance/check-in', {
        branchId: attendanceBranchId || undefined,
        photoUrl: selfie,
        notes: attendanceNotes.trim() || undefined,
      });
      success('Checked in', `On duty at ${formatTime(new Date().toISOString())}`);
      setAttendanceOpen(false);
      await attendance.refresh(true);
    } catch (err) {
      setAttendanceError(errorMessage(err));
    } finally {
      setCheckingIn(false);
    }
  };

  const columns: Column<ApiStaffMember>[] = [
    {
      key: 'member',
      header: 'Team member',
      render: (member) => (
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-bone font-mono text-[10.5px] text-ink-soft">
            {initials(member.user?.name || member.user?.email)}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-medium text-ink">
                {member.user?.name || member.user?.email || 'Staff member'}
              </span>
              {member.user?.id === user?.id && <Badge tone="neutral">You</Badge>}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10.5px] text-muted">
              <span>{member.user?.email}</span>
              {member.user?.phone && <span>· {member.user.phone}</span>}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (member) => (
        <div className="min-w-[120px]">
          <div className="text-[12px] text-ink">{roleLabel[member.role] || member.role}</div>
          <div className="mt-0.5 text-[10px] text-muted">
            {member.assignedBranches.length} branch{member.assignedBranches.length === 1 ? '' : 'es'}
          </div>
        </div>
      ),
    },
    {
      key: 'branches',
      header: 'Branches',
      render: (member) => (
        <div className="flex min-w-[120px] flex-wrap gap-1">
          {member.assignedBranches.slice(0, 3).map((branch) => (
            <span
              key={branch.id}
              className="rounded-full border border-line bg-bone/70 px-2 py-0.5 font-mono text-[9.5px] text-ink-soft"
            >
              {branch.code || branch.name}
            </span>
          ))}
          {member.assignedBranches.length > 3 && (
            <span className="text-[10px] text-muted">+{member.assignedBranches.length - 3}</span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (member) => (
        <div>
          <StatusBadge status={member.status} />
          <div className="mt-1 text-[10px] text-muted">
            {member.createdAt ? formatRelative(member.createdAt) : ''}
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

  const loading = staff.loading && rows.length === 0;

  return (
    <div className="pb-10">
      <PageHeader
        title="Staff"
        description="The people behind the pass — roles, branch access, and who is on duty right now."
        meta={
          <>
            {activeBranch && <Badge tone="neutral">{activeBranch.name}</Badge>}
            <Badge tone="sage" dot>
              {onDuty.length} on duty
            </Badge>
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', staff.refreshing && 'animate-spin')} />}
              onClick={() => void refreshAll()}
            >
              Refresh
            </Button>
            {canAttendance && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Camera className="h-3.5 w-3.5" />}
                onClick={openAttendance}
              >
                Check in
              </Button>
            )}
            {canInvite && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openInvite}>
                Invite staff
              </Button>
            )}
          </>
        }
      />

      {!canView && (
        <Notice tone="warning">
          You do not have permission to view staff. Ask an owner or manager for staff.view.
        </Notice>
      )}

      <section className="sheet mb-4 overflow-hidden">
        <div className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
          <div className="px-4 py-4 sm:px-5">
            <Kpi label="Team" value={rows.length} sub="Active & invited members" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Active" value={counts.active} tone="sage" sub="Can sign in today" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="Invited" value={counts.invited} tone="saffron" sub="Yet to accept" />
          </div>
          <div className="border-t border-line px-4 py-4 sm:border-t-0 sm:px-5">
            <Kpi label="On duty" value={onDuty.length} sub="Punched in today" />
          </div>
        </div>
      </section>

      {canAttendanceView && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Segmented
            value={view}
            onChange={(next) => setView(next as StaffView)}
            options={[
              { value: 'team', label: `Team ${rows.length}` },
              { value: 'attendance', label: `Attendance ${attendanceRows.length}` },
            ]}
          />
          {view === 'attendance' && (
            <span className="text-[11px] text-muted">Latest 100 punch-ins for this business</span>
          )}
        </div>
      )}

      {view === 'team' && (
        <>
          <section className="sheet mb-4">
            <div className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Segmented
                  size="sm"
                  value={statusFilter}
                  onChange={(next) => setStatusFilter(next as StaffFilter)}
                  options={[
                    { value: 'all', label: `All ${rows.length}` },
                    { value: 'active', label: `Active ${counts.active}` },
                    { value: 'invited', label: `Invited ${counts.invited}` },
                  ]}
                />
                <Select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-8 w-[150px] text-[11.5px]"
                  aria-label="Filter staff by role"
                >
                  <option value="all">All roles</option>
                  {roleOptions.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="relative sm:w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, email, phone"
                  className="h-9 pl-9 pr-8 text-[12.5px]"
                  aria-label="Search staff"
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
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-bone/80" />
                ))}
              </div>
            </div>
          )}

          {!loading && staff.error && rows.length === 0 && (
            <ErrorState message={staff.error} onRetry={() => void staff.refresh()} />
          )}

          {!loading && !staff.error && rows.length === 0 && (
            <div className="sheet paper-texture">
              <EmptyState
                title="No staff on the team yet"
                description="Invite the first manager, waiter, chef, or housekeeper. They receive a link to set a password and join the business."
                icon={<Users className="h-5 w-5" />}
                action={
                  canInvite ? (
                    <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openInvite}>
                      Invite the first person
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
                  title="No team members match"
                  description="Try a different role, status, or search term."
                  action={
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setStatusFilter('all');
                        setRoleFilter('all');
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
                  rowKey={(member) => member.id}
                  onRowClick={(member) => setSelectedId(member.id)}
                />
              )}
            </section>
          )}
        </>
      )}

      {view === 'attendance' && canAttendanceView && (
        <>
          <section className="sheet mb-4 px-3.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[18px] text-ink">Today on duty</h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {onDuty.length} punch-in{onDuty.length === 1 ? '' : 's'} · {attendanceRows.length} recent record
                  {attendanceRows.length === 1 ? '' : 's'}
                </p>
              </div>
              {canAttendance && (
                <Button size="sm" icon={<Camera className="h-3.5 w-3.5" />} onClick={openAttendance}>
                  Selfie check-in
                </Button>
              )}
            </div>
          </section>

          {attendance.loading && attendanceRows.length === 0 && (
            <div className="sheet p-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-lg bg-bone/80" />
                ))}
              </div>
            </div>
          )}

          {!attendance.loading && attendance.error && attendanceRows.length === 0 && (
            <ErrorState message={attendance.error} onRetry={() => void attendance.refresh()} />
          )}

          {!attendance.loading && !attendance.error && attendanceRows.length === 0 && (
            <div className="sheet paper-texture">
              <EmptyState
                title="No attendance yet"
                description="The first selfie check-in will appear here with the staff member, time, and branch."
                icon={<UserCheck className="h-5 w-5" />}
                action={
                  canAttendance ? (
                    <Button size="sm" icon={<Camera className="h-3.5 w-3.5" />} onClick={openAttendance}>
                      Check in now
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}

          {attendanceRows.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {attendanceRows.map((record) => (
                <article
                  key={record._id}
                  className="flex gap-3 rounded-xl border border-line bg-card p-3.5 shadow-[0_1px_0_rgba(22,33,28,0.03)]"
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-bone">
                    {record.photoUrl ? (
                      <div
                        className="absolute inset-0 bg-cover bg-center"
                        style={{ backgroundImage: `url(${record.photoUrl})` }}
                        role="img"
                        aria-label={`${record.staffName || 'Staff'} check-in photo`}
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-muted">
                        <UserRound className="h-6 w-6" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-medium text-ink">
                          {record.staffName || 'Staff member'}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-muted">
                          {roleLabel[record.staffRole || ''] || record.staffRole || '—'} · {record.branchName || 'Branch'}
                        </div>
                      </div>
                      <Badge tone={record.status === 'ON_DUTY' ? 'sage' : 'neutral'} dot>
                        {record.status === 'ON_DUTY' ? 'On duty' : record.status}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {formatTime(record.punchInTime)}
                      </span>
                      <span>{formatDate(record.punchInTime)}</span>
                    </div>
                    {record.location?.address && (
                      <div className="mt-1 flex items-center gap-1 truncate text-[10px] text-muted">
                        <MapPin className="h-3 w-3 shrink-0" /> {record.location.address}
                      </div>
                    )}
                    {record.notes && (
                      <div className="mt-1 line-clamp-2 text-[10px] italic text-muted">{record.notes}</div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* Staff drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.user?.name || selected?.user?.email || 'Staff member'}
        description={selected ? `${roleLabel[selected.role] || selected.role} · joined ${formatDateTime(selected.createdAt)}` : undefined}
        width="max-w-lg"
        footer={
          selected ? (
            <>
              {canRemove && !isSelf && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSuspendTarget(selected)}
                >
                  Suspend access
                </Button>
              )}
              {canChangeRole && !isSelf && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openRole(selected)}
                >
                  Change role
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-bone font-mono text-[13px] text-ink-soft">
                {initials(selected.user?.name || selected.user?.email)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[19px] leading-tight text-ink">
                    {selected.user?.name || 'Staff member'}
                  </h2>
                  <StatusBadge status={selected.status} />
                  {isSelf && <Badge tone="neutral">You</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {selected.user?.email}
                  </span>
                  {selected.user?.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {selected.user.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Role</div>
                <div className="mt-0.5 text-[12px] text-ink">{roleLabel[selected.role] || selected.role}</div>
              </div>
              <div className="rounded-lg border border-line bg-paper px-3 py-2.5">
                <div className="label">Membership</div>
                <div className="mt-0.5 text-[12px] text-ink capitalize">{selected.status}</div>
              </div>
            </div>

            <div>
              <div className="label mb-1.5">Branch access</div>
              <div className="flex flex-wrap gap-1.5">
                {selected.assignedBranches.length === 0 && (
                  <span className="text-[11.5px] text-muted">No branches assigned</span>
                )}
                {selected.assignedBranches.map((branch) => (
                  <span
                    key={branch.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bone/70 px-2.5 py-1 text-[11px] text-ink-soft"
                  >
                    <ShieldCheck className="h-3 w-3 text-muted" />
                    {branch.name}
                    <span className="font-mono text-[9px] text-muted">{branch.code}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-line bg-bone/60 px-3 py-2.5 text-[10.5px] leading-relaxed text-muted">
              Role changes revoke the member&apos;s current sessions so the new permissions take effect on their next sign-in.
              Suspending a member keeps history intact but blocks access.
            </div>
          </div>
        )}
      </Drawer>

      {/* Invite */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite a team member"
        description="Assign a role and branches. New users receive an invite link to set their password."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)} disabled={inviting}>
              Cancel
            </Button>
            <Button onClick={() => void submitInvite()} loading={inviting} icon={<UserCheck className="h-4 w-4" />}>
              Create invitation
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {inviteError && <Notice tone="danger">{inviteError}</Notice>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input
                value={inviteForm.name}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Rohan Mehta"
                autoFocus
              />
            </Field>
            <Field label="Email" required>
              <Input
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="rohan@restaurant.com"
              />
            </Field>
            <Field label="Phone">
              <Input
                value={inviteForm.phone}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="98765 43210"
                inputMode="tel"
              />
            </Field>
            <Field label="Role" required>
              <Select
                value={inviteForm.role}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, role: e.target.value }))}
              >
                {availableRoles.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Initial password"
              hint="Optional. Leave blank to send an invite link instead."
              className="sm:col-span-2"
            >
              <Input
                type="password"
                value={inviteForm.initialPassword}
                onChange={(e) => setInviteForm((prev) => ({ ...prev, initialPassword: e.target.value }))}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-soft">Branch access</span>
              <button
                type="button"
                onClick={() =>
                  setInviteForm((prev) => ({
                    ...prev,
                    branchIds:
                      prev.branchIds.length === branchRows.length ? [] : branchRows.map((branch) => branch.id),
                  }))
                }
                className="text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                {inviteForm.branchIds.length === branchRows.length ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-line bg-paper p-3 sm:grid-cols-2">
              {branchRows.map((branch) => (
                <Checkbox
                  key={branch.id}
                  checked={inviteForm.branchIds.includes(branch.id)}
                  onChange={(checked) =>
                    setInviteForm((prev) => ({
                      ...prev,
                      branchIds: checked
                        ? [...prev.branchIds, branch.id]
                        : prev.branchIds.filter((id) => id !== branch.id),
                    }))
                  }
                  label={
                    <span>
                      {branch.name} <span className="font-mono text-[10px] text-muted">{branch.code}</span>
                    </span>
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Invite link result */}
      <Modal
        open={Boolean(inviteResult)}
        onClose={() => setInviteResult(null)}
        title="Invitation created"
        description={inviteResult ? `Send this link to ${inviteResult.email}.` : undefined}
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => inviteResult?.inviteUrl && window.open(inviteResult.inviteUrl, '_blank')}
              disabled={!inviteResult?.inviteUrl}
            >
              Open link
            </Button>
            <Button
              icon={<Copy className="h-4 w-4" />}
              onClick={async () => {
                if (!inviteResult?.inviteUrl) return;
                try {
                  await navigator.clipboard.writeText(inviteResult.inviteUrl);
                  success('Link copied', inviteResult.email);
                } catch {
                  toastError('Could not copy', 'Select the link and copy it manually.');
                }
              }}
            >
              Copy invite link
            </Button>
          </>
        }
      >
        <div className="space-y-3 px-5 py-4">
          <Notice tone="success">
            The invite expires in 72 hours. If email delivery is not configured, share the link directly.
          </Notice>
          <div className="break-all rounded-lg border border-line bg-bone/70 px-3 py-2.5 font-mono text-[11px] text-ink-soft">
            {inviteResult?.inviteUrl || 'No invite URL returned for this account.'}
          </div>
        </div>
      </Modal>

      {/* Role change */}
      <Modal
        open={roleOpen}
        onClose={() => setRoleOpen(false)}
        title="Change role"
        description={selected ? `${selected.user?.name || selected.user?.email} · currently ${roleLabel[selected.role] || selected.role}` : undefined}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoleOpen(false)} disabled={roleBusy}>
              Cancel
            </Button>
            <Button onClick={() => void submitRole()} loading={roleBusy}>
              Save role
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {roleError && <Notice tone="danger">{roleError}</Notice>}
          <Field label="Role" required>
            <Select
              value={roleForm.role}
              onChange={(e) => setRoleForm((prev) => ({ ...prev, role: e.target.value }))}
            >
              {availableRoles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </Select>
          </Field>
          <div>
            <div className="label mb-1.5">Branch access</div>
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-line bg-paper p-3 sm:grid-cols-2">
              {branchRows.map((branch) => (
                <Checkbox
                  key={branch.id}
                  checked={roleForm.branchIds.includes(branch.id)}
                  onChange={(checked) =>
                    setRoleForm((prev) => ({
                      ...prev,
                      branchIds: checked
                        ? [...prev.branchIds, branch.id]
                        : prev.branchIds.filter((id) => id !== branch.id),
                    }))
                  }
                  label={branch.name}
                />
              ))}
            </div>
          </div>
          <Field label="Audit reason" required hint="Stored with the change in the audit log.">
            <Input
              value={roleForm.reason}
              onChange={(e) => setRoleForm((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder="Promoted to shift manager"
            />
          </Field>
          <Notice tone="neutral">
            Changing a role signs the member out of all sessions. They must sign in again with the new permissions.
          </Notice>
        </div>
      </Modal>

      {/* Attendance check-in */}
      <Modal
        open={attendanceOpen}
        onClose={() => setAttendanceOpen(false)}
        title="Selfie check-in"
        description="Punch in for your shift with a photo and optional note."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAttendanceOpen(false)} disabled={checkingIn}>
              Cancel
            </Button>
            <Button onClick={() => void submitAttendance()} loading={checkingIn} icon={<Check className="h-4 w-4" />}>
              Check in
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          {attendanceError && <Notice tone="danger">{attendanceError}</Notice>}
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line bg-paper px-4 py-5">
            <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-line bg-bone">
              {selfie ? (
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url(${selfie})` }}
                  role="img"
                  aria-label="Selfie preview"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-muted">
                  <Camera className="h-8 w-8" />
                </span>
              )}
            </div>
            <div className="text-center">
              <div className="text-[12px] font-medium text-ink">
                {selfie ? selfieName || 'Selfie ready' : 'No selfie yet'}
              </div>
              <div className="mt-0.5 text-[10.5px] text-muted">A clear face photo is required for attendance.</div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="user"
              className="sr-only"
              onChange={(e) => handleSelfie(e.target.files?.[0])}
            />
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" icon={<Camera className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>
                {selfie ? 'Retake photo' : 'Take selfie'}
              </Button>
              {selfie && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelfie(null);
                    setSelfieName('');
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
          </div>

          <Field label="Branch">
            <Select value={attendanceBranchId} onChange={(e) => setAttendanceBranchId(e.target.value)}>
              {branchRows.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notes" hint="Optional handover note for the shift.">
            <Textarea
              value={attendanceNotes}
              onChange={(e) => setAttendanceNotes(e.target.value)}
              placeholder="Opening the front desk; cash float counted."
              rows={2}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        onConfirm={() => void confirmSuspend()}
        title={`Suspend ${suspendTarget?.user?.name || 'this staff member'}?`}
        description="Their sessions are revoked immediately and they lose access to this business. Past orders, attendance, and audit history stay intact."
        confirmLabel="Suspend access"
        loading={suspending}
      />
    </div>
  );
}
