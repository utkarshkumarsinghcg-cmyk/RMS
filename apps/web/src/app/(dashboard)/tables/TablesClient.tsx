'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, Column } from '@/components/ui/Table';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Plus,
  Users,
  LayoutGrid,
  List,
  CheckCircle2,
  Clock,
  Receipt,
  Layers,
  QrCode,
  Printer,
  ExternalLink,
  Download,
  Utensils,
  Sparkles,
  RefreshCw,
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

const VALID_TRANSITIONS: Record<TableStatus, TableStatus[]> = {
  [TableStatus.FREE]: [TableStatus.OCCUPIED],
  [TableStatus.OCCUPIED]: [TableStatus.BILL_REQUESTED, TableStatus.FREE],
  [TableStatus.BILL_REQUESTED]: [TableStatus.FREE, TableStatus.OCCUPIED],
};

export default function TablesPage() {
  const { activeBranch } = useAuth();
  const [tables, setTables] = useState<TableData[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { toast } = useToast();

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTableForQr, setSelectedTableForQr] = useState<TableData | null>(null);
  const [isAllQrsModalOpen, setIsAllQrsModalOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [floorName, setFloorName] = useState('Main Floor');
  const [capacity, setCapacity] = useState('4');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadTables = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await apiFetch<TableData[]>('/tables');
      setTables(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load tables');
    } finally {
      setIsLoading(false);
    }
  }, [activeBranch?.id]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const wifiBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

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

  const handleStatusChange = async (tableId: string, newStatus: TableStatus) => {
    const target = tables.find((t) => t.id === tableId);
    if (!target) return;
    const allowed = VALID_TRANSITIONS[target.status] || [];
    if (!allowed.includes(newStatus)) {
      toast({
        type: 'error',
        title: 'Invalid State Transition',
        message: `Cannot transition table ${target.number} directly from ${target.status} to ${newStatus}.`,
      });
      return;
    }

    try {
      const updated = await apiFetch<TableData>(`/tables/${tableId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status: updated.status } : t)));
      toast({
        type: 'success',
        title: `Table ${target.number} Updated`,
        message: `Status changed to ${newStatus.replace('_', ' ').toUpperCase()}`,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Update Failed',
        message: err?.message || 'Unable to update table status',
      });
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim()) return;

    setIsSubmitting(true);
    try {
      const created = await apiFetch<TableData>('/tables', {
        method: 'POST',
        body: JSON.stringify({
          number: tableNumber.trim().toUpperCase(),
          floor: floorName.trim() || 'Main Floor',
          capacity: parseInt(capacity, 10) || 4,
        }),
      });
      setTables((prev) => [...prev, created]);
      setIsAddModalOpen(false);
      setTableNumber('');
      toast({
        type: 'success',
        title: 'Table Created',
        message: `Table ${created.number} added to ${created.floor}.`,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Create Table Failed',
        message: err?.message || 'Unable to create table',
      });
    } finally {
      setIsSubmitting(false);
    }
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
          <button
            type="button"
            aria-label={`View QR code for table ${row.number}`}
            onClick={() => setSelectedTableForQr(row)}
            title="View Table QR Code"
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-brand-600 transition-colors"
          >
            <QrCode className="w-4 h-4" />
          </button>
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
          <Button variant="outline" size="sm" onClick={loadTables} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" onClick={() => setIsAllQrsModalOpen(true)}>
            <QrCode className="w-4 h-4 mr-1.5 text-brand-600" />
            Print Table QRs
          </Button>
          <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Table
          </Button>
        </div>
      </div>

      {loadError && (
        <ErrorState title="Could not load tables" message={loadError} onRetry={loadTables} />
      )}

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
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-extrabold text-slate-900">{t.number}</span>
                      <button
                        type="button"
                        aria-label={`View QR code for table ${t.number}`}
                        onClick={() => setSelectedTableForQr(t)}
                        title="View Table QR Code"
                        className="p-1 rounded-md text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                    </div>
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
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

      {/* Single Table QR Modal */}
      {selectedTableForQr && (
        <Modal
          isOpen={!!selectedTableForQr}
          onClose={() => setSelectedTableForQr(null)}
          title={`Table ${selectedTableForQr.number} QR Code`}
        >
          <div className="text-center py-2 space-y-4">
            <div className="mx-auto inline-block p-4 bg-white rounded-2xl shadow-md border-2 border-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(`${wifiBaseUrl}/t/${selectedTableForQr.number}`)}`}
                alt={`QR code for Table ${selectedTableForQr.number}`}
                className="w-56 h-56 mx-auto rounded-lg"
              />
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-full text-xs font-semibold text-amber-800">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                Scan to Order, Call Waiter & Play Mini-Games
              </div>
              <h3 className="text-xl font-extrabold text-slate-900 mt-2">
                Table {selectedTableForQr.number}
              </h3>
              <p className="text-sm text-slate-500">
                {selectedTableForQr.floor} • Seating for {selectedTableForQr.capacity}
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-left">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Scannable Phone URL:</span>
              <code className="text-xs text-brand-700 bg-white px-2 py-1 rounded border border-slate-200 block break-all font-mono select-all">
                {wifiBaseUrl}/t/{selectedTableForQr.number}
              </code>
            </div>

            <div className="flex gap-2 pt-2">
              <a
                href={`${wifiBaseUrl}/t/${selectedTableForQr.number}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Open Live Table
              </a>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  window.open(
                    `https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=15&data=${encodeURIComponent(`${wifiBaseUrl}/t/${selectedTableForQr.number}`)}`,
                    '_blank'
                  );
                }}
              >
                <Download className="w-4 h-4 mr-1.5" />
                Download Hi-Res
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* All Tables QR Tent Cards Modal */}
      {isAllQrsModalOpen && (
        <Modal
          isOpen={isAllQrsModalOpen}
          onClose={() => setIsAllQrsModalOpen(false)}
          title="Print Table QR Tent Cards"
        >
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <p className="text-sm text-slate-600">
                Place these tent cards on restaurant tables. Customers can scan directly with their phone camera to browse the menu, customize orders, split bills, and play arcade games.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="shrink-0 ml-3"
                onClick={() => window.print()}
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print Cards
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {tables.map((t) => (
                <div
                  key={t.id}
                  className="bg-white p-4 rounded-xl border-2 border-dashed border-slate-300 text-center flex flex-col items-center justify-between shadow-sm hover:border-brand-400 transition-colors"
                >
                  <div className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
                    <span className="flex items-center gap-1 text-brand-600 font-bold">
                      <Utensils className="w-3.5 h-3.5" /> {activeBranch?.name || 'RMS Bistro'}
                    </span>
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                      {t.floor}
                    </span>
                  </div>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=4&data=${encodeURIComponent(`${wifiBaseUrl}/t/${t.number}`)}`}
                    alt={`QR for ${t.number}`}
                    className="w-36 h-36 rounded-lg border border-slate-100 shadow-sm my-1"
                  />

                  <div className="mt-2">
                    <span className="text-xs font-medium text-slate-400 uppercase tracking-widest block">
                      TABLE
                    </span>
                    <span className="text-2xl font-black text-slate-900 tracking-tight">
                      {t.number}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Scan with camera to order & play
                    </p>
                  </div>

                  <a
                    href={`${wifiBaseUrl}/t/${t.number}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 text-xs text-brand-600 hover:text-brand-800 font-medium inline-flex items-center gap-1"
                  >
                    Test table link <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
