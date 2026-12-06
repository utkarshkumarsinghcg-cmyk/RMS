'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, Column } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import {
  Users,
  Plus,
  Search,
  CheckCircle2,
  CalendarCheck,
  ShieldCheck,
  Crown,
  Phone,
  Mail,
  MapPin,
  FileText,
  Bed,
  ArrowRight,
  Filter,
} from 'lucide-react';
import { GuestIdProofType } from '@rms/constants';

interface GuestRow {
  id: string;
  name: string;
  phone: string;
  email?: string;
  idProofType?: GuestIdProofType;
  idProofNumber?: string;
  address?: string;
  nationality: string;
  vipStatus: boolean;
  totalStays: number;
  lastStayDate?: string;
  notes?: string;
}

const initialGuests: GuestRow[] = [
  {
    id: 'g-1',
    name: 'Aarav Sharma',
    phone: '9876543210',
    email: 'aarav.sharma@example.com',
    idProofType: GuestIdProofType.AADHAAR,
    idProofNumber: 'XXXX-XXXX-9012',
    address: 'Bandra West, Mumbai, MH',
    nationality: 'Indian',
    vipStatus: true,
    totalStays: 5,
    lastStayDate: '2026-11-27',
    notes: 'Prefers high-floor quiet rooms with city view.',
  },
  {
    id: 'g-2',
    name: 'Pooja Verma',
    phone: '9811223344',
    email: 'pooja.verma@example.com',
    idProofType: GuestIdProofType.DRIVING_LICENSE,
    idProofNumber: 'DL-042011005544',
    address: 'Indiranagar, Bengaluru, KA',
    nationality: 'Indian',
    vipStatus: false,
    totalStays: 2,
    lastStayDate: '2026-11-28',
    notes: 'Late arrival requests.',
  },
  {
    id: 'g-3',
    name: 'Vikram Malhotra',
    phone: '9765432109',
    email: 'vikram.m@techcorp.in',
    idProofType: GuestIdProofType.PASSPORT,
    idProofNumber: 'Z1234567',
    address: 'DLF Phase 5, Gurugram, HR',
    nationality: 'Indian',
    vipStatus: true,
    totalStays: 8,
    lastStayDate: '2026-11-26',
    notes: 'Corporate client. Requires GST billing invoice on checkout.',
  },
  {
    id: 'g-4',
    name: 'Ananya Iyer',
    phone: '9988776655',
    email: 'ananya.iyer@example.com',
    idProofType: GuestIdProofType.AADHAAR,
    idProofNumber: 'XXXX-XXXX-4411',
    address: 'Alwarpet, Chennai, TN',
    nationality: 'Indian',
    vipStatus: false,
    totalStays: 1,
    lastStayDate: '2026-12-01',
    notes: 'Family vacation with two children.',
  },
];

