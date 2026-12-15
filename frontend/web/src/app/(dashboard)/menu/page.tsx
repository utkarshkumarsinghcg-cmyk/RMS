'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CircleAlert,
  Layers,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  Pencil,
  X,
} from 'lucide-react';
import { Permissions } from '@rms/constants';
import { useAuth } from '@/context/AuthContext';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import type { ApiCategory, ApiMenuItem, ApiModifierGroup } from '@/lib/types';
import { paiseToRupees, rupeesToPaise, titleCase } from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea, Toggle, Checkbox } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type MenuTab = 'dishes' | 'categories' | 'modifiers';
type AvailabilityFilter = 'all' | 'available' | 'unavailable';

interface DishFormState {
  categoryId: string;
  name: string;
  description: string;
  price: string;
  taxCategory: string;
  station: string;
  isVeg: boolean;
  prepTimeMinutes: string;
  calories: string;
  isPopular: boolean;
  imageUrl: string;
  isAvailable: boolean;
  modifierGroupIds: string[];
}

interface CategoryFormState {
  name: string;
  sortOrder: string;
  isActive: boolean;
}

interface ModifierOptionRow {
  name: string;
  price: string;
}

interface ModifierFormState {
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: string;
  maxSelections: string;
  options: ModifierOptionRow[];
}

const emptyDish: DishFormState = {
  categoryId: '',
  name: '',
  description: '',
  price: '',
  taxCategory: 'standard',
  station: 'kitchen',
  isVeg: true,
  prepTimeMinutes: '15',
  calories: '',
  isPopular: false,
  imageUrl: '',
  isAvailable: true,
  modifierGroupIds: [],
};

const emptyCategory: CategoryFormState = { name: '', sortOrder: '0', isActive: true };

const emptyModifier: ModifierFormState = {
  name: '',
  selectionType: 'single',
  minSelections: '0',
  maxSelections: '1',
  options: [{ name: '', price: '0' }],
};

const taxCategoryOptions = [
  { value: 'standard', label: 'Standard' },
  { value: 'special', label: 'Special' },
  { value: 'exempt', label: 'Exempt' },
];

