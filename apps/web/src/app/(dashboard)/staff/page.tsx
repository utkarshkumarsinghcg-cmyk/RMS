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
import { UserPlus, Trash2, RefreshCw, Clock, MapPin, Edit2, Copy, Check } from 'lucide-react';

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

  // Add / Invite Modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<SystemRole>(SystemRoles.WAITER);
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const [onboardingMode, setOnboardingMode] = useState<'invite_link' | 'direct_password'>('invite_link');
  const [initialPassword, setInitialPassword] = useState('');
  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Edit Role / Branches Modal
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [editRole, setEditRole] = useState<SystemRole>(SystemRoles.WAITER);
  const [editBranchIds, setEditBranchIds] = useState<string[]>([]);
  const [editReason, setEditReason] = useState('Shift/branch assignment updated');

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
    if (selectedBranchIds.length === 0 && (activeBranch?.id || branches[0]?.id)) {
      setSelectedBranchIds([activeBranch?.id || branches[0].id]);
    }
  }, [activeBranch?.id, branches, selectedBranchIds.length]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBranches = selectedBranchIds.length > 0 ? selectedBranchIds : activeBranch?.id ? [activeBranch.id] : [];
    if (targetBranches.length === 0) {
      toast({ type: 'error', title: 'Branch Required', message: 'Select at least one assigned branch.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiFetch<{ inviteUrl?: string; status: string }>('/staff/invite', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          role,
          assignedBranchIds: targetBranches,
          ...(onboardingMode === 'direct_password' && initialPassword ? { initialPassword } : {}),
        }),
      });
      setIsInviteOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setInitialPassword('');
      if (created?.inviteUrl) {
        setLatestInviteUrl(created.inviteUrl);
      }
      await loadData();
      toast({
        type: 'success',
        title: onboardingMode === 'direct_password' ? 'Staff Account Created' : 'Staff Invite Generated',
        message:
          created?.inviteUrl
            ? 'Copy the onboarding link banner above to send to your team member.'
            : `${name} can now log in immediately with their assigned password.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Onboarding Failed', message: err?.message || 'Unable to add staff' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (row: StaffRow) => {
    setEditingStaff(row);
    setEditRole(row.role);
    setEditBranchIds((row.assignedBranches || []).map((b) => b.id));
    setEditReason('Updated role and outlet access');
  };

  const handleUpdateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setIsSubmitting(true);
    try {
      await apiFetch(`/staff/${editingStaff.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: editRole,
          assignedBranchIds: editBranchIds,
          reason: editReason.trim() || 'Manager role adjustment',
        }),
      });
      setEditingStaff(null);
      await loadData();
      toast({
        type: 'success',
        title: 'Staff Access Updated',
        message: `${editingStaff.user.name} role & branch permissions saved.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update Failed', message: err?.message || 'Unable to update staff role' });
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

  const copyInviteUrl = async () => {
    if (!latestInviteUrl) return;
    try {
      await navigator.clipboard.writeText(latestInviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const columns: Column<StaffRow>[] = [
    {
      key: 'user',
      header: 'Staff Member',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.user?.name || 'Unnamed'}</div>
          <div className="text-xs text-slate-500">
            {row.user?.email}
            {row.user?.phone ? ` · ${row.user.phone}` : ''}
          </div>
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
        <div className="inline-flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openEditModal(row)}
            title="Edit role & branches"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </Button>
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
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff &amp; Shift Attendance</h1>
          <p className="text-sm text-slate-500">
            Add waiters, chefs, cashiers &amp; managers, assign outlets, edit roles &amp; review shift punches.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => setIsInviteOpen(true)}>
            <UserPlus className="w-4 h-4 mr-1.5" />
            Add / Invite Staff
          </Button>
        </div>
      </div>

      {latestInviteUrl && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-900">
              Share this activation link with your new staff member:
            </div>
            <code className="text-xs text-emerald-800 break-all">{latestInviteUrl}</code>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button type="button" size="sm" variant="primary" onClick={copyInviteUrl}>
              {copiedInvite ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
              {copiedInvite ? 'Copied' : 'Copy Link'}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setLatestInviteUrl(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {error ? (
        <ErrorState title="Could not load staff" message={error} onRetry={loadData} />
      ) : (
        <Table
          columns={columns}
          data={staffList}
          isLoading={isLoading}
          emptyTitle="No staff members found"
          emptyDescription="Add waiters, chefs, cashiers or branch managers to get started."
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

      {/* Add / Invite Staff Modal */}
      <Modal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} title="Add or Invite Staff Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 text-xs font-bold">
            <button
              type="button"
              onClick={() => setOnboardingMode('invite_link')}
              className={`py-2 rounded-md transition-colors ${
                onboardingMode === 'invite_link' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Invite Link
            </button>
            <button
              type="button"
              onClick={() => setOnboardingMode('direct_password')}
              className={`py-2 rounded-md transition-colors ${
                onboardingMode === 'direct_password' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Set Direct Password
            </button>
          </div>

          <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Work Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>

          {onboardingMode === 'direct_password' && (
            <Input
              label="Initial Password (min 8 chars)"
              type="password"
              value={initialPassword}
              onChange={(e) => setInitialPassword(e.target.value)}
              minLength={8}
              required
              helperText="Staff member can log in immediately on Web or Waiter Mobile App."
            />
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as SystemRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value={SystemRoles.WAITER}>Waiter / Server</option>
              <option value={SystemRoles.CHEF}>Chef / Kitchen</option>
              <option value={SystemRoles.CASHIER}>Cashier / POS</option>
              <option value={SystemRoles.BRANCH_MANAGER}>Branch Manager</option>
              <option value={SystemRoles.RECEPTIONIST}>Receptionist</option>
              <option value={SystemRoles.HOUSEKEEPING}>Housekeeping</option>
              <option value={SystemRoles.INVENTORY_STAFF}>Inventory Staff</option>
              {scope?.role === SystemRoles.OWNER && <option value={SystemRoles.OWNER}>Co-Owner</option>}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Assigned Branches</label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2.5">
              {branches.map((b) => {
                const checked = selectedBranchIds.includes(b.id);
                return (
                  <label key={b.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setSelectedBranchIds((prev) =>
                          e.target.checked ? [...prev, b.id] : prev.filter((id) => id !== b.id)
                        );
                      }}
                    />
                    <span className="font-medium">
                      {b.name} ({b.code})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {onboardingMode === 'direct_password' ? 'Create Staff Account' : 'Generate Invite Link'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Role / Branches Modal */}
      <Modal
        isOpen={Boolean(editingStaff)}
        onClose={() => setEditingStaff(null)}
        title={`Edit Staff Access: ${editingStaff?.user?.name || ''}`}
      >
        <form onSubmit={handleUpdateRole} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as SystemRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={SystemRoles.WAITER}>Waiter / Server</option>
              <option value={SystemRoles.CHEF}>Chef / Kitchen</option>
              <option value={SystemRoles.CASHIER}>Cashier / POS</option>
              <option value={SystemRoles.BRANCH_MANAGER}>Branch Manager</option>
              <option value={SystemRoles.RECEPTIONIST}>Receptionist</option>
              <option value={SystemRoles.HOUSEKEEPING}>Housekeeping</option>
              <option value={SystemRoles.INVENTORY_STAFF}>Inventory Staff</option>
              {scope?.role === SystemRoles.OWNER && <option value={SystemRoles.OWNER}>Co-Owner</option>}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Assigned Branches</label>
            <div className="space-y-1.5 border border-slate-200 rounded-lg p-2.5">
              {branches.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editBranchIds.includes(b.id)}
                    onChange={(e) =>
                      setEditBranchIds((prev) =>
                        e.target.checked ? [...prev, b.id] : prev.filter((id) => id !== b.id)
                      )
                    }
                  />
                  <span>
                    {b.name} ({b.code})
                  </span>
                </label>
              ))}
            </div>
          </div>

          <Input
            label="Audit Reason"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            required
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setEditingStaff(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
