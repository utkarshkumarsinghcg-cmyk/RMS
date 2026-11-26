'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { Plus, Search, Layers } from 'lucide-react';

interface MenuItemRow {
  id: string;
  name: string;
  category: string;
  priceInPaise: number;
  taxCategory: string;
  isAvailable: boolean;
}

export default function MenuPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const columns: Column<MenuItemRow>[] = [
    { key: 'name', header: 'Item Name', className: 'font-semibold text-slate-800' },
    { key: 'category', header: 'Category' },
    {
      key: 'priceInPaise',
      header: 'Price (paise)',
      render: (row) => `₹${(row.priceInPaise / 100).toFixed(2)}`,
    },
    { key: 'taxCategory', header: 'Tax' },
    {
      key: 'isAvailable',
      header: 'Availability',
      render: (row) => (
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            row.isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}
        >
          {row.isAvailable ? 'Available' : 'Unavailable'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menu & Catalog</h1>
          <p className="text-sm text-slate-500">Configure dishes, beverage categories, modifiers, and availability.</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          Add Menu Item
        </Button>
      </div>

      <Table
        columns={columns}
        data={[]}
        emptyTitle="No menu items configured"
        emptyDescription="Get started by creating categories and your first dish or beverage."
      />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add New Menu Item"
        description="Prices are stored strictly in integer paise on the backend."
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setIsModalOpen(false)}>
              Save Item
            </Button>
          </>
        }
      >
        <div className="space-y-4 py-2">
          <Input label="Item Name" placeholder="e.g. Butter Chicken" />
          <Input label="Price (in Rupees)" placeholder="e.g. 350.00" helperText="Will be stored as 35000 paise" />
        </div>
      </Modal>
    </div>
  );
}
