'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, Column } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import {
  Bed,
  Layers,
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
  KeyRound,
  FileText,
  Building,
} from 'lucide-react';
import { RoomStatus } from '@rms/constants';

interface RoomTypeData {
  id: string;
  name: string;
  code: string;
  basePriceInPaise: number;
  maxAdults: number;
  maxChildren: number;
}

interface RoomData {
  id: string;
  roomNumber: string;
  floor: string;
  roomTypeId: string;
  roomType?: RoomTypeData;
  status: RoomStatus;
  keyCardCode?: string;
  notes?: string;
  updatedAt: string;
}

const initialRoomTypes: RoomTypeData[] = [
  { id: 'rt-1', name: 'Standard King', code: 'STD', basePriceInPaise: 250000, maxAdults: 2, maxChildren: 1 },
  { id: 'rt-2', name: 'Deluxe Suite', code: 'DLX', basePriceInPaise: 450000, maxAdults: 2, maxChildren: 2 },
  { id: 'rt-3', name: 'Executive Suite', code: 'EXEC', basePriceInPaise: 750000, maxAdults: 3, maxChildren: 2 },
  { id: 'rt-4', name: 'Presidential Penthouse', code: 'PRES', basePriceInPaise: 1500000, maxAdults: 4, maxChildren: 2 },
];

const initialRooms: RoomData[] = [
  {
    id: 'room-101',
    roomNumber: '101',
    floor: '1st Floor',
    roomTypeId: 'rt-1',
    roomType: initialRoomTypes[0],
    status: RoomStatus.AVAILABLE,
    keyCardCode: 'KC-101-A',
    notes: 'Ground floor corner room',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-102',
    roomNumber: '102',
    floor: '1st Floor',
    roomTypeId: 'rt-1',
    roomType: initialRoomTypes[0],
    status: RoomStatus.OCCUPIED,
    keyCardCode: 'KC-102-B',
    notes: 'Guest checked in today',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-103',
    roomNumber: '103',
    floor: '1st Floor',
    roomTypeId: 'rt-2',
    roomType: initialRoomTypes[1],
    status: RoomStatus.DIRTY,
    keyCardCode: 'KC-103-C',
    notes: 'Checkout 11:30 AM. Requires deep linen change.',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-104',
    roomNumber: '104',
    floor: '1st Floor',
    roomTypeId: 'rt-2',
    roomType: initialRoomTypes[1],
    status: RoomStatus.CLEANING,
    keyCardCode: 'KC-104-D',
    notes: 'Housekeeper Priya assigned',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-201',
    roomNumber: '201',
    floor: '2nd Floor',
    roomTypeId: 'rt-2',
    roomType: initialRoomTypes[1],
    status: RoomStatus.AVAILABLE,
    keyCardCode: 'KC-201-A',
    notes: 'City view balcony',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-202',
    roomNumber: '202',
    floor: '2nd Floor',
    roomTypeId: 'rt-3',
    roomType: initialRoomTypes[2],
    status: RoomStatus.RESERVED,
    keyCardCode: 'KC-202-A',
    notes: 'VIP Guest arriving 6 PM',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-203',
    roomNumber: '203',
    floor: '2nd Floor',
    roomTypeId: 'rt-1',
    roomType: initialRoomTypes[0],
    status: RoomStatus.OUT_OF_ORDER,
    keyCardCode: 'KC-203-M',
    notes: 'Air conditioner compressor repair ongoing',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'room-301',
    roomNumber: '301',
    floor: '3rd Floor',
    roomTypeId: 'rt-4',
    roomType: initialRoomTypes[3],
    status: RoomStatus.OCCUPIED,
    keyCardCode: 'KC-301-P',
    notes: 'Complimentary welcome basket delivered',
    updatedAt: new Date().toISOString(),
  },
];

const STATUS_CONFIG: Record<
  RoomStatus,
  { label: string; badgeClass: string; borderClass: string; icon: React.ReactNode }
