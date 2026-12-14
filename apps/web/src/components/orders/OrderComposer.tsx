'use client';

import React, { useMemo, useState } from 'react';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAsync } from '@/lib/hooks';
import { api, buildQuery, errorMessage } from '@/lib/api';
import type { ApiCategory, ApiMenuItem, ApiOrder, ApiTable } from '@/lib/types';
import { money, orderTypeLabel } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Tabs';
import { Notice } from '@/components/ui/Panel';
import { EmptyState } from '@/components/ui/DataTable';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';

type OrderType = 'dine_in' | 'takeaway' | 'delivery' | 'room_service';

interface CartLine {
  item: ApiMenuItem;
  quantity: number;
}

export function OrderComposer({
  initialTableId,
  initialOrderType = 'dine_in',
  lockedType,
  lockedTable,
  currency = 'INR',
  onCreated,
  className,
}: {
  initialTableId?: string;
  initialOrderType?: OrderType;
  lockedType?: boolean;
  lockedTable?: boolean;
  currency?: string;
  onCreated?: (order: ApiOrder) => void;
  className?: string;
}) {
  const { success, error: toastError } = useToast();
  const [orderType, setOrderType] = useState<OrderType>(initialOrderType);
  const [tableId, setTableId] = useState(initialTableId || '');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const menu = useAsync<ApiMenuItem[]>(() => api.get('/menu/ordering'), []);
  const categories = useAsync<ApiCategory[]>(() => api.get('/menu/categories'), []);
  const tables = useAsync<ApiTable[]>(() => api.get('/tables'), [], {
    enabled: orderType === 'dine_in',
  });

  const items = useMemo(() => {
    const list = menu.data || [];
    const term = search.trim().toLowerCase();
    return list.filter((item) => {
      if (category !== 'all' && item.categoryId !== category) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        (item.description || '').toLowerCase().includes(term) ||
        (item.categoryName || '').toLowerCase().includes(term)
      );
    });
  }, [menu.data, search, category]);

  const subtotal = cart.reduce((acc, line) => acc + line.item.priceInPaise * line.quantity, 0);
  const count = cart.reduce((acc, line) => acc + line.quantity, 0);

  const add = (item: ApiMenuItem) => {
    setError(null);
    setCart((prev) => {
      const existing = prev.find((line) => line.item.id === item.id);
      if (existing) {
        return prev.map((line) =>
          line.item.id === item.id ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const step = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => (line.item.id === id ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0)
    );
  };

  const remove = (id: string) => setCart((prev) => prev.filter((line) => line.item.id !== id));

  const submit = async () => {
    if (!cart.length) {
      setError('Add at least one item to fire the order.');
      return;
    }
    if (orderType === 'dine_in' && !lockedTable && !tableId) {
      setError('Choose a table for a dine-in order.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const order = await api.post<ApiOrder>('/orders', {
        tableId: orderType === 'dine_in' ? tableId || undefined : undefined,
        orderType,
        notes: notes.trim() || undefined,
        idempotencyKey:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `web-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        items: cart.map((line) => ({
          menuItemId: line.item.id,
          quantity: line.quantity,
          modifiers: [],
        })),
      });
      setCart([]);
      setNotes('');
      setTableId('');
      success('Order fired', `${order.orderNumber} is with the kitchen.`);
      onCreated?.(order);
    } catch (err) {
      setError(errorMessage(err));
      toastError('Could not fire the order', errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={cn('grid gap-4 lg:grid-cols-[1.25fr_0.75fr]', className)}>
      <div className="sheet flex min-h-[520px] flex-col overflow-hidden">
        <div className="border-b border-line p-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search the menu — dish, drink, category"
                className="h-9 pl-9 text-[12.5px]"
                aria-label="Search menu"
              />
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] text-muted">
              <UtensilsCrossed className="h-3 w-3" />
              {(menu.data || []).length} items
            </div>
          </div>
          <div className="scroll-thin mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={() => setCategory('all')}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                category === 'all'
                  ? 'border-bottle bg-bottle text-paper'
                  : 'border-line bg-card text-ink-soft hover:border-line-strong'
              )}
            >
              All
            </button>
            {(categories.data || []).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={cn(
                  'shrink-0 rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                  category === cat.id
                    ? 'border-bottle bg-bottle text-paper'
                    : 'border-line bg-card text-ink-soft hover:border-line-strong'
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto p-3.5">
          {menu.loading && (
            <div className="grid gap-2 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-[76px] animate-pulse rounded-lg bg-bone" />
              ))}
            </div>
          )}
          {menu.error && (
            <Notice tone="danger" className="mb-3">
              {menu.error}
            </Notice>
          )}
          {!menu.loading && items.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {items.map((item) => {
                const inCart = cart.find((line) => line.item.id === item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => add(item)}
                    className={cn(
                      'group flex items-start gap-2.5 rounded-lg border bg-paper p-3 text-left transition-colors',
                      inCart ? 'border-saffron/60 bg-saffron-soft/20' : 'border-line hover:border-line-strong'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-1 h-2 w-2 shrink-0 rounded-full border',
                        item.isVeg !== false ? 'border-sage bg-sage/20' : 'border-oxblood bg-oxblood/20'
                      )}
                      aria-label={item.isVeg !== false ? 'Vegetarian' : 'Non-vegetarian'}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-[12.5px] font-medium leading-snug text-ink">{item.name}</span>
                        <span className="shrink-0 font-mono text-[11.5px] text-ink-soft">{money(item.priceInPaise, currency)}</span>
                      </span>
                      {item.description && (
                        <span className="mt-0.5 line-clamp-2 block text-[10.5px] leading-snug text-muted">
                          {item.description}
                        </span>
                      )}
                      <span className="mt-1 flex items-center gap-1.5 text-[9.5px] text-muted">
                        <span className="rounded bg-bone px-1.5 py-0.5">{item.categoryName || 'Menu'}</span>
                        {item.station && <span className="rounded bg-bone px-1.5 py-0.5">{item.station}</span>}
                      </span>
                    </span>
                    {inCart && (
                      <span className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-saffron text-[10px] font-medium text-[#20180a]">
                        {inCart.quantity}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {!menu.loading && items.length === 0 && (
            <EmptyState
              compact
              title="No dishes match"
              description="Try another search, or add items to the menu first."
            />
          )}
        </div>
      </div>

      <div className="sheet flex flex-col overflow-hidden">
        <div className="border-b border-line px-4 py-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[18px] text-ink">The ticket</h3>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] text-muted">
              <ShoppingBag className="h-3 w-3" /> {count} item{count === 1 ? '' : 's'}
            </span>
          </div>
          <div className="mt-2.5">
            <Segmented
              size="sm"
              value={orderType}
              onChange={(next) => {
                setOrderType(next as OrderType);
                setError(null);
              }}
              options={[
                { value: 'dine_in', label: 'Dine-in' },
                { value: 'takeaway', label: 'Takeaway' },
                { value: 'delivery', label: 'Delivery' },
              ]}
            />
          </div>
          {orderType === 'dine_in' && !lockedTable && (
            <div className="mt-2.5">
              <Select
                value={tableId}
                onChange={(e) => setTableId(e.target.value)}
                className="h-9 text-[12px]"
                aria-label="Table"
              >
                <option value="">Choose a table…</option>
                {(tables.data || []).map((table) => (
                  <option key={table.id} value={table.id}>
                    Table {table.number} · {table.floor} · {table.capacity} seats
                  </option>
                ))}
              </Select>
            </div>
          )}
          {lockedType && (
            <div className="mt-2 text-[10.5px] text-muted">
              {lockedTable && initialTableId ? 'Seated table order' : orderTypeLabel[orderType]}
            </div>
          )}
        </div>

        <div className="scroll-thin max-h-[300px] min-h-[120px] flex-1 overflow-y-auto">
          {cart.length === 0 && (
            <div className="flex h-full min-h-[140px] flex-col items-center justify-center px-4 text-center">
              <ShoppingBag className="h-5 w-5 text-line-strong" />
              <p className="mt-2 text-[12px] text-muted">Tap dishes to build the ticket.</p>
            </div>
          )}
          {cart.map((line) => (
            <div key={line.item.id} className="flex items-start gap-2 border-b border-line/70 px-4 py-2.5 last:border-0">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium leading-snug text-ink">{line.item.name}</div>
                <div className="mt-0.5 font-mono text-[10.5px] text-muted">
                  {money(line.item.priceInPaise, currency)} each
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => step(line.item.id, -1)}
                  className="flex h-6 w-6 items-center justify-center rounded border border-line bg-card text-ink-soft hover:border-line-strong"
                  aria-label={`Remove one ${line.item.name}`}
                >
                  {line.quantity === 1 ? <Trash2 className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                </button>
                <span className="w-5 text-center font-mono text-[11.5px] text-ink">{line.quantity}</span>
                <button
                  onClick={() => step(line.item.id, 1)}
                  className="flex h-6 w-6 items-center justify-center rounded border border-line bg-card text-ink-soft hover:border-line-strong"
                  aria-label={`Add one ${line.item.name}`}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <span className="w-16 shrink-0 text-right font-mono text-[11.5px] text-ink">
                {money(line.item.priceInPaise * line.quantity, currency)}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-line p-3.5">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes for the kitchen — allergies, pacing, a birthday"
            className="min-h-[56px] text-[12px]"
            maxLength={500}
          />
          {error && (
            <div className="mt-2 flex items-start gap-1.5 text-[11px] text-oxblood">
              <X className="mt-0.5 h-3 w-3 shrink-0" />
              {error}
            </div>
          )}
          <div className="mt-3 space-y-1 border-t border-dashed border-line pt-3 font-mono text-[11.5px]">
            <div className="flex justify-between text-muted">
              <span>Subtotal</span>
              <span>{money(subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-[10px] text-muted">
              <span>Tax & charges</span>
              <span>calculated at checkout</span>
            </div>
            <div className="flex justify-between pt-1 text-[13px] font-medium text-ink">
              <span className="font-sans">Estimated total</span>
              <span>{money(subtotal, currency)}</span>
            </div>
          </div>
          <Button className="mt-3 w-full" onClick={submit} loading={submitting} disabled={!cart.length}>
            Fire the order
          </Button>
        </div>
      </div>
    </div>
  );
}
