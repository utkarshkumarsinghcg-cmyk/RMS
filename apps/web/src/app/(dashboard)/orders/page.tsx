'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Column } from '@/components/ui/Table';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Plus,
  Search,
  Filter,
  ShoppingBag,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  ArrowRight,
  Flame,
} from 'lucide-react';
import { OrderStatus } from '@rms/constants';

interface OrderItemRow {
  name: string;
  quantity: number;
  priceInPaise: number;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  table: string;
  type: 'dine_in' | 'takeaway' | 'delivery';
  items: OrderItemRow[];
  subtotalInPaise: number;
  taxInPaise: number;
  grandTotalInPaise: number;
  status: OrderStatus;
  time: string;
  notes?: string;
}

const mockCatalog = [
  { id: 'item-1', name: 'Paneer Butter Masala', priceInPaise: 38000 },
  { id: 'item-2', name: 'Garlic Butter Naan', priceInPaise: 6000 },
  { id: 'item-3', name: 'Crispy Corn & Water Chestnut', priceInPaise: 24000 },
  { id: 'item-4', name: 'Dal Makhani', priceInPaise: 32000 },
  { id: 'item-5', name: 'Gulab Jamun with Ice Cream', priceInPaise: 15000 },
];

const initialOrders: OrderRow[] = [
  {
    id: 'ord-1',
    orderNumber: 'ORD-MUM-839101',
    table: 'Table T-02',
    type: 'dine_in',
    items: [
      { name: 'Paneer Butter Masala', quantity: 2, priceInPaise: 38000 },
      { name: 'Garlic Butter Naan', quantity: 4, priceInPaise: 6000 },
    ],
    subtotalInPaise: 100000,
    taxInPaise: 5000,
    grandTotalInPaise: 105000,
    status: OrderStatus.PREPARING,
    time: '12 mins ago',
    notes: 'Less spicy please',
  },
  {
    id: 'ord-2',
    orderNumber: 'ORD-MUM-839102',
    table: 'Table T-06',
    type: 'dine_in',
    items: [
      { name: 'Crispy Corn & Water Chestnut', quantity: 1, priceInPaise: 24000 },
      { name: 'Dal Makhani', quantity: 1, priceInPaise: 32000 },
      { name: 'Garlic Butter Naan', quantity: 2, priceInPaise: 6000 },
    ],
    subtotalInPaise: 68000,
    taxInPaise: 3400,
    grandTotalInPaise: 71400,
    status: OrderStatus.PLACED,
    time: '4 mins ago',
  },
  {
    id: 'ord-3',
    orderNumber: 'ORD-MUM-839103',
    table: 'Takeaway Counter',
    type: 'takeaway',
    items: [
      { name: 'Paneer Butter Masala', quantity: 1, priceInPaise: 38000 },
      { name: 'Garlic Butter Naan', quantity: 2, priceInPaise: 6000 },
      { name: 'Gulab Jamun with Ice Cream', quantity: 2, priceInPaise: 15000 },
    ],
    subtotalInPaise: 80000,
    taxInPaise: 4000,
    grandTotalInPaise: 84000,
    status: OrderStatus.READY,
    time: '25 mins ago',
  },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const { toast } = useToast();

  // Create Order Form State
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway' | 'delivery'>('dine_in');
  const [tableNumber, setTableNumber] = useState('Table T-01');
  const [customerNotes, setCustomerNotes] = useState('');
  const [cart, setCart] = useState<{ [itemId: string]: number }>({
    'item-1': 1,
    'item-2': 2,
  });

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === 'all' ? true : o.status === statusFilter;
    const matchesSearch =
      o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.table.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Calculate cart totals
  const cartSubtotal = Object.entries(cart).reduce((acc, [itemId, qty]) => {
    const item = mockCatalog.find((c) => c.id === itemId);
    return acc + (item ? item.priceInPaise * qty : 0);
  }, 0);
  const cartTax = Math.round(cartSubtotal * 0.05);
  const cartGrandTotal = cartSubtotal + cartTax;

  const updateCartQty = (itemId: string, delta: number) => {
    setCart((prev) => {
      const current = prev[itemId] || 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.keys(cart).length === 0) {
      toast({
        type: 'error',
        title: 'Empty Order',
        message: 'Please add at least one item to the order.',
      });
      return;
    }

    const items: OrderItemRow[] = Object.entries(cart).map(([itemId, qty]) => {
      const item = mockCatalog.find((c) => c.id === itemId)!;
      return {
        name: item.name,
        quantity: qty,
        priceInPaise: item.priceInPaise,
      };
    });

    const newOrder: OrderRow = {
      id: `ord-${Date.now()}`,
      orderNumber: `ORD-MUM-${Math.floor(100000 + Math.random() * 900000)}`,
      table: orderType === 'dine_in' ? tableNumber : orderType.toUpperCase(),
      type: orderType,
      items,
      subtotalInPaise: cartSubtotal,
      taxInPaise: cartTax,
      grandTotalInPaise: cartGrandTotal,
      status: OrderStatus.PLACED,
      time: 'Just now',
      notes: customerNotes.trim() || undefined,
    };

    setOrders((prev) => [newOrder, ...prev]);
    setIsCreateModalOpen(false);
    setCart({ 'item-1': 1 });
    setCustomerNotes('');

    toast({
      type: 'success',
      title: 'Order Created',
      message: `${newOrder.orderNumber} sent to kitchen queue.`,
    });
  };

  const advanceOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          toast({
            type: 'success',
            title: 'Order Updated',
            message: `${o.orderNumber} status changed to ${nextStatus.toUpperCase()}`,
          });
          return { ...o, status: nextStatus };
        }
        return o;
      })
    );
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }
  };

  const getStatusBadge = (status: OrderStatus) => {
    const styles: Record<OrderStatus, string> = {
      [OrderStatus.DRAFT]: 'bg-slate-100 text-slate-700 border-slate-200',
      [OrderStatus.PLACED]: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      [OrderStatus.PREPARING]: 'bg-amber-100 text-amber-800 border-amber-200',
      [OrderStatus.READY]: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      [OrderStatus.SERVED]: 'bg-blue-100 text-blue-800 border-blue-200',
      [OrderStatus.CLOSED]: 'bg-slate-100 text-slate-800 border-slate-200',
      [OrderStatus.CANCELLED]: 'bg-red-100 text-red-800 border-red-200',
    };

    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
          styles[status] || 'bg-slate-100 text-slate-800'
        }`}
      >
        {status.toUpperCase()}
      </span>
    );
  };

  const columns: Column<OrderRow>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      className: 'font-bold text-slate-900',
      render: (row) => (
        <div>
          <span>{row.orderNumber}</span>
          <span className="block text-xs text-slate-400 font-normal">{row.time}</span>
        </div>
      ),
    },
    {
      key: 'table',
      header: 'Table / Source',
      render: (row) => (
        <div>
          <span className="font-medium text-slate-800">{row.table}</span>
          <span className="block text-xs uppercase tracking-wider text-slate-400">
            {row.type.replace('_', ' ')}
          </span>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items Ordered',
      render: (row) => (
        <span className="text-sm text-slate-600">
          {row.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
        </span>
      ),
    },
    {
      key: 'grandTotalInPaise',
      header: 'Total',
      className: 'font-semibold text-slate-900',
      render: (row) => `₹${(row.grandTotalInPaise / 100).toFixed(2)}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => getStatusBadge(row.status),
    },
    {
      key: 'id',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          {row.status === OrderStatus.PLACED && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => advanceOrderStatus(row.id, OrderStatus.PREPARING)}
            >
              Start Prep
            </Button>
          )}
          {row.status === OrderStatus.PREPARING && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => advanceOrderStatus(row.id, OrderStatus.READY)}
            >
              Mark Ready
            </Button>
          )}
          {row.status === OrderStatus.READY && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => advanceOrderStatus(row.id, OrderStatus.SERVED)}
            >
              Mark Served
            </Button>
          )}
          {row.status === OrderStatus.SERVED && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => advanceOrderStatus(row.id, OrderStatus.CLOSED)}
            >
              Close
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedOrder(row)}
            title="View Details"
          >
            <Eye className="w-4 h-4 text-slate-500" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders & POS</h1>
          <p className="text-sm text-slate-500">
            Realtime dining orders, takeaway tickets, and live kitchen progress.
          </p>
        </div>
        <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          New POS Order
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active Orders</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900">
              {orders.filter((o) => o.status !== OrderStatus.CLOSED && o.status !== OrderStatus.CANCELLED).length}
            </span>
            <ShoppingBag className="w-5 h-5 text-indigo-500" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-amber-600 uppercase tracking-wider">In Kitchen</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-amber-700">
              {orders.filter((o) => o.status === OrderStatus.PREPARING).length}
            </span>
            <Flame className="w-5 h-5 text-amber-500" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider">Ready to Serve</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-emerald-700">
              {orders.filter((o) => o.status === OrderStatus.READY).length}
            </span>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Closed Today</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-700">
              {orders.filter((o) => o.status === OrderStatus.CLOSED).length}
            </span>
            <Clock className="w-5 h-5 text-slate-400" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-xl border border-slate-200">
        <div className="w-full sm:w-80">
          <Input
            placeholder="Search order # or table..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-4 h-4 text-slate-400" />}
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {['all', OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.SERVED, OrderStatus.CLOSED].map(
            (st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Orders Table */}
      <Table
        columns={columns}
        data={filteredOrders}
        emptyTitle="No orders found"
        emptyDescription="No orders match the selected filters. Use 'New POS Order' to place an order."
      />

      {/* Order Detail Modal */}
      {selectedOrder && (
        <Modal
          isOpen={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          title={`Order ${selectedOrder.orderNumber}`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-sm font-bold text-slate-900">{selectedOrder.table}</span>
                <span className="block text-xs text-slate-500 uppercase">
                  {selectedOrder.type.replace('_', ' ')} • {selectedOrder.time}
                </span>
              </div>
              {getStatusBadge(selectedOrder.status)}
            </div>

            {selectedOrder.notes && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800">
                <strong>Kitchen Notes:</strong> {selectedOrder.notes}
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">Item Breakdown</h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-semibold text-slate-900">{item.quantity}x</span>{' '}
                      <span className="text-slate-800">{item.name}</span>
                    </div>
                    <span className="font-medium text-slate-900">
                      ₹{((item.priceInPaise * item.quantity) / 100).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>₹{(selectedOrder.subtotalInPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST (5%)</span>
                <span>₹{(selectedOrder.taxInPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-base">
                <span>Grand Total</span>
                <span>₹{(selectedOrder.grandTotalInPaise / 100).toFixed(2)}</span>
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-2 border-t border-slate-200">
              <Button variant="outline" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Create Order Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="New POS Order"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Order Type</label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500"
              >
                <option value="dine_in">Dine In</option>
                <option value="takeaway">Takeaway</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            {orderType === 'dine_in' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Select Table</label>
                <select
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500"
                >
                  <option value="Table T-01">Table T-01 (Main)</option>
                  <option value="Table T-02">Table T-02 (Main)</option>
                  <option value="Table T-04">Table T-04 (Main)</option>
                  <option value="Table T-05">Table T-05 (Terrace)</option>
                  <option value="Table T-07">Table T-07 (Patio)</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-2">
              Select Menu Items
            </label>
            <div className="space-y-2 max-h-56 overflow-y-auto border border-slate-200 rounded-lg p-2">
              {mockCatalog.map((item) => {
                const qty = cart[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-slate-50 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">₹{(item.priceInPaise / 100).toFixed(2)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {qty > 0 && (
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, -1)}
                          className="w-7 h-7 rounded border border-slate-300 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100"
                        >
                          -
                        </button>
                      )}
                      {qty > 0 && <span className="w-5 text-center text-sm font-bold">{qty}</span>}
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, 1)}
                        className="w-7 h-7 rounded bg-slate-900 text-white flex items-center justify-center font-bold hover:bg-slate-800"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Input
            label="Kitchen / Customer Notes"
            placeholder="e.g. Less oil, separate gravy"
            value={customerNotes}
            onChange={(e) => setCustomerNotes(e.target.value)}
          />

          <div className="pt-2 border-t border-slate-200 space-y-1 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>₹{(cartSubtotal / 100).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (5%)</span>
              <span>₹{(cartTax / 100).toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 text-base pt-1">
              <span>Grand Total</span>
              <span>₹{(cartGrandTotal / 100).toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Place Order (₹{(cartGrandTotal / 100).toFixed(2)})
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
