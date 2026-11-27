'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, Column } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import {
  Plus,
  Users,
  LayoutGrid,
  List,
  CheckCircle2,
  Clock,
  Receipt,
  Layers,
} from 'lucide-react';
import { TableStatus } from '@rms/constants';

interface TableData {
  id: string;
  number: string;
  floor: string;
  capacity: number;
  status: TableStatus;
  currentOrderId?: string;
  updatedAt?: string;
}

const initialTables: TableData[] = [
  { id: 'tbl-1', number: 'T-01', floor: 'Main Floor', capacity: 2, status: TableStatus.FREE },
  { id: 'tbl-2', number: 'T-02', floor: 'Main Floor', capacity: 4, status: TableStatus.OCCUPIED },
  { id: 'tbl-3', number: 'T-03', floor: 'Main Floor', capacity: 4, status: TableStatus.BILL_REQUESTED },
  { id: 'tbl-4', number: 'T-04', floor: 'Main Floor', capacity: 6, status: TableStatus.FREE },
  { id: 'tbl-5', number: 'T-05', floor: 'Terrace', capacity: 2, status: TableStatus.FREE },
  { id: 'tbl-6', number: 'T-06', floor: 'Terrace', capacity: 4, status: TableStatus.OCCUPIED },
  { id: 'tbl-7', number: 'T-07', floor: 'Patio', capacity: 8, status: TableStatus.FREE },
  { id: 'tbl-8', number: 'T-08', floor: 'Patio', capacity: 4, status: TableStatus.FREE },
];

const VALID_TRANSITIONS: Record<TableStatus, TableStatus[]> = {
  [TableStatus.FREE]: [TableStatus.OCCUPIED],
  [TableStatus.OCCUPIED]: [TableStatus.BILL_REQUESTED, TableStatus.FREE],
  [TableStatus.BILL_REQUESTED]: [TableStatus.FREE, TableStatus.OCCUPIED],
};

