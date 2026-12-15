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

export function GuestMenuView({ code, branchId }: { code: string; branchId?: string }) {
  const { success, error: toastError } = useToast();

  const menu = useAsync<PublicTableMenu>(
    () => api.get(`/public/table/${encodeURIComponent(code)}${buildQuery({ branchId })}`),
    [code, branchId]
  );

  const [cart, setCart] = useLocalStorage<GuestCartLine[]>(`mise:guest-cart:${code}`, []);
  const [orderSnapshot, setOrderSnapshot] = useLocalStorage<OrderSnapshot | null>(`mise:guest-order:${code}`, null);

  const [category, setCategory] = useState('all');
  const [diet, setDiet] = useState<'all' | 'veg' | 'nonveg'>('all');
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
  const [matchingVenues, setMatchingVenues] = useState<
    Array<{ businessName: string; branchId: string; branchName: string; tables: Array<{ id: string; number: string; floor: string }> }>
  >([]);

  useEffect(() => {
    if (!menu.error || menu.data) {
      setMatchingVenues([]);
      return;
    }
    api
      .get<Array<{ businessName: string; branchId: string; branchName: string; tables: Array<{ id: string; number: string; floor: string }> }>>(
        `/public/venues${buildQuery({ table: code })}`
      )
      .then((res) => {
        const list = Array.isArray(res) ? res : [];
        if (list.length > 0) {
          setMatchingVenues(list);
        } else {
          api
            .get<Array<{ businessName: string; branchId: string; branchName: string; tables: Array<{ id: string; number: string; floor: string }> }>>('/public/venues')
            .then((all) => setMatchingVenues(Array.isArray(all) ? all : []))
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [menu.error, menu.data, code]);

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
  const tableLabel = (table?.number || '').replace(/^T-?/i, '') || '—';
  const dietItems = useMemo(
    () =>
      items.filter((item) => {
        if (diet === 'veg') return item.isVeg !== false;
        if (diet === 'nonveg') return item.isVeg === false;
        return true;
      }),
    [items, diet]
  );
  const categories = useMemo(
    () => (menu.data?.categories || []).filter((cat) => dietItems.some((item) => item.categoryId === cat.id)),
    [menu.data, dietItems]
  );

  const filtered = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    return dietItems.filter((item) => {
      if (category !== 'all' && item.categoryId !== category) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        (item.description || '').toLowerCase().includes(term) ||
        item.categoryName.toLowerCase().includes(term)
      );
    });
  }, [dietItems, category, debouncedSearch]);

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
      <main className="min-h-[100svh] bg-paper">
        <div className="bg-bottle px-4 pb-10 pt-5 sm:px-6">
          <div className="mx-auto max-w-5xl animate-pulse">
            <div className="flex items-center justify-between">
              <div className="h-6 w-24 rounded bg-paper/10" />
              <div className="h-5 w-16 rounded-full bg-paper/10" />
            </div>
            <div className="mt-8 h-16 w-28 rounded bg-paper/10" />
            <div className="mt-5 h-3 w-40 rounded bg-paper/10" />
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="mt-5 flex gap-2 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-7 w-20 shrink-0 animate-pulse rounded-full bg-bone" />
            ))}
          </div>
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl border border-line bg-bone/70" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (menu.error && !menu.data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-5 py-8">
        <div className="w-full max-w-md rounded-2xl border border-line bg-card p-5 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#E6C2BE] bg-red-bg text-oxblood">
            <X className="h-5 w-5" />
          </div>
          <h1 className="mt-3 font-display text-[24px] text-ink">
            {matchingVenues.length > 0 ? 'Choose your restaurant' : 'This table card is not recognised'}
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{menu.error}</p>
          {matchingVenues.length > 0 ? (
            <div className="mt-4 space-y-2 text-left">
              {matchingVenues.map((v) => {
                const t = v.tables.find((x) => x.number.toUpperCase() === code.toUpperCase()) || v.tables[0];
                if (!t) return null;
                return (
                  <a
                    key={v.branchId}
                    href={`/t/${t.id}/menu?branchId=${encodeURIComponent(v.branchId)}`}
                    className="flex items-center justify-between rounded-xl border border-line bg-paper px-3.5 py-2.5 text-left transition-colors hover:border-bottle hover:bg-bottle hover:text-paper"
                  >
                    <span>
                      <span className="block text-[13px] font-semibold">{v.businessName}</span>
                      <span className="block text-[11px] opacity-75">
                        {v.branchName} · Table {t.number}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider">Open →</span>
                  </a>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-[11.5px] text-muted">
              Check that you scanned the QR code at your table, or ask a server for help.
            </p>
          )}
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
      <header className="relative overflow-hidden bg-bottle text-paper">
        <div className="absolute inset-0 bg-dot-grid opacity-40" aria-hidden />
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: brandColor }} aria-hidden />
        <div className="relative mx-auto max-w-5xl px-4 pb-11 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-paper/25 font-display text-[12px] text-paper">
                  {(restaurant?.name || 'M').slice(0, 1).toUpperCase()}
                </span>
                <span className="truncate font-mono text-[9px] uppercase tracking-[0.22em] text-paper/65">
                  {restaurant?.name || 'Menu'}
                </span>
              </div>
              <p className="mt-5 font-mono text-[8.5px] uppercase tracking-[0.2em] text-paper/40">
                {branch?.name}{table?.floor ? ` · ${table.floor}` : ''}
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="font-display text-[66px] leading-[0.8] tracking-[-0.06em] text-paper">
                  {tableLabel}
                </span>
                <span className="pb-1 font-mono text-[8.5px] uppercase tracking-[0.22em] text-paper/45">
                  table
                </span>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-paper/20 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-paper/70">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage opacity-50" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sage" />
              </span>
              open
            </span>
          </div>

          <p className="mt-5 max-w-[19rem] font-display text-[17px] leading-[1.35] text-paper/80">
            {restaurant?.branding?.tagline || 'Order from your table, at your pace.'}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8px] uppercase tracking-[0.16em] text-paper/40">
            <span>{table?.capacity} seats</span>
            <span className="h-2.5 w-px bg-paper/20" />
            <span>scan · order · relax</span>
            {!qrEnabled && (
              <>
                <span className="h-2.5 w-px bg-paper/20" />
                <span className="text-saffron">ordering paused</span>
              </>
            )}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-4 rounded-t-[18px] bg-paper" aria-hidden />
      </header>

      <div className="mx-auto -mt-2 max-w-5xl px-4 sm:px-6">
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
          <section className="mx-auto max-w-2xl py-4">
            <div className="rounded-xl border border-line bg-card p-4">
              <div className="relative -mx-4 -mt-4 mb-4 overflow-hidden rounded-t-xl bg-bottle px-4 pb-5 pt-4 text-paper">
                <div className="absolute inset-0 bg-dot-grid opacity-30" aria-hidden />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-[8px] uppercase tracking-[0.2em] text-paper/45">Your order</div>
                    <h2 className="mt-1 truncate font-display text-[30px] leading-none tracking-[-0.03em]">
                      {orderStatus.data?.orderNumber || orderSnapshot?.orderNumber}
                    </h2>
                    <div className="mt-1.5 font-mono text-[8.5px] uppercase tracking-[0.14em] text-paper/45">
                      Table {tableLabel} · placed {orderSnapshot ? formatDateTime(orderSnapshot.placedAt) : ''}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-paper/20 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-paper/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-saffron animate-pulse-dot" />
                    {orderStatus.data ? titleCase(orderStatus.data.status) : 'Live'}
                  </span>
                </div>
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
            <div className="sticky top-0 z-20 -mx-4 border-b border-line/80 bg-paper/95 px-4 pb-2 pt-2 backdrop-blur">
              <div className="relative">
                <Search className="pointer-events-none absolute left-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search the menu"
                  className="h-10 w-full border-b border-line bg-transparent pl-6 pr-8 text-[13px] text-ink placeholder:text-muted/70 focus:border-saffron focus:outline-none"
                  aria-label="Search the menu"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-0 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-bone hover:text-ink"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="scroll-thin mt-1 flex gap-4 overflow-x-auto pb-0.5">
                <button
                  onClick={() => setCategory('all')}
                  className={cn(
                    'relative shrink-0 py-2 text-[11.5px] transition-colors',
                    category === 'all' ? 'text-ink' : 'text-muted hover:text-ink'
                  )}
                >
                  All
                  <span className="ml-1 font-mono text-[8.5px] text-muted">{dietItems.length}</span>
                  {category === 'all' && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-saffron" />}
                </button>
                {categories.map((cat) => {
                  const count = dietItems.filter((item) => item.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={cn(
                        'relative shrink-0 py-2 text-[11.5px] transition-colors',
                        category === cat.id ? 'text-ink' : 'text-muted hover:text-ink'
                      )}
                    >
                      {cat.name}
                      <span className="ml-1 font-mono text-[8.5px] text-muted">{count}</span>
                      {category === cat.id && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-saffron" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <div className="inline-flex rounded-full border border-line bg-card p-0.5">
                  {(
                    [
                      { value: 'all', label: 'All' },
                      { value: 'veg', label: 'Veg' },
                      { value: 'nonveg', label: 'Non-veg' },
                    ] as const
                  ).map((option) => {
                    const active = diet === option.value;
                    return (
                      <button
                        key={option.value}
                        onClick={() => setDiet(option.value)}
                        className={cn(
                          'rounded-full px-3 py-1 text-[10px] font-medium transition-colors',
                          active ? 'bg-bottle text-paper' : 'text-muted hover:text-ink'
                        )}
                        aria-pressed={active}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">
                  {filtered.length} dishes
                </span>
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
                <p className="text-[11.5px] text-muted">Try another category, diet filter, or search term.</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCategory('all');
                    setDiet('all');
                    setSearch('');
                  }}
                >
                  Show everything
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:gap-y-8 lg:space-y-0">
                {grouped.map(([groupName, groupItems]) => (
                  <section key={groupName}>
                    <div className="mb-2 flex items-baseline justify-between gap-3 border-b border-line pb-2">
                      <h2 className="font-display text-[21px] leading-none text-ink">{groupName}</h2>
                      <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">
                        {groupItems.length} dish{groupItems.length === 1 ? '' : 'es'}
                      </span>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-line bg-card">
                      {groupItems.map((item) => {
                        const inCart = cart
                          .filter((line) => line.menuItemId === item.id)
                          .reduce((acc, line) => acc + line.quantity, 0);
                        const hasModifiers = (item.modifierGroups || []).length > 0;
                        return (
                          <article
                            key={item.id}
                            className={cn(
                              'group relative flex gap-3 border-b border-line/70 p-3 transition-colors last:border-0 hover:bg-bone/25',
                              !qrEnabled && 'opacity-80'
                            )}
                          >
                            <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-md border border-line bg-bone">
                              {item.imageUrl ? (
                                <div
                                  className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-[1.03]"
                                  style={{ backgroundImage: `url(${item.imageUrl})` }}
                                  role="img"
                                  aria-label={item.name}
                                />
                              ) : (
                                <span className="flex h-full w-full items-center justify-center font-display text-[26px] text-ink-soft/35">
                                  {item.name.slice(0, 1)}
                                </span>
                              )}
                              {item.isPopular && (
                                <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-sm bg-saffron px-1 py-0.5 font-mono text-[6.5px] uppercase tracking-wider text-[#20180a]">
                                  <Flame className="h-2 w-2" /> Hot
                                </span>
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col">
                              <div className="flex items-start gap-1.5">
                                <span className="mt-[3px]">
                                  <VegMark veg={item.isVeg} />
                                </span>
                                <h3 className="min-w-0 flex-1 text-[13.5px] font-medium leading-tight text-ink">
                                  {item.name}
                                </h3>
                                {item.isPopular && <Flame className="mt-0.5 h-3 w-3 shrink-0 text-saffron" aria-label="Popular" />}
                              </div>
                              {item.description && (
                                <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-muted">
                                  {item.description}
                                </p>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-muted/75">
                                {item.prepTimeMinutes > 0 && (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Clock className="h-2.5 w-2.5" /> {item.prepTimeMinutes} min
                                  </span>
                                )}
                                {item.calories ? <span>{item.calories} kcal</span> : null}
                                {hasModifiers && <span>· customisable</span>}
                              </div>
                              <div className="mt-auto flex items-end justify-between gap-3 pt-2">
                                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                                  <span className="font-mono text-[12.5px] text-ink">{fmt(item.priceInPaise)}</span>
                                  <span
                                    className="h-px flex-1"
                                    style={{
                                      backgroundImage:
                                        'repeating-linear-gradient(90deg,#DFDACD 0 3px,transparent 3px 6px)',
                                    }}
                                    aria-hidden
                                  />
                                </div>
                                {qrEnabled ? (
                                  <button
                                    onClick={() => quickAdd(item)}
                                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-line bg-paper px-3 text-[10.5px] font-medium text-ink transition-colors hover:border-bottle hover:bg-bottle hover:text-paper active:translate-y-px"
                                    aria-label={`Add ${item.name}`}
                                  >
                                    {inCart > 0 ? (
                                      <>
                                        <span className="font-mono text-[9px]">{inCart}</span>
                                        <Plus className="h-3.5 w-3.5" />
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="h-3.5 w-3.5" /> Add
                                      </>
                                    )}
                                  </button>
                                ) : (
                                  <span className="shrink-0 text-[9.5px] text-muted">Ask your server</span>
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
            <section className="mt-7 overflow-hidden rounded-xl border border-line bg-card">
              <div className="flex items-start justify-between gap-3 border-b border-line px-3.5 py-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Bell className="h-3.5 w-3.5 text-saffron" />
                    <h2 className="font-display text-[18px] leading-none text-ink">Ring for service</h2>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">
                    A quiet ping to your server. No app, no shouting.
                  </p>
                </div>
                {lastService && (
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[8.5px] uppercase tracking-wider text-[#3D5233]">
                    <Check className="h-2.5 w-2.5" /> {lastService}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1 p-1.5">
                {serviceOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.type}
                      onClick={() => void requestService(option.type, option.label)}
                      disabled={serviceBusy !== null}
                      className="flex min-h-[60px] flex-col items-center justify-center gap-1.5 rounded-lg px-1 py-2 text-center transition-colors hover:bg-bone active:bg-bone disabled:opacity-50"
                    >
                      <Icon className="h-4 w-4 text-ink-soft" />
                      <span className="text-[8.5px] leading-tight text-muted">{option.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="border-t border-line px-3.5 py-2 font-mono text-[8px] uppercase tracking-[0.14em] text-muted/70">
                Served to table {tableLabel} · {branch?.name}
              </div>
            </section>

            <footer className="mt-8 border-t border-line pt-5 text-center">
              <div className="font-display text-[18px] leading-none text-ink">{restaurant?.name}</div>
              <p className="mt-1.5 text-[9.5px] leading-relaxed text-muted">
                {restaurant?.branding?.receiptFooter || 'Thank you for dining with us.'}
              </p>
              <p className="mt-2 font-mono text-[7.5px] uppercase tracking-[0.2em] text-muted/60">
                Mise · in place
              </p>
            </footer>
          </>
        )}
      </div>

      {/* Cart bar */}
      {view === 'menu' && cartCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-5xl">
            <button
              onClick={() => setCartOpen(true)}
              className="flex w-full items-center gap-3 rounded-xl border border-cellar bg-bottle px-3 py-2.5 text-left text-paper shadow-lift transition-transform active:translate-y-px"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-paper/15 bg-paper/10">
                <ShoppingBag className="h-4 w-4" />
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-saffron px-1 font-mono text-[8.5px] font-semibold text-[#20180a]">
                  {cartCount}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[13px] font-medium">{fmt(cartTotal)}</span>
                <span className="block font-mono text-[8px] uppercase tracking-[0.14em] text-paper/55">
                  {cartCount} item{cartCount === 1 ? '' : 's'} · incl. taxes
                </span>
              </span>
              <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-saffron px-3 text-[9.5px] font-semibold uppercase tracking-wider text-[#20180a]">
                Review
                <ChevronDown className="h-3 w-3 -rotate-90" />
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
                        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-bone hover:text-ink"
                        aria-label={`Remove one ${line.name}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-mono text-[11px] text-ink">{line.quantity}</span>
                      <button
                        onClick={() => changeQty(line.key, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-bone hover:text-ink"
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

              <div className="mt-3 rounded-lg border border-dashed border-line bg-paper px-3 py-2.5 font-mono text-[11px]">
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
                <div className="mt-1 flex justify-between rounded bg-bottle px-2 py-1.5 text-[12px] font-medium text-paper">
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
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card text-muted transition-colors hover:text-ink"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center font-mono text-[12px] text-ink">{modifierQty}</span>
                <button
                  onClick={() => setModifierQty((qty) => Math.min(50, qty + 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card text-muted transition-colors hover:text-ink"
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
    </main>
  );
}
