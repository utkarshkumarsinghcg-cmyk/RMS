'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Zap,
  Search,
  Plus,
  Minus,
  Trash2,
  QrCode,
  Banknote,
  CreditCard,
  Printer,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  Coffee,
  RotateCcw,
  Utensils,
  Receipt,
  User,
  Phone,
  Clock,
} from 'lucide-react';
import { PaymentMethod } from '@rms/constants';

interface QsrItem {
  id: string;
  name: string;
  category: string;
  priceInPaise: number; // Rule #3
  isVeg: boolean;
  station: 'Main Kitchen' | 'Beverage Station' | 'Fryer / Grill';
}

interface CartItem extends QsrItem {
  quantity: number;
  notes?: string;
}

const QSR_CATALOG: QsrItem[] = [
  // Combos & Meals
  { id: 'qsr-1', name: 'Crispy Veg Burger Combo (Fries + Coke)', category: 'Combos & Meals', priceInPaise: 24900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-2', name: 'Peri-Peri Paneer Wrap Combo', category: 'Combos & Meals', priceInPaise: 28900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-3', name: 'Double Cheese Chicken Burger Meal', category: 'Combos & Meals', priceInPaise: 34900, isVeg: false, station: 'Fryer / Grill' },

  // Burgers & Wraps
  { id: 'qsr-4', name: 'Aloo Tikki Supreme Burger', category: 'Burgers & Wraps', priceInPaise: 11900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-5', name: 'Spicy Paneer Tikka Burger', category: 'Burgers & Wraps', priceInPaise: 18900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-6', name: 'Grilled Chicken Zinger Burger', category: 'Burgers & Wraps', priceInPaise: 21900, isVeg: false, station: 'Fryer / Grill' },
  { id: 'qsr-7', name: 'Falafel Roll with Hummus', category: 'Burgers & Wraps', priceInPaise: 16900, isVeg: true, station: 'Fryer / Grill' },

  // Quick Snacks & Sides
  { id: 'qsr-8', name: 'Salted French Fries (Large)', category: 'Snacks & Sides', priceInPaise: 12900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-9', name: 'Peri-Peri Crinkle Fries', category: 'Snacks & Sides', priceInPaise: 14900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-10', name: 'Crispy Veg Nuggets (6 pcs)', category: 'Snacks & Sides', priceInPaise: 13900, isVeg: true, station: 'Fryer / Grill' },
  { id: 'qsr-11', name: 'Cheesy Garlic Breadsticks', category: 'Snacks & Sides', priceInPaise: 15900, isVeg: true, station: 'Main Kitchen' },

  // Beverages & Shakes
  { id: 'qsr-12', name: 'Cold Coffee with Ice Cream', category: 'Beverages', priceInPaise: 13900, isVeg: true, station: 'Beverage Station' },
  { id: 'qsr-13', name: 'Thick Chocolate Milkshake', category: 'Beverages', priceInPaise: 16900, isVeg: true, station: 'Beverage Station' },
  { id: 'qsr-14', name: 'Masala Lemon Soda', category: 'Beverages', priceInPaise: 7900, isVeg: true, station: 'Beverage Station' },
  { id: 'qsr-15', name: 'Classic Iced Peach Tea', category: 'Beverages', priceInPaise: 9900, isVeg: true, station: 'Beverage Station' },

  // Desserts
  { id: 'qsr-16', name: 'Warm Chocolate Lava Cake', category: 'Desserts', priceInPaise: 12900, isVeg: true, station: 'Beverage Station' },
  { id: 'qsr-17', name: 'Belgium Soft Sundae Cup', category: 'Desserts', priceInPaise: 8900, isVeg: true, station: 'Beverage Station' },
];

const CATEGORIES = ['All', 'Combos & Meals', 'Burgers & Wraps', 'Snacks & Sides', 'Beverages', 'Desserts'];

