'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { UserPlus, Shield, MapPin, Trash2, Clock, Camera, CheckCircle2, Sparkles, Award } from 'lucide-react';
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
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Staff & Operations Management</h1>
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Live Shifts Active
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time biometric & GPS verified punch-in records, active station deployments, and role-based access.
          </p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <UserPlus className="w-4 h-4 mr-1.5" />
          Invite Staff Member
        </Button>
      </div>

      {/* ==================================================== */}
      {/* 3-COLUMN EMPLOYEE SHIFT ATTENDANCE CARDS GRID         */}
      {/* ==================================================== */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Active Shift Deployments & Verified Photo Check-Ins
            </h2>
            <span className="text-[10px] bg-emerald-50 text-emerald-700 font-extrabold px-2 py-0.5 rounded-full border border-emerald-200">
              ● 3 On Duty
            </span>
          </div>
          <span className="text-xs text-slate-400 font-medium">GPS Auto-Verified</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              id: 'emp-1',
              name: 'Sara Connor',
              role: 'Restaurant floor staff',
              email: 'waiter@rms.com',
              photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80',
              punchTime: 'Today · 06:15 PM',
              address: '42 Gourmet Way, Floor 1 (Downtown Bistro)',
              zone: 'Tables T-01 to T-08',
              status: 'ON DUTY',
            },
            {
              id: 'emp-2',
              name: 'Chef Marco Rossi',
              role: 'Head chef',
              email: 'chef@rms.com',
              photoUrl: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=800&auto=format&fit=crop&q=80',
              punchTime: 'Today · 03:30 PM',
              address: '42 Gourmet Way, Kitchen Annex',
              zone: 'Hot Line & KDS',
              status: 'ON DUTY',
            },
            {
              id: 'emp-3',
              name: 'Priya Patel',
              role: 'Front counter staff',
              email: 'cashier@rms.com',
              photoUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=800&auto=format&fit=crop&q=80',
              punchTime: 'Today · 04:00 PM',
              address: '42 Gourmet Way, Counter 1',
              zone: 'Front Counter & Takeaway',
              status: 'ON DUTY',
            },
          ].map((employee) => (
            <div
              key={employee.id}
              className="group bg-[#F8FAFC] rounded-[18px] border border-[#E2E8F0] p-4 shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between"
            >
              {/* Employee Profile Image (400-450px Height) */}
              <div className="relative w-full h-[410px] sm:h-[430px] rounded-[16px] overflow-hidden border border-slate-200/90 bg-slate-100 shadow-2xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={employee.photoUrl}
                  alt={employee.name}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                  loading="lazy"
                />

                {/* Status Badge Overlays */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                  <span className="px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[11px] font-extrabold text-slate-800 border border-white/60 shadow-xs">
                    {employee.name}
                  </span>

                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/95 backdrop-blur-md text-white font-black text-[10px] tracking-wider shadow-xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    {employee.status}
                  </span>
                </div>

                {/* Bottom Role Overlay Pill */}
                <div className="absolute bottom-3 left-3 pointer-events-none">
                  <span className="px-2.5 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold border border-white/20 shadow-xs capitalize">
                    {employee.role}
                  </span>
                </div>
              </div>

              {/* Employee Information Section */}
              <div className="bg-white rounded-[16px] p-3.5 mt-3.5 border border-[#E2E8F0] shadow-2xs space-y-2 text-xs">
                {/* Punch-In Row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold shrink-0">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Punch-In:</span>
                  </div>
                  <span className="font-extrabold text-slate-900 text-right truncate">
                    {employee.punchTime}
                  </span>
                </div>

                {/* Location Row */}
                <div className="flex items-start justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    <span>Location:</span>
                  </div>
                  <span className="font-semibold text-slate-800 text-right leading-tight min-w-0 flex-1 break-words">
                    {employee.address}
                  </span>
                </div>

                {/* Assigned Zone Row */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                  <span className="text-slate-500 font-semibold shrink-0">
                    Assigned Zone:
                  </span>
                  <span className="font-extrabold text-indigo-700 bg-indigo-50/80 px-2 py-0.5 rounded-md border border-indigo-100/80 text-right truncate">
                    {employee.zone}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Staff Directory Table */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-slate-900">Staff RBAC Directory</h2>
        <Table columns={columns} data={staffList} />
      </section>

      {/* Floating AI Assistant Button (Fixed Bottom-Right) */}
      <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <button
          type="button"
          className="group flex items-center gap-3 pl-3 pr-4 py-2.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-purple-600 text-white shadow-xl shadow-purple-950/25 hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-300 border border-white/20 select-none cursor-pointer"
          title="Open Manager AI Sidekick"
        >
          {/* AI Circular Icon */}
          <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-xs text-white border border-white/40 shadow-inner group-hover:rotate-12 transition-transform">
            AI
          </div>

          {/* AI Label & Subtitle */}
          <div className="text-left leading-tight">
            <span className="font-black text-xs tracking-tight block text-white drop-shadow-xs">
              Manager AI Sidekick
            </span>
            <span className="text-[10px] text-white/90 font-medium block">
              Restaurant & QSR Operations
            </span>
          </div>

          {/* Green Online Status Indicator */}
          <div className="relative flex items-center justify-center ml-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white shadow-xs" />
            <span className="absolute w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping opacity-75" />
          </div>
        </button>
      </div>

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
