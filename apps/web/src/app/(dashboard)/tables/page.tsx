'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { Table, Column } from '@/components/ui/Table';
import { Plus, SquareSlash } from 'lucide-react';
import { TableStatus } from '@rms/constants';

interface TableRow {
  id: string;
  number: string;
  floor: string;
  capacity: number;
  status: TableStatus;
}

export default function TablesPage() {
  const columns: Column<TableRow>[] = [
    { key: 'number', header: 'Table Number', className: 'font-bold text-slate-900' },
    { key: 'floor', header: 'Floor / Section' },
    { key: 'capacity', header: 'Capacity (Seats)' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const styles = {
          [TableStatus.FREE]: 'bg-green-100 text-green-800',
          [TableStatus.OCCUPIED]: 'bg-blue-100 text-blue-800',
          [TableStatus.BILL_REQUESTED]: 'bg-amber-100 text-amber-800',
        };
        return (
          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${styles[row.status]}`}>
            {row.status}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Floor & Tables</h1>
          <p className="text-sm text-slate-500">Realtime floor layout and table occupancy management.</p>
        </div>
        <Button variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          Add Table
        </Button>
      </div>

      <Table
        columns={columns}
        data={[]}
        emptyTitle="No tables configured"
        emptyDescription="Add tables for this branch to enable table mapping and waiter floor view."
      />
    </div>
  );
}
