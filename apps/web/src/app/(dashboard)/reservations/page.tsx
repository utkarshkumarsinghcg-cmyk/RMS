'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, Column } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import {
  CalendarCheck,
  Plus,
  Search,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  AlertTriangle,
  XCircle,
  LayoutGrid,
  List,
  Filter,
  CreditCard,
  Bed,
  DoorOpen,
  LogOut,
  Calendar,
  Building,
  UserCheck,
} from 'lucide-react';
import { ReservationStatus, ReservationSource, RoomStatus } from '@rms/constants';

interface ReservationRow {
  id: string;
  reservationNumber: string;
  guestName: string;
  guestPhone: string;
  roomTypeName: string;
  roomNumber?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  status: ReservationStatus;
  source: ReservationSource;
  totalNights: number;
  roomRateInPaise: number;
  totalAmountInPaise: number;
  advancePaidInPaise: number;
  balanceAmountInPaise: number;
  specialRequests?: string;
}

const initialReservations: ReservationRow[] = [
  {
    id: 'res-101',
    reservationNumber: 'RES-0001',
    guestName: 'Aarav Sharma',
    guestPhone: '9876543210',
    roomTypeName: 'Deluxe Suite',
    roomNumber: '101',
    checkInDate: '2026-11-27',
    checkOutDate: '2026-11-30',
    adults: 2,
    children: 1,
    status: ReservationStatus.CHECKED_IN,
    source: ReservationSource.WALK_IN,
    totalNights: 3,
    roomRateInPaise: 450000,
    totalAmountInPaise: 1350000,
    advancePaidInPaise: 500000,
    balanceAmountInPaise: 850000,
    specialRequests: 'Extra pillows requested. Early check-in granted.',
  },
  {
    id: 'res-102',
    reservationNumber: 'RES-0002',
    guestName: 'Pooja Verma',
    guestPhone: '9811223344',
    roomTypeName: 'Standard King',
    roomNumber: '102',
    checkInDate: '2026-11-28',
    checkOutDate: '2026-11-29',
    adults: 2,
    children: 0,
    status: ReservationStatus.CONFIRMED,
    source: ReservationSource.PHONE,
    totalNights: 1,
    roomRateInPaise: 250000,
    totalAmountInPaise: 250000,
    advancePaidInPaise: 250000,
    balanceAmountInPaise: 0,
    specialRequests: 'Late arrival around 8:00 PM.',
  },
  {
    id: 'res-103',
    reservationNumber: 'RES-0003',
    guestName: 'Vikram Malhotra',
    guestPhone: '9765432109',
    roomTypeName: 'Executive Suite',
    roomNumber: '202',
    checkInDate: '2026-11-26',
    checkOutDate: '2026-11-27',
    adults: 1,
    children: 0,
    status: ReservationStatus.CHECKED_OUT,
    source: ReservationSource.DIRECT_WEB,
    totalNights: 1,
    roomRateInPaise: 750000,
    totalAmountInPaise: 750000,
    advancePaidInPaise: 750000,
    balanceAmountInPaise: 0,
    specialRequests: 'Corporate billing required for GST.',
  },
  {
    id: 'res-104',
    reservationNumber: 'RES-0004',
    guestName: 'Ananya Iyer',
    guestPhone: '9988776655',
    roomTypeName: 'Presidential Penthouse',
    roomNumber: '301',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-05',
    adults: 3,
    children: 2,
    status: ReservationStatus.CONFIRMED,
    source: ReservationSource.OTA,
    totalNights: 4,
    roomRateInPaise: 1500000,
    totalAmountInPaise: 6000000,
    advancePaidInPaise: 2000000,
    balanceAmountInPaise: 4000000,
    specialRequests: 'Airport transfer needed at 3:00 PM.',
  },
  {
    id: 'res-105',
    reservationNumber: 'RES-0005',
    guestName: 'Rohan Mehra',
    guestPhone: '9123456780',
    roomTypeName: 'Standard King',
    checkInDate: '2026-11-25',
    checkOutDate: '2026-11-26',
    adults: 1,
    children: 0,
    status: ReservationStatus.CANCELLED,
    source: ReservationSource.PHONE,
    totalNights: 1,
    roomRateInPaise: 250000,
    totalAmountInPaise: 250000,
    advancePaidInPaise: 0,
    balanceAmountInPaise: 250000,
    specialRequests: 'Cancelled by guest due to flight rescheduling.',
  },
];