export default function TablesPage() {
  const [tables, setTables] = useState<TableData[]>(initialTables);
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { toast } = useToast();

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [floorName, setFloorName] = useState('Main Floor');
  const [capacity, setCapacity] = useState('4');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Available floors dynamically calculated
  const floors = ['all', ...Array.from(new Set(tables.map((t) => t.floor)))];

  const filteredTables = tables.filter((t) =>
    selectedFloor === 'all' ? true : t.floor === selectedFloor
  );

  // Summary counts
  const totalCount = tables.length;
  const freeCount = tables.filter((t) => t.status === TableStatus.FREE).length;
  const occupiedCount = tables.filter((t) => t.status === TableStatus.OCCUPIED).length;
  const billReqCount = tables.filter((t) => t.status === TableStatus.BILL_REQUESTED).length;

  const handleStatusChange = (tableId: string, newStatus: TableStatus) => {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id === tableId) {
          const allowed = VALID_TRANSITIONS[t.status] || [];
          if (!allowed.includes(newStatus)) {
            toast({
              type: 'error',
              title: 'Invalid State Transition',
              message: `Cannot transition table ${t.number} directly from ${t.status} to ${newStatus}.`,
            });
            return t;
          }

          toast({
            type: 'success',
            title: `Table ${t.number} Updated`,
            message: `Status changed to ${newStatus.replace('_', ' ').toUpperCase()}`,
          });
          return { ...t, status: newStatus };
        }
        return t;
      })
    );
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim()) return;

    if (tables.some((t) => t.number.toLowerCase() === tableNumber.trim().toLowerCase())) {
      toast({
        type: 'error',
        title: 'Duplicate Table Number',
        message: `A table with number '${tableNumber}' already exists.`,
      });
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const newTable: TableData = {
        id: `tbl-${Date.now()}`,
        number: tableNumber.trim().toUpperCase(),
        floor: floorName.trim() || 'Main Floor',
        capacity: parseInt(capacity, 10) || 4,
        status: TableStatus.FREE,
      };

      setTables((prev) => [...prev, newTable]);
      setIsSubmitting(false);
      setIsAddModalOpen(false);
      setTableNumber('');
      toast({
        type: 'success',
        title: 'Table Created',
        message: `Table ${newTable.number} added to ${newTable.floor}.`,
      });
    }, 200);
  };

  const getStatusBadge = (status: TableStatus) => {
    switch (status) {
      case TableStatus.FREE:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span>
            Available
          </span>
        );
      case TableStatus.OCCUPIED:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5 animate-pulse"></span>
            Occupied
          </span>
        );
      case TableStatus.BILL_REQUESTED:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5"></span>
            Bill Requested
          </span>
        );
    }
  };

  const columns: Column<TableData>[] = [
    { key: 'number', header: 'Table Number', className: 'font-bold text-slate-900' },
    { key: 'floor', header: 'Floor / Section' },
    {
      key: 'capacity',
      header: 'Capacity',
      render: (row) => `${row.capacity} Guests`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => getStatusBadge(row.status),
    },
    {
      key: 'id',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          {row.status === TableStatus.FREE && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleStatusChange(row.id, TableStatus.OCCUPIED)}
            >
              Seat Guests
            </Button>
          )}
          {row.status === TableStatus.OCCUPIED && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleStatusChange(row.id, TableStatus.BILL_REQUESTED)}
              >
                Bill Requested
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleStatusChange(row.id, TableStatus.FREE)}
              >
                Free
              </Button>
            </>
          )}
          {row.status === TableStatus.BILL_REQUESTED && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleStatusChange(row.id, TableStatus.FREE)}
            >
              Clear & Free
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Floor & Tables</h1>
          <p className="text-sm text-slate-500">
            Realtime floor layout, capacity tracking, and live occupancy status.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md text-sm font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Grid Floor View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md text-sm font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Table List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Table
          </Button>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Tables</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900">{totalCount}</span>
            <Layers className="w-5 h-5 text-slate-400" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider">Available (Free)</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-emerald-700">{freeCount}</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-blue-600 uppercase tracking-wider">Occupied</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-blue-700">{occupiedCount}</span>
            <Clock className="w-5 h-5 text-blue-500" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-amber-600 uppercase tracking-wider">Bill Requested</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-amber-700">{billReqCount}</span>
            <Receipt className="w-5 h-5 text-amber-500" />
          </div>
        </div>
      </div>

      {/* Floor Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {floors.map((fl) => (
          <button
            key={fl}
            onClick={() => setSelectedFloor(fl)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              selectedFloor === fl
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {fl === 'all' ? 'All Sections' : fl}
          </button>
        ))}
      </div>

      {/* Grid or List View */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredTables.map((t) => {
            const cardBg =
              t.status === TableStatus.OCCUPIED
                ? 'border-blue-300 bg-blue-50/20'
                : t.status === TableStatus.BILL_REQUESTED
                ? 'border-amber-300 bg-amber-50/20'
                : 'border-slate-200 bg-white hover:border-slate-300';

            return (
              <div
                key={t.id}
                className={`p-5 rounded-xl border shadow-sm transition-all flex flex-col justify-between ${cardBg}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-extrabold text-slate-900">{t.number}</span>
                    {getStatusBadge(t.status)}
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {t.capacity} Seats
                    </span>
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-medium">
                      {t.floor}
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  {t.status === TableStatus.FREE && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      onClick={() => handleStatusChange(t.id, TableStatus.OCCUPIED)}
                    >
                      Seat Guests
                    </Button>
                  )}
                  {t.status === TableStatus.OCCUPIED && (
                    <div className="flex w-full gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleStatusChange(t.id, TableStatus.BILL_REQUESTED)}
                      >
                        Bill
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleStatusChange(t.id, TableStatus.FREE)}
                      >
                        Free
                      </Button>
                    </div>
                  )}
                  {t.status === TableStatus.BILL_REQUESTED && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full bg-amber-600 hover:bg-amber-700"
                      onClick={() => handleStatusChange(t.id, TableStatus.FREE)}
                    >
                      Clear & Free
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Table
          columns={columns}
          data={filteredTables}
          emptyTitle="No tables found"
          emptyDescription="There are no tables configured for the selected floor section."
        />
      )}

      {/* Add Table Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Table"
      >
        <form onSubmit={handleAddTable} className="space-y-4">
          <Input
            label="Table Number / Identifier"
            placeholder="e.g. T-09, P-01, Rooftop-3"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            required
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Floor / Section
            </label>
            <input
              type="text"
              list="floor-options"
              value={floorName}
              onChange={(e) => setFloorName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Select or enter floor name"
              required
            />
            <datalist id="floor-options">
              <option value="Main Floor" />
              <option value="Terrace" />
              <option value="Patio" />
              <option value="Balcony" />
              <option value="Bar Area" />
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Seating Capacity
            </label>
            <select
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="2">2 Guests (Small)</option>
              <option value="4">4 Guests (Standard)</option>
              <option value="6">6 Guests (Medium)</option>
              <option value="8">8 Guests (Large)</option>
              <option value="12">12+ Guests (Party/Group)</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Table'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