export default function QsrPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<'takeaway' | 'dine_in' | 'delivery'>('takeaway');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tokenNumber, setTokenNumber] = useState(101);

  // Checkout Modal State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod>(PaymentMethod.UPI);
  const [cashTendered, setCashTendered] = useState('');
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<any>(null);

  const { toast } = useToast();

  // Filtered menu items
  const filteredItems = useMemo(() => {
    return QSR_CATALOG.filter((item) => {
      const matchCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchSearch =
        !searchQuery || item.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  // Cart financial computations in integer paise (Rule #3)
  const subtotalPaise = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.priceInPaise * item.quantity, 0);
  }, [cart]);

  // 5% GST (2.5% CGST + 2.5% SGST) for restaurant/QSR in India
  const taxPaise = useMemo(() => {
    return Math.round(subtotalPaise * 0.05);
  }, [subtotalPaise]);

  const grandTotalPaise = subtotalPaise + taxPaise;

  const handleAddToCart = (item: QsrItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((i) => {
          if (i.id === itemId) {
            const nextQty = i.quantity + delta;
            return nextQty > 0 ? { ...i, quantity: nextQty } : null;
          }
          return i;
        })
        .filter(Boolean) as CartItem[];
    });
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleOpenCheckout = () => {
    if (cart.length === 0) {
      toast({ type: 'error', title: 'Cart Empty', message: 'Add at least one item to proceed' });
      return;
    }
    setCashTendered((grandTotalPaise / 100).toString());
    setIsCheckoutOpen(true);
  };

  const handleCompleteOrder = () => {
    const currentToken = tokenNumber;
    const completed = {
      tokenNumber: currentToken,
      orderNumber: `QSR-${Date.now().toString().slice(-6)}`,
      items: [...cart],
      orderType,
      customerName: customerName.trim() || 'Counter Guest',
      customerPhone: customerPhone.trim(),
      subtotalPaise,
      taxPaise,
      grandTotalPaise,
      paymentMethod: selectedPayment,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    };

    setLastCompletedOrder(completed);
    setIsCheckoutOpen(false);
    setIsReceiptOpen(true);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setTokenNumber((prev) => prev + 1);

    toast({
      type: 'success',
      title: `Order Token #${currentToken} Placed`,
      message: `Total ₹${(grandTotalPaise / 100).toFixed(2)} settled via ${selectedPayment.toUpperCase()}. KOT sent to Kitchen!`,
    });
  };

  // Cash change due calculation
  const cashNum = parseFloat(cashTendered) || 0;
  const cashTenderedPaise = Math.round(cashNum * 100);
  const changeDuePaise = Math.max(0, cashTenderedPaise - grandTotalPaise);

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white font-bold flex items-center justify-center shadow-md">
            <Zap className="w-6 h-6 fill-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">QSR Counter POS</h1>
              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                High Speed
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Quick service counter billing, instant token generation, and real-time KOT kitchen dispatch
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
            <span className="text-slate-500 mr-1.5">Next Token:</span>
            <span className="font-mono font-extrabold text-brand-700 text-sm">#{tokenNumber}</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Kitchen KDS Connected
          </div>
        </div>
      </div>

      {/* Main 2-Column POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Side: Menu Grid (7 Columns) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Search + Category Tabs */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search burger, fries, shake, combo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Product Items Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredItems.map((item) => {
              const inCartItem = cart.find((c) => c.id === item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => handleAddToCart(item)}
                  className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-brand-300 transition-all cursor-pointer flex flex-col justify-between group active:scale-95 select-none relative"
                >
                  {inCartItem && (
                    <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center shadow-md border-2 border-white">
                      {inCartItem.quantity}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`w-3 h-3 rounded-sm border flex items-center justify-center ${
                          item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        />
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">{item.station}</span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-xs line-clamp-2 leading-tight group-hover:text-brand-700">
                      {item.name}
                    </h3>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-sm">
                      ₹{(item.priceInPaise / 100).toFixed(0)}
                    </span>
                    <button
                      className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 hover:bg-brand-600 hover:text-white transition-colors flex items-center justify-center text-xs font-bold"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: Active Cart & Quick Checkout (5 Columns) */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[calc(100vh-140px)] sticky top-20 overflow-hidden">
          {/* Cart Header */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">Current Order</span>
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-brand-100 text-brand-800">
                  Token #{tokenNumber}
                </span>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={handleClearCart}
                  className="text-xs text-rose-600 hover:text-rose-700 font-medium flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            {/* Order Type Toggle */}
            <div className="grid grid-cols-3 gap-1.5 mt-3 bg-slate-200/60 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`py-1 text-xs font-bold rounded-md transition-all ${
                  orderType === 'takeaway' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Takeaway
              </button>
              <button
                type="button"
                onClick={() => setOrderType('dine_in')}
                className={`py-1 text-xs font-bold rounded-md transition-all ${
                  orderType === 'dine_in' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Dine In
              </button>
              <button
                type="button"
                onClick={() => setOrderType('delivery')}
                className={`py-1 text-xs font-bold rounded-md transition-all ${
                  orderType === 'delivery' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Delivery
              </button>
            </div>

            {/* Customer Inputs (Optional) */}
            <div className="grid grid-cols-2 gap-2 mt-2.5">
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Guest Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full pl-8 pr-2 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Mobile (SMS)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full pl-8 pr-2 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <ShoppingBag className="w-12 h-12 text-slate-300 stroke-1 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No items selected</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Tap items from the menu to quickly build the order
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-xs text-slate-900 truncate">{item.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      ₹{(item.priceInPaise / 100).toFixed(0)} × {item.quantity} = ₹
                      {((item.priceInPaise * item.quantity) / 100).toFixed(0)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleUpdateQuantity(item.id, -1)}
                      className="w-6 h-6 rounded bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-slate-800">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => handleUpdateQuantity(item.id, 1)}
                      className="w-6 h-6 rounded bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Footer & 1-Click Checkout */}
          <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-3">
            <div className="space-y-1 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal ({cart.reduce((a, b) => a + b.quantity, 0)} items):</span>
                <span className="font-medium text-slate-800">₹{(subtotalPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>GST (5% SGST + CGST):</span>
                <span className="font-medium text-slate-800">₹{(taxPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                <span>Grand Total:</span>
                <span className="text-brand-700">₹{(grandTotalPaise / 100).toFixed(2)}</span>
              </div>
            </div>

            <Button
              className="w-full h-11 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md gap-2"
              onClick={handleOpenCheckout}
              disabled={cart.length === 0}
            >
              <Banknote className="w-4 h-4" />
              Settle Payment & Dispatch KOT
            </Button>
          </div>
        </div>
      </div>

      {/* Fast Payment Modal */}
      <Modal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        title={`Settle Token #${tokenNumber} — ₹${(grandTotalPaise / 100).toFixed(2)}`}
      >
        <div className="space-y-4">
          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
              Select Settlement Method
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSelectedPayment(PaymentMethod.UPI)}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                  selectedPayment === PaymentMethod.UPI
                    ? 'border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-500/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <QrCode className="w-6 h-6 text-brand-600" />
                <span>UPI / QR</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayment(PaymentMethod.CASH)}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                  selectedPayment === PaymentMethod.CASH
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Banknote className="w-6 h-6 text-emerald-600" />
                <span>Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayment(PaymentMethod.CARD)}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                  selectedPayment === PaymentMethod.CARD
                    ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-500/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="w-6 h-6 text-blue-600" />
                <span>Card / POS</span>
              </button>
            </div>
          </div>

          {/* UPI Flow */}
          {selectedPayment === PaymentMethod.UPI && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col items-center text-center space-y-2">
              <div className="w-36 h-36 bg-white p-2 rounded-lg border border-slate-200 shadow-sm flex items-center justify-center">
                <QrCode className="w-28 h-28 text-slate-900" />
              </div>
              <div className="text-xs font-bold text-slate-800">Scan via GPay / PhonePe / Paytm</div>
              <div className="text-[11px] text-slate-500 font-mono">rms.merchant@okaxis</div>
            </div>
          )}

          {/* Cash Flow with Tendered & Change Calculator */}
          {selectedPayment === PaymentMethod.CASH && (
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cash Received from Customer (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex gap-1.5">
                {[100, 200, 500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashTendered(amt.toString())}
                    className="flex-1 py-1 rounded bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between p-2.5 bg-emerald-100/70 rounded-lg text-emerald-900 text-xs font-bold">
                <span>Change to Return to Customer:</span>
                <span className="text-sm font-extrabold">₹{(changeDuePaise / 100).toFixed(2)}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" onClick={() => setIsCheckoutOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6"
              onClick={handleCompleteOrder}
            >
              Confirm Paid & Print Token
            </Button>
          </div>
        </div>
      </Modal>

      {/* Thermal Receipt Preview Modal */}
      <Modal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        title="Thermal Receipt & Kitchen Token"
      >
        {lastCompletedOrder && (
          <div className="space-y-4">
            {/* 80mm Thermal Receipt Simulation */}
            <div className="bg-white p-5 rounded-lg border-2 border-dashed border-slate-300 font-mono text-xs text-slate-800 shadow-inner max-w-sm mx-auto space-y-3">
              <div className="text-center space-y-0.5">
                <div className="font-extrabold text-sm tracking-wider uppercase">RMS Fast Food & QSR</div>
                <div className="text-[11px] text-slate-500">Connaught Place, New Delhi - 110001</div>
                <div className="text-[11px] text-slate-500">GSTIN: 07AAAAA0000A1Z5</div>
              </div>

              <div className="border-t border-b border-dashed border-slate-300 py-2 text-center">
                <div className="text-xs uppercase text-slate-500">ORDER TOKEN</div>
                <div className="text-3xl font-extrabold tracking-wider text-slate-900 my-1">
                  #{lastCompletedOrder.tokenNumber}
                </div>
                <div className="text-[11px] font-bold text-slate-600 uppercase">
                  {lastCompletedOrder.orderType.replace('_', ' ')}
                </div>
              </div>

              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Ref: {lastCompletedOrder.orderNumber}</span>
                <span>{lastCompletedOrder.time}</span>
              </div>

              {/* Items */}
              <div className="space-y-1 pt-1 border-t border-slate-200">
                {lastCompletedOrder.items.map((i: CartItem, idx: number) => (
                  <div key={idx} className="flex justify-between text-[11px]">
                    <span className="truncate max-w-[180px]">
                      {i.quantity} × {i.name}
                    </span>
                    <span>₹{((i.priceInPaise * i.quantity) / 100).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Financials in Paise (Rule #3) */}
              <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{(lastCompletedOrder.subtotalPaise / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%):</span>
                  <span>₹{(lastCompletedOrder.taxPaise / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs font-extrabold text-slate-900 border-t border-slate-300 pt-1">
                  <span>TOTAL PAID:</span>
                  <span>₹{(lastCompletedOrder.grandTotalPaise / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Method:</span>
                  <span className="uppercase font-semibold">{lastCompletedOrder.paymentMethod}</span>
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-200">
                Thank you for your visit! Please collect your order when token #{lastCompletedOrder.tokenNumber} is called.
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  window.print();
                }}
              >
                <Printer className="w-4 h-4" />
                Print Token
              </Button>
              <Button onClick={() => setIsReceiptOpen(false)}>Close & Next Order</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
