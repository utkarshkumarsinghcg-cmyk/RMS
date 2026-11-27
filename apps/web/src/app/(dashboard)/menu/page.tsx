'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Plus, Search, Layers, CheckCircle2, XCircle, Tag } from 'lucide-react';

interface MenuItemRow {
  id: string;
  name: string;
  categoryName: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special';
  isAvailable: boolean;
}

interface CategoryRow {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

const initialCategories: CategoryRow[] = [
  { id: 'cat-1', name: 'Main Course', sortOrder: 1, isActive: true },
  { id: 'cat-2', name: 'Appetizers & Starters', sortOrder: 2, isActive: true },
  { id: 'cat-3', name: 'Beverages & Mocktails', sortOrder: 3, isActive: true },
  { id: 'cat-4', name: 'Desserts', sortOrder: 4, isActive: true },
];

const initialMenuItems: MenuItemRow[] = [
  { id: 'item-1', name: 'Paneer Butter Masala', categoryName: 'Main Course', priceInPaise: 38000, taxCategory: 'standard', isAvailable: true },
  { id: 'item-2', name: 'Garlic Butter Naan', categoryName: 'Main Course', priceInPaise: 6000, taxCategory: 'standard', isAvailable: true },
  { id: 'item-3', name: 'Crispy Corn & Water Chestnut', categoryName: 'Appetizers & Starters', priceInPaise: 24000, taxCategory: 'standard', isAvailable: true },
  { id: 'item-4', name: 'Fresh Mint Mojito', categoryName: 'Beverages & Mocktails', priceInPaise: 18000, taxCategory: 'standard', isAvailable: false },
  { id: 'item-5', name: 'Gulab Jamun with Ice Cream', categoryName: 'Desserts', priceInPaise: 15000, taxCategory: 'standard', isAvailable: true },
];

export default function MenuPage() {
  const [activeTab, setActiveTab] = useState<'items' | 'categories'>('items');
  const [items, setItems] = useState<MenuItemRow[]>(initialMenuItems);
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const { toast } = useToast();

  // Item Modal state
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('Main Course');
  const [itemPriceRupees, setItemPriceRupees] = useState('');
  const [itemTaxCategory, setItemTaxCategory] = useState<'standard' | 'exempt' | 'special'>('standard');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Category Modal state
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');

  // Toggle item availability (FR-MENU-03 / Sunday 6 requirement)
  const toggleAvailability = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newStatus = !item.isAvailable;
          toast({
            type: newStatus ? 'success' : 'warning',
            title: newStatus ? 'Item Available' : 'Item Marked Out of Stock',
            message: `${item.name} is ${newStatus ? 'now visible' : 'hidden'} on waiter ordering screens.`,
          });
          return { ...item, isAvailable: newStatus };
        }
        return item;
      })
    );
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const pricePaise = Math.round(parseFloat(itemPriceRupees) * 100);

    setTimeout(() => {
      const newItem: MenuItemRow = {
        id: `item-${Date.now()}`,
        name: itemName,
        categoryName: itemCategory,
        priceInPaise: pricePaise,
        taxCategory: itemTaxCategory,
        isAvailable: true,
      };

      setItems((prev) => [newItem, ...prev]);
      setIsItemModalOpen(false);
      setItemName('');
      setItemPriceRupees('');
      setIsSubmitting(false);

      toast({
        type: 'success',
        title: 'Menu Item Created',
        message: `${itemName} saved at ₹${(pricePaise / 100).toFixed(2)} (${pricePaise} paise).`,
      });
    }, 300);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    const newCat: CategoryRow = {
      id: `cat-${Date.now()}`,
      name: catName.trim(),
      sortOrder: categories.length + 1,
      isActive: true,
    };

    setCategories((prev) => [...prev, newCat]);
    setIsCatModalOpen(false);
    setCatName('');

    toast({
      type: 'success',
      title: 'Category Created',
      message: `Category "${newCat.name}" is now ready for menu items.`,
    });
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || item.categoryName === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const itemColumns: Column<MenuItemRow>[] = [
    { key: 'name', header: 'Item Name', className: 'font-semibold text-slate-900' },
    { key: 'categoryName', header: 'Category' },
    {
      key: 'priceInPaise',
      header: 'Price (Rupees & Paise)',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">₹{(row.priceInPaise / 100).toFixed(2)}</span>
          <span className="text-[11px] text-slate-400 block font-mono">({row.priceInPaise} paise)</span>
        </div>
      ),
    },
    {
      key: 'taxCategory',
      header: 'Tax Tier',
      render: (row) => (
        <span className="text-xs uppercase font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
          {row.taxCategory}
        </span>
      ),
    },
    {
      key: 'isAvailable',
      header: 'Ordering Status',
      render: (row) => (
        <button
          onClick={() => toggleAvailability(row.id)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
            row.isAvailable
              ? 'bg-green-100 text-green-800 hover:bg-green-200'
              : 'bg-red-100 text-red-800 hover:bg-red-200'
          }`}
          title="Click to toggle availability on waiter screens"
        >
          {row.isAvailable ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          {row.isAvailable ? 'Available' : 'Out of Stock'}
        </button>
      ),
    },
  ];

  const categoryColumns: Column<CategoryRow>[] = [
    { key: 'sortOrder', header: 'Order #', className: 'font-mono text-xs w-20' },
    { key: 'name', header: 'Category Name', className: 'font-semibold text-slate-900' },
    {
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
          Active
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menu & Catalog</h1>
          <p className="text-sm text-slate-500">
            Configure dishes, categories, taxes, and live floor availability.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'items' ? (
            <Button variant="primary" onClick={() => setIsItemModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Menu Item
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setIsCatModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Category
            </Button>
          )}
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('items')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'items'
              ? 'bg-brand-50 text-brand-700'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          Menu Items ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'categories'
              ? 'bg-brand-50 text-brand-700'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Tag className="w-4 h-4" />
          Categories ({categories.length})
        </button>
      </div>

      {activeTab === 'items' ? (
        <div className="space-y-4">
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="w-full sm:max-w-xs">
              <Input
                placeholder="Search dish or beverage..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="flex items-center gap-2 ml-auto w-full sm:w-auto">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Table columns={itemColumns} data={filteredItems} />
        </div>
      ) : (
        <div className="space-y-4">
          <Table columns={categoryColumns} data={categories} />
        </div>
      )}

      {/* Add Menu Item Modal */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title="Add New Menu Item"
        description="Prices are recomputed and stored as integer paise on the server."
      >
        <form onSubmit={handleCreateItem} className="space-y-4 py-2">
          <Input
            label="Item Name"
            placeholder="e.g. Paneer Butter Masala"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-700">Category</label>
              <select
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Price in Rupees (₹)"
              type="number"
              step="0.01"
              min="0"
              placeholder="e.g. 380.00"
              value={itemPriceRupees}
              onChange={(e) => setItemPriceRupees(e.target.value)}
              helperText={`Will be stored as ${Math.round((parseFloat(itemPriceRupees) || 0) * 100)} paise`}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">Tax Category</label>
            <select
              value={itemTaxCategory}
              onChange={(e) => setItemTaxCategory(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="standard">Standard Tax (5% GST)</option>
              <option value="exempt">Tax Exempt (0%)</option>
              <option value="special">Special Liquor Tax (18%)</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Save Dish
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Category Modal */}
      <Modal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title="Add Food & Beverage Category"
        description="Categories group your dishes on waiter and kitchen screens."
      >
        <form onSubmit={handleCreateCategory} className="space-y-4 py-2">
          <Input
            label="Category Name"
            placeholder="e.g. Desserts, Soups, Mocktails"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
