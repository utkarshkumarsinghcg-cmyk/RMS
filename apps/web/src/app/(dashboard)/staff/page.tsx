'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { SystemRoles, SystemRole } from '@rms/constants';
import { UserPlus, Trash2, RefreshCw, Clock, MapPin } from 'lucide-react';

interface StaffRow {
  id: string;
  user: {
    id: string;
    email: string;
    name: string;
    phone?: string;
  };
  role: SystemRole;
  assignedBranches: { id: string; name: string; code: string }[];
  status: string;
}

interface AttendanceRecord {
  _id?: string;
  id?: string;
  staffName: string;
  staffEmail: string;
  staffRole: string;
  branchName: string;
  location?: { address?: string };
  punchInTime: string;
  status: string;
}

export default function StaffPage() {
  const { branches, activeBranch, scope } = useAuth();
  const { toast } = useToast();

  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<SystemRole>(SystemRoles.WAITER);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [staffRes, attRes] = await Promise.all([
        apiFetch<StaffRow[]>('/staff'),
        apiFetch<AttendanceRecord[]>('/staff/attendance').catch(() => []),
      ]);
      setStaffList(Array.isArray(staffRes) ? staffRes : []);
      setAttendance(Array.isArray(attRes) ? attRes : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load staff roster');
    } finally {
      setIsLoading(false);
    }
  }, [activeBranch?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedBranchId && (activeBranch?.id || branches[0]?.id)) {
      setSelectedBranchId(activeBranch?.id || branches[0].id);
    }
  }, [activeBranch?.id, branches, selectedBranchId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBranch = selectedBranchId || activeBranch?.id;
    if (!targetBranch) {
      toast({ type: 'error', title: 'Branch Required', message: 'Select an assigned branch first.' });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch('/staff/invite', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          role,
          assignedBranchIds: [targetBranch],
        }),
      });
      setIsInviteOpen(false);
      setName('');
      setEmail('');
      await loadData();
      toast({
        type: 'success',
        title: 'Staff Invited',
        message: `${name} invited with secure token activation (no default password).`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Invite Failed', message: err?.message || 'Unable to invite staff' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSuspend = async (row: StaffRow) => {
    try {
      await apiFetch(`/staff/${row.id}`, { method: 'DELETE' });
      setStaffList((prev) => prev.filter((s) => s.id !== row.id));
      toast({
        type: 'success',
        title: 'Staff Suspended',
        message: `${row.user.name} access revoked immediately.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Action Failed', message: err?.message || 'Unable to suspend staff' });
    }
  };

  const columns: Column<StaffRow>[] = [
    {
      key: 'user',
      header: 'Staff Member',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.user?.name || 'Unnamed'}</div>
          <div className="text-xs text-slate-500">{row.user?.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-800 capitalize">
          {row.role.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'assignedBranches',
      header: 'Assigned Branches',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {(row.assignedBranches || []).map((b) => b.name).join(', ') || 'None'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
            row.status === 'active'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: 'id',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          disabled={row.user?.id === scope?.userId}
          onClick={() => handleSuspend(row)}
          className="text-rose-600 border-rose-200 hover:bg-rose-50"
        >
          <Trash2 className="w-3.5 h-3.5 mr-1" />
          Suspend
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff &amp; Shift Attendance</h1>
          <p className="text-sm text-slate-500">
            Invite team members, enforce RBAC hierarchy, revoke tokens on suspension &amp; review shift punches.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => setIsInviteOpen(true)}>
            <UserPlus className="w-4 h-4 mr-1.5" />
            Invite Staff
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorState title="Could not load staff" message={error} onRetry={loadData} />
      ) : (
        <Table
          columns={columns}
          data={staffList}
          isLoading={isLoading}
          emptyTitle="No staff members found"
          emptyDescription="Invite team members to grant branch access."
        />
      )}

      {/* Attendance Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Branch Attendance Logs</h2>
        {attendance.length === 0 ? (
          <p className="text-xs text-slate-500">No attendance punch-ins recorded in this branch yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {attendance.map((rec, idx) => (
              <div key={rec._id || rec.id || idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-900">{rec.staffName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                    {rec.status}
                  </span>
                </div>
                <div className="text-slate-500 capitalize">
                  {rec.staffRole.replace(/_/g, ' ')} · {rec.branchName}
                </div>
                <div className="flex items-center gap-1 text-slate-600">
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{new Date(rec.punchInTime).toLocaleString()}</span>
                </div>
                {rec.location?.address && (
                  <div className="flex items-start gap-1 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{rec.location.address}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Invite Modal */}
      <Modal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} title="Invite Staff Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Work Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as SystemRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value={SystemRoles.WAITER}>Waiter</option>
              <option value={SystemRoles.CASHIER}>Cashier</option>
              <option value={SystemRoles.CHEF}>Chef / Kitchen</option>
              <option value={SystemRoles.BRANCH_MANAGER}>Branch Manager</option>
              <option value={SystemRoles.RECEPTIONIST}>Receptionist</option>
              <option value={SystemRoles.HOUSEKEEPING}>Housekeeping</option>
              <option value={SystemRoles.INVENTORY_STAFF}>Inventory Staff</option>
              {scope?.role === SystemRoles.OWNER && <option value={SystemRoles.OWNER}>Owner</option>}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Assigned Branch</label>
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Send Invite
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
