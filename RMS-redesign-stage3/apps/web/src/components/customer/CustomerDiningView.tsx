'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Utensils,
  Bell,
  Search,
  Plus,
  Minus,
  CheckCircle2,
  Clock,
  QrCode,
  Receipt,
  Flame,
  Coffee,
  Droplets,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useToast, ToastProvider } from '@/components/ui/Toast';
import { formatPaise } from '@rms/constants';

interface PublicModifierOption {
  id?: string;
  name: string;
  priceInPaise: number;
}

interface PublicModifierGroup {
  id: string;
  name: string;
  selectionType: 'single' | 'multiple';
  minSelections: number;
  maxSelections: number;
  options: PublicModifierOption[];
}

interface PublicMenuItem {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  priceInPaise: number;
  station: string;
  isVeg: boolean;
  prepTimeMinutes: number;
  isPopular: boolean;
  imageUrl: string;
  modifierGroups: PublicModifierGroup[];
}

interface PublicTablePayload {
  restaurant: {
    businessId: string;
    name: string;
    usageType: string;
    currency: string;
    taxSettings: { taxRatePercent: number; serviceChargePercent: number };
    branding: {
      tagline: string;
      logoUrl: string;
      primaryColor: string;
      receiptFooter: string;
    };
    features: { qrOrdering: boolean };
  };
  branch: { id: string; name: string; code: string; address: string };
  table: { id: string; number: string; floor: string; capacity: number; status: string };
  categories: { id: string; name: string; sortOrder: number }[];
  items: PublicMenuItem[];
}

interface CartEntry {
  key: string;
  item: PublicMenuItem;
  quantity: number;
  selectedModifiers: {
    modifierGroupId: string;
    modifierOptionId?: string;
    name: string;
    optionName: string;
    priceInPaise: number;
  }[];
  notes?: string;
}

interface LiveOrderTracking {
  id: string;
  orderNumber: string;
  status: string;
  subtotal: number;
  taxTotal: number;
  serviceCharge: number;
  grandTotal: number;
  items: {
    name: string;
    quantity: number;
    priceInPaise: number;
    modifiers: { name: string; optionName: string; priceInPaise: number }[];
    kitchenStatus: string;
  }[];
  createdAt: string;
}

