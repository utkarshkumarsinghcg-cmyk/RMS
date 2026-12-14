'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { OrderDiscountDialog } from '@/components/orders/OrderDiscountDialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { apiFetch, formatPaise } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { OrderStatus, Permissions } from '@rms/constants';
import {
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Receipt,
  ArrowRight,
  Utensils,
} from 'lucide-react';

interface ApiOrderItem {
  id?: string;
  menuItemId: string;
  name: string;
  priceInPaise: number;
  quantity: number;
  notes?: string;
}

interface ApiOrder {
  id: string;
  orderNumber: string;
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  status: OrderStatus;
  tableId?: string;
  tableName?: string;
  items: ApiOrderItem[];
  subtotal: number;
  taxTotal: number;
  serviceCharge?: number;
  discountTotal?: number;
  discount?: { type: 'percent' | 'flat'; value: number; amount: number; reason: string } | null;
  grandTotal: number;
  notes?: string;
  createdAt: string;
}

interface OrderingMenuItem {
  id: string;
  name: string;
  priceInPaise: number;
  categoryName: string;
}

interface TableOption {
  id: string;
  number: string;
  floor: string;
  status: string;
}

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, { label: string; next: OrderStatus }>> = {
  [OrderStatus.PLACED]: { label: 'Start Preparing', next: OrderStatus.PREPARING },
  [OrderStatus.PREPARING]: { label: 'Mark Ready', next: OrderStatus.READY },
  [OrderStatus.READY]: { label: 'Mark Served', next: OrderStatus.SERVED },
};