const STATUS_BADGES: Record<
  ReservationStatus,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  [ReservationStatus.CONFIRMED]: {
    label: 'Confirmed',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  [ReservationStatus.CHECKED_IN]: {
    label: 'In-House (Checked In)',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: <DoorOpen className="w-3.5 h-3.5" />,
  },
  [ReservationStatus.CHECKED_OUT]: {
    label: 'Checked Out',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: <LogOut className="w-3.5 h-3.5" />,
  },
  [ReservationStatus.UNCONFIRMED]: {
    label: 'Unconfirmed',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  [ReservationStatus.CANCELLED]: {
    label: 'Cancelled',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
  [ReservationStatus.NO_SHOW]: {
    label: 'No Show',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
};

export default function ReservationsPage() {
  const [reservations, setReservations] = useState<ReservationRow[]>(initialReservations);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const { toast } = useToast();

  // Booking Modal State
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [roomTypeName, setRoomTypeName] = useState('Deluxe Suite');
  const [roomRate, setRoomRate] = useState(4500);
  const [checkInDate, setCheckInDate] = useState('2026-11-28');
  const [checkOutDate, setCheckOutDate] = useState('2026-11-30');
  const [adults, setAdults] = useState('2');
  const [childrenCount, setChildrenCount] = useState('0');
  const [source, setSource] = useState<ReservationSource>(ReservationSource.WALK_IN);
  const [advanceRupees, setAdvanceRupees] = useState('2000');
  const [specialRequests, setSpecialRequests] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check-In / Check-Out Modal State
  const [selectedRes, setSelectedRes] = useState<ReservationRow | null>(null);
  const [actionType, setActionType] = useState<'check-in' | 'check-out' | null>(null);
  const [assignedRoomNumber, setAssignedRoomNumber] = useState('');
  const [actionNotes, setActionNotes] = useState('');

  // Calculations for booking modal
  const computedNights = useMemo(() => {
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return 1;
    return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  }, [checkInDate, checkOutDate]);

  const computedTotal = computedNights * roomRate;
  const computedAdvance = parseFloat(advanceRupees) || 0;
  const computedBalance = Math.max(0, computedTotal - computedAdvance);

  // Statistics
  const stats = useMemo(() => {
    const total = reservations.length;
    const confirmed = reservations.filter((r) => r.status === ReservationStatus.CONFIRMED).length;
    const inHouse = reservations.filter((r) => r.status === ReservationStatus.CHECKED_IN).length;
    const checkedOut = reservations.filter((r) => r.status === ReservationStatus.CHECKED_OUT).length;
    const totalAdvance = reservations.reduce((acc, r) => acc + r.advancePaidInPaise, 0);
    const totalBalance = reservations.reduce((acc, r) => acc + r.balanceAmountInPaise, 0);
    return { total, confirmed, inHouse, checkedOut, totalAdvance, totalBalance };
  }, [reservations]);

  // Filtered reservations
  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => {
      const matchStatus = selectedStatus === 'all' || r.status === selectedStatus;
      const matchSearch =
        !searchQuery ||
        r.reservationNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.guestPhone.includes(searchQuery) ||
        (r.roomNumber && r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchStatus && matchSearch;
    });
  }, [reservations, selectedStatus, searchQuery]);

  const handleOpenCheckIn = (res: ReservationRow) => {
    setSelectedRes(res);
    setActionType('check-in');
    setAssignedRoomNumber(res.roomNumber || '101');
    setActionNotes('');
  };

  const handleOpenCheckOut = (res: ReservationRow) => {
    setSelectedRes(res);
    setActionType('check-out');
    setActionNotes('');
  };

  const handleExecuteAction = () => {
    if (!selectedRes || !actionType) return;

    if (actionType === 'check-in') {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === selectedRes.id
            ? {
                ...r,
                status: ReservationStatus.CHECKED_IN,
                roomNumber: assignedRoomNumber,
              }
            : r
        )
      );
      toast({
        type: 'success',
        title: 'Guest Checked In',
        message: `${selectedRes.guestName} assigned to Room ${assignedRoomNumber}. Status is now In-House.`,
      });
    } else if (actionType === 'check-out') {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === selectedRes.id
            ? {
                ...r,
                status: ReservationStatus.CHECKED_OUT,
                balanceAmountInPaise: 0,
              }
            : r
        )
      );
      toast({
        type: 'success',
        title: 'Guest Checked Out',
        message: `${selectedRes.guestName} checked out. Room ${selectedRes.roomNumber || 'N/A'} marked DIRTY for housekeeping.`,
      });
    }

    setSelectedRes(null);
    setActionType(null);
  };

  const handleCancelBooking = (id: string, ref: string) => {
    if (confirm(`Cancel reservation ${ref}?`)) {
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: ReservationStatus.CANCELLED } : r))
      );
      toast({
        type: 'info',
        title: 'Reservation Cancelled',
        message: `Booking ${ref} has been cancelled.`,
      });
    }
  };

  const handleCreateBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !guestPhone.trim()) {
      toast({ type: 'error', title: 'Validation Error', message: 'Guest name and phone are required' });
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      const roomRateInPaise = roomRate * 100;
      const totalAmountInPaise = computedTotal * 100;
      const advancePaidInPaise = Math.round(computedAdvance * 100);
      const balanceAmountInPaise = Math.round(computedBalance * 100);

      const newRes: ReservationRow = {
        id: `res-${Date.now()}`,
        reservationNumber: `RES-${String(reservations.length + 1).padStart(4, '0')}`,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        roomTypeName,
        checkInDate,
        checkOutDate,
        adults: parseInt(adults, 10) || 1,
        children: parseInt(childrenCount, 10) || 0,
        status: ReservationStatus.CONFIRMED,
        source,
        totalNights: computedNights,
        roomRateInPaise,
        totalAmountInPaise,
        advancePaidInPaise,
        balanceAmountInPaise,
        specialRequests: specialRequests.trim() || undefined,
      };

      setReservations((prev) => [newRes, ...prev]);
      setIsSubmitting(false);
      setIsBookModalOpen(false);

      // Reset
      setGuestName('');
      setGuestPhone('');
      setGuestEmail('');
      setSpecialRequests('');

      toast({
        type: 'success',
        title: 'Booking Confirmed',
        message: `Reservation ${newRes.reservationNumber} confirmed for ${newRes.guestName}.`,
      });
    }, 300);
  };

  const columns: Column<ReservationRow>[] = [
    {
      key: 'reservationNumber',
      header: 'Booking Ref',
      render: (res) => (
        <div>
          <span className="font-mono font-bold text-slate-900 text-xs bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            {res.reservationNumber}
          </span>
          <div className="text-[11px] text-slate-400 capitalize mt-0.5">{res.source.replace('_', ' ')}</div>
        </div>
      ),
    },
    {
      key: 'guest',
      header: 'Guest Details',
      render: (res) => (
        <div>
          <div className="font-semibold text-slate-900">{res.guestName}</div>
          <div className="text-xs text-slate-500">{res.guestPhone}</div>
        </div>
      ),
    },
    {
      key: 'room',
      header: 'Room & Category',
      render: (res) => (
        <div>
          <div className="font-medium text-slate-800">{res.roomTypeName}</div>
          <div className="text-xs text-brand-600 font-semibold">
            {res.roomNumber ? `Room ${res.roomNumber}` : 'Unassigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Stay Window',
      render: (res) => (
        <div>
          <div className="text-xs font-semibold text-slate-800">
            {res.checkInDate} <span className="text-slate-400">→</span> {res.checkOutDate}
          </div>
          <div className="text-[11px] text-slate-500">
            {res.totalNights} night{res.totalNights > 1 ? 's' : ''} ({res.adults}A
            {res.children > 0 ? `, ${res.children}C` : ''})
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (res) => {
        const conf = STATUS_BADGES[res.status];
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${conf.badgeClass}`}
          >
            {conf.icon}
            {conf.label}
          </span>
        );
      },
    },
    {
      key: 'financials',
      header: 'Bill & Balance (Rule #3)',
      render: (res) => (
        <div>
          <div className="text-xs font-bold text-slate-900">
            ₹{(res.totalAmountInPaise / 100).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px]">
            {res.balanceAmountInPaise > 0 ? (
              <span className="text-amber-600 font-medium">
                Due: ₹{(res.balanceAmountInPaise / 100).toLocaleString('en-IN')}
              </span>
            ) : (
              <span className="text-emerald-600 font-medium">Settled</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (res) => (
        <div className="flex items-center gap-1.5">
          {res.status === ReservationStatus.CONFIRMED && (
            <Button
              size="sm"
              className="text-xs h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white gap-1"
              onClick={() => handleOpenCheckIn(res)}
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Check In
            </Button>
          )}

          {res.status === ReservationStatus.CHECKED_IN && (
            <Button
              size="sm"
              className="text-xs h-7 px-2.5 bg-slate-900 hover:bg-slate-800 text-white gap-1"
              onClick={() => handleOpenCheckOut(res)}
            >
              <LogOut className="w-3.5 h-3.5" />
              Check Out
            </Button>
          )}

          {res.status !== ReservationStatus.CHECKED_IN &&
            res.status !== ReservationStatus.CHECKED_OUT &&
            res.status !== ReservationStatus.CANCELLED && (
              <Button
                size="sm"
                variant="outline"
                className="text-xs h-7 px-2 text-rose-600 border-rose-200 hover:bg-rose-50"
                onClick={() => handleCancelBooking(res.id, res.reservationNumber)}
              >
                Cancel
              </Button>
            )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reservations Desk</h1>
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
              Sample Preview Data
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Booking engine, room availability checking, check-in, and housekeeping check-out flow
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/guests">
            <Button variant="outline" className="gap-2">
              <Users className="w-4 h-4" />
              Guest Directory
            </Button>
          </Link>
          <Button className="gap-2" onClick={() => setIsBookModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Book Reservation
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Total Bookings</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-sm bg-blue-50/20">
          <div className="text-xs font-medium text-blue-700">In-House Guests</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{stats.inHouse}</div>
          <div className="text-[11px] text-blue-600/70 mt-0.5">Checked In</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-sm bg-emerald-50/20">
          <div className="text-xs font-medium text-emerald-700">Confirmed</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.confirmed}</div>
          <div className="text-[11px] text-emerald-600/70 mt-0.5">Upcoming arrivals</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Departures Today</div>
          <div className="text-2xl font-bold text-slate-700 mt-1">{stats.checkedOut}</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Advance Paid</div>
          <div className="text-lg font-bold text-emerald-600 mt-1">
            ₹{(stats.totalAdvance / 100).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm bg-amber-50/20">
          <div className="text-xs font-medium text-amber-700">Pending Dues</div>
          <div className="text-lg font-bold text-amber-600 mt-1">
            ₹{(stats.totalBalance / 100).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button
              onClick={() => setSelectedStatus('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedStatus === 'all'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({reservations.length})
            </button>
            <button
              onClick={() => setSelectedStatus(ReservationStatus.CONFIRMED)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedStatus === ReservationStatus.CONFIRMED
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Confirmed ({stats.confirmed})
            </button>
            <button
              onClick={() => setSelectedStatus(ReservationStatus.CHECKED_IN)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedStatus === ReservationStatus.CHECKED_IN
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              In-House ({stats.inHouse})
            </button>
            <button
              onClick={() => setSelectedStatus(ReservationStatus.CHECKED_OUT)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedStatus === ReservationStatus.CHECKED_OUT
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Checked Out ({stats.checkedOut})
            </button>
          </div>

          {/* Search + View */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search ref #, guest name, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md ${
                  viewMode === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Cards View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'table' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <Table data={filteredReservations} columns={columns} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredReservations.map((res) => {
            const conf = STATUS_BADGES[res.status];
            return (
              <div
                key={res.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                        {res.reservationNumber}
                      </span>
                      <h3 className="font-bold text-slate-900 mt-1">{res.guestName}</h3>
                      <div className="text-xs text-slate-500">{res.guestPhone}</div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${conf.badgeClass}`}
                    >
                      {conf.icon}
                      {conf.label}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Category:</span>
                      <span className="font-medium text-slate-800">{res.roomTypeName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Room Assigned:</span>
                      <span className="font-bold text-brand-600">
                        {res.roomNumber ? `Room ${res.roomNumber}` : 'Unassigned'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Stay:</span>
                      <span>
                        {res.checkInDate} → {res.checkOutDate} ({res.totalNights}N)
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-100">
                      <span>Total (Rule #3):</span>
                      <span>₹{(res.totalAmountInPaise / 100).toLocaleString('en-IN')}</span>
                    </div>
                    {res.balanceAmountInPaise > 0 ? (
                      <div className="flex justify-between text-amber-600 font-semibold">
                        <span>Balance Due:</span>
                        <span>₹{(res.balanceAmountInPaise / 100).toLocaleString('en-IN')}</span>
                      </div>
                    ) : (
                      <div className="text-emerald-600 font-semibold text-right">Settled in Full</div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  {res.status === ReservationStatus.CONFIRMED && (
                    <Button
                      size="sm"
                      className="w-full text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white gap-1"
                      onClick={() => handleOpenCheckIn(res)}
                    >
                      <DoorOpen className="w-3.5 h-3.5" />
                      Check In
                    </Button>
                  )}
                  {res.status === ReservationStatus.CHECKED_IN && (
                    <Button
                      size="sm"
                      className="w-full text-xs h-8 bg-slate-900 hover:bg-slate-800 text-white gap-1"
                      onClick={() => handleOpenCheckOut(res)}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Check Out
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Modal */}
      <Modal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        title="Book New Hotel Reservation"
      >
        <form onSubmit={handleCreateBooking} className="space-y-4">
          <div className="bg-brand-50/50 p-3 rounded-lg border border-brand-100 text-xs text-brand-900 flex items-center justify-between">
            <div>
              <span className="font-semibold">Nights:</span> {computedNights} night{computedNights > 1 ? 's' : ''}
            </div>
            <div>
              <span className="font-semibold">Total:</span> ₹{computedTotal.toLocaleString('en-IN')}
            </div>
            <div>
              <span className="font-semibold">Balance Due:</span> ₹{computedBalance.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Guest Full Name"
              placeholder="e.g. Rahul Sharma"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              required
            />
            <Input
              label="Phone Number"
              placeholder="e.g. 9876543210"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Email Address (Optional)"
              type="email"
              placeholder="guest@example.com"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room Category</label>
              <select
                value={roomTypeName}
                onChange={(e) => {
                  setRoomTypeName(e.target.value);
                  if (e.target.value === 'Standard King') setRoomRate(2500);
                  else if (e.target.value === 'Deluxe Suite') setRoomRate(4500);
                  else if (e.target.value === 'Executive Suite') setRoomRate(7500);
                  else if (e.target.value === 'Presidential Penthouse') setRoomRate(15000);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="Standard King">Standard King — ₹2,500/night</option>
                <option value="Deluxe Suite">Deluxe Suite — ₹4,500/night</option>
                <option value="Executive Suite">Executive Suite — ₹7,500/night</option>
                <option value="Presidential Penthouse">Presidential Penthouse — ₹15,000/night</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Check-In Date"
              type="date"
              value={checkInDate}
              onChange={(e) => setCheckInDate(e.target.value)}
              required
            />
            <Input
              label="Check-Out Date"
              type="date"
              value={checkOutDate}
              onChange={(e) => setCheckOutDate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Adults"
              type="number"
              min="1"
              value={adults}
              onChange={(e) => setAdults(e.target.value)}
              required
            />
            <Input
              label="Children"
              type="number"
              min="0"
              value={childrenCount}
              onChange={(e) => setChildrenCount(e.target.value)}
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as ReservationSource)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value={ReservationSource.WALK_IN}>Walk In</option>
                <option value={ReservationSource.PHONE}>Phone</option>
                <option value={ReservationSource.DIRECT_WEB}>Direct Web</option>
                <option value={ReservationSource.OTA}>OTA (Booking/Agoda)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Advance Deposit (₹)"
              type="number"
              value={advanceRupees}
              onChange={(e) => setAdvanceRupees(e.target.value)}
            />
            <Input
              label="Special Requests / Notes"
              placeholder="e.g. Quiet room, extra towels"
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsBookModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Confirming...' : 'Confirm Reservation'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Action Modal (Check-In / Check-Out) */}
      <Modal
        isOpen={Boolean(selectedRes && actionType)}
        onClose={() => {
          setSelectedRes(null);
          setActionType(null);
        }}
        title={
          actionType === 'check-in'
            ? `Check-In Guest: ${selectedRes?.guestName}`
            : `Check-Out Guest: ${selectedRes?.guestName}`
        }
      >
        {selectedRes && (
          <div className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-lg text-xs space-y-1.5 border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Booking Ref:</span>
                <span className="font-mono font-bold">{selectedRes.reservationNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Room Category:</span>
                <span className="font-semibold">{selectedRes.roomTypeName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Outstanding Balance:</span>
                <span className="font-bold text-slate-900">
                  ₹{(selectedRes.balanceAmountInPaise / 100).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {actionType === 'check-in' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Room Number
                </label>
                <input
                  type="text"
                  value={assignedRoomNumber}
                  onChange={(e) => setAssignedRoomNumber(e.target.value)}
                  placeholder="e.g. 101, 102"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  required
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Checking in transitions room to <strong>Occupied</strong> and generates electronic keycard link.
                </p>
              </div>
            ) : (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 space-y-1">
                <div className="font-bold">Housekeeping Trigger Notice:</div>
                <p>
                  Checking out clears the reservation and automatically marks Room{' '}
                  <strong>{selectedRes.roomNumber || 'N/A'}</strong> as <strong>DIRTY</strong> for housekeeping linen
                  turnaround.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Remarks</label>
              <textarea
                rows={2}
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder="e.g. Identity verified, room key returned"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedRes(null);
                  setActionType(null);
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleExecuteAction}>
                {actionType === 'check-in' ? 'Complete Check-In' : 'Complete Check-Out'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
