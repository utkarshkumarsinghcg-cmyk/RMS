'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch, formatPaise } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Plus, Search, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

interface MenuItemRow {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description?: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special';
  station?: string;
  isAvailable: boolean;
}

interface CategoryRow {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

interface ModifierGroupRow {
  id: string;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: { id?: string; name: string; priceInPaise: number; isAvailable?: boolean }[];
}

export default function MenuPage() {
  const { activeBranch } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'items' | 'categories' | 'modifiers'>('items');
  const [items, setItems] = useState<MenuItemRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modifierGroups, setModifierGroups] = useState<ModifierGroupRow[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemPriceRupees, setItemPriceRupees] = useState('');
  const [itemTaxCategory, setItemTaxCategory] = useState<'standard' | 'exempt' | 'special'>('standard');
  const [itemStation, setItemStation] = useState('kitchen');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');

  const [isModModalOpen, setIsModModalOpen] = useState(false);
  const [modName, setModName] = useState('');
  const [modOptionName, setModOptionName] = useState('');
  const [modOptionPriceRupees, setModOptionPriceRupees] = useState('0');

  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [itemsRes, catsRes, modsRes] = await Promise.all([
        apiFetch<MenuItemRow[]>('/menu/items'),
        apiFetch<CategoryRow[]>('/menu/categories'),
        apiFetch<ModifierGroupRow[]>('/modifiers'),
      ]);
      const catList = Array.isArray(catsRes) ? catsRes : [];
      setItems(Array.isArray(itemsRes) ? itemsRes : []);
      setCategories(catList);
      setModifierGroups(Array.isArray(modsRes) ? modsRes : []);
      if (catList[0] && !itemCategoryId) setItemCategoryId(catList[0].id);
    } catch (err: any) {
      setError(err?.message || 'Unable to load menu catalog');
    } finally {
      setIsLoading(false);
    }
  }, [activeBranch?.id, itemCategoryId]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const toggleAvailability = async (item: MenuItemRow) => {
    try {
      const updated = await apiFetch<{ isAvailable: boolean }>(`/menu/items/${item.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !item.isAvailable }),
      });
      setItems((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, isAvailable: updated.isAvailable } : m))
      );
      toast({
        type: 'success',
        title: updated.isAvailable ? 'Item Back in Stock' : 'Item Marked 86 (Out of Stock)',
        message: `${item.name} availability updated across POS & KDS.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update Failed', message: err?.message || 'Unable to update stock' });
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceInPaise = Math.round(Number(itemPriceRupees) * 100);
    if (!Number.isFinite(priceInPaise) || priceInPaise < 0) {
      toast({ type: 'error', title: 'Invalid Price', message: 'Enter a valid price in INR.' });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch('/menu/items', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: itemCategoryId,
          name: itemName.trim(),
          priceInPaise,
          taxCategory: itemTaxCategory,
          station: itemStation,
          isAvailable: true,
        }),
      });
      setIsItemModalOpen(false);
      setItemName('');
      setItemPriceRupees('');
      await loadCatalog();
      toast({ type: 'success', title: 'Menu Item Created', message: `${itemName} added to catalog.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Create Failed', message: err?.message || 'Unable to create menu item' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setIsSubmitting(true);
    try {
      await apiFetch('/menu/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim(), sortOrder: categories.length + 1 }),
      });
      setIsCatModalOpen(false);
      setCatName('');
      await loadCatalog();
      toast({ type: 'success', title: 'Category Created', message: `${catName} added.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Create Failed', message: err?.message || 'Unable to create category' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateModifier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim() || !modOptionName.trim()) return;
    const priceInPaise = Math.round(Number(modOptionPriceRupees || '0') * 100);
    setIsSubmitting(true);
    try {
      await apiFetch('/modifiers', {
        method: 'POST',
        body: JSON.stringify({
          name: modName.trim(),
          selectionType: 'multiple',
          minSelections: 0,
          maxSelections: 3,
          options: [{ name: modOptionName.trim(), priceInPaise, isAvailable: true }],
        }),
      });
      setIsModModalOpen(false);
      setModName('');
      setModOptionName('');
      setModOptionPriceRupees('0');
      await loadCatalog();
      toast({ type: 'success', title: 'Modifier Group Created', message: `${modName} saved.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Create Failed', message: err?.message || 'Unable to create modifier group' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'all' || item.categoryId === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const itemColumns: Column<MenuItemRow>[] = [
    {
      key: 'name',
      header: 'Dish Name',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.name}</div>
          <div className="text-xs text-slate-500 capitalize">
            {row.categoryName} · {row.station || 'kitchen'}
          </div>
        </div>
      ),
    },
    {
      key: 'priceInPaise',
      header: 'Price',
      render: (row) => <span className="font-bold text-slate-900">{formatPaise(row.priceInPaise)}</span>,
    },
    {
      key: 'taxCategory',
      header: 'Tax',
      render: (row) => <span className="text-xs uppercase font-medium text-slate-600">{row.taxCategory}</span>,
    },
    {
      key: 'isAvailable',
      header: 'Stock Status',
      render: (row) => (
        <button
          type="button"
          onClick={() => toggleAvailability(row)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
            row.isAvailable
              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
          }`}
        >
          {row.isAvailable ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          {row.isAvailable ? 'Available' : 'Out of Stock (86)'}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menu Catalog &amp; Modifiers</h1>
          <p className="text-sm text-slate-500">
            Integer-paise pricing, kitchen station routing, categories &amp; live 86 toggles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadCatalog} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {activeTab === 'items' && (
            <Button variant="primary" onClick={() => setIsItemModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Menu Item
            </Button>
          )}
          {activeTab === 'categories' && (
            <Button variant="primary" onClick={() => setIsCatModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Category
            </Button>
          )}
          {activeTab === 'modifiers' && (
            <Button variant="primary" onClick={() => setIsModModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Modifier Group
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        {[
          { id: 'items', label: `Menu Items (${items.length})` },
          { id: 'categories', label: `Categories (${categories.length})` },
          { id: 'modifiers', label: `Modifiers (${modifierGroups.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <ErrorState title="Could not load catalog" message={error} onRetry={loadCatalog} />}

      {!error && activeTab === 'items' && (
        <>
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  selectedCategory === 'all' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    selectedCategory === cat.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
          </div>

          <Table
            columns={itemColumns}
            data={filteredItems}
            isLoading={isLoading}
            emptyTitle="No menu items found"
            emptyDescription="Create categories first, then add your menu dishes."
          />
        </>
      )}

      {!error && activeTab === 'categories' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div key={cat.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="font-bold text-slate-900">{cat.name}</div>
              <div className="text-xs text-slate-500 mt-1">Sort Order: {cat.sortOrder}</div>
            </div>
          ))}
        </div>
      )}

      {!error && activeTab === 'modifiers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modifierGroups.map((group) => (
            <div key={group.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">{group.name}</h3>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                  {group.selectionType} ({group.minSelections}–{group.maxSelections})
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt, idx) => (
                  <span
                    key={opt.id || idx}
                    className="text-xs bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg font-medium"
                  >
                    {opt.name} · {formatPaise(opt.priceInPaise)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Item Modal */}
      <Modal isOpen={isItemModalOpen} onClose={() => setIsItemModalOpen(false)} title="Add Menu Item">
        <form onSubmit={handleCreateItem} className="space-y-4">
          <Input
            label="Dish Name"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            required
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
            <select
              value={itemCategoryId}
              onChange={(e) => setItemCategoryId(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Price (₹)"
              type="number"
              step="0.01"
              min="0"
              value={itemPriceRupees}
              onChange={(e) => setItemPriceRupees(e.target.value)}
              required
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Station</label>
              <select
                value={itemStation}
                onChange={(e) => setItemStation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="kitchen">Main Kitchen</option>
                <option value="bar">Bar &amp; Drinks</option>
                <option value="grill">Grill</option>
                <option value="bakery">Bakery</option>
                <option value="beverage">Beverage</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tax Category</label>
            <select
              value={itemTaxCategory}
              onChange={(e) => setItemTaxCategory(e.target.value as any)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="standard">Standard (5% GST)</option>
              <option value="exempt">Exempt (0%)</option>
              <option value="special">Special</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Create Item
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Category Modal */}
      <Modal isOpen={isCatModalOpen} onClose={() => setIsCatModalOpen(false)} title="Add Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input
            label="Category Name"
            placeholder="e.g. Desserts, Mocktails"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Modifier Group Modal */}
      <Modal isOpen={isModModalOpen} onClose={() => setIsModModalOpen(false)} title="Add Modifier Group">
        <form onSubmit={handleCreateModifier} className="space-y-4">
          <Input label="Group Name" placeholder="e.g. Add-ons" value={modName} onChange={(e) => setModName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Option Name" placeholder="e.g. Extra Cheese" value={modOptionName} onChange={(e) => setModOptionName(e.target.value)} required />
            <Input label="Price (₹)" type="number" step="0.01" min="0" value={modOptionPriceRupees} onChange={(e) => setModOptionPriceRupees(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Save Modifier
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
