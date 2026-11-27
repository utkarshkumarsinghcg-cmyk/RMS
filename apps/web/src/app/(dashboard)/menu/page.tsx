'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { Plus, Search, Layers, CheckCircle2, XCircle, Tag, Sliders } from 'lucide-react';

interface MenuItemRow {
  id: string;
  name: string;
  categoryName: string;
  priceInPaise: number;
  taxCategory: 'standard' | 'exempt' | 'special';
  isAvailable: boolean;
  station?: string;
}

interface CategoryRow {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

interface ModifierOptionRow {
  name: string;
  priceInPaise: number;
}

interface ModifierGroupRow {
  id: string;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: ModifierOptionRow[];
}

const initialCategories: CategoryRow[] = [
  { id: 'cat-1', name: 'Main Course', sortOrder: 1, isActive: true },
  { id: 'cat-2', name: 'Appetizers & Starters', sortOrder: 2, isActive: true },
  { id: 'cat-3', name: 'Beverages & Mocktails', sortOrder: 3, isActive: true },
  { id: 'cat-4', name: 'Desserts', sortOrder: 4, isActive: true },
];

const initialMenuItems: MenuItemRow[] = [
  { id: 'item-1', name: 'Paneer Butter Masala', categoryName: 'Main Course', priceInPaise: 38000, taxCategory: 'standard', isAvailable: true, station: 'Main Kitchen' },
  { id: 'item-2', name: 'Garlic Butter Naan', categoryName: 'Main Course', priceInPaise: 6000, taxCategory: 'standard', isAvailable: true, station: 'Main Kitchen' },
  { id: 'item-3', name: 'Crispy Corn & Water Chestnut', categoryName: 'Appetizers & Starters', priceInPaise: 24000, taxCategory: 'standard', isAvailable: true, station: 'Main Kitchen' },
  { id: 'item-4', name: 'Fresh Mint Mojito', categoryName: 'Beverages & Mocktails', priceInPaise: 18000, taxCategory: 'standard', isAvailable: false, station: 'Bar' },
  { id: 'item-5', name: 'Gulab Jamun with Ice Cream', categoryName: 'Desserts', priceInPaise: 15000, taxCategory: 'standard', isAvailable: true, station: 'Dessert Station' },
];

const initialModifierGroups: ModifierGroupRow[] = [
  {
    id: 'mod-1',
    name: 'Spice Level',
    selectionType: 'single',
    minSelections: 1,
    maxSelections: 1,
    options: [
      { name: 'Mild', priceInPaise: 0 },
      { name: 'Medium Spicy', priceInPaise: 0 },
      { name: 'Extra Hot / Desi Spicy', priceInPaise: 0 },
    ],
  },
  {
    id: 'mod-2',
    name: 'Choice of Bread',
    selectionType: 'single',
    minSelections: 1,
    maxSelections: 1,
    options: [
      { name: 'Plain Tandoori Roti', priceInPaise: 3000 },
      { name: 'Butter Tandoori Roti', priceInPaise: 4000 },
      { name: 'Garlic Naan', priceInPaise: 6000 },
      { name: 'Cheese Garlic Naan', priceInPaise: 9000 },
    ],
  },
  {
    id: 'mod-3',
    name: 'Beverage Add-ons',
    selectionType: 'multiple',
    minSelections: 0,
    maxSelections: 3,
    options: [
      { name: 'Extra Mint Leaves', priceInPaise: 1000 },
      { name: 'Chia Seeds', priceInPaise: 2000 },
      { name: 'Extra Scoop Vanilla Ice Cream', priceInPaise: 4000 },
    ],
  },
];

export default function MenuPage() {
  const [activeTab, setActiveTab] = useState<'items' | 'categories' | 'modifiers'>('items');
  const [items, setItems] = useState<MenuItemRow[]>(initialMenuItems);
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories);
  const [modifierGroups, setModifierGroups] = useState<ModifierGroupRow[]>(initialModifierGroups);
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

