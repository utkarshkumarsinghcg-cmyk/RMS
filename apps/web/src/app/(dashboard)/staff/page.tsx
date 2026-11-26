'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { UserPlus, Shield } from 'lucide-react';
import { SystemRoles } from '@rms/constants';

interface StaffRow {
  id: string;
  name: string;
  email: string;
  role: string;
  branch: string;
  status: string;
}

export default function StaffPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const columns: Column<StaffRow>[] = [
    { key: 'name', header: 'Staff Member', className: 'font-semibold text-slate-900' },
    { key: 'email', header: 'Email' },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-800 capitalize">
          {row.role}
        </span>
      ),
    },
    { key: 'branch', header: 'Assigned Branch' },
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
          <h1 className="text-2xl font-bold text-slate-900">Staff & Roles</h1>
          <p className="text-sm text-slate-500">Manage employee memberships, branch scoping, and granular permissions.</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <UserPlus className="w-4 h-4 mr-1.5" />
          Invite Staff Member
        </Button>
      </div>

      <Table
        columns={columns}
        data={[]}
        emptyTitle="No staff members invited"
        emptyDescription="Invite waiters, chefs, cashiers, and managers to grant scoped system access."
      />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Invite Staff Member"
        description="A registration link will be sent with branch-scoped permissions."
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setIsModalOpen(false)}>
              Send Invite
            </Button>
          </>
        }
      >
        <div className="space-y-4 py-2">
          <Input label="Full Name" placeholder="e.g. Alex Morgan" />
          <Input label="Email Address" type="email" placeholder="alex@business.com" />
        </div>
      </Modal>
    </div>
  );
}