export default function GuestsPage() {
  const [guests, setGuests] = useState<GuestRow[]>(initialGuests);
  const [searchQuery, setSearchQuery] = useState('');
  const [vipFilter, setVipFilter] = useState<'all' | 'vip' | 'regular'>('all');
  const { toast } = useToast();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [idProofType, setIdProofType] = useState<GuestIdProofType>(GuestIdProofType.AADHAAR);
  const [idProofNumber, setIdProofNumber] = useState('');
  const [address, setAddress] = useState('');
  const [nationality, setNationality] = useState('Indian');
  const [vipStatus, setVipStatus] = useState(false);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Statistics
  const stats = useMemo(() => {
    const total = guests.length;
    const vipCount = guests.filter((g) => g.vipStatus).length;
    const verifiedKYC = guests.filter((g) => Boolean(g.idProofNumber)).length;
    const totalStays = guests.reduce((acc, g) => acc + g.totalStays, 0);
    return { total, vipCount, verifiedKYC, totalStays };
  }, [guests]);

  // Filtered Guests
  const filteredGuests = useMemo(() => {
    return guests.filter((g) => {
      const matchVip =
        vipFilter === 'all' ? true : vipFilter === 'vip' ? g.vipStatus : !g.vipStatus;
      const matchSearch =
        !searchQuery ||
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.phone.includes(searchQuery) ||
        (g.email && g.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (g.idProofNumber && g.idProofNumber.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchVip && matchSearch;
    });
  }, [guests, vipFilter, searchQuery]);

  const handleCreateGuest = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !phone.trim()) {
      toast({ type: 'error', title: 'Validation Error', message: 'Name and phone number are required' });
      return;
    }

    if (guests.some((g) => g.phone === phone.trim())) {
      toast({
        type: 'error',
        title: 'Duplicate Phone',
        message: `Guest with phone number "${phone.trim()}" is already registered`,
      });
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      const newGuest: GuestRow = {
        id: `g-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        idProofType,
        idProofNumber: idProofNumber.trim() || undefined,
        address: address.trim() || undefined,
        nationality: nationality.trim() || 'Indian',
        vipStatus,
        totalStays: 0,
        notes: notes.trim() || undefined,
      };

      setGuests((prev) => [newGuest, ...prev]);
      setIsSubmitting(false);
      setIsModalOpen(false);

      // Reset
      setName('');
      setPhone('');
      setEmail('');
      setIdProofNumber('');
      setAddress('');
      setVipStatus(false);
      setNotes('');

      toast({
        type: 'success',
        title: 'Guest Profile Created',
        message: `${newGuest.name} registered with KYC document.`,
      });
    }, 300);
  };

  const columns: Column<GuestRow>[] = [
    {
      key: 'name',
      header: 'Guest Name',
      render: (g) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold flex items-center justify-center text-xs">
            {g.name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
              {g.name}
              {g.vipStatus && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  <Crown className="w-3 h-3 text-amber-600" />
                  VIP
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">{g.nationality}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact Info',
      render: (g) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1.5 text-slate-800 font-medium">
            <Phone className="w-3 h-3 text-slate-400" />
            {g.phone}
          </div>
          {g.email && (
            <div className="flex items-center gap-1.5 text-slate-500">
              <Mail className="w-3 h-3 text-slate-400" />
              {g.email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'kyc',
      header: 'KYC Document',
      render: (g) => (
        <div>
          {g.idProofType ? (
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-slate-100 border border-slate-200 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-semibold text-slate-800 uppercase">{g.idProofType}:</span>
              <span className="font-mono text-slate-600">{g.idProofNumber || 'On File'}</span>
            </div>
          ) : (
            <span className="text-xs text-amber-600 font-medium">Pending Verification</span>
          )}
        </div>
      ),
    },
    {
      key: 'stays',
      header: 'Stay History',
      render: (g) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{g.totalStays} stay{g.totalStays !== 1 ? 's' : ''}</div>
          <div className="text-slate-400 text-[11px]">
            {g.lastStayDate ? `Last: ${g.lastStayDate}` : 'First visit'}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (g) => (
        <div className="flex items-center gap-2">
          <Link href="/reservations">
            <Button size="sm" variant="outline" className="text-xs h-7 px-2.5 gap-1 text-brand-700">
              <CalendarCheck className="w-3.5 h-3.5" />
              Book Stay
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Guest Directory & KYC</h1>
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
              Sample Preview Data
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Guest profiles, government ID proof documents, VIP tagging, and stay history
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/reservations">
            <Button variant="outline" className="gap-2">
              <CalendarCheck className="w-4 h-4" />
              Reservations Desk
            </Button>
          </Link>
          <Button className="gap-2" onClick={() => setIsModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Register Guest
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Total Guests</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm bg-amber-50/20">
          <div className="text-xs font-medium text-amber-700">VIP Members</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{stats.vipCount}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-sm bg-emerald-50/20">
          <div className="text-xs font-medium text-emerald-700">KYC Verified</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.verifiedKYC}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Total Stays Completed</div>
          <div className="text-2xl font-bold text-brand-600 mt-1">{stats.totalStays}</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 w-full md:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            onClick={() => setVipFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              vipFilter === 'all' ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Guests ({guests.length})
          </button>
          <button
            onClick={() => setVipFilter('vip')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              vipFilter === 'vip' ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            VIP Only ({stats.vipCount})
          </button>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search guest name, phone, Aadhaar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      </div>

      {/* Guest Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <Table data={filteredGuests} columns={columns} />
      </div>

      {/* Register Guest Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Register New Guest Profile">
        <form onSubmit={handleCreateGuest} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Full Name"
              placeholder="e.g. Ramesh Chandra"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Phone Number"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Email Address (Optional)"
              type="email"
              placeholder="ramesh@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Nationality"
              placeholder="Indian"
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ID Proof Document (KYC)
              </label>
              <select
                value={idProofType}
                onChange={(e) => setIdProofType(e.target.value as GuestIdProofType)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value={GuestIdProofType.AADHAAR}>Aadhaar Card</option>
                <option value={GuestIdProofType.PASSPORT}>Passport</option>
                <option value={GuestIdProofType.DRIVING_LICENSE}>Driving License</option>
                <option value={GuestIdProofType.VOTER_ID}>Voter ID</option>
                <option value={GuestIdProofType.OTHER}>Other Government ID</option>
              </select>
            </div>
            <Input
              label="Document Number"
              placeholder="e.g. 1234-5678-9012"
              value={idProofNumber}
              onChange={(e) => setIdProofNumber(e.target.value)}
            />
          </div>

          <Input
            label="Residential / Office Address"
            placeholder="e.g. Flat 402, Sunshine Heights, Mumbai"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />

          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/60">
            <input
              type="checkbox"
              id="vipToggle"
              checked={vipStatus}
              onChange={(e) => setVipStatus(e.target.checked)}
              className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
            />
            <label htmlFor="vipToggle" className="text-xs font-semibold text-amber-900 cursor-pointer">
              Mark as VIP Guest (Priority check-in, complimentary upgrades)
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Special Preferences / Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Feather pillow allergy, vegetarian only"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Registering...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