  // Modifier Group Modal state
  const [isModModalOpen, setIsModModalOpen] = useState(false);
  const [modName, setModName] = useState('');
  const [modSelectionType, setModSelectionType] = useState<'single' | 'multiple'>('single');
  const [modMin, setModMin] = useState('0');
  const [modMax, setModMax] = useState('1');
  const [modOptionName, setModOptionName] = useState('');
  const [modOptionPriceRupees, setModOptionPriceRupees] = useState('0');
  const [modOptionsList, setModOptionsList] = useState<ModifierOptionRow[]>([]);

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
    if (!itemName.trim() || !itemPriceRupees) return;

    setIsSubmitting(true);
    setTimeout(() => {
      const priceInPaise = Math.round(parseFloat(itemPriceRupees) * 100);
      const newItem: MenuItemRow = {
        id: `item-${Date.now()}`,
        name: itemName.trim(),
        categoryName: itemCategory,
        priceInPaise,
        taxCategory: itemTaxCategory,
        isAvailable: true,
        station: 'Main Kitchen',
      };

      setItems((prev) => [...prev, newItem]);
      setIsSubmitting(false);
      setIsItemModalOpen(false);
      setItemName('');
      setItemPriceRupees('');
      toast({
        type: 'success',
        title: 'Dish Created',
        message: `${newItem.name} has been added to ${newItem.categoryName}.`,
      });
    }, 200);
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
      title: 'Category Added',
      message: `${newCat.name} is now available for grouping dishes.`,
    });
  };

  const handleAddOptionToDraft = () => {
    if (!modOptionName.trim()) return;
    const priceInPaise = Math.round(parseFloat(modOptionPriceRupees || '0') * 100);
    setModOptionsList((prev) => [...prev, { name: modOptionName.trim(), priceInPaise }]);
    setModOptionName('');
    setModOptionPriceRupees('0');
  };

  const handleCreateModifierGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim() || modOptionsList.length === 0) {
      toast({
        type: 'error',
        title: 'Validation Error',
        message: 'Modifier group requires a name and at least one option.',
      });
      return;
    }

    const newGroup: ModifierGroupRow = {
      id: `mod-${Date.now()}`,
      name: modName.trim(),
      selectionType: modSelectionType,
      minSelections: parseInt(modMin, 10) || 0,
      maxSelections: parseInt(modMax, 10) || 1,
      options: modOptionsList,
    };

    setModifierGroups((prev) => [...prev, newGroup]);
    setIsModModalOpen(false);
    setModName('');
    setModOptionsList([]);
    toast({
      type: 'success',
      title: 'Modifier Group Created',
      message: `${newGroup.name} created with ${newGroup.options.length} options.`,
    });
  };

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === 'all' || item.categoryName === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const itemColumns: Column<MenuItemRow>[] = [
    { key: 'name', header: 'Dish / Item Name', className: 'font-bold text-slate-900' },
    { key: 'categoryName', header: 'Category' },
    {
      key: 'priceInPaise',
      header: 'Price (INR)',
      className: 'font-semibold',
      render: (row) => `₹${(row.priceInPaise / 100).toFixed(2)}`,
    },
    {
      key: 'taxCategory',
      header: 'Tax Tier',
      render: (row) => {
        const labels = {
          standard: 'Standard (5% GST)',
          exempt: 'Exempt (0%)',
          special: 'Special (18%)',
        };
        return <span className="text-xs text-slate-600">{labels[row.taxCategory]}</span>;
      },
    },
    {
      key: 'station',
      header: 'Station',
      render: (row) => (
        <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
          {row.station || 'Main Kitchen'}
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
      render: () => (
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
            Configure dishes, categories, modifier groups, and live availability (FR-MENU-01 / FR-MENU-02).
          </p>
        </div>
        <div className="flex items-center gap-2">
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
              New Modifier Group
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
              ? 'bg-slate-900 text-white'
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
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Tag className="w-4 h-4" />
          Categories ({categories.length})
        </button>
        <button
          onClick={() => setActiveTab('modifiers')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'modifiers'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Modifier Groups ({modifierGroups.length})
        </button>
      </div>

      {/* Tab 1: Menu Items */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="w-full sm:w-72">
              <Input
                placeholder="Search dish by name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4 text-slate-400" />}
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto ml-auto">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Categories
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap ${
                    selectedCategory === c.name
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <Table
            columns={itemColumns}
            data={filteredItems}
            emptyTitle="No menu items found"
            emptyDescription="Add dishes or adjust filters to view items."
          />
        </div>
      )}

      {/* Tab 2: Categories */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <Table
            columns={categoryColumns}
            data={categories}
            emptyTitle="No categories created"
            emptyDescription="Categories organize your dishes on waiter ordering tablets."
          />
        </div>
      )}

      {/* Tab 3: Modifier Groups */}
      {activeTab === 'modifiers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modifierGroups.map((group) => (
            <div
              key={group.id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-base">{group.name}</h3>
                  <span className="px-2 py-0.5 rounded text-xs font-semibold uppercase bg-slate-100 text-slate-700">
                    {group.selectionType}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Required: {group.minSelections} • Max: {group.maxSelections}
                </p>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Options ({group.options.length})
                  </p>
                  {group.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs py-1 px-2 rounded bg-slate-50"
                    >
                      <span className="font-medium text-slate-800">{opt.name}</span>
                      <span className="font-mono text-slate-600">
                        {opt.priceInPaise === 0 ? 'Free' : `+₹${(opt.priceInPaise / 100).toFixed(2)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Menu Item Modal */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title="Add Food or Beverage Item"
      >
        <form onSubmit={handleCreateItem} className="space-y-4 py-2">
          <Input
            label="Dish Name"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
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
            <Button type="submit" variant="primary" disabled={isSubmitting}>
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

      {/* Add Modifier Group Modal */}
      <Modal
        isOpen={isModModalOpen}
        onClose={() => setIsModModalOpen(false)}
        title="Create Modifier Group"
      >
        <form onSubmit={handleCreateModifierGroup} className="space-y-4 py-2">
          <Input
            label="Modifier Group Name"
            placeholder="e.g. Bread Selection, Spice Level, Add-ons"
            value={modName}
            onChange={(e) => setModName(e.target.value)}
            required
          />

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Type</label>
              <select
                value={modSelectionType}
                onChange={(e) => setModSelectionType(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="single">Single Select</option>
                <option value="multiple">Multiple Select</option>
              </select>
            </div>
            <div>
              <Input
                label="Min Required"
                type="number"
                min="0"
                value={modMin}
                onChange={(e) => setModMin(e.target.value)}
              />
            </div>
            <div>
              <Input
                label="Max Allowed"
                type="number"
                min="1"
                value={modMax}
                onChange={(e) => setModMax(e.target.value)}
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase block">
              Add Options to Group
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Option name (e.g. Extra Cheese)"
                value={modOptionName}
                onChange={(e) => setModOptionName(e.target.value)}
              />
              <Input
                type="number"
                step="0.01"
                placeholder="Extra ₹ (e.g. 20.00)"
                value={modOptionPriceRupees}
                onChange={(e) => setModOptionPriceRupees(e.target.value)}
              />
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleAddOptionToDraft}>
              + Add Option
            </Button>

            {modOptionsList.length > 0 && (
              <div className="mt-2 space-y-1">
                {modOptionsList.map((opt, i) => (
                  <div key={i} className="flex justify-between text-xs bg-white p-1.5 rounded border border-slate-200">
                    <span>{opt.name}</span>
                    <span className="font-mono">₹{(opt.priceInPaise / 100).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Modifier Group
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