function CustomerDiningContent({ initialTableCode }: { initialTableCode?: string }) {
  const { toast } = useToast();

  const [tableIdentifier, setTableIdentifier] = useState<string>(initialTableCode || '');
  const [branchIdParam, setBranchIdParam] = useState<string>('');
  const [manualInput, setManualInput] = useState('');

  const [data, setData] = useState<PublicTablePayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'menu' | 'orders' | 'service'>('menu');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non_veg'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  // Modifier customization modal
  const [modItem, setModItem] = useState<PublicMenuItem | null>(null);
  const [modSelections, setModSelections] = useState<Record<string, PublicModifierOption[]>>({});

  // Live tracked orders for this session
  const [placedOrders, setPlacedOrders] = useState<LiveOrderTracking[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qTable = params.get('tableId') || params.get('table') || '';
    const qBranch = params.get('branchId') || '';
    if (qBranch) setBranchIdParam(qBranch);

    if (initialTableCode) {
      setTableIdentifier(decodeURIComponent(initialTableCode));
    } else if (qTable) {
      setTableIdentifier(qTable);
    } else {
      const pathMatch = window.location.pathname.match(/\/t\/([^/]+)/);
      if (pathMatch?.[1]) {
        setTableIdentifier(decodeURIComponent(pathMatch[1]));
      }
    }
  }, [initialTableCode]);

  const loadTableMenu = useCallback(async (id: string, branchId?: string) => {
    if (!id.trim()) {
      setIsLoading(false);
      setData(null);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
      const res = await fetch(`/api/v1/public/table/${encodeURIComponent(id.trim())}${qs}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || 'Unable to load menu for this table');
      }
      setData(json.data);
    } catch (err: any) {
      setData(null);
      setLoadError(err?.message || 'Unable to load restaurant menu');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tableIdentifier) {
      loadTableMenu(tableIdentifier, branchIdParam);
    } else {
      setIsLoading(false);
    }
  }, [tableIdentifier, branchIdParam, loadTableMenu]);

  // Poll live order status every 6s when orders exist
  useEffect(() => {
    if (!data?.branch?.id || placedOrders.length === 0) return;
    const refreshOrders = async () => {
      try {
        const updated = await Promise.all(
          placedOrders.map(async (ord) => {
            const res = await fetch(
              `/api/v1/public/orders/${ord.id}?branchId=${encodeURIComponent(data.branch.id)}`
            );
            const json = await res.json();
            return res.ok && json.success ? json.data : ord;
          })
        );
        setPlacedOrders(updated);
      } catch {
        // Ignore transient network errors during poll
      }
    };
    const timer = setInterval(refreshOrders, 6000);
    return () => clearInterval(timer);
  }, [data?.branch?.id, placedOrders]);

  const money = (paise: number) =>
    formatPaise(paise, { currency: data?.restaurant?.currency || 'INR' });

  const addSimpleItemToCart = (item: PublicMenuItem) => {
    if (item.modifierGroups && item.modifierGroups.length > 0) {
      const defaults: Record<string, PublicModifierOption[]> = {};
      item.modifierGroups.forEach((g) => {
        if (g.selectionType === 'single' && g.minSelections >= 1 && g.options[0]) {
          defaults[g.id] = [g.options[0]];
        } else {
          defaults[g.id] = [];
        }
      });
      setModSelections(defaults);
      setModItem(item);
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === item.id);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { key: item.id, item, quantity: 1, selectedModifiers: [] }];
    });
  };

  const confirmModifierAdd = () => {
    if (!modItem) return;
    const chosen: CartEntry['selectedModifiers'] = [];
    for (const grp of modItem.modifierGroups) {
      const picked = modSelections[grp.id] || [];
      if (picked.length < (grp.minSelections || 0)) {
        toast({
          type: 'error',
          title: 'Selection Required',
          message: `Please pick at least ${grp.minSelections} option(s) for ${grp.name}.`,
        });
        return;
      }
      picked.forEach((opt) =>
        chosen.push({
          modifierGroupId: grp.id,
          modifierOptionId: opt.id,
          name: grp.name,
          optionName: opt.name,
          priceInPaise: opt.priceInPaise,
        })
      );
    }

    const sig = chosen.map((c) => `${c.modifierGroupId}:${c.optionName}`).sort().join('|');
    const key = `${modItem.id}__${sig}`;

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { key, item: modItem, quantity: 1, selectedModifiers: chosen }];
    });
    setModItem(null);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const subtotalPaise = cart.reduce((sum, c) => {
    const modSum = c.selectedModifiers.reduce((ms, m) => ms + m.priceInPaise, 0);
    return sum + (c.item.priceInPaise + modSum) * c.quantity;
  }, 0);

  const taxRate = data?.restaurant?.taxSettings?.taxRatePercent ?? 5;
  const serviceRate = data?.restaurant?.taxSettings?.serviceChargePercent ?? 0;
  const estTaxPaise = Math.round(subtotalPaise * (taxRate / 100));
  const estServicePaise = Math.round(subtotalPaise * (serviceRate / 100));
  const estGrandTotalPaise = subtotalPaise + estTaxPaise + estServicePaise;

  const handlePlaceOrder = async () => {
    if (!data || cart.length === 0) return;
    setIsPlacingOrder(true);
    try {
      const idemKey = `qr-${data.table.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await fetch(`/api/v1/public/table/${encodeURIComponent(data.table.id)}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKey,
        },
        body: JSON.stringify({
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          notes: orderNotes.trim() || undefined,
          items: cart.map((c) => ({
            menuItemId: c.item.id,
            quantity: c.quantity,
            modifiers: c.selectedModifiers.map((m) => ({
              modifierGroupId: m.modifierGroupId,
              modifierOptionId: m.modifierOptionId,
              name: m.name,
              optionName: m.optionName,
            })),
            notes: c.notes,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || 'Unable to send order to kitchen');
      }

      setPlacedOrders((prev) => [json.data, ...prev]);
      setCart([]);
      setOrderNotes('');
      setActiveTab('orders');
      toast({
        type: 'success',
        title: `Order Sent to Kitchen (${json.data.orderNumber})`,
        message: 'Live preparation updates will appear below automatically.',
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Order Failed',
        message: err?.message || 'Could not submit order',
      });
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleServiceCall = async (
    type: 'water' | 'call_waiter' | 'bill' | 'cutlery' | 'clean',
    label: string
  ) => {
    if (!data) return;
    try {
      const res = await fetch(
        `/api/v1/public/table/${encodeURIComponent(data.table.id)}/service-request`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, label }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || 'Request failed');
      }
      toast({
        type: 'success',
        title: 'Staff Notified',
        message: `${label} request sent for Table ${data.table.number}.`,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Request Failed', message: err?.message || 'Unable to notify staff' });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-700">Loading restaurant digital menu...</p>
      </div>
    );
  }

  if (!tableIdentifier || loadError || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <QrCode className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">Scan a Table QR Code</h1>
          <p className="text-xs text-slate-500">
            {loadError ||
              'Open any restaurant table QR from the QR Launch Hub (/qr), or enter your Table ID below.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualInput.trim()) setTableIdentifier(manualInput.trim());
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="Enter Table ID or Code (e.g. T-01)"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
            >
              Open
            </button>
          </form>
          <div className="pt-2">
            <Link href="/qr" className="text-xs font-bold text-indigo-600 hover:underline">
              Open QR Launch Hub →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const accent = data.restaurant.branding.primaryColor || '#4f46e5';
  const filteredItems = data.items.filter((item) => {
    const matchCat = selectedCategory === 'all' || item.categoryId === selectedCategory;
    const matchDiet =
      dietFilter === 'all' ? true : dietFilter === 'veg' ? item.isVeg : !item.isVeg;
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
    return matchCat && matchDiet && matchSearch;
  });

  const totalQty = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Restaurant Branded Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {data.restaurant.branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.restaurant.branding.logoUrl}
                alt={data.restaurant.name}
                className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black shrink-0"
                style={{ backgroundColor: accent }}
              >
                <Utensils className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-slate-900 truncate">
                {data.restaurant.name}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {data.restaurant.branding.tagline || data.branch.name} · Table {data.table.number} ({data.table.floor})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleServiceCall('call_waiter', 'Call Waiter')}
            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            Call Staff
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-4xl mx-auto px-4 flex gap-2 border-t border-slate-100 text-xs font-bold">
          {[
            { id: 'menu', label: `Menu (${data.items.length})`, icon: Utensils },
            { id: 'orders', label: `Live Orders (${placedOrders.length})`, icon: Receipt },
            { id: 'service', label: 'Table Service', icon: Bell },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-1.5 py-2.5 px-3 border-b-2 transition-colors ${
                  active ? 'text-slate-900' : 'border-transparent text-slate-500'
                }`}
                style={active ? { borderColor: accent, color: accent } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {activeTab === 'menu' && (
          <>
            {!data.restaurant.features.qrOrdering && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                Menu browsing mode only — QR self-ordering is currently disabled by {data.restaurant.name}. Tap &quot;Call Staff&quot; to place your order.
              </div>
            )}

            {/* Search & Dietary Filters */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search dishes..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
                  />
                </div>
                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'veg', label: 'Veg' },
                    { id: 'non_veg', label: 'Non-Veg' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDietFilter(d.id as any)}
                      className={`px-3 py-1 rounded-lg ${
                        dietFilter === d.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Categories */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                    selectedCategory === 'all' ? 'text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                  style={selectedCategory === 'all' ? { backgroundColor: accent } : undefined}
                >
                  All ({data.items.length})
                </button>
                {data.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                      selectedCategory === cat.id ? 'text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                    style={selectedCategory === cat.id ? { backgroundColor: accent } : undefined}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Menu Grid */}
            {filteredItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                No matching dishes found in this menu yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredItems.map((item) => {
                  const qtyInCart = cart
                    .filter((c) => c.item.id === item.id)
                    .reduce((s, c) => s + c.quantity, 0);
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-3.5 shadow-2xs"
                    >
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-24 h-24 rounded-xl object-cover shrink-0 border border-slate-100"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                          <Utensils className="w-6 h-6" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                item.isVeg ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            <h3 className="text-sm font-bold text-slate-900 truncate">{item.name}</h3>
                            {item.isPopular && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                                <Flame className="w-2.5 h-2.5" /> Hot
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{item.description}</p>
                          )}
                          <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-2">
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3" /> {item.prepTimeMinutes}m
                            </span>
                            {item.modifierGroups.length > 0 && <span>· Customizable</span>}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {money(item.priceInPaise)}
                          </span>
                          {data.restaurant.features.qrOrdering && (
                            <button
                              type="button"
                              onClick={() => addSimpleItemToCart(item)}
                              className="px-3 py-1.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1"
                              style={{ backgroundColor: accent }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {qtyInCart > 0 ? `Add (${qtyInCart})` : 'Add'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline Checkout Card when cart has items */}
            {cart.length > 0 && (
              <div className="bg-white rounded-2xl border-2 border-slate-900 p-5 space-y-4 shadow-md">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">Your Table Cart ({totalQty})</h2>
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Clear Cart
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {cart.map((c) => {
                    const unitPaise =
                      c.item.priceInPaise + c.selectedModifiers.reduce((s, m) => s + m.priceInPaise, 0);
                    return (
                      <div key={c.key} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900">{c.item.name}</div>
                          {c.selectedModifiers.length > 0 && (
                            <div className="text-[11px] text-slate-500">
                              {c.selectedModifiers.map((m) => m.optionName).join(', ')}
                            </div>
                          )}
                          <div className="text-xs font-semibold text-slate-700">
                            {money(unitPaise * c.quantity)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateCartQty(c.key, -1)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-sm font-extrabold w-5 text-center">{c.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(c.key, 1)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    placeholder="Your Name (optional)"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                  <input
                    type="tel"
                    placeholder="Mobile Number (optional)"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Kitchen note (e.g. less spicy, no onions)"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />

                <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{money(subtotalPaise)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Estimated Tax ({taxRate}%)</span>
                    <span>{money(estTaxPaise)}</span>
                  </div>
                  {serviceRate > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Service Charge ({serviceRate}%)</span>
                      <span>{money(estServicePaise)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-extrabold text-slate-900 text-sm pt-1 border-t border-slate-200">
                    <span>Estimated Total</span>
                    <span>{money(estGrandTotalPaise)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isPlacingOrder}
                  onClick={handlePlaceOrder}
                  className="w-full py-3 rounded-xl text-white font-extrabold text-sm shadow-sm disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                >
                  {isPlacingOrder ? 'Sending Order to Kitchen...' : `Place Order (${money(estGrandTotalPaise)})`}
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">Your Live Table Orders</h2>
              <button
                type="button"
                onClick={() => loadTableMenu(tableIdentifier, branchIdParam)}
                className="text-xs font-bold text-slate-600 inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            {placedOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                No orders placed in this session yet. Add items from the Menu tab to send directly to the kitchen!
              </div>
            ) : (
              placedOrders.map((ord) => (
                <div key={ord.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-sm text-slate-900">{ord.orderNumber}</span>
                      <div className="text-[11px] text-slate-500">
                        {new Date(ord.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold uppercase">
                      {ord.status}
                    </span>
                  </div>
                  <div className="space-y-1.5 border-t border-slate-100 pt-2 text-xs">
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>
                          <strong>{it.quantity}×</strong> {it.name}
                        </span>
                        <span className="font-semibold">{money(it.priceInPaise * it.quantity)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between font-extrabold text-sm pt-2 border-t border-slate-100">
                    <span>Grand Total (incl. taxes)</span>
                    <span>{money(ord.grandTotal)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'service' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { type: 'water' as const, label: 'Chilled Water', icon: Droplets },
              { type: 'call_waiter' as const, label: 'Call Server to Table', icon: Bell },
              { type: 'cutlery' as const, label: 'Extra Cutlery / Napkins', icon: Coffee },
              { type: 'bill' as const, label: 'Request Check / Bill', icon: Receipt },
              { type: 'clean' as const, label: 'Clear / Clean Table', icon: Sparkles },
            ].map((req) => {
              const Icon = req.icon;
              return (
                <button
                  key={req.type}
                  type="button"
                  onClick={() => handleServiceCall(req.type, req.label)}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-slate-400 p-4 flex items-center gap-3 text-left transition-colors"
                >
                  <div
                    className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{req.label}</div>
                    <div className="text-[11px] text-slate-500">Alerts floor staff on Table {data.table.number}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* Modifier Selection Modal */}
      {modItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Customize {modItem.name}</h3>
              <p className="text-xs text-slate-500">Base Price: {money(modItem.priceInPaise)}</p>
            </div>
            {modItem.modifierGroups.map((grp) => (
              <div key={grp.id} className="space-y-2 border-t border-slate-100 pt-3">
                <div className="text-xs font-bold text-slate-800">
                  {grp.name}{' '}
                  <span className="text-slate-400 font-normal">
                    ({grp.selectionType === 'single' ? 'Pick 1' : `Up to ${grp.maxSelections}`})
                  </span>
                </div>
                {grp.options.map((opt, idx) => {
                  const pickedList = modSelections[grp.id] || [];
                  const isPicked = pickedList.some((p) => p.name === opt.name);
                  return (
                    <label
                      key={opt.id || idx}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 text-xs cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <input
                          type={grp.selectionType === 'single' ? 'radio' : 'checkbox'}
                          name={`mod-${grp.id}`}
                          checked={isPicked}
                          onChange={() => {
                            setModSelections((prev) => {
                              if (grp.selectionType === 'single') {
                                return { ...prev, [grp.id]: [opt] };
                              }
                              const curr = prev[grp.id] || [];
                              if (curr.some((p) => p.name === opt.name)) {
                                return { ...prev, [grp.id]: curr.filter((p) => p.name !== opt.name) };
                              }
                              return { ...prev, [grp.id]: [...curr, opt] };
                            });
                          }}
                        />
                        {opt.name}
                      </span>
                      <span className="font-bold text-slate-700">
                        {opt.priceInPaise > 0 ? `+${money(opt.priceInPaise)}` : 'Free'}
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModItem(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmModifierAdd}
                className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                style={{ backgroundColor: accent }}
              >
                <CheckCircle2 className="w-4 h-4" />
                Add to Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CustomerDiningView({ initialTableCode }: { initialTableCode?: string } = {}) {
  return (
    <ToastProvider>
      <CustomerDiningContent initialTableCode={initialTableCode} />
    </ToastProvider>
  );
}
