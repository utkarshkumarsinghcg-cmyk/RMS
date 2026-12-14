'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  Clock,
  Droplets,
  Flame,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api, buildQuery, errorMessage } from '@/lib/api';
import { useAsync, useDebouncedValue, useLocalStorage } from '@/lib/hooks';
import { formatDateTime, formatRelative, money, titleCase } from '@/lib/format';
import type { PublicMenuItem, PublicModifierGroup, PublicOrderStatus, PublicTableMenu } from '@/lib/types';
import { Drawer, Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Panel';
import { ErrorState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

interface GuestCartLine {
  key: string;
  menuItemId: string;
  name: string;
  basePricePaise: number;
  unitPricePaise: number;
  quantity: number;
  modifiers: Array<{
    modifierGroupId: string;
    modifierOptionId?: string;
    name: string;
    optionName: string;
    priceInPaise: number;
  }>;
  notes?: string;
}

interface OrderSnapshot {
  id: string;
  orderNumber: string;
  grandTotal: number;
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  placedAt: string;
}

const serviceOptions = [
  { type: 'water', label: 'Water', icon: Droplets },
  { type: 'call_waiter', label: 'Call server', icon: Bell },
  { type: 'bill', label: 'The bill', icon: Receipt },
  { type: 'cutlery', label: 'Cutlery', icon: Utensils },
  { type: 'clean', label: 'Clear table', icon: Sparkles },
] as const;

const orderSteps = ['placed', 'preparing', 'ready', 'served', 'closed'];

const orderStepLabel: Record<string, string> = {
  placed: 'Received',
  preparing: 'In the kitchen',
  ready: 'Ready',
  served: 'Served',
  closed: 'Closed',
};

function lineKey(itemId: string, optionIds: string[]) {
  return `${itemId}::${[...optionIds].sort().join(',')}`;
}

function VegMark({ veg }: { veg?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-3 w-3 items-center justify-center rounded-[2px] border',
        veg === false ? 'border-oxblood' : 'border-sage'
      )}
      title={veg === false ? 'Non-vegetarian' : 'Vegetarian'}
      aria-label={veg === false ? 'Non-vegetarian' : 'Vegetarian'}
    >
      <span className={cn('h-1 w-1 rounded-full', veg === false ? 'bg-oxblood' : 'bg-sage')} />
    </span>
  );
}

function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-3">
      <h2 className="font-display text-[19px] leading-none text-ink">{children}</h2>
      {right}
    </div>
  );
}