export default function MenuPage() {
  const { hasPermission, feature, formatMoney, business, activeBranch } = useAuth();
  const { success, error: toastError } = useToast();

  const canView = hasPermission(Permissions.MENU_VIEW);
  const canManage = hasPermission(Permissions.MENU_MANAGE);
  const branchId = activeBranch?.id;
  const currency = business?.currency || 'INR';

  const items = useAsync<ApiMenuItem[]>(
    () => api.get(`/menu/items${buildQuery({ limit: 100 })}`),
    [branchId],
    { enabled: canView }
  );
  const categories = useAsync<ApiCategory[]>(() => api.get('/menu/categories'), [branchId], {
    enabled: canView,
  });
  const modifiers = useAsync<ApiModifierGroup[]>(() => api.get('/modifiers'), [branchId], {
    enabled: canView,
  });

  const [tab, setTab] = useState<MenuTab>('dishes');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [dishOpen, setDishOpen] = useState(false);
  const [dishTarget, setDishTarget] = useState<ApiMenuItem | null>(null);
  const [dishForm, setDishForm] = useState<DishFormState>(emptyDish);
  const [dishError, setDishError] = useState<string | null>(null);
  const [savingDish, setSavingDish] = useState(false);

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryTarget, setCategoryTarget] = useState<ApiCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>(emptyCategory);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);

  const [modifierOpen, setModifierOpen] = useState(false);
  const [modifierTarget, setModifierTarget] = useState<ApiModifierGroup | null>(null);
  const [modifierForm, setModifierForm] = useState<ModifierFormState>(emptyModifier);
  const [modifierError, setModifierError] = useState<string | null>(null);
  const [savingModifier, setSavingModifier] = useState(false);

  const [removing, setRemoving] = useState<{ kind: 'item' | 'category' | 'modifier'; id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const itemRows = useMemo(() => items.data || [], [items.data]);
  const categoryRows = useMemo(
    () => [...(categories.data || [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories.data]
  );
  const modifierRows = modifiers.data || [];

  const stationOptions = useMemo(() => {
    const fromBusiness = (business?.kitchenStations || []).map((s) => s.label || s.id).filter(Boolean);
    const fallbacks = ['kitchen', 'bar', 'tandoor', 'dessert', 'beverages'];
    return Array.from(new Set([...fromBusiness, ...fallbacks]));
  }, [business?.kitchenStations]);

  const counts = useMemo(
    () => ({
      dishes: itemRows.length,
      onMenu: itemRows.filter((i) => i.isAvailable).length,
      offMenu: itemRows.filter((i) => !i.isAvailable).length,
      categories: categoryRows.length,
      modifiers: modifierRows.length,
    }),
    [itemRows, categoryRows, modifierRows]
  );

  const averagePrice = itemRows.length
    ? Math.round(itemRows.reduce((acc, i) => acc + i.priceInPaise, 0) / itemRows.length)
    : 0;

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return itemRows.filter((item) => {
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (availability === 'available' && !item.isAvailable) return false;
      if (availability === 'unavailable' && item.isAvailable) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        (item.description || '').toLowerCase().includes(term) ||
        (item.categoryName || '').toLowerCase().includes(term)
      );
    });
  }, [itemRows, categoryFilter, availability, search]);

  const board = useMemo(() => {
    return categoryRows
      .map((category) => ({
        category,
        rows: filteredItems
          .filter((item) => item.categoryId === category.id)
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((group) => group.rows.length > 0);
  }, [categoryRows, filteredItems]);

  const uncategorized = useMemo(() => {
    const known = new Set(categoryRows.map((c) => c.id));
    return filteredItems.filter((item) => !known.has(item.categoryId));
  }, [filteredItems, categoryRows]);

  const refreshMenu = async () => {
    await Promise.all([items.refresh(true), categories.refresh(true), modifiers.refresh(true)]);
  };

  const openCreateDish = (categoryId?: string) => {
    setDishTarget(null);
    setDishForm({
      ...emptyDish,
      categoryId: categoryId || (categoryFilter !== 'all' ? categoryFilter : categoryRows[0]?.id || ''),
      station: stationOptions[0] || 'kitchen',
    });
    setDishError(null);
    setDishOpen(true);
  };

  const openEditDish = (item: ApiMenuItem) => {
    setDishTarget(item);
    setDishForm({
      categoryId: item.categoryId,
      name: item.name,
      description: item.description || '',
      price: paiseToRupees(item.priceInPaise),
      taxCategory: item.taxCategory || 'standard',
      station: item.station || 'kitchen',
      isVeg: item.isVeg !== false,
      prepTimeMinutes: String(item.prepTimeMinutes ?? 15),
      calories: item.calories !== undefined ? String(item.calories) : '',
      isPopular: item.isPopular === true,
      imageUrl: item.imageUrl || '',
      isAvailable: item.isAvailable !== false,
      modifierGroupIds: item.modifierGroupIds || [],
    });
    setDishError(null);
    setDishOpen(true);
  };

  const submitDish = async () => {
    if (!dishForm.name.trim()) {
      setDishError('Give the dish a name.');
      return;
    }
    if (!dishForm.categoryId) {
      setDishError('Choose a category for this dish.');
      return;
    }
    const priceInPaise = rupeesToPaise(dishForm.price);
    if (!Number.isFinite(priceInPaise) || priceInPaise <= 0) {
      setDishError('Enter a price greater than zero.');
      return;
    }
    const prep = Number(dishForm.prepTimeMinutes);
    if (!Number.isInteger(prep) || prep < 1 || prep > 180) {
      setDishError('Prep time needs to be between 1 and 180 minutes.');
      return;
    }
    setSavingDish(true);
    setDishError(null);
    const payload: Record<string, unknown> = {
      categoryId: dishForm.categoryId,
      name: dishForm.name.trim(),
      description: dishForm.description.trim() || undefined,
      priceInPaise,
      taxCategory: dishForm.taxCategory,
      station: dishForm.station.trim() || 'kitchen',
      isVeg: dishForm.isVeg,
      prepTimeMinutes: prep,
      calories: dishForm.calories.trim() ? Number(dishForm.calories) : undefined,
      isPopular: dishForm.isPopular,
      imageUrl: dishForm.imageUrl.trim() || undefined,
      isAvailable: dishForm.isAvailable,
      modifierGroupIds: dishForm.modifierGroupIds,
    };
    try {
      if (dishTarget) {
        await api.patch(`/menu/items/${dishTarget.id}`, payload);
        success('Dish updated', `${payload.name} is saved to the menu.`);
      } else {
        await api.post('/menu/items', payload);
        success('Dish added', `${payload.name} is on the menu.`);
      }
      setDishOpen(false);
      await refreshMenu();
    } catch (err) {
      setDishError(errorMessage(err));
    } finally {
      setSavingDish(false);
    }
  };

  const toggleAvailability = async (item: ApiMenuItem) => {
    setTogglingId(item.id);
    try {
      await api.patch(`/menu/items/${item.id}/availability`, { isAvailable: !item.isAvailable });
      success(
        item.isAvailable ? 'Taken off the menu' : 'Back on the menu',
        `${item.name} is ${item.isAvailable ? 'hidden from' : 'visible to'} guests and the counter.`
      );
      await items.refresh(true);
    } catch (err) {
      toastError('Could not change availability', errorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const openCreateCategory = () => {
    setCategoryTarget(null);
    setCategoryForm({ ...emptyCategory, sortOrder: String(categoryRows.length) });
    setCategoryError(null);
    setCategoryOpen(true);
  };

  const openEditCategory = (category: ApiCategory) => {
    setCategoryTarget(category);
    setCategoryForm({
      name: category.name,
      sortOrder: String(category.sortOrder),
      isActive: category.isActive !== false,
    });
    setCategoryError(null);
    setCategoryOpen(true);
  };

  const submitCategory = async () => {
    if (!categoryForm.name.trim()) {
      setCategoryError('Give the category a name.');
      return;
    }
    const sortOrder = Number(categoryForm.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setCategoryError('Sort order needs to be a whole number.');
      return;
    }
    setSavingCategory(true);
    setCategoryError(null);
    try {
      if (categoryTarget) {
        await api.patch(`/menu/categories/${categoryTarget.id}`, {
          name: categoryForm.name.trim(),
          sortOrder,
          isActive: categoryForm.isActive,
        });
        success('Category updated', categoryForm.name.trim());
      } else {
        await api.post('/menu/categories', { name: categoryForm.name.trim(), sortOrder });
        success('Category added', categoryForm.name.trim());
      }
      setCategoryOpen(false);
      await Promise.all([categories.refresh(true), items.refresh(true)]);
    } catch (err) {
      setCategoryError(errorMessage(err));
    } finally {
      setSavingCategory(false);
    }
  };

  const openCreateModifier = () => {
    setModifierTarget(null);
    setModifierForm(emptyModifier);
    setModifierError(null);
    setModifierOpen(true);
  };

  const openEditModifier = (group: ApiModifierGroup) => {
    setModifierTarget(group);
    setModifierForm({
      name: group.name,
      selectionType: group.selectionType,
      minSelections: String(group.minSelections),
      maxSelections: String(group.maxSelections),
      options: group.options.length
        ? group.options.map((opt) => ({ name: opt.name, price: paiseToRupees(opt.priceInPaise) }))
        : [{ name: '', price: '0' }],
    });
    setModifierError(null);
    setModifierOpen(true);
  };

  const submitModifier = async () => {
    if (!modifierForm.name.trim()) {
      setModifierError('Give the modifier group a name.');
      return;
    }
    const options = modifierForm.options
      .map((opt) => ({ name: opt.name.trim(), priceInPaise: rupeesToPaise(opt.price) }))
      .filter((opt) => opt.name);
    if (!options.length) {
      setModifierError('Add at least one option.');
      return;
    }
    const minSelections = Number(modifierForm.minSelections);
    const maxSelections = Number(modifierForm.maxSelections);
    if (!Number.isInteger(minSelections) || minSelections < 0) {
      setModifierError('Minimum selections needs to be zero or more.');
      return;
    }
    if (!Number.isInteger(maxSelections) || maxSelections < 1) {
      setModifierError('Maximum selections needs to be at least one.');
      return;
    }
    if (minSelections > maxSelections) {
      setModifierError('Minimum selections cannot be greater than the maximum.');
      return;
    }
    setSavingModifier(true);
    setModifierError(null);
    const payload = {
      name: modifierForm.name.trim(),
      selectionType: modifierForm.selectionType,
      minSelections,
      maxSelections,
      options: options.map((o) => ({ ...o, isAvailable: true })),
    };
    try {
      if (modifierTarget) {
        await api.patch(`/modifiers/${modifierTarget.id}`, payload);
        success('Modifier group updated', payload.name);
      } else {
        await api.post('/modifiers', payload);
        success('Modifier group added', payload.name);
      }
      setModifierOpen(false);
      await modifiers.refresh(true);
    } catch (err) {
      setModifierError(errorMessage(err));
    } finally {
      setSavingModifier(false);
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setDeleting(true);
    try {
      if (removing.kind === 'item') await api.delete(`/menu/items/${removing.id}`);
      if (removing.kind === 'category') await api.delete(`/menu/categories/${removing.id}`);
      if (removing.kind === 'modifier') await api.delete(`/modifiers/${removing.id}`);
      success('Removed', `${removing.name} is gone from the menu.`);
      if (removing.kind === 'item' && dishTarget?.id === removing.id) setDishOpen(false);
      if (removing.kind === 'category' && categoryTarget?.id === removing.id) setCategoryOpen(false);
      if (removing.kind === 'modifier' && modifierTarget?.id === removing.id) setModifierOpen(false);
      setRemoving(null);
      await refreshMenu();
    } catch (err) {
      toastError('Could not remove it', errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  if (!canView) {
    return (
      <div>
        <PageHeader title="Menu" description="Dishes, categories, and modifiers." />
        <Notice tone="warning">Your role does not include menu visibility.</Notice>
      </div>
    );
  }

  const filtersActive = search.trim() !== '' || categoryFilter !== 'all' || availability !== 'all';

  return (
    <div>
      <PageHeader
        title="Menu"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{counts.dishes} dishes across {counts.categories} categories</span>
            <span className="text-line-strong">·</span>
            <span>{counts.offMenu} off the menu</span>
            <span className="text-line-strong">·</span>
            <span>{formatMoney(averagePrice, { showZeroDecimals: false })} average</span>
          </span>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className={cn('h-3.5 w-3.5', (items.refreshing || categories.refreshing) && 'animate-spin')} />}
              onClick={() => void refreshMenu()}
            >
              Refresh
            </Button>
            {canManage && tab === 'dishes' && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openCreateDish()} disabled={!categoryRows.length}>
                New dish
              </Button>
            )}
            {canManage && tab === 'categories' && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateCategory}>
                New category
              </Button>
            )}
            {canManage && tab === 'modifiers' && (
              <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateModifier}>
                New modifier group
              </Button>
            )}
            {feature('qrOrdering') && (
              <Link href="/qr">
                <Button variant="dark" size="sm">
                  QR menu
                </Button>
              </Link>
            )}
          </>
        }
      />

      {(items.error || categories.error || modifiers.error) && (
        <div className="mb-4">
          <Notice tone="warning">
            Part of the menu could not load. {items.error || categories.error || modifiers.error}
          </Notice>
        </div>
      )}

      {/* Menu ledger */}
      <section className="sheet mb-4 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {[
          { label: 'Dishes', value: String(counts.dishes), sub: `${counts.onMenu} on the menu` },
          { label: 'Off menu', value: String(counts.offMenu), sub: counts.offMenu ? 'Hidden from ordering' : 'Everything available' },
          { label: 'Categories', value: String(counts.categories), sub: categoryRows.filter((c) => c.isActive === false).length ? `${categoryRows.filter((c) => c.isActive === false).length} hidden` : 'All showing' },
          { label: 'Modifier groups', value: String(counts.modifiers), sub: 'Add-ons & choices' },
        ].map((stat, i) => (
          <div key={stat.label} className={cn('px-4 py-4 sm:px-5', i > 1 && 'border-t border-line sm:border-t-0')}>
            <div className="label">{stat.label}</div>
            <div className={cn('mt-1.5 font-display text-[26px] leading-none tracking-[-0.03em] mono', i === 1 && counts.offMenu > 0 ? 'text-oxblood' : 'text-ink')}>
              {stat.value}
            </div>
            <div className="mt-1 text-[11px] text-muted">{stat.sub}</div>
          </div>
        ))}
      </section>

      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={(next) => setTab(next as MenuTab)}
          items={[
            { value: 'dishes', label: 'Dishes', count: counts.dishes },
            { value: 'categories', label: 'Categories', count: counts.categories },
            { value: 'modifiers', label: 'Modifiers', count: counts.modifiers },
          ]}
        />
      </div>

      {tab === 'dishes' && (
        <>
          <div className="sheet mb-4 flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="scroll-thin flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                onClick={() => setCategoryFilter('all')}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                  categoryFilter === 'all'
                    ? 'border-bottle bg-bottle text-paper'
                    : 'border-line bg-card text-ink-soft hover:border-line-strong'
                )}
              >
                All dishes
                <span className={cn('ml-1.5 font-mono text-[10px]', categoryFilter === 'all' ? 'text-paper/60' : 'text-muted')}>
                  {itemRows.length}
                </span>
              </button>
              {categoryRows.map((category) => {
                const count = itemRows.filter((i) => i.categoryId === category.id).length;
                return (
                  <button
                    key={category.id}
                    onClick={() => setCategoryFilter(category.id)}
                    className={cn(
                      'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                      categoryFilter === category.id
                        ? 'border-bottle bg-bottle text-paper'
                        : 'border-line bg-card text-ink-soft hover:border-line-strong',
                      category.isActive === false && categoryFilter !== category.id && 'opacity-60'
                    )}
                  >
                    {category.name}
                    <span className={cn('ml-1.5 font-mono text-[10px]', categoryFilter === category.id ? 'text-paper/60' : 'text-muted')}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AvailabilityFilter)}
                className="h-9 text-[12.5px] sm:w-40"
                aria-label="Availability filter"
              >
                <option value="all">All availability</option>
                <option value="available">On the menu</option>
                <option value="unavailable">Off the menu</option>
              </Select>
              <div className="relative sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes"
                  className="h-9 pl-9 pr-8 text-[12.5px]"
                  aria-label="Search dishes"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                    aria-label="Clear search"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {items.loading && itemRows.length === 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-xl border border-line bg-bone/60" />
              ))}
            </div>
          )}

          {!items.loading && items.error && itemRows.length === 0 && (
            <ErrorState message={items.error} onRetry={() => void items.refresh()} />
          )}

          {!items.loading && itemRows.length === 0 && !items.error && (
            <div className="sheet paper-texture">
              <EmptyState
                title={categoryRows.length ? 'The menu is bare' : 'Start with a category'}
                description={
                  categoryRows.length
                    ? 'Add your first dish and it will appear here, grouped by its category.'
                    : 'Create a category like Starters or Coffee, then add dishes to it.'
                }
                icon={<Layers className="h-5 w-5" />}
                action={
                  canManage ? (
                    <Button
                      size="sm"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => (categoryRows.length ? openCreateDish() : openCreateCategory())}
                    >
                      {categoryRows.length ? 'Add the first dish' : 'Create a category'}
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}

          {itemRows.length > 0 && (
            <div className="grid items-start gap-4 xl:grid-cols-2">
              {board.map(({ category, rows }) => (
                <section key={category.id} className="sheet overflow-hidden">
                  <div className="flex items-center gap-2.5 border-b border-line bg-bone/40 px-4 py-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-[19px] leading-tight text-ink">{category.name}</h2>
                      <div className="text-[10.5px] text-muted">
                        {rows.length} dish{rows.length === 1 ? '' : 'es'}
                        {category.isActive === false ? ' · hidden from ordering' : ''}
                      </div>
                    </div>
                    {canManage && (
                      <button
                        onClick={() => openCreateDish(category.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2 py-1 text-[10.5px] text-muted transition-colors hover:border-line-strong hover:text-ink"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-line/70">
                    {rows.map((item) => {
                      return (
                        <article key={item.id} className="group px-4 py-3 transition-colors hover:bg-bone/25">
                          <div className="flex items-start gap-2.5">
                            <span
                              className={cn(
                                'mt-[7px] h-2 w-2 shrink-0 rounded-full border',
                                item.isVeg !== false ? 'border-sage bg-sage/30' : 'border-oxblood bg-oxblood/30'
                              )}
                              aria-label={item.isVeg !== false ? 'Vegetarian' : 'Non-vegetarian'}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-2">
                                <h3 className={cn('text-[13px] font-medium leading-snug text-ink', !item.isAvailable && 'text-muted line-through decoration-line-strong')}>
                                  {item.name}
                                </h3>
                                {item.isPopular && (
                                  <span className="shrink-0 rounded bg-saffron-soft px-1.5 py-0.5 text-[9px] font-medium text-[#6B4710]">
                                    Popular
                                  </span>
                                )}
                                <span className="hidden flex-1 border-b border-dotted border-line-strong/70 sm:block" aria-hidden />
                                <span className={cn('shrink-0 font-mono text-[12px]', item.isAvailable ? 'text-ink' : 'text-muted')}>
                                  {formatMoney(item.priceInPaise, { showZeroDecimals: false })}
                                </span>
                                {!item.isAvailable && (
                                  <span className="shrink-0 rounded-full border border-line bg-bone px-1.5 py-0.5 text-[9px] text-muted">
                                    Off menu
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">{item.description}</p>
                              )}
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
                                {item.station && <span className="inline-flex items-center gap-1">{titleCase(item.station)}</span>}
                                {item.prepTimeMinutes ? <span>{item.prepTimeMinutes} min prep</span> : null}
                                {item.calories ? <span>{item.calories} kcal</span> : null}
                                {(item.modifierGroupIds || []).length > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <SlidersHorizontal className="h-2.5 w-2.5" />
                                    {(item.modifierGroupIds || []).length} modifier{(item.modifierGroupIds || []).length === 1 ? '' : 's'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {canManage && (
                            <div className="mt-2 flex items-center justify-end gap-1.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                              <button
                                role="switch"
                                aria-checked={item.isAvailable}
                                disabled={togglingId === item.id}
                                onClick={() => void toggleAvailability(item)}
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors disabled:opacity-60',
                                  item.isAvailable
                                    ? 'border-[#CFDCC5] bg-sage-bg text-[#3D5233] hover:border-sage'
                                    : 'border-line bg-bone text-muted hover:border-line-strong'
                                )}
                              >
                                <span className={cn('h-1.5 w-1.5 rounded-full', item.isAvailable ? 'bg-sage' : 'bg-line-strong')} />
                                {item.isAvailable ? 'On menu' : 'Off menu'}
                              </button>
                              <button
                                onClick={() => openEditDish(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2 py-1 text-[10.5px] text-ink-soft transition-colors hover:border-line-strong"
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}

              {uncategorized.length > 0 && (
                <section className="sheet overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-line bg-bone/40 px-4 py-3">
                    <Tag className="h-3.5 w-3.5 text-muted" />
                    <h2 className="font-display text-[19px] text-ink">Uncategorized</h2>
                  </div>
                  <div className="divide-y divide-line/70">
                    {uncategorized.map((item) => (
                      <div key={item.id} className="flex items-center gap-2 px-4 py-3">
                        <span className="text-[12.5px] text-ink">{item.name}</span>
                        <span className="ml-auto font-mono text-[11.5px] text-ink-soft">{formatMoney(item.priceInPaise)}</span>
                        {canManage && (
                          <Button size="sm" variant="secondary" onClick={() => openEditDish(item)}>
                            Fix
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {board.length === 0 && uncategorized.length === 0 && (
                <div className="sheet xl:col-span-2">
                  <EmptyState
                    compact
                    icon={<Search className="h-5 w-5" />}
                    title="No dishes match"
                    description="Try a different category, availability, or search term."
                    action={
                      filtersActive ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSearch('');
                            setCategoryFilter('all');
                            setAvailability('all');
                          }}
                        >
                          Clear filters
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {tab === 'categories' && (
        <section className="sheet overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5">
            <div>
              <h2 className="font-display text-[19px] text-ink">Menu sections</h2>
              <p className="text-[11.5px] text-muted">Sort order controls how categories appear on the guest menu.</p>
            </div>
            {canManage && (
              <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateCategory}>
                Add category
              </Button>
            )}
          </div>
          {categories.loading && categoryRows.length === 0 && (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-bone" />
              ))}
            </div>
          )}
          {!categories.loading && categoryRows.length === 0 && (
            <EmptyState
              title="No categories yet"
              description="Categories keep the menu readable — Starters, Mains, Desserts, Drinks."
              icon={<Layers className="h-5 w-5" />}
              action={
                canManage ? (
                  <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateCategory}>
                    Create the first category
                  </Button>
                ) : undefined
              }
            />
          )}
          {categoryRows.length > 0 && (
            <div className="divide-y divide-line">
              {categoryRows.map((category) => {
                const count = itemRows.filter((i) => i.categoryId === category.id).length;
                return (
                  <div key={category.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-bone font-mono text-[11px] text-muted">
                      {category.sortOrder}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-medium text-ink">{category.name}</span>
                        <Badge tone={category.isActive === false ? 'neutral' : 'sage'}>
                          {category.isActive === false ? 'Hidden' : 'Active'}
                        </Badge>
                      </div>
                      <div className="text-[10.5px] text-muted">
                        {count} dish{count === 1 ? '' : 'es'} · position {category.sortOrder}
                      </div>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="secondary" icon={<Pencil className="h-3 w-3" />} onClick={() => openEditCategory(category)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-oxblood hover:bg-red-bg"
                          icon={<Trash2 className="h-3 w-3" />}
                          onClick={() => setRemoving({ kind: 'category', id: category.id, name: category.name })}
                        >
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'modifiers' && (
        <>
          <div className="mb-4">
            <Notice>
              Modifier groups are the choices guests make on a dish — spice level, add-ons, portion
              size. Attach them to dishes from the dish editor.
            </Notice>
          </div>
          {modifiers.loading && modifierRows.length === 0 && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-48 animate-pulse rounded-xl border border-line bg-bone/60" />
              ))}
            </div>
          )}
          {!modifiers.loading && modifierRows.length === 0 && (
            <div className="sheet paper-texture">
              <EmptyState
                title="No modifier groups"
                description="Create a group like “Spice level” or “Add a side” and reuse it across dishes."
                icon={<SlidersHorizontal className="h-5 w-5" />}
                action={
                  canManage ? (
                    <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateModifier}>
                      Create a modifier group
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}
          {modifierRows.length > 0 && (
            <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              {modifierRows.map((group) => {
                const attached = itemRows.filter((i) => (i.modifierGroupIds || []).includes(group.id)).length;
                return (
                  <section key={group.id} className="sheet overflow-hidden">
                    <div className="flex items-start gap-2 border-b border-line bg-bone/40 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-[18px] leading-tight text-ink">{group.name}</h3>
                        <div className="mt-0.5 text-[10.5px] text-muted">
                          {group.selectionType === 'single' ? 'Pick one' : 'Pick any'} · min {group.minSelections}, max{' '}
                          {group.maxSelections} · used by {attached} dish{attached === 1 ? '' : 'es'}
                        </div>
                      </div>
                      {canManage && (
                        <button
                          onClick={() => openEditModifier(group)}
                          className="rounded-lg border border-line bg-card p-1.5 text-muted transition-colors hover:border-line-strong hover:text-ink"
                          aria-label={`Edit ${group.name}`}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-line/70">
                      {group.options.map((option, idx) => (
                        <div key={option.id || `${group.id}-${idx}`} className="flex items-center gap-2 px-4 py-2.5">
                          <span className="text-[12px] text-ink-soft">{option.name}</span>
                          <span className="ml-auto font-mono text-[11px] text-muted">
                            {option.priceInPaise > 0 ? `+ ${formatMoney(option.priceInPaise)}` : 'Included'}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-line px-4 py-2 text-[10px] text-muted">
                      {group.options.length} option{group.options.length === 1 ? '' : 's'}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Dish editor */}
      <Modal
        open={dishOpen}
        onClose={() => setDishOpen(false)}
        title={dishTarget ? `Edit ${dishTarget.name}` : 'New dish'}
        description={
          dishTarget
            ? 'Changes apply to the guest menu and every ordering surface.'
            : 'Add a dish to the menu. It becomes orderable as soon as it is saved.'
        }
        size="lg"
        footer={
          <>
            {dishTarget && canManage && (
              <Button
                variant="ghost"
                size="sm"
                className="mr-auto text-oxblood hover:bg-red-bg"
                icon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setRemoving({ kind: 'item', id: dishTarget.id, name: dishTarget.name })}
              >
                Remove dish
              </Button>
            )}
            <Button variant="secondary" onClick={() => setDishOpen(false)} disabled={savingDish}>
              Cancel
            </Button>
            <Button onClick={() => void submitDish()} loading={savingDish}>
              {dishTarget ? 'Save dish' : 'Add dish'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-[1.2fr_0.8fr]">
            <Field label="Dish name" required>
              <Input
                value={dishForm.name}
                onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
                placeholder="Burnt garlic noodles"
                autoFocus
                maxLength={80}
              />
            </Field>
            <Field label="Category" required>
              <Select
                value={dishForm.categoryId}
                onChange={(e) => setDishForm({ ...dishForm, categoryId: e.target.value })}
              >
                <option value="">Choose a category…</option>
                {categoryRows.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Description" hint="One line that sells it. Shown on the guest menu.">
            <Textarea
              value={dishForm.description}
              onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
              placeholder="Wok-tossed noodles, roasted garlic, spring onion."
              className="min-h-[64px] text-[13px]"
              maxLength={240}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Price" required hint={`In ${currency}.`}>
              <Input
                inputMode="decimal"
                value={dishForm.price}
                onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })}
                placeholder="450.00"
              />
            </Field>
            <Field label="Tax category">
              <Select
                value={dishForm.taxCategory}
                onChange={(e) => setDishForm({ ...dishForm, taxCategory: e.target.value })}
              >
                {taxCategoryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Station" hint="Where the ticket prints.">
              <Input
                value={dishForm.station}
                onChange={(e) => setDishForm({ ...dishForm, station: e.target.value })}
                list="station-options"
                placeholder="kitchen"
                maxLength={60}
              />
              <datalist id="station-options">
                {stationOptions.map((station) => (
                  <option key={station} value={station} />
                ))}
              </datalist>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Prep time" hint="Minutes.">
              <Input
                type="number"
                min={1}
                max={180}
                value={dishForm.prepTimeMinutes}
                onChange={(e) => setDishForm({ ...dishForm, prepTimeMinutes: e.target.value })}
              />
            </Field>
            <Field label="Calories" hint="Optional.">
              <Input
                type="number"
                min={0}
                max={5000}
                value={dishForm.calories}
                onChange={(e) => setDishForm({ ...dishForm, calories: e.target.value })}
                placeholder="—"
              />
            </Field>
          </div>

          <Field label="Image URL" hint="Optional. Must start with http:// or https://.">
            <Input
              value={dishForm.imageUrl}
              onChange={(e) => setDishForm({ ...dishForm, imageUrl: e.target.value })}
              placeholder="https://…"
              inputMode="url"
            />
          </Field>

          <div className="grid gap-2 sm:grid-cols-3">
            <Toggle
              checked={dishForm.isVeg}
              onChange={(next) => setDishForm({ ...dishForm, isVeg: next })}
              label="Vegetarian"
              description="Green dot on the menu."
            />
            <Toggle
              checked={dishForm.isPopular}
              onChange={(next) => setDishForm({ ...dishForm, isPopular: next })}
              label="Popular"
              description="Highlight the dish."
            />
            <Toggle
              checked={dishForm.isAvailable}
              onChange={(next) => setDishForm({ ...dishForm, isAvailable: next })}
              label="On the menu"
              description="Accepting orders."
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-medium text-ink-soft">Modifier groups</span>
              <span className="text-[10.5px] text-muted">{dishForm.modifierGroupIds.length} attached</span>
            </div>
            {modifierRows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line bg-paper px-3 py-3 text-[11.5px] text-muted">
                No modifier groups yet. Create one from the Modifiers tab to offer choices on this
                dish.
              </p>
            ) : (
              <div className="grid gap-1.5 rounded-lg border border-line bg-paper p-2.5 sm:grid-cols-2">
                {modifierRows.map((group) => (
                  <Checkbox
                    key={group.id}
                    checked={dishForm.modifierGroupIds.includes(group.id)}
                    onChange={(next) =>
                      setDishForm({
                        ...dishForm,
                        modifierGroupIds: next
                          ? [...dishForm.modifierGroupIds, group.id]
                          : dishForm.modifierGroupIds.filter((id) => id !== group.id),
                      })
                    }
                    label={
                      <span>
                        {group.name}
                        <span className="ml-1 text-[10.5px] text-muted">
                          {group.selectionType === 'single' ? 'pick one' : 'pick any'}
                        </span>
                      </span>
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {dishError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {dishError}
            </div>
          )}
        </div>
      </Modal>

      {/* Category editor */}
      <Modal
        open={categoryOpen}
        onClose={() => setCategoryOpen(false)}
        title={categoryTarget ? `Edit ${categoryTarget.name}` : 'New category'}
        description="Categories are the sections guests scroll through."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCategoryOpen(false)} disabled={savingCategory}>
              Cancel
            </Button>
            <Button onClick={() => void submitCategory()} loading={savingCategory}>
              {categoryTarget ? 'Save category' : 'Add category'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 px-5 py-4">
          <Field label="Category name" required>
            <Input
              value={categoryForm.name}
              onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
              placeholder="Small plates"
              autoFocus
              maxLength={60}
            />
          </Field>
          <Field label="Sort order" hint="Lower numbers appear first.">
            <Input
              type="number"
              min={0}
              value={categoryForm.sortOrder}
              onChange={(e) => setCategoryForm({ ...categoryForm, sortOrder: e.target.value })}
            />
          </Field>
          {categoryTarget && (
            <Toggle
              checked={categoryForm.isActive}
              onChange={(next) => setCategoryForm({ ...categoryForm, isActive: next })}
              label="Show on the menu"
              description="Hidden categories stay in the dashboard but disappear from ordering."
            />
          )}
          {categoryError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {categoryError}
            </div>
          )}
        </div>
      </Modal>

      {/* Modifier editor */}
      <Modal
        open={modifierOpen}
        onClose={() => setModifierOpen(false)}
        title={modifierTarget ? `Edit ${modifierTarget.name}` : 'New modifier group'}
        description="A reusable set of choices — spice level, add-ons, sides."
        size="md"
        footer={
          <>
            {modifierTarget && canManage && (
              <Button
                variant="ghost"
                size="sm"
                className="mr-auto text-oxblood hover:bg-red-bg"
                icon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setRemoving({ kind: 'modifier', id: modifierTarget.id, name: modifierTarget.name })}
              >
                Remove group
              </Button>
            )}
            <Button variant="secondary" onClick={() => setModifierOpen(false)} disabled={savingModifier}>
              Cancel
            </Button>
            <Button onClick={() => void submitModifier()} loading={savingModifier}>
              {modifierTarget ? 'Save group' : 'Add group'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 px-5 py-4">
          <Field label="Group name" required>
            <Input
              value={modifierForm.name}
              onChange={(e) => setModifierForm({ ...modifierForm, name: e.target.value })}
              placeholder="Spice level"
              autoFocus
              maxLength={60}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Selection">
              <Select
                value={modifierForm.selectionType}
                onChange={(e) =>
                  setModifierForm({
                    ...modifierForm,
                    selectionType: e.target.value as 'single' | 'multiple',
                  })
                }
              >
                <option value="single">Pick one</option>
                <option value="multiple">Pick any</option>
              </Select>
            </Field>
            <Field label="Minimum">
              <Input
                type="number"
                min={0}
                value={modifierForm.minSelections}
                onChange={(e) => setModifierForm({ ...modifierForm, minSelections: e.target.value })}
              />
            </Field>
            <Field label="Maximum">
              <Input
                type="number"
                min={1}
                value={modifierForm.maxSelections}
                onChange={(e) => setModifierForm({ ...modifierForm, maxSelections: e.target.value })}
              />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-medium text-ink-soft">Options</span>
              <span className="text-[10.5px] text-muted">{modifierForm.options.length} option{modifierForm.options.length === 1 ? '' : 's'}</span>
            </div>
            <div className="space-y-2">
              {modifierForm.options.map((option, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    value={option.name}
                    onChange={(e) => {
                      const next = [...modifierForm.options];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setModifierForm({ ...modifierForm, options: next });
                    }}
                    placeholder={idx === 0 ? 'Mild' : idx === 1 ? 'Medium' : 'Extra hot'}
                    className="h-9 flex-1 text-[12.5px]"
                    maxLength={60}
                  />
                  <div className="relative w-28">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted">₹</span>
                    <Input
                      inputMode="decimal"
                      value={option.price}
                      onChange={(e) => {
                        const next = [...modifierForm.options];
                        next[idx] = { ...next[idx], price: e.target.value };
                        setModifierForm({ ...modifierForm, options: next });
                      }}
                      className="h-9 pl-6 text-right font-mono text-[12px]"
                      aria-label={`Price for option ${idx + 1}`}
                    />
                  </div>
                  <button
                    onClick={() =>
                      setModifierForm({
                        ...modifierForm,
                        options: modifierForm.options.filter((_, i) => i !== idx),
                      })
                    }
                    disabled={modifierForm.options.length === 1}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-red-bg hover:text-oxblood disabled:opacity-30"
                    aria-label={`Remove option ${idx + 1}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="mt-2"
              icon={<Plus className="h-3 w-3" />}
              onClick={() =>
                setModifierForm({
                  ...modifierForm,
                  options: [...modifierForm.options, { name: '', price: '0' }],
                })
              }
            >
              Add option
            </Button>
          </div>

          {modifierError && (
            <div className="flex items-start gap-1.5 text-[12px] text-oxblood">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {modifierError}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => void confirmRemove()}
        title={removing ? `Remove ${removing.name}?` : 'Remove?'}
        description={
          removing?.kind === 'category'
            ? 'The category can only be removed when it has no dishes. Move or delete its dishes first.'
            : removing?.kind === 'modifier'
              ? 'The group can only be removed when it is not attached to any dish.'
              : 'This dish will be removed from the menu. Past orders and invoices keep their own record.'
        }
        confirmLabel="Remove"
        loading={deleting}
      />
    </div>
  );
}
