'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { DefaultKitchenStations } from '@rms/constants';
import { Plus, Search, CheckCircle2, XCircle, RefreshCw, Edit2, Trash2 } from 'lucide-react';

interface MenuItemRow {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description?: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special';
  station?: string;
  isVeg?: boolean;
  prepTimeMinutes?: number;
  calories?: number;
  isPopular?: boolean;
  imageUrl?: string;
  isAvailable: boolean;
  modifierGroupIds?: string[];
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

interface ModifierOptionDraft {
  name: string;
  priceMajor: string;
}

export default function MenuPage() {
  const { activeBranch, business, formatMoney } = useAuth();
  const { toast } = useToast();

  const stations =
    business?.kitchenStations && business.kitchenStations.length > 0
      ? business.kitchenStations
      : [...DefaultKitchenStations];

  const [activeTab, setActiveTab] = useState<'items' | 'categories' | 'modifiers'>('items');
  const [items, setItems] = useState<MenuItemRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modifierGroups, setModifierGroups] = useState<ModifierGroupRow[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Item Modal state (Create & Edit)
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemRow | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemPriceMajor, setItemPriceMajor] = useState('');
  const [itemTaxCategory, setItemTaxCategory] = useState<'standard' | 'exempt' | 'special'>('standard');
  const [itemStation, setItemStation] = useState(stations[0]?.id || 'kitchen');
  const [itemIsVeg, setItemIsVeg] = useState(true);
  const [itemPrepTime, setItemPrepTime] = useState('15');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemIsPopular, setItemIsPopular] = useState(false);
  const [itemModifierGroupIds, setItemModifierGroupIds] = useState<string[]>([]);

  // Category Modal state (Create & Edit)
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRow | null>(null);
  const [catName, setCatName] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('0');

  // Modifier Modal state (Create & Edit)
  const [isModModalOpen, setIsModModalOpen] = useState(false);
  const [editingMod, setEditingMod] = useState<ModifierGroupRow | null>(null);
  const [modName, setModName] = useState('');
  const [modSelectionType, setModSelectionType] = useState<'single' | 'multiple'>('multiple');
  const [modOptions, setModOptions] = useState<ModifierOptionDraft[]>([{ name: '', priceMajor: '0' }]);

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

  const openCreateItem = () => {
    setEditingItem(null);
    setItemName('');
    setItemDescription('');
    setItemCategoryId(categories[0]?.id || '');
    setItemPriceMajor('');
    setItemTaxCategory('standard');
    setItemStation(stations[0]?.id || 'kitchen');
    setItemIsVeg(true);
    setItemPrepTime('15');
    setItemImageUrl('');
    setItemIsPopular(false);
    setItemModifierGroupIds([]);
    setIsItemModalOpen(true);
  };

  const openEditItem = (row: MenuItemRow) => {
    setEditingItem(row);
    setItemName(row.name);
    setItemDescription(row.description || '');
    setItemCategoryId(row.categoryId);
    setItemPriceMajor((row.priceInPaise / 100).toFixed(2));
    setItemTaxCategory(row.taxCategory || 'standard');
    setItemStation(row.station || stations[0]?.id || 'kitchen');
    setItemIsVeg(row.isVeg !== false);
    setItemPrepTime(String(row.prepTimeMinutes ?? 15));
    setItemImageUrl(row.imageUrl || '');
    setItemIsPopular(Boolean(row.isPopular));
    setItemModifierGroupIds(row.modifierGroupIds || []);
    setIsItemModalOpen(true);
  };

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
        message: `${item.name} availability updated across POS, QR & KDS.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update Failed', message: err?.message || 'Unable to update stock' });
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceInPaise = Math.round(Number(itemPriceMajor) * 100);
    if (!Number.isFinite(priceInPaise) || priceInPaise < 0) {
      toast({ type: 'error', title: 'Invalid Price', message: 'Enter a valid non-negative price.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        categoryId: itemCategoryId,
        name: itemName.trim(),
        description: itemDescription.trim() || undefined,
        priceInPaise,
        taxCategory: itemTaxCategory,
        station: itemStation,
        isVeg: itemIsVeg,
        prepTimeMinutes: Math.max(1, Number(itemPrepTime) || 15),
        isPopular: itemIsPopular,
        imageUrl: itemImageUrl.trim(),
        modifierGroupIds: itemModifierGroupIds,
      };

      if (editingItem) {
        await apiFetch(`/menu/items/${editingItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'Menu Item Updated', message: `${itemName} changes saved.` });
      } else {
        await apiFetch('/menu/items', {
          method: 'POST',
          body: JSON.stringify({ ...payload, isAvailable: true }),
        });
        toast({ type: 'success', title: 'Menu Item Created', message: `${itemName} added to catalog.` });
      }

      setIsItemModalOpen(false);
      await loadCatalog();
    } catch (err: any) {
      toast({ type: 'error', title: 'Save Failed', message: err?.message || 'Unable to save menu item' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = async (row: MenuItemRow) => {
    try {
      await apiFetch(`/menu/items/${row.id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== row.id));
      toast({ type: 'success', title: 'Menu Item Deleted', message: `${row.name} removed.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', message: err?.message || 'Unable to delete item' });
    }
  };

  const openCreateCategory = () => {
    setEditingCat(null);
    setCatName('');
    setCatSortOrder(String(categories.length + 1));
    setIsCatModalOpen(true);
  };

  const openEditCategory = (cat: CategoryRow) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatSortOrder(String(cat.sortOrder ?? 0));
    setIsCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setIsSubmitting(true);
    try {
      const payload = { name: catName.trim(), sortOrder: Number(catSortOrder) || 0 };
      if (editingCat) {
        await apiFetch(`/menu/categories/${editingCat.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'Category Updated', message: `${catName} saved.` });
      } else {
        await apiFetch('/menu/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'Category Created', message: `${catName} added.` });
      }
      setIsCatModalOpen(false);
      await loadCatalog();
    } catch (err: any) {
      toast({ type: 'error', title: 'Save Failed', message: err?.message || 'Unable to save category' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryRow) => {
    try {
      await apiFetch(`/menu/categories/${cat.id}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast({ type: 'success', title: 'Category Removed', message: `${cat.name} deleted.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', message: err?.message || 'Ensure category has no items first' });
    }
  };

  const openCreateModifier = () => {
    setEditingMod(null);
    setModName('');
    setModSelectionType('multiple');
    setModOptions([{ name: '', priceMajor: '0' }]);
    setIsModModalOpen(true);
  };

  const openEditModifier = (group: ModifierGroupRow) => {
    setEditingMod(group);
    setModName(group.name);
    setModSelectionType(group.selectionType || 'multiple');
    setModOptions(
      (group.options || []).map((opt) => ({
        name: opt.name,
        priceMajor: (opt.priceInPaise / 100).toFixed(2),
      }))
    );
    setIsModModalOpen(true);
  };

  const handleSaveModifier = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOptions = modOptions
      .filter((o) => o.name.trim())
      .map((o) => ({
        name: o.name.trim(),
        priceInPaise: Math.max(0, Math.round(Number(o.priceMajor || '0') * 100)),
        isAvailable: true,
      }));
    if (!modName.trim() || cleanedOptions.length === 0) {
      toast({ type: 'error', title: 'Validation Error', message: 'Enter group name and at least one option.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: modName.trim(),
        selectionType: modSelectionType,
        minSelections: modSelectionType === 'single' ? 1 : 0,
        maxSelections: modSelectionType === 'single' ? 1 : cleanedOptions.length,
        options: cleanedOptions,
      };
      if (editingMod) {
        await apiFetch(`/modifiers/${editingMod.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'Modifier Group Updated', message: `${modName} updated.` });
      } else {
        await apiFetch('/modifiers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast({ type: 'success', title: 'Modifier Group Created', message: `${modName} saved.` });
      }
      setIsModModalOpen(false);
      await loadCatalog();
    } catch (err: any) {
      toast({ type: 'error', title: 'Save Failed', message: err?.message || 'Unable to save modifier group' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteModifier = async (group: ModifierGroupRow) => {
    try {
      await apiFetch(`/modifiers/${group.id}`, { method: 'DELETE' });
      setModifierGroups((prev) => prev.filter((g) => g.id !== group.id));
      toast({ type: 'success', title: 'Modifier Deleted', message: `${group.name} deleted.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', message: err?.message || 'Unable to delete modifier group' });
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
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
              row.isVeg !== false ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
            title={row.isVeg !== false ? 'Vegetarian' : 'Non-Vegetarian'}
          />
          <div>
            <div className="font-semibold text-slate-900">
              {row.name}
              {row.isPopular && (
                <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  Popular
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 capitalize">
              {row.categoryName} · {stations.find((s) => s.id === row.station)?.label || row.station || 'kitchen'} ·{' '}
              {row.prepTimeMinutes ?? 15}m
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'priceInPaise',
      header: 'Price',
      render: (row) => <span className="font-bold text-slate-900">{formatMoney(row.priceInPaise)}</span>,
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
    {
      key: 'id',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => openEditItem(row)} title="Edit item">
            <Edit2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDeleteItem(row)}
            className="text-rose-600 border-rose-200 hover:bg-rose-50"
            title="Delete item"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menu Catalog &amp; Modifiers</h1>
          <p className="text-sm text-slate-500">
            Create your categories, dishes, add-on modifiers, prep stations &amp; live 86 toggles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadCatalog} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {activeTab === 'items' && (
            <Button variant="primary" onClick={openCreateItem}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Menu Item
            </Button>
          )}
          {activeTab === 'categories' && (
            <Button variant="primary" onClick={openCreateCategory}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Category
            </Button>
          )}
          {activeTab === 'modifiers' && (
            <Button variant="primary" onClick={openCreateModifier}>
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
            emptyDescription="Create categories first, then add your restaurant's dishes."
          />
        </>
      )}

      {!error && activeTab === 'categories' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div key={cat.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-slate-900">{cat.name}</div>
                <div className="text-xs text-slate-500 mt-1">Sort Order: {cat.sortOrder}</div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => openEditCategory(cat)}>
                  <Edit2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteCategory(cat)}
                  className="text-rose-600 border-rose-200 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!error && activeTab === 'modifiers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modifierGroups.map((group) => (
            <div key={group.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{group.name}</h3>
                  <span className="text-[11px] text-slate-500 uppercase">
                    {group.selectionType} ({group.minSelections}–{group.maxSelections})
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => openEditModifier(group)}>
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteModifier(group)}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt, idx) => (
                  <span
                    key={opt.id || idx}
                    className="text-xs bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg font-medium"
                  >
                    {opt.name} · {formatMoney(opt.priceInPaise)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Item Modal */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={editingItem ? `Edit Dish: ${editingItem.name}` : 'Add Menu Item'}
      >
        <form onSubmit={handleSaveItem} className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1">
          <Input label="Dish Name" value={itemName} onChange={(e) => setItemName(e.target.value)} required />
          <Input
            label="Description (shown on QR & Customer Menu)"
            placeholder="Ingredients, taste notes, portion size..."
            value={itemDescription}
            onChange={(e) => setItemDescription(e.target.value)}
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
              label={`Price (${business?.currency || 'INR'})`}
              type="number"
              step="0.01"
              min="0"
              value={itemPriceMajor}
              onChange={(e) => setItemPriceMajor(e.target.value)}
              required
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Preparation Station</label>
              <select
                value={itemStation}
                onChange={(e) => setItemStation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tax</label>
              <select
                value={itemTaxCategory}
                onChange={(e) => setItemTaxCategory(e.target.value as any)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="standard">Standard</option>
                <option value="exempt">Exempt</option>
                <option value="special">Special</option>
              </select>
            </div>
            <Input
              label="Prep Time (m)"
              type="number"
              min="1"
              max="180"
              value={itemPrepTime}
              onChange={(e) => setItemPrepTime(e.target.value)}
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Dietary</label>
              <select
                value={itemIsVeg ? 'veg' : 'non_veg'}
                onChange={(e) => setItemIsVeg(e.target.value === 'veg')}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="veg">Veg</option>
                <option value="non_veg">Non-Veg</option>
              </select>
            </div>
          </div>

          <Input
            label="Photo URL (optional)"
            placeholder="https://images.unsplash.com/..."
            value={itemImageUrl}
            onChange={(e) => setItemImageUrl(e.target.value)}
          />

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={itemIsPopular}
              onChange={(e) => setItemIsPopular(e.target.checked)}
              className="rounded border-slate-300 text-brand-600"
            />
            Highlight as Bestseller / Popular on QR Menu
          </label>

          {modifierGroups.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-700 mb-1.5">Attach Modifier Groups</div>
              <div className="grid grid-cols-2 gap-2">
                {modifierGroups.map((g) => {
                  const checked = itemModifierGroupIds.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className="flex items-center gap-2 text-xs p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setItemModifierGroupIds((prev) =>
                            e.target.checked ? [...prev, g.id] : prev.filter((id) => id !== g.id)
                          );
                        }}
                      />
                      <span className="truncate font-medium">{g.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingItem ? 'Save Changes' : 'Create Item'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Category Modal */}
      <Modal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <Input
            label="Category Name"
            placeholder="e.g. Desserts, Mocktails"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />
          <Input
            label="Display Sort Order"
            type="number"
            value={catSortOrder}
            onChange={(e) => setCatSortOrder(e.target.value)}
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

      {/* Add / Edit Modifier Group Modal */}
      <Modal
        isOpen={isModModalOpen}
        onClose={() => setIsModModalOpen(false)}
        title={editingMod ? `Edit Modifier Group: ${editingMod.name}` : 'Add Modifier Group'}
      >
        <form onSubmit={handleSaveModifier} className="space-y-4">
          <Input label="Group Name" placeholder="e.g. Crust Size / Add-ons" value={modName} onChange={(e) => setModName(e.target.value)} required />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Selection Type</label>
            <select
              value={modSelectionType}
              onChange={(e) => setModSelectionType(e.target.value as 'single' | 'multiple')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="single">Single Choice (Radio)</option>
              <option value="multiple">Multiple Choices (Checkboxes)</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Options</span>
              <button
                type="button"
                onClick={() => setModOptions((prev) => [...prev, { name: '', priceMajor: '0' }])}
                className="text-xs font-bold text-brand-600 hover:text-brand-700"
              >
                + Add Option
              </button>
            </div>
            {modOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input
                  placeholder="Option name (e.g. Extra Cheese)"
                  value={opt.name}
                  onChange={(e) =>
                    setModOptions((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                  }
                  required
                />
                <div className="w-28 shrink-0">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Price"
                    value={opt.priceMajor}
                    onChange={(e) =>
                      setModOptions((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, priceMajor: e.target.value } : r))
                      )
                    }
                    required
                  />
                </div>
                {modOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setModOptions((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Save Modifier Group
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