> = {
  [RoomStatus.AVAILABLE]: {
    label: 'Available',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderClass: 'border-l-emerald-500',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  [RoomStatus.OCCUPIED]: {
    label: 'Occupied',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    borderClass: 'border-l-blue-500',
    icon: <Users className="w-3.5 h-3.5" />,
  },
  [RoomStatus.RESERVED]: {
    label: 'Reserved',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    borderClass: 'border-l-amber-500',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  [RoomStatus.DIRTY]: {
    label: 'Dirty / Turn',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    borderClass: 'border-l-rose-500',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
  [RoomStatus.CLEANING]: {
    label: 'Cleaning',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    borderClass: 'border-l-purple-500',
    icon: <Sparkles className="w-3.5 h-3.5" />,
  },
  [RoomStatus.OUT_OF_ORDER]: {
    label: 'Out of Order',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    borderClass: 'border-l-slate-500',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export default function RoomsPage() {
  const [rooms, setRooms] = useState<RoomData[]>(initialRooms);
  const [roomTypes] = useState<RoomTypeData[]>(initialRoomTypes);
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { toast } = useToast();

  // Add Room Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState('1st Floor');
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState(roomTypes[0]?.id || '');
  const [keyCardCode, setKeyCardCode] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status Change Modal State
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<RoomData | null>(null);
  const [targetStatus, setTargetStatus] = useState<RoomStatus>(RoomStatus.AVAILABLE);
  const [statusNotes, setStatusNotes] = useState('');

  // Unique floors
  const floors = useMemo(() => {
    const list = Array.from(new Set(rooms.map((r) => r.floor))).sort();
    return ['all', ...list];
  }, [rooms]);

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      const matchFloor = selectedFloor === 'all' || r.floor === selectedFloor;
      const matchStatus = selectedStatus === 'all' || r.status === selectedStatus;
      const matchSearch =
        !searchQuery ||
        r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.roomType?.name && r.roomType.name.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchFloor && matchStatus && matchSearch;
    });
  }, [rooms, selectedFloor, selectedStatus, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = rooms.length;
    const available = rooms.filter((r) => r.status === RoomStatus.AVAILABLE).length;
    const occupied = rooms.filter((r) => r.status === RoomStatus.OCCUPIED).length;
    const reserved = rooms.filter((r) => r.status === RoomStatus.RESERVED).length;
    const dirty = rooms.filter((r) => r.status === RoomStatus.DIRTY).length;
    const cleaning = rooms.filter((r) => r.status === RoomStatus.CLEANING).length;
    const outOfOrder = rooms.filter((r) => r.status === RoomStatus.OUT_OF_ORDER).length;
    const occupancyRate = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return { total, available, occupied, reserved, dirty, cleaning, outOfOrder, occupancyRate };
  }, [rooms]);

  // Grouped by floor for grid view
  const groupedRooms = useMemo(() => {
    const groups: Record<string, RoomData[]> = {};
    filteredRooms.forEach((r) => {
      if (!groups[r.floor]) groups[r.floor] = [];
      groups[r.floor].push(r);
    });
    return groups;
  }, [filteredRooms]);

  const handleOpenStatusModal = (room: RoomData, defaultStatus?: RoomStatus) => {
    setSelectedRoom(room);
    setTargetStatus(defaultStatus || room.status);
    setStatusNotes(room.notes || '');
    setIsStatusModalOpen(true);
  };

  const handleSaveStatus = () => {
    if (!selectedRoom) return;

    setRooms((prev) =>
      prev.map((r) =>
        r.id === selectedRoom.id
          ? {
              ...r,
              status: targetStatus,
              notes: statusNotes,
              updatedAt: new Date().toISOString(),
            }
          : r
      )
    );

    toast({
      type: 'success',
      title: 'Room Status Updated',
      message: `Room ${selectedRoom.roomNumber} marked as ${STATUS_CONFIG[targetStatus].label}`,
    });

    setIsStatusModalOpen(false);
    setSelectedRoom(null);
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNumber.trim()) {
      toast({ type: 'error', title: 'Validation Error', message: 'Room number is required' });
      return;
    }

    if (rooms.some((r) => r.roomNumber.toLowerCase() === roomNumber.trim().toLowerCase())) {
      toast({
        type: 'error',
        title: 'Duplicate Room',
        message: `Room number "${roomNumber.trim()}" already exists in this branch`,
      });
      return;
    }

    setIsSubmitting(true);
    const chosenType = roomTypes.find((rt) => rt.id === selectedRoomTypeId);

    setTimeout(() => {
      const newRoom: RoomData = {
        id: `room-${Date.now()}`,
        roomNumber: roomNumber.trim(),
        floor: floor.trim(),
        roomTypeId: selectedRoomTypeId,
        roomType: chosenType,
        status: RoomStatus.AVAILABLE,
        keyCardCode: keyCardCode.trim() || undefined,
        notes: notes.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };

      setRooms((prev) => [...prev, newRoom]);
      setIsSubmitting(false);
      setIsAddModalOpen(false);
      setRoomNumber('');
      setKeyCardCode('');
      setNotes('');

      toast({
        type: 'success',
        title: 'Room Created',
        message: `Room ${newRoom.roomNumber} on ${newRoom.floor} is ready`,
      });
    }, 300);
  };

  // Table Columns for list view
  const columns: Column<RoomData>[] = [
    {
      key: 'roomNumber',
      header: 'Room #',
      render: (room) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 font-bold flex items-center justify-center text-sm border border-brand-200">
            {room.roomNumber}
          </div>
          <span className="font-semibold text-slate-900">{room.roomNumber}</span>
        </div>
      ),
    },
    {
      key: 'floor',
      header: 'Floor',
      render: (room) => <span>{room.floor}</span>,
    },
    {
      key: 'roomType',
      header: 'Room Type',
      render: (room) => (
        <div>
          <div className="font-medium text-slate-800">{room.roomType?.name || 'Standard'}</div>
          <div className="text-xs text-slate-500">
            ₹{((room.roomType?.basePriceInPaise || 0) / 100).toLocaleString('en-IN')} / night
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (room) => {
        const conf = STATUS_CONFIG[room.status];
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
      key: 'capacity',
      header: 'Capacity',
      render: (room) => (
        <div className="flex items-center gap-1 text-xs text-slate-600">
          <Users className="w-3.5 h-3.5 text-slate-400" />
          <span>
            {room.roomType?.maxAdults || 2} Adults
            {(room.roomType?.maxChildren || 0) > 0 ? `, ${room.roomType?.maxChildren} Ch` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'notes',
      header: 'Notes / KeyCard',
      render: (room) => (
        <div className="text-xs text-slate-500 max-w-xs truncate">
          {room.keyCardCode && (
            <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-[11px] mr-1.5 text-slate-700">
              {room.keyCardCode}
            </span>
          )}
          {room.notes || '—'}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (room) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-7 px-2"
            onClick={() => handleOpenStatusModal(room)}
          >
            Update Status
          </Button>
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
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Hotel Rooms</h1>
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
              Sample Preview Data
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Realtime room matrix, occupancy status, and housekeeping operations (Rule #5)
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/room-types">
            <Button variant="outline" className="gap-2">
              <Layers className="w-4 h-4" />
              Room Types & Rates
            </Button>
          </Link>
          <Button className="gap-2" onClick={() => setIsAddModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Room
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Total Rooms</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{stats.occupancyRate}% Occupied</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-sm bg-emerald-50/20">
          <div className="text-xs font-medium text-emerald-700">Available</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.available}</div>
          <div className="text-[11px] text-emerald-600/70 mt-0.5">Ready for Check-In</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-blue-200 shadow-sm bg-blue-50/20">
          <div className="text-xs font-medium text-blue-700">Occupied</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{stats.occupied}</div>
          <div className="text-[11px] text-blue-600/70 mt-0.5">Guests in-house</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-sm bg-amber-50/20">
          <div className="text-xs font-medium text-amber-700">Reserved</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{stats.reserved}</div>
          <div className="text-[11px] text-amber-600/70 mt-0.5">Arrivals today</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-rose-200 shadow-sm bg-rose-50/20">
          <div className="text-xs font-medium text-rose-700">Dirty / Turn</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">{stats.dirty}</div>
          <div className="text-[11px] text-rose-600/70 mt-0.5">Needs Housekeeping</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-purple-200 shadow-sm bg-purple-50/20">
          <div className="text-xs font-medium text-purple-700">Cleaning</div>
          <div className="text-2xl font-bold text-purple-600 mt-1">{stats.cleaning}</div>
          <div className="text-[11px] text-purple-600/70 mt-0.5">In Progress</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Out of Order</div>
          <div className="text-2xl font-bold text-slate-700 mt-1">{stats.outOfOrder}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Maintenance</div>
        </div>
      </div>

      {/* Filter and View Controls Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
        {/* Floor Selection Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-100">
          <Building className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-2">Floor:</span>
          {floors.map((fl) => (
            <button
              key={fl}
              onClick={() => setSelectedFloor(fl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedFloor === fl
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {fl === 'all' ? 'All Floors' : fl}
            </button>
          ))}
        </div>

        {/* Status Filters + Search + View Mode */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button
              onClick={() => setSelectedStatus('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                selectedStatus === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({rooms.length})
            </button>
            {Object.entries(STATUS_CONFIG).map(([stKey, stConf]) => {
              const count = rooms.filter((r) => r.status === stKey).length;
              return (
                <button
                  key={stKey}
                  onClick={() => setSelectedStatus(stKey)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-colors ${
                    selectedStatus === stKey
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {stConf.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Search + View Toggles */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <div className="relative flex-1 md:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search room # or type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md ${
                  viewMode === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md ${
                  viewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Rooms Content */}
      {viewMode === 'grid' ? (
        <div className="space-y-6">
          {Object.keys(groupedRooms).length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <Bed className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-semibold text-slate-800">No rooms match filter criteria</h3>
              <p className="text-sm text-slate-500 mt-1">Try switching floor or resetting search filters.</p>
            </div>
          ) : (
            Object.entries(groupedRooms).map(([floorName, floorRooms]) => (
              <div key={floorName} className="space-y-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-800 text-sm tracking-wide uppercase">{floorName}</h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {floorRooms.length} room{floorRooms.length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {floorRooms.map((room) => {
                    const conf = STATUS_CONFIG[room.status];
                    return (
                      <div
                        key={room.id}
                        className={`bg-white rounded-xl border border-slate-200 border-l-4 ${conf.borderClass} p-4 shadow-sm hover:shadow-md transition-shadow relative flex flex-col justify-between`}
                      >
                        {/* Top: Room Number & Status Badge */}
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xl font-extrabold text-slate-900">
                                  {room.roomNumber}
                                </span>
                                <span className="text-[11px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                  {room.roomType?.code || 'STD'}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-slate-600 mt-0.5">
                                {room.roomType?.name || 'Standard'}
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${conf.badgeClass}`}
                            >
                              {conf.icon}
                              {conf.label}
                            </span>
                          </div>

                          {/* Pricing & Occupancy */}
                          <div className="mt-3 flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                            <span className="font-bold text-slate-900">
                              ₹{((room.roomType?.basePriceInPaise || 0) / 100).toLocaleString('en-IN')}{' '}
                              <span className="text-[11px] font-normal text-slate-400">/ night</span>
                            </span>
                            <span className="flex items-center gap-1 text-[11px]">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {room.roomType?.maxAdults || 2}A
                              {(room.roomType?.maxChildren || 0) > 0 ? `, ${room.roomType?.maxChildren}C` : ''}
                            </span>
                          </div>

                          {/* KeyCard & Housekeeping notes */}
                          {(room.keyCardCode || room.notes) && (
                            <div className="mt-2.5 bg-slate-50 p-2 rounded-lg text-[11px] text-slate-600 space-y-1">
                              {room.keyCardCode && (
                                <div className="flex items-center gap-1.5 text-slate-700">
                                  <KeyRound className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="font-mono text-[10px] font-medium">{room.keyCardCode}</span>
                                </div>
                              )}
                              {room.notes && (
                                <div className="flex items-start gap-1.5 text-slate-500 line-clamp-2">
                                  <FileText className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                                  <span>{room.notes}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Bottom: Fast Quick Actions */}
                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5">
                          {room.status === RoomStatus.DIRTY ? (
                            <Button
                              size="sm"
                              className="w-full text-xs h-8 bg-purple-600 hover:bg-purple-700 text-white gap-1"
                              onClick={() => handleOpenStatusModal(room, RoomStatus.CLEANING)}
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              Start Cleaning
                            </Button>
                          ) : room.status === RoomStatus.CLEANING ? (
                            <Button
                              size="sm"
                              className="w-full text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                              onClick={() => handleOpenStatusModal(room, RoomStatus.AVAILABLE)}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Mark Cleaned
                            </Button>
                          ) : room.status === RoomStatus.AVAILABLE ? (
                            <div className="flex items-center gap-1.5 w-full">
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-1/2 text-xs h-8 border-rose-200 text-rose-700 hover:bg-rose-50"
                                onClick={() => handleOpenStatusModal(room, RoomStatus.DIRTY)}
                              >
                                Mark Dirty
                              </Button>
                              <Button
                                size="sm"
                                className="w-1/2 text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white"
                                onClick={() => handleOpenStatusModal(room, RoomStatus.OCCUPIED)}
                              >
                                Check-In
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full text-xs h-8"
                              onClick={() => handleOpenStatusModal(room)}
                            >
                              Update Status
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <Table data={filteredRooms} columns={columns} />
        </div>
      )}

      {/* Add Room Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Room"
      >
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Room Number"
              placeholder="e.g. 105, 204"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Floor</label>
              <input
                type="text"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                placeholder="e.g. 1st Floor"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Room Type</label>
            <select
              value={selectedRoomTypeId}
              onChange={(e) => setSelectedRoomTypeId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              required
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} ({rt.code}) — ₹{(rt.basePriceInPaise / 100).toLocaleString('en-IN')}/night
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Keycard Code (Optional)"
              placeholder="e.g. KC-105-A"
              value={keyCardCode}
              onChange={(e) => setKeyCardCode(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Housekeeping / Operational Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Quiet garden facing corner room"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Room'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Room Status Update Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title={selectedRoom ? `Update Room ${selectedRoom.roomNumber} Status` : 'Update Status'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Status</label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(STATUS_CONFIG).map(([stKey, stConf]) => (
                <button
                  key={stKey}
                  type="button"
                  onClick={() => setTargetStatus(stKey as RoomStatus)}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    targetStatus === stKey
                      ? 'border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-500/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {stConf.icon}
                  {stConf.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Housekeeping / Transition Notes
            </label>
            <textarea
              rows={3}
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="e.g. Linen changed, minibar refilled, ready for guest."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" onClick={() => setIsStatusModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveStatus}>Apply Status Change</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