export default function OrdersPage() {
  const router = useRouter();
  const { activeBranch, hasPermission } = useAuth();
  const mayDiscount = hasPermission(Permissions.ORDERS_DISCOUNT_APPLY);
  const { toast } = useToast();

  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [menuItems, setMenuItems] = useState<OrderingMenuItem[]>([]);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create order modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | 'delivery'>('dine_in');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [selectedMenuItemId, setSelectedMenuItemId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<ApiOrder | null>(null);
  const [discountTarget, setDiscountTarget] = useState<ApiOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (statusFilter === 'active') {
        params.set('status', 'placed,preparing,ready,served');
      } else if (statusFilter !== 'all') {
        params.set('status', statusFilter);
      }
      if (search.trim()) {
        params.set('search', search.trim());
      }
      const res = await apiFetch<ApiOrder[]>(`/orders?${params.toString()}`);
      setOrders(Array.isArray(res) ? res : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load orders');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search, activeBranch?.id]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    Promise.all([
      apiFetch<OrderingMenuItem[]>('/menu/ordering').catch(() => []),
      apiFetch<TableOption[]>('/tables').catch(() => []),
    ]).then(([itemsRes, tablesRes]) => {
      const m = Array.isArray(itemsRes) ? itemsRes : [];
      const t = Array.isArray(tablesRes) ? tablesRes : [];
      setMenuItems(m);
      setTables(t);
      if (m[0]) setSelectedMenuItemId(m[0].id);
      if (t[0]) setSelectedTableId(t[0].id);
    });
  }, [activeBranch?.id]);

  const handleTransition = async (order: ApiOrder, newStatus: OrderStatus, reason?: string) => {
    try {
      const updated = await apiFetch<ApiOrder>(`/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, ...(reason ? { reason } : {}) }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      toast({
        type: 'success',
        title: `Order ${order.orderNumber} Updated`,
        message: `Status moved to ${updated.status.toUpperCase()}`,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Status Update Failed',
        message: err?.message || 'Could not update order status',
      });
    }
  };

  const handleCheckout = async (order: ApiOrder) => {
    try {
      const invoice = await apiFetch<{ invoiceNumber: string }>(`/orders/${order.id}/checkout`, {
        method: 'POST',
        body: JSON.stringify({ idempotencyKey: `checkout-${order.id}` }),
      });
      toast({
        type: 'success',
        title: 'Invoice Created',
        message: `${invoice.invoiceNumber} is ready for payment settlement.`,
      });
      router.push('/invoices');
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Checkout Failed',
        message: err?.message || 'Could not create invoice',
      });
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMenuItemId) return;

    setIsSubmitting(true);
    try {
      const created = await apiFetch<ApiOrder>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          orderType,
          ...(orderType === 'dine_in' && selectedTableId ? { tableId: selectedTableId } : {}),
          items: [{ menuItemId: selectedMenuItemId, quantity: Math.max(1, Number(quantity) || 1) }],
          notes: notes.trim() || undefined,
          idempotencyKey: `web-ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        }),
      });
      setOrders((prev) => [created, ...prev]);
      setIsCreateOpen(false);
      setNotes('');
      setQuantity(1);
      toast({
        type: 'success',
        title: `Order ${created.orderNumber} Dispatched`,
        message: `Total: ${formatPaise(created.grandTotal)} · Sent to kitchen`,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Create Order Failed',
        message: err?.message || 'Unable to place order',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    await handleTransition(cancelTarget, OrderStatus.CANCELLED, cancelReason.trim());
    setCancelTarget(null);
    setCancelReason('');
  };

  const statusBadgeClass = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.PLACED:
        return 'bg-amber-100 text-amber-800';
      case OrderStatus.PREPARING:
        return 'bg-blue-100 text-blue-800';
      case OrderStatus.READY:
        return 'bg-emerald-100 text-emerald-800';
      case OrderStatus.SERVED:
        return 'bg-indigo-100 text-indigo-800';
      case OrderStatus.CLOSED:
        return 'bg-slate-200 text-slate-800';
      case OrderStatus.CANCELLED:
        return 'bg-rose-100 text-rose-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders &amp; Dispatch</h1>
          <p className="text-sm text-slate-500">
            Live branch orders synced with server-side pricing, KOT routing &amp; billing checkout.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadOrders} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Order
          </Button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'active', label: 'Active' },
            { id: 'placed', label: 'Placed' },
            { id: 'preparing', label: 'Preparing' },
            { id: 'ready', label: 'Ready' },
            { id: 'closed', label: 'Closed' },
            { id: 'cancelled', label: 'Cancelled' },
            { id: 'all', label: 'All' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <Input
            placeholder="Search order #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>
      </div>

      {error && <ErrorState title="Could not load orders" message={error} onRetry={loadOrders} />}

      {!error && !isLoading && orders.length === 0 ? (
        <EmptyState
          title="No orders match this filter"
          description="Place a new dine-in or takeaway order to route tickets to KDS."
          action={
            <Button variant="primary" size="sm" onClick={() => setIsCreateOpen(true)}>
              Create First Order
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map((order) => {
            const transition = NEXT_ORDER_STATUS[order.status];
            const canCheckout =
              order.status !== OrderStatus.CANCELLED && order.status !== OrderStatus.CLOSED;
            // Discounts are accepted until billing; the server also blocks invoiced orders.
            const canDiscount =
              mayDiscount &&
              (order.status === OrderStatus.PLACED ||
                order.status === OrderStatus.PREPARING ||
                order.status === OrderStatus.READY ||
                order.status === OrderStatus.SERVED);
            const canCancel =
              order.status !== OrderStatus.CANCELLED &&
              order.status !== OrderStatus.CLOSED &&
              order.status !== OrderStatus.SERVED;

            return (
              <div
                key={order.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-slate-900">{order.orderNumber}</div>
                      <div className="text-xs text-slate-500 capitalize">
                        {order.tableName ? `Table ${order.tableName}` : order.orderType.replace(/_/g, ' ')} ·{' '}
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${statusBadgeClass(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="border-t border-b border-slate-100 py-2.5 space-y-1.5">
                    {order.items.map((item, idx) => (
                      <div key={item.id || idx} className="flex justify-between text-xs">
                        <span className="text-slate-700 font-medium">
                          <span className="font-bold text-slate-900">{item.quantity}x</span> {item.name}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {formatPaise(item.priceInPaise * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.discount && (
                    <div className="flex items-center justify-between text-xs text-emerald-800">
                      <span title={order.discount.reason}>
                        Discount{order.discount.type === 'percent' ? ` (${order.discount.value}%)` : ''}
                      </span>
                      <span className="font-semibold">− {formatPaise(order.discount.amount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                    <span>Grand Total (incl. GST)</span>
                    <span>{formatPaise(order.grandTotal)}</span>
                  </div>
                  {order.notes && (
                    <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-2.5 py-1.5">{order.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {transition && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleTransition(order, transition.next)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      {transition.label}
                    </Button>
                  )}
                  {canDiscount && (
                    <Button variant="outline" size="sm" onClick={() => setDiscountTarget(order)}>
                      {order.discount ? 'Edit discount' : 'Discount'}
                    </Button>
                  )}
                  {canCheckout && (
                    <Button variant="secondary" size="sm" onClick={() => handleCheckout(order)}>
                      <Receipt className="w-3.5 h-3.5 mr-1" />
                      Checkout
                    </Button>
                  )}
                  {canCancel && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-rose-600 border-rose-200 hover:bg-rose-50"
                      onClick={() => setCancelTarget(order)}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" />
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Order Modal */}
      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Create New Order">
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Order Type</label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as any)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="dine_in">Dine In</option>
                <option value="takeaway">Takeaway</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            {orderType === 'dine_in' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Table</label>
                <select
                  value={selectedTableId}
                  onChange={(e) => setSelectedTableId(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.number} ({t.floor})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Menu Item</label>
              <select
                value={selectedMenuItemId}
                onChange={(e) => setSelectedMenuItemId(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {menuItems.length === 0 ? (
                  <option value="">No available items</option>
                ) : (
                  menuItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatPaise(m.priceInPaise)})
                    </option>
                  ))
                )}
              </select>
            </div>
            <Input
              label="Qty"
              type="number"
              min={1}
              max={50}
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
              required
            />
          </div>

          <Input
            label="Kitchen Notes (Optional)"
            placeholder="e.g. Less spicy, extra butter"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting} disabled={!selectedMenuItemId}>
              <Utensils className="w-4 h-4 mr-1.5" />
              Place Order <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </form>
      </Modal>

      <OrderDiscountDialog order={discountTarget} onClose={() => setDiscountTarget(null)} onChanged={() => loadOrders()} />

      {/* Cancel Order Modal */}
      <Modal
        isOpen={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title={`Cancel ${cancelTarget?.orderNumber || 'Order'}`}
      >
        <form onSubmit={handleCancelSubmit} className="space-y-4">
          <Input
            label="Cancellation Reason (Required)"
            placeholder="e.g. Guest changed mind before kitchen prep"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            minLength={3}
            required
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
              Keep Order
            </Button>
            <Button type="submit" variant="primary" className="bg-rose-600 hover:bg-rose-700">
              Confirm Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
