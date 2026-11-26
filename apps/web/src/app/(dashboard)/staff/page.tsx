'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { UserPlus, Shield, MapPin, Trash2 } from 'lucide-react';
import { SystemRoles } from '@rms/constants';

interface StaffRow {
  id: string;
  name: string;
  email: string;
  role: string;
  branch: string;
  status: string;
}

const initialStaff: StaffRow[] = [
  { id: '1', name: 'John Doe', email: 'owner@rms.dev', role: 'owner', branch: 'All Branches', status: 'active' },
  { id: '2', name: 'Marco Rossi', email: 'marco@rms.dev', role: 'chef', branch: 'Main Branch', status: 'active' },
  { id: '3', name: 'Sara Connor', email: 'sara@rms.dev', role: 'waiter', branch: 'Main Branch', status: 'active' },
  { id: '4', name: 'David Lee', email: 'david@rms.dev', role: 'cashier', branch: 'Main Branch', status: 'active' },
];

export default function StaffPage() {
  const [staffList, setStaffList] = useState<StaffRow[]>(initialStaff);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(SystemRoles.WAITER);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    setTimeout(() => {
      const newStaff: StaffRow = {
        id: String(Date.now()),
        name,
        email,
        role,
        branch: 'Main Branch',
        status: 'active',
      };

      setStaffList((prev) => [...prev, newStaff]);
      setIsModalOpen(false);
      setName('');
      setEmail('');
      setIsLoading(false);

      toast({
        type: 'success',
        title: 'Staff Invited',
        message: `${name} has been assigned the ${role} role.`,
      });
    }, 400);
  };

  const columns: Column<StaffRow>[] = [
    { key: 'name', header: 'Staff Member', className: 'font-semibold text-slate-900' },
    { key: 'email', header: 'Email' },
    {
      key: 'role',
      header: 'Role (Template)',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-800 capitalize">
          {row.role}
        </span>
      ),
    },
    { key: 'branch', header: 'Branch Scope' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
          {row.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff & Roles (RBAC)</h1>
          <p className="text-sm text-slate-500">Manage employee memberships, branch scoping, and role templates.</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <UserPlus className="w-4 h-4 mr-1.5" />
          Invite Staff Member
        </Button>
      </div>

      <Table columns={columns} data={staffList} />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Invite Staff Member"
        description="Creates a branch-scoped membership with granular role permissions."
      >
        <form onSubmit={handleInvite} className="space-y-4 py-2">
          <Input
            label="Full Name"
            placeholder="e.g. Alex Morgan"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Email Address"
            type="email"
            placeholder="alex@business.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">Role Template</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value={SystemRoles.BRANCH_MANAGER}>Branch Manager</option>
              <option value={SystemRoles.WAITER}>Waiter</option>
              <option value={SystemRoles.CHEF}>Chef</option>
              <option value={SystemRoles.CASHIER}>Cashier</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isLoading}>
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