export function GuestMenuView({ code, branchId }: { code: string; branchId?: string }) {
  const { success, error: toastError } = useToast();

  const menu = useAsync<PublicTableMenu>(
    () => api.get(`/public/table/${encodeURIComponent(code)}${buildQuery({ branchId })}`),
    [code, branchId]
  );

  const [cart, setCart] = useLocalStorage<GuestCartLine[]>(`mise:guest-cart:${code}`, []);
  const [orderSnapshot, setOrderSnapshot] = useLocalStorage<OrderSnapshot | null>(`mise:guest-order:${code}`, null);

  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);

  const [cartOpen, setCartOpen] = useState(false);
  const [view, setView] = useState<'menu' | 'order'>('menu');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [serviceBusy, setServiceBusy] = useState<string | null>(null);
  const [lastService, setLastService] = useState<string | null>(null);

  const [modifierTarget, setModifierTarget] = useState<PublicMenuItem | null>(null);
  const [modifierSelection, setModifierSelection] = useState<Record<string, string[]>>({});
  const [modifierQty, setModifierQty] = useState(1);
  const [modifierNotes, setModifierNotes] = useState('');
  const [modifierError, setModifierError] = useState<string | null>(null);

  const restaurant = menu.data?.restaurant;
  const table = menu.data?.table;
  const branch = menu.data?.branch;
  const brandColor = restaurant?.branding?.primaryColor || '#4f46e5';
  const qrEnabled = restaurant?.features?.qrOrdering !== false;
  const effectiveBranchId = branchId || branch?.id;

  const orderStatus = useAsync<PublicOrderStatus>(
    () =>
      api.get(
        `/public/orders/${orderSnapshot?.id}${buildQuery({ branchId: effectiveBranchId })}`
      ),
    [orderSnapshot?.id, effectiveBranchId],
    { enabled: Boolean(orderSnapshot?.id && effectiveBranchId), pollMs: 6000 }
  );

  useEffect(() => {
    if (!orderSnapshot) setView('menu');
  }, [orderSnapshot]);

  const items = useMemo(() => menu.data?.items || [], [menu.data]);
  const categories = useMemo(
    () => (menu.data?.categories || []).filter((cat) => items.some((item) => item.categoryId === cat.id)),
    [menu.data, items]
  );

  const filtered = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.categoryId !== category) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        (item.description || '').toLowerCase().includes(term) ||
        item.categoryName.toLowerCase().includes(term)
      );
    });
  }, [items, category, debouncedSearch]);

  const grouped = useMemo(() => {
    const map = new Map<string, PublicMenuItem[]>();
    filtered.forEach((item) => {
      const name = item.categoryName || 'Menu';
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(item);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const cartCount = cart.reduce((acc, line) => acc + line.quantity, 0);
  const cartSubtotal = cart.reduce((acc, line) => acc + line.unitPricePaise * line.quantity, 0);
  const taxRate = restaurant?.taxSettings?.taxRatePercent ?? 5;
  const serviceRate = restaurant?.taxSettings?.serviceChargePercent ?? 0;
  const cartTax = Math.round((cartSubtotal * taxRate) / 100);
  const cartService = Math.round((cartSubtotal * serviceRate) / 100);
  const cartTotal = cartSubtotal + cartTax + cartService;

  const currency = restaurant?.currency || 'INR';
  const fmt = (paise: number) => money(paise, currency, { showZeroDecimals: false });

  const openModifiers = (item: PublicMenuItem) => {
    const initial: Record<string, string[]> = {};
    (item.modifierGroups || []).forEach((group) => {
      initial[group.id] = [];
    });
    setModifierTarget(item);
    setModifierSelection(initial);
    setModifierQty(1);
    setModifierNotes('');
    setModifierError(null);
  };

  const toggleOption = (group: PublicModifierGroup, optionId: string) => {
    setModifierSelection((prev) => {
      const current = prev[group.id] || [];
      if (group.selectionType === 'single') return { ...prev, [group.id]: [optionId] };
      if (current.includes(optionId)) {
        return { ...prev, [group.id]: current.filter((id) => id !== optionId) };
      }
      if (current.length >= group.maxSelections) return prev;
      return { ...prev, [group.id]: [...current, optionId] };
    });
  };

  const modifierPrice = useMemo(() => {
    if (!modifierTarget) return 0;
    return (modifierTarget.modifierGroups || []).reduce((acc, group) => {
      const chosen = modifierSelection[group.id] || [];
      return (
        acc +
        group.options
          .filter((option) => option.id && chosen.includes(option.id))
          .reduce((sum, option) => sum + option.priceInPaise, 0)
      );
    }, 0);
  }, [modifierTarget, modifierSelection]);

  const addConfigured = () => {
    if (!modifierTarget) return;
    const groups = modifierTarget.modifierGroups || [];
    for (const group of groups) {
      const chosen = modifierSelection[group.id] || [];
      if (chosen.length < group.minSelections) {
        setModifierError(`Choose at least ${group.minSelections} for ${group.name}.`);
        return;
      }
    }

    const modifiers: GuestCartLine['modifiers'] = [];
    groups.forEach((group) => {
      (modifierSelection[group.id] || []).forEach((optionId) => {
        const option = group.options.find((entry) => entry.id === optionId);
        if (!option) return;
        modifiers.push({
          modifierGroupId: group.id,
          modifierOptionId: option.id,
          name: group.name,
          optionName: option.name,
          priceInPaise: option.priceInPaise,
        });
      });
    });

    const key = lineKey(
      modifierTarget.id,
      modifiers.map((modifier) => modifier.modifierOptionId || modifier.optionName)
    );
    const unitPrice = modifierTarget.priceInPaise + modifiers.reduce((acc, m) => acc + m.priceInPaise, 0);
    const existing = cart.find(
      (line) => line.key === key && (line.notes || '') === modifierNotes.trim()
    );
    if (existing) {
      setCart(
        cart.map((line) =>
          line.key === key && (line.notes || '') === modifierNotes.trim()
            ? { ...line, quantity: line.quantity + modifierQty }
            : line
        )
      );
    } else {
      setCart([
        ...cart,
        {
          key,
          menuItemId: modifierTarget.id,
          name: modifierTarget.name,
          basePricePaise: modifierTarget.priceInPaise,
          unitPricePaise: unitPrice,
          quantity: modifierQty,
          modifiers,
          notes: modifierNotes.trim() || undefined,
        },
      ]);
    }
    success('Added to your order', `${modifierQty} × ${modifierTarget.name}`);
    setModifierTarget(null);
  };

  const quickAdd = (item: PublicMenuItem) => {
    if ((item.modifierGroups || []).length > 0) {
      openModifiers(item);
      return;
    }
    const key = lineKey(item.id, []);
    const existing = cart.find((line) => line.key === key && !line.notes);
    if (existing) {
      setCart(
        cart.map((line) =>
          line.key === key && !line.notes ? { ...line, quantity: line.quantity + 1 } : line
        )
      );
    } else {
      setCart([
        ...cart,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          basePricePaise: item.priceInPaise,
          unitPricePaise: item.priceInPaise,
          quantity: 1,
          modifiers: [],
        },
      ]);
    }
    success('Added to your order', item.name);
  };

  const changeQty = (key: string, delta: number) => {
    setCart(
      cart
        .map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0)
    );
  };

  const placeOrder = async () => {
    if (!cart.length) return;
    setPlacing(true);
    setPlaceError(null);
    try {
      const order = await api.post<{
        id: string;
        orderNumber: string;
        grandTotal: number;
        subtotal: number;
        taxTotal: number;
        serviceCharge: number;
        createdAt: string;
      }>(`/public/table/${encodeURIComponent(code)}/orders${buildQuery({ branchId })}`, {
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: orderNotes.trim() || undefined,
        items: cart.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          modifiers: line.modifiers.map((modifier) => ({
            modifierGroupId: modifier.modifierGroupId,
            modifierOptionId: modifier.modifierOptionId,
            name: modifier.name,
            optionName: modifier.optionName,
          })),
          notes: line.notes,
        })),
      });
      setOrderSnapshot({
        id: order.id,
        orderNumber: order.orderNumber,
        grandTotal: order.grandTotal,
        subtotal: order.subtotal,
        taxTotal: order.taxTotal,
        serviceCharge: order.serviceCharge,
        placedAt: order.createdAt || new Date().toISOString(),
      });
      setCart([]);
      setCartOpen(false);
      setOrderNotes('');
      setView('order');
      success('Order sent to the kitchen', order.orderNumber);
    } catch (err) {
      setPlaceError(errorMessage(err));
    } finally {
      setPlacing(false);
    }
  };

  const requestService = async (type: string, label: string) => {
    setServiceBusy(type);
    try {
      await api.post(`/public/table/${encodeURIComponent(code)}/service-request${buildQuery({ branchId })}`, {
        type,
        label,
      });
      setLastService(label);
      success('Request sent', `${label} · your server has been alerted`);
    } catch (err) {
      toastError('Could not send the request', errorMessage(err));
    } finally {
      setServiceBusy(null);
    }
  };

  const currentStatus = orderStatus.data?.status;
  const stepIndex = currentStatus ? orderSteps.indexOf(currentStatus) : -1;

  if (menu.loading && !menu.data) {
    return (
      <main className="min-h-screen bg-paper">
        <div className="mx-auto max-w-2xl px-4 py-6">
          <div className="h-40 animate-pulse rounded-2xl bg-bone" />
          <div className="mt-4 flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-7 w-20 animate-pulse rounded-full bg-bone" />
            ))}
          </div>
          <div className="mt-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-bone/80" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (menu.error && !menu.data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-5">
        <div className="w-full max-w-md rounded-2xl border border-line bg-card p-5 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#E6C2BE] bg-red-bg text-oxblood">
            <X className="h-5 w-5" />
          </div>
          <h1 className="mt-3 font-display text-[24px] text-ink">This table card is not recognised</h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{menu.error}</p>
          <p className="mt-3 text-[11.5px] text-muted">
            Check that you scanned the QR code at your table, or ask a server for help.
          </p>
          <Button className="mt-4" size="sm" variant="secondary" onClick={() => void menu.refresh()}>
            Try again
          </Button>
        </div>
      </main>
    );
  }

  if (!menu.data) return null;

  return (
    <main className="min-h-screen bg-paper pb-28 text-ink">
      {/* Hero */}
      <header className="relative overflow-hidden" style={{ backgroundColor: brandColor }}>
        <div className="absolute inset-0 bg-dot-grid opacity-30" aria-hidden />
        <div className="relative mx-auto max-w-2xl px-4 pb-14 pt-4">
          <div className="flex items-center justify-between gap-3 text-paper/80">
            <span className="font-mono text-[9px] uppercase tracking-[0.22em]">
              {restaurant?.name || 'Menu'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-paper/25 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-wider">
              <span className="h-1 w-1 rounded-full bg-paper/80 animate-pulse-dot" /> Table {table?.number}
            </span>
          </div>

          <h1 className="mt-6 max-w-md font-display text-[34px] leading-[1.02] tracking-[-0.035em] text-paper sm:text-[42px]">
            {table?.floor ? `${table.floor}, ` : ''}
            <span className="italic text-paper/80">settle in.</span>
          </h1>
          <p className="mt-2 max-w-sm text-[12px] leading-relaxed text-paper/75">
            {restaurant?.branding?.tagline || 'Order from your table, at your pace.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-wider text-paper/60">
            <span>{branch?.name}</span>
            <span className="h-2.5 w-px bg-paper/25" />
            <span>{table?.capacity} seats</span>
            {!qrEnabled && <span className="text-paper/80">· ordering paused</span>}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-5 rounded-t-[20px] bg-paper" aria-hidden />
      </header>

      <div className="mx-auto -mt-2 max-w-2xl px-4">
        {!qrEnabled && (
          <Notice tone="warning" className="mb-3">
            Self-ordering is switched off for this venue right now. You can still browse the menu and call a server.
          </Notice>
        )}

        {orderSnapshot && (
          <button
            onClick={() => setView('order')}
            className="mb-3 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-card px-3.5 py-2.5 text-left transition-colors hover:border-line-strong"
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-bg text-[#3D5233]">
                <Receipt className="h-3.5 w-3.5" />
              </span>
              <span>
                <span className="block text-[12px] font-medium text-ink">
                  Order {orderSnapshot.orderNumber}
                </span>
                <span className="block font-mono text-[9.5px] uppercase tracking-wider text-muted">
                  {orderStatus.data ? titleCase(orderStatus.data.status) : 'Open'} · {formatRelative(orderSnapshot.placedAt)}
                </span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-muted">
              Track <ChevronDown className="h-3 w-3 -rotate-90" />
            </span>
          </button>
        )}

        {view === 'order' ? (
          <section className="py-2">
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="label">Your order</div>
                  <h2 className="mt-0.5 font-display text-[24px] leading-none tracking-[-0.02em] text-ink">
                    {orderStatus.data?.orderNumber || orderSnapshot?.orderNumber}
                  </h2>
                  <div className="mt-1 font-mono text-[9.5px] uppercase tracking-wider text-muted">
                    Placed {orderSnapshot ? formatDateTime(orderSnapshot.placedAt) : ''}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-sage/40 bg-sage-bg px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#3D5233]">
                  <span className="h-1 w-1 rounded-full bg-sage animate-pulse-dot" />
                  {orderStatus.data ? titleCase(orderStatus.data.status) : 'Live'}
                </span>
              </div>

              <div className="mt-4">
                {orderSteps.map((step, index) => {
                  const done = stepIndex >= index;
                  return (
                    <div key={step} className="flex items-start gap-2.5">
                      <div className="flex flex-col items-center">
                        <span
                          className={cn(
                            'flex h-5 w-5 items-center justify-center rounded-full border text-[9px]',
                            done
                              ? 'border-bottle bg-bottle text-paper'
                              : 'border-line bg-card text-muted'
                          )}
                        >
                          {done ? <Check className="h-3 w-3" /> : index + 1}
                        </span>
                        {index < orderSteps.length - 1 && (
                          <span
                            className={cn('h-6 w-px', stepIndex > index ? 'bg-bottle' : 'bg-line')}
                            aria-hidden
                          />
                        )}
                      </div>
                      <div className={cn('pb-3', done ? 'text-ink' : 'text-muted')}>
                        <div className="text-[12px] font-medium leading-none">{orderStepLabel[step]}</div>
                        <div className="mt-0.5 text-[10px] text-muted">
                          {step === 'placed'
                            ? 'The kitchen has your ticket.'
                            : step === 'preparing'
                              ? 'Your dishes are on the fire.'
                              : step === 'ready'
                                ? 'Ready at the pass.'
                                : step === 'served'
                                  ? 'At your table.'
                                  : 'Settled.'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {orderStatus.data && (
                <div className="mt-1 border-t border-dashed border-line pt-3">
                  <div className="space-y-1.5">
                    {orderStatus.data.items.map((item, index) => (
                      <div key={`${item.name}-${index}`} className="flex items-start gap-2">
                        <span className="w-5 shrink-0 font-mono text-[10.5px] text-muted">{item.quantity}×</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] leading-snug text-ink">{item.name}</div>
                          {item.modifiers.length > 0 && (
                            <div className="text-[9.5px] text-muted">
                              {item.modifiers.map((modifier) => modifier.optionName).join(' · ')}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[10.5px] text-ink-soft">
                          {fmt(item.priceInPaise * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2.5 space-y-1 border-t border-dashed border-line pt-2 font-mono text-[10.5px]">
                    <div className="flex justify-between text-muted">
                      <span>Subtotal</span>
                      <span>{fmt(orderStatus.data.subtotal)}</span>
                    </div>
                    {orderStatus.data.taxTotal > 0 && (
                      <div className="flex justify-between text-muted">
                        <span>Tax</span>
                        <span>{fmt(orderStatus.data.taxTotal)}</span>
                      </div>
                    )}
                    {orderStatus.data.serviceCharge > 0 && (
                      <div className="flex justify-between text-muted">
                        <span>Service charge</span>
                        <span>{fmt(orderStatus.data.serviceCharge)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-1 text-[12.5px] font-medium text-ink">
                      <span className="font-sans">Total</span>
                      <span>{fmt(orderStatus.data.grandTotal)}</span>
                    </div>
                  </div>
                </div>
              )}

              {orderStatus.error && (
                <p className="mt-3 rounded-lg bg-bone px-2.5 py-2 text-[10.5px] text-muted">
                  Live status is unavailable right now, but your order is with the kitchen.
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => setView('menu')}>
                  Order more
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<RefreshCw className={cn('h-3.5 w-3.5', orderStatus.refreshing && 'animate-spin')} />}
                  onClick={() => void orderStatus.refresh(true)}
                >
                  Refresh status
                </Button>
                <button
                  onClick={() => {
                    setOrderSnapshot(null);
                    setView('menu');
                  }}
                  className="ml-auto text-[10.5px] text-muted underline-offset-2 hover:text-ink hover:underline"
                >
                  Start a new order
                </button>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Menu controls */}
            <div className="sticky top-0 z-20 -mx-4 bg-paper/95 px-4 pb-2 pt-2 backdrop-blur">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search the menu"
                  className="h-9 rounded-full pl-9 pr-8 text-[12.5px]"
                  aria-label="Search the menu"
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
              <div className="scroll-thin -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
                <button
                  onClick={() => setCategory('all')}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1 text-[11px] transition-colors',
                    category === 'all'
                      ? 'border-ink bg-ink text-paper'
                      : 'border-line bg-card text-ink-soft hover:border-line-strong'
                  )}
                >
                  All
                  <span className={cn('ml-1.5 font-mono text-[9px]', category === 'all' ? 'text-paper/60' : 'text-muted')}>
                    {items.length}
                  </span>
                </button>
                {categories.map((cat) => {
                  const count = items.filter((item) => item.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={cn(
                        'shrink-0 rounded-full border px-3 py-1 text-[11px] transition-colors',
                        category === cat.id
                          ? 'border-ink bg-ink text-paper'
                          : 'border-line bg-card text-ink-soft hover:border-line-strong'
                      )}
                    >
                      {cat.name}
                      <span className={cn('ml-1.5 font-mono text-[9px]', category === cat.id ? 'text-paper/60' : 'text-muted')}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {menu.error && (
              <div className="mt-3">
                <ErrorState message={menu.error} onRetry={() => void menu.refresh()} />
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="mt-8 flex flex-col items-center gap-2 text-center">
                <UtensilsCrossed className="h-6 w-6 text-muted" />
                <div className="font-display text-[19px] text-ink">Nothing matches</div>
                <p className="text-[11.5px] text-muted">Try another category or search term.</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCategory('all');
                    setSearch('');
                  }}
                >
                  Show everything
                </Button>
              </div>
            ) : (
              <div className="mt-3 space-y-5">
                {grouped.map(([groupName, groupItems]) => (
                  <section key={groupName}>
                    <SectionTitle right={<span className="font-mono text-[9px] uppercase tracking-wider text-muted">{groupItems.length} dishes</span>}>
                      {groupName}
                    </SectionTitle>
                    <div className="space-y-2">
                      {groupItems.map((item) => {
                        const inCart = cart
                          .filter((line) => line.menuItemId === item.id)
                          .reduce((acc, line) => acc + line.quantity, 0);
                        const hasModifiers = (item.modifierGroups || []).length > 0;
                        return (
                          <article
                            key={item.id}
                            className={cn(
                              'flex gap-3 rounded-xl border border-line bg-card p-2.5 transition-colors',
                              !qrEnabled && 'opacity-80'
                            )}
                          >
                            <div className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-lg border border-line bg-bone">
                              {item.imageUrl ? (
                                <div
                                  className="absolute inset-0 bg-cover bg-center"
                                  style={{ backgroundImage: `url(${item.imageUrl})` }}
                                  role="img"
                                  aria-label={item.name}
                                />
                              ) : (
                                <span className="flex h-full w-full items-center justify-center font-display text-[24px] text-ink-soft/40">
                                  {item.name.slice(0, 1)}
                                </span>
                              )}
                              {item.isPopular && (
                                <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-saffron px-1 py-0.5 font-mono text-[7px] uppercase tracking-wider text-[#20180a]">
                                  <Flame className="h-2 w-2" /> Popular
                                </span>
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <VegMark veg={item.isVeg} />
                                    <h3 className="truncate text-[13px] font-medium leading-tight text-ink">
                                      {item.name}
                                    </h3>
                                  </div>
                                  {item.description && (
                                    <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-muted">
                                      {item.description}
                                    </p>
                                  )}
                                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[8.5px] uppercase tracking-wider text-muted/80">
                                    {item.prepTimeMinutes > 0 && (
                                      <span className="inline-flex items-center gap-0.5">
                                        <Clock className="h-2.5 w-2.5" /> {item.prepTimeMinutes} min
                                      </span>
                                    )}
                                    {item.calories ? <span>{item.calories} kcal</span> : null}
                                    {hasModifiers && <span>· customisable</span>}
                                  </div>
                                </div>
                              </div>
                              <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                                <span className="font-mono text-[12.5px] text-ink">{fmt(item.priceInPaise)}</span>
                                {qrEnabled ? (
                                  <div className="flex items-center gap-1.5">
                                    {inCart > 0 && (
                                      <span className="font-mono text-[9px] text-muted">{inCart} in cart</span>
                                    )}
                                    <button
                                      onClick={() => quickAdd(item)}
                                      className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-medium text-paper transition-opacity hover:opacity-90"
                                      style={{ backgroundColor: brandColor }}
                                      aria-label={`Add ${item.name}`}
                                    >
                                      <Plus className="h-3 w-3" /> Add
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[9.5px] text-muted">Ask your server</span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {/* Service requests */}
            <section className="mt-6 rounded-xl border border-line bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[12px] font-medium text-ink">Need something?</div>
                  <div className="mt-0.5 text-[10px] text-muted">Send a quiet request to your server.</div>
                </div>
                {lastService && (
                  <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-[#3D5233]">
                    <Check className="h-2.5 w-2.5" /> {lastService} sent
                  </span>
                )}
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                {serviceOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.type}
                      onClick={() => void requestService(option.type, option.label)}
                      disabled={serviceBusy !== null}
                      className="flex flex-col items-center gap-1 rounded-lg border border-line bg-paper px-1 py-2 text-center transition-colors hover:border-line-strong disabled:opacity-50"
                    >
                      <Icon className="h-3.5 w-3.5 text-ink-soft" />
                      <span className="text-[8.5px] leading-tight text-muted">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Cart bar */}
      {view === 'menu' && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <button
              onClick={() => setCartOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-paper"
              style={{ backgroundColor: brandColor }}
            >
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-paper/15">
                <ShoppingBag className="h-4 w-4" />
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-paper px-1 font-mono text-[8.5px] text-ink">
                  {cartCount}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-medium">{fmt(cartTotal)}</span>
                <span className="block font-mono text-[8.5px] uppercase tracking-wider text-paper/70">
                  {cartCount} item{cartCount === 1 ? '' : 's'} · incl. taxes
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium">
                View order <ChevronDown className="h-3 w-3 -rotate-90" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Cart drawer */}
      <Drawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Your order"
        description={`Table ${table?.number} · ${branch?.name}`}
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCartOpen(false)}>
              Keep browsing
            </Button>
            <Button
              size="sm"
              loading={placing}
              disabled={!qrEnabled || !cart.length}
              onClick={() => void placeOrder()}
              icon={<UtensilsCrossed className="h-3.5 w-3.5" />}
            >
              Send to kitchen
            </Button>
          </>
        }
      >
        <div className="p-4">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <ShoppingBag className="h-6 w-6 text-muted" />
              <div className="font-display text-[18px] text-ink">Your order is empty</div>
              <p className="text-[11.5px] text-muted">Add a dish and it will appear here.</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-line">
                {cart.map((line) => (
                  <div key={line.key} className="flex items-start gap-2.5 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-medium leading-snug text-ink">{line.name}</div>
                      {line.modifiers.length > 0 && (
                        <div className="mt-0.5 text-[9.5px] leading-snug text-muted">
                          {line.modifiers.map((modifier) => modifier.optionName).join(' · ')}
                        </div>
                      )}
                      {line.notes && <div className="mt-0.5 text-[9.5px] italic text-muted">“{line.notes}”</div>}
                      <div className="mt-1 font-mono text-[10.5px] text-ink-soft">
                        {fmt(line.unitPricePaise * line.quantity)}
                        <span className="ml-1 text-muted">
                          ({fmt(line.unitPricePaise)} ea.)
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-paper p-0.5">
                      <button
                        onClick={() => changeQty(line.key, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-bone hover:text-ink"
                        aria-label={`Remove one ${line.name}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-mono text-[11px] text-ink">{line.quantity}</span>
                      <button
                        onClick={() => changeQty(line.key, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-bone hover:text-ink"
                        aria-label={`Add one ${line.name}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <button
                      onClick={() => setCart(cart.filter((entry) => entry.key !== line.key))}
                      className="mt-0.5 rounded p-1 text-muted transition-colors hover:text-oxblood"
                      aria-label={`Remove ${line.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 space-y-1 rounded-lg border border-line bg-paper px-3 py-2.5 font-mono text-[11px]">
                <div className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span>{fmt(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>GST {taxRate}%</span>
                  <span>{fmt(cartTax)}</span>
                </div>
                {serviceRate > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Service charge {serviceRate}%</span>
                    <span>{fmt(cartService)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-dashed border-line pt-1 text-[12.5px] font-medium text-ink">
                  <span className="font-sans">Total</span>
                  <span>{fmt(cartTotal)}</span>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div className="text-[11px] font-medium text-ink-soft">Before you send it</div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Your name">
                    <Input
                      value={customerName}
                      onChange={(event) => setCustomerName(event.target.value)}
                      placeholder="Optional"
                      className="h-9 text-[12px]"
                    />
                  </Field>
                  <Field label="Phone">
                    <Input
                      value={customerPhone}
                      onChange={(event) => setCustomerPhone(event.target.value)}
                      placeholder="Optional"
                      inputMode="tel"
                      className="h-9 text-[12px]"
                    />
                  </Field>
                </div>
                <Field label="Notes for the kitchen">
                  <Textarea
                    value={orderNotes}
                    onChange={(event) => setOrderNotes(event.target.value)}
                    placeholder="Allergies, less spice, no onion…"
                    rows={2}
                    className="text-[12px]"
                    maxLength={300}
                  />
                </Field>
                {placeError && <Notice tone="danger">{placeError}</Notice>}
                <p className="text-[10px] leading-relaxed text-muted">
                  Your order goes straight to the kitchen. Pay at the table when you are done.
                </p>
              </div>
            </>
          )}
        </div>
      </Drawer>

      {/* Modifier modal */}
      <Modal
        open={Boolean(modifierTarget)}
        onClose={() => setModifierTarget(null)}
        title={modifierTarget?.name}
        description={modifierTarget?.description || 'Make it yours.'}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModifierTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={addConfigured}
              icon={<Plus className="h-3.5 w-3.5" />}
            >
              Add · {fmt((modifierTarget?.priceInPaise || 0) + modifierPrice) }
            </Button>
          </>
        }
      >
        {modifierTarget && (
          <div className="space-y-4 px-4 py-4">
            {(modifierTarget.modifierGroups || []).map((group) => {
              const chosen = modifierSelection[group.id] || [];
              return (
                <div key={group.id}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink">{group.name}</span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted">
                      {group.selectionType === 'single' ? 'Choose one' : `Up to ${group.maxSelections}`}
                      {group.minSelections > 0 ? ' · required' : ''}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {group.options.map((option) => {
                      const active = option.id ? chosen.includes(option.id) : false;
                      return (
                        <button
                          key={option.id || option.name}
                          onClick={() => option.id && toggleOption(group, option.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors',
                            active ? 'border-ink/30 bg-bone' : 'border-line bg-card hover:border-line-strong'
                          )}
                          aria-pressed={active}
                        >
                          <span className="flex items-center gap-2 text-[11.5px] text-ink">
                            <span
                              className={cn(
                                'flex h-3.5 w-3.5 items-center justify-center border',
                                group.selectionType === 'single' ? 'rounded-full' : 'rounded',
                                active ? 'border-bottle bg-bottle text-paper' : 'border-line-strong bg-card'
                              )}
                            >
                              {active && <Check className="h-2.5 w-2.5" />}
                            </span>
                            {option.name}
                          </span>
                          <span className="font-mono text-[10.5px] text-muted">
                            {option.priceInPaise > 0 ? `+ ${fmt(option.priceInPaise)}` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <Field label="Special instructions">
              <Textarea
                value={modifierNotes}
                onChange={(event) => setModifierNotes(event.target.value)}
                placeholder="Less oil, extra chutney…"
                rows={2}
                maxLength={200}
                className="text-[12px]"
              />
            </Field>

            <div className="flex items-center justify-between rounded-lg border border-line bg-paper px-3 py-2">
              <span className="text-[11.5px] text-ink-soft">Quantity</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setModifierQty((qty) => Math.max(1, qty - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-card text-muted transition-colors hover:text-ink"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center font-mono text-[12px] text-ink">{modifierQty}</span>
                <button
                  onClick={() => setModifierQty((qty) => Math.min(50, qty + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-card text-muted transition-colors hover:text-ink"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {modifierError && <Notice tone="danger">{modifierError}</Notice>}
          </div>
        )}
      </Modal>

      <footer className="mx-auto mt-8 max-w-2xl px-4 pb-6 text-center font-mono text-[8.5px] uppercase tracking-[0.18em] text-muted/70">
        Mise · in place · guest menu
      </footer>
    </main>
  );
}
