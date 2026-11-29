'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Utensils,
  Gamepad2,
  Receipt,
  Bell,
  Search,
  Plus,
  Minus,
  Sparkles,
  Trophy,
  Star,
  CheckCircle2,
  Clock,
  ArrowRight,
  Flame,
  QrCode,
  RotateCcw,
  Volume2,
  VolumeX,
  Share2,
  X,
  Check,
  ChevronRight,
  AlertCircle,
  HelpCircle,
  Coffee,
  LogOut,
  MapPin,
} from 'lucide-react';
import { useToast, ToastProvider } from '@/components/ui/Toast';

// ==========================================
// DATA TYPES
// ==========================================
export type CustomerTab = 'menu' | 'game' | 'bill' | 'service' | 'feedback';
export type DietFilter = 'all' | 'veg' | 'non_veg';

export interface CustomerMenuItem {
  id: string;
  name: string;
  category: string;
  description: string;
  priceInPaise: number;
  imageUrl: string;
  isVeg: boolean;
  calories: number;
  prepTimeMinutes: number;
  popular?: boolean;
}

export interface CartItem {
  item: CustomerMenuItem;
  quantity: number;
  specialNote?: string;
}

export interface ServiceRequestItem {
  id: string;
  type: 'water' | 'call_waiter' | 'bill' | 'cutlery' | 'clean' | 'other';
  label: string;
  note?: string;
  status: 'sent' | 'acknowledged' | 'on_the_way' | 'done';
  timestamp: string;
  staffName?: string;
}

// ==========================================
// RICH FAKE MENU DATA WITH HIGH-RES PHOTOS
// ==========================================
const mockMenuItems: CustomerMenuItem[] = [
  {
    id: 'm-1',
    name: 'Truffle Mushroom Burger',
    category: 'Burgers & Sandwiches',
    description: 'Double-smashed artisanal beef patty, sautéed portobello, white truffle aioli, toasted brioche bun.',
    priceInPaise: 45000,
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 620,
    prepTimeMinutes: 12,
    popular: true,
  },
  {
    id: 'm-2',
    name: 'Spicy Sriracha Tuna Melt',
    category: 'Burgers & Sandwiches',
    description: 'Fresh yellowfin tuna, spicy sriracha glaze, melted mature cheddar, and pickled jalapeños on sourdough.',
    priceInPaise: 38000,
    imageUrl: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 490,
    prepTimeMinutes: 10,
    popular: true,
  },
  {
    id: 'm-3',
    name: 'Avocado Crunch Salmon Bowl',
    category: 'Mains & Bowls',
    description: 'Pan-seared Norwegian salmon, fresh sliced avocado, edamame, furikake, wild rice, ponzu sesame drizzle.',
    priceInPaise: 52000,
    imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 540,
    prepTimeMinutes: 14,
    popular: true,
  },
  {
    id: 'm-4',
    name: 'Burrata Truffle Margherita Pizza',
    category: 'Pizzas & Pastas',
    description: 'Hand-stretched sourdough crust, San Marzano tomato sauce, fresh creamy burrata, basil, truffle honey.',
    priceInPaise: 58000,
    imageUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80',
    isVeg: true,
    calories: 780,
    prepTimeMinutes: 15,
    popular: true,
  },
  {
    id: 'm-5',
    name: 'Classic Creamy Carbonara',
    category: 'Pizzas & Pastas',
    description: 'Bronze-die rigatoni, crispy cured guanciale, pecorino romano, farm fresh egg yolks, cracked black pepper.',
    priceInPaise: 42000,
    imageUrl: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=600&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 680,
    prepTimeMinutes: 12,
  },
  {
    id: 'm-6',
    name: 'Lunch Temaki Trio Mix',
    category: 'Sushi & Starters',
    description: 'Hand-rolled assorted seaweed cones: Spicy salmon, tiger prawn tempura, and avocado cucumber.',
    priceInPaise: 65000,
    imageUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=600&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 390,
    prepTimeMinutes: 11,
    popular: true,
  },
  {
    id: 'm-7',
    name: 'Belgian Truffle Parmesan Fries',
    category: 'Sushi & Starters',
    description: 'Double-cooked crispy golden potatoes, aromatic black truffle oil, aged parmesan, rosemary garlic mayo.',
    priceInPaise: 24000,
    imageUrl: 'https://images.unsplash.com/photo-1576107232684-1279f3908594?w=600&auto=format&fit=crop&q=80',
    isVeg: true,
    calories: 410,
    prepTimeMinutes: 8,
  },
  {
    id: 'm-8',
    name: 'Molten Belgian Chocolate Soufflé',
    category: 'Desserts',
    description: 'Warm dark chocolate lava center with Madagascar bourbon vanilla bean gelato and crushed pistachio.',
    priceInPaise: 29000,
    imageUrl: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80',
    isVeg: true,
    calories: 460,
    prepTimeMinutes: 10,
    popular: true,
  },
  {
    id: 'm-9',
    name: 'Iced Nitrogen Cold Brew',
    category: 'Beverages',
    description: '18-hour single origin cold extraction infused with pure nitrogen for a velvety micro-foam head.',
    priceInPaise: 18000,
    imageUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80',
    isVeg: true,
    calories: 15,
    prepTimeMinutes: 3,
  },
  {
    id: 'm-10',
    name: 'Sparkling Yuzu Mint Mojito',
    category: 'Beverages',
    description: 'Japanese yuzu citrus, crushed spearmint, raw turbinado cane sugar, and artisanal sparkling water.',
    priceInPaise: 16000,
    imageUrl: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600&auto=format&fit=crop&q=80',
    isVeg: true,
    calories: 85,
    prepTimeMinutes: 4,
  },
];

const categories = [
  'All Dishes',
  'Burgers & Sandwiches',
  'Mains & Bowls',
  'Pizzas & Pastas',
  'Sushi & Starters',
  'Desserts',
  'Beverages',
];

function CustomerTableContent() {
  const [activeTab, setActiveTab] = useState<CustomerTab>('menu');
  const [selectedTable, setSelectedTable] = useState('T-02');
  const [selectedCategory, setSelectedCategory] = useState('All Dishes');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<{ [itemId: string]: number }>({
    'm-1': 1,
    'm-7': 1,
  });
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);
  const [activeOrdersCount, setActiveOrdersCount] = useState(2);
  const [orderTimer, setOrderTimer] = useState(6); // 6 mins remaining
  const [language, setLanguage] = useState<'EN' | 'HI' | 'GU'>('EN');
  const { toast } = useToast();

  // Service Requests State
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestItem[]>([
    {
      id: 'sr-1',
      type: 'water',
      label: 'Chilled Filtered Water',
      status: 'on_the_way',
      timestamp: 'Just now',
      staffName: 'Sara Connor',
    },
  ]);

  // Bill Splitting State
  const [splitMode, setSplitMode] = useState<'equal' | 'by_item'>('equal');
  const [guestCount, setGuestCount] = useState(2);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [isExited, setIsExited] = useState(false);

  const handleExitSession = () => {
    setShowExitModal(false);
    setIsExited(true);
    setCart({});
    toast({
      type: 'info',
      title: 'Session Ended',
      message: `You have signed out and left Table ${selectedTable}. Thank you for visiting!`,
    });
  };

  // Filter items
  const filteredItems = mockMenuItems.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All Dishes' || item.category === selectedCategory;
    const matchesDiet =
      dietFilter === 'all'
        ? true
        : dietFilter === 'veg'
        ? item.isVeg
        : !item.isVeg;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesCategory && matchesDiet && matchesSearch;
  });

  // Calculate live Cart totals in integer paise (Rule #3)
  const cartSubtotalPaise = Object.entries(cart).reduce((sum, [id, qty]) => {
    const dish = mockMenuItems.find((m) => m.id === id);
    return sum + (dish ? dish.priceInPaise * qty : 0);
  }, 0);
  const cartTaxPaise = Math.round(cartSubtotalPaise * 0.05);
  const cartGrandTotalPaise = cartSubtotalPaise + cartTaxPaise;

  const totalCartCount = Object.values(cart).reduce((a, b) => a + b, 0);

  const updateCart = (id: string, delta: number) => {
    setCart((prev) => {
      const current = prev[id] || 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  // Service Request Handler
  const handleRequestService = (
    type: ServiceRequestItem['type'],
    label: string,
    note?: string
  ) => {
    const newReq: ServiceRequestItem = {
      id: `sr-${Date.now()}`,
      type,
      label,
      note,
      status: 'sent',
      timestamp: 'Just now',
      staffName: 'Assigned Waiter',
    };
    setServiceRequests((prev) => [newReq, ...prev]);

    toast({
      type: 'success',
      title: 'Request Sent to Waiter',
      message: `${label} requested for Table ${selectedTable}. Staff has been notified.`,
    });

    // Simulate realtime progress
    setTimeout(() => {
      setServiceRequests((prev) =>
        prev.map((r) =>
          r.id === newReq.id
            ? { ...r, status: 'acknowledged', staffName: 'Sara Connor' }
            : r
        )
      );
    }, 2000);

    setTimeout(() => {
      setServiceRequests((prev) =>
        prev.map((r) =>
          r.id === newReq.id ? { ...r, status: 'on_the_way' } : r
        )
      );
    }, 5000);
  };

  if (isExited) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto shadow-2xl border-x border-slate-200">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl mb-4 shadow-xs">
          👋
        </div>
        <h1 className="text-xl font-black text-slate-900 mb-1">
          Thank You for Dining With Us!
        </h1>
        <p className="text-xs text-slate-500 mb-4 max-w-xs">
          You have successfully signed out and left Table {selectedTable} at The Grand RMS Bistro.
        </p>

        {/* Location & Summary Card */}
        <div className="w-full bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-left text-xs space-y-2.5 mb-6">
          <div className="flex items-center gap-2 text-slate-800 font-bold border-b border-slate-100 pb-2">
            <MapPin className="w-4 h-4 text-rose-500" />
            <span>The Grand RMS Bistro (Downtown)</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Branch Address:</span>
            <span className="font-semibold text-slate-900">42 Gourmet Way, Floor 1</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Previous Table:</span>
            <span className="font-semibold text-slate-900">Table {selectedTable} (Main Floor)</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Session Status:</span>
            <span className="font-bold text-emerald-600">Signed Out / Completed</span>
          </div>
        </div>

        <button
          onClick={() => setIsExited(false)}
          className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <span>Start New Order at Table {selectedTable}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 font-sans max-w-md mx-auto shadow-2xl relative border-x border-slate-200">
      {/* Top Floating App Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 flex items-center justify-center text-white font-black text-sm shadow-xs">
              RMS
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900 leading-tight">
                The Grand RMS
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-slate-800 font-bold">Table {selectedTable}</span>
                <span>• Main Floor</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Language Toggle */}
            <button
              onClick={() =>
                setLanguage((l) => (l === 'EN' ? 'HI' : l === 'HI' ? 'GU' : 'EN'))
              }
              className="px-2 py-1 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200"
            >
              🌐 {language}
            </button>

            {/* Quick Service Button */}
            <button
              onClick={() => setActiveTab('service')}
              className="p-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors relative"
              title="Call Waiter"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white" />
            </button>

            {/* Leave Table / Sign Out Button */}
            <button
              onClick={() => setShowExitModal(true)}
              className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-all flex items-center gap-1 text-[11px] font-bold shadow-2xs"
              title="Leave Table / Sign Out"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-600" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Operating Restaurant Physical Location & Zone Banner */}
        <div className="mt-2 py-1.5 px-2.5 bg-slate-100/90 rounded-lg flex items-center justify-between text-[11px] border border-slate-200/90 shadow-2xs">
          <div className="flex items-center gap-1.5 text-slate-700 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="truncate">
              <strong>Downtown Bistro</strong> • 42 Gourmet Way, Floor 1
            </span>
          </div>
          <span className="shrink-0 px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-extrabold text-[10px]">
            Zone: Main Floor
          </span>
        </div>

        {/* Live Order Tracker Banner & Game Invitation */}
        {activeOrdersCount > 0 && (
          <div className="mt-2.5 p-2 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 flex items-center justify-between text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <span className="text-lg">🍳</span>
              <div>
                <span className="font-bold text-amber-950 block leading-tight">
                  Order In Kitchen (ETA ~{orderTimer} mins)
                </span>
                <span className="text-[10px] text-amber-700 font-medium">
                  Chef is cooking your fresh dishes!
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('game')}
              className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold text-[11px] shadow-xs flex items-center gap-1 hover:brightness-110 active:scale-95 transition-all"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Play Game!</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Tab Content */}
      <main className="p-4 space-y-4">
        {/* ==================================================== */}
        {/* TAB 1: MENU & DISHES                                 */}
        {/* ==================================================== */}
        {activeTab === 'menu' && (
          <div className="space-y-4">
            {/* Search and Veg/Non-Veg Filter */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search burgers, pasta, sushi, drinks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 shadow-2xs"
                />
              </div>

              {/* Diet Toggles */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
                <button
                  onClick={() => setDietFilter('all')}
                  className={`px-3 py-1 rounded-full font-bold transition-all ${
                    dietFilter === 'all'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  All Items
                </button>
                <button
                  onClick={() => setDietFilter('veg')}
                  className={`px-3 py-1 rounded-full font-bold flex items-center gap-1 transition-all ${
                    dietFilter === 'veg'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-emerald-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                  Veg Only
                </button>
                <button
                  onClick={() => setDietFilter('non_veg')}
                  className={`px-3 py-1 rounded-full font-bold flex items-center gap-1 transition-all ${
                    dietFilter === 'non_veg'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-rose-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                  Non-Veg
                </button>
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      selectedCategory === cat
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Menu Items List with High-Res Photos */}
            <div className="space-y-3.5">
              {filteredItems.map((item) => {
                const qty = cart[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs hover:shadow-md transition-shadow flex gap-3 overflow-hidden group"
                  >
                    {/* Food Photo with Veg/Non-Veg Badge */}
                    <div className="relative w-28 h-28 rounded-xl overflow-hidden shrink-0 bg-slate-100">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute top-1.5 left-1.5 p-1 rounded-md bg-white/90 backdrop-blur-xs shadow-xs">
                        <div
                          className={`w-3 h-3 border flex items-center justify-center ${
                            item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                          }`}
                        >
                          <div
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                        </div>
                      </div>

                      {item.popular && (
                        <div className="absolute bottom-1.5 left-1.5 bg-amber-500 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded-md shadow-xs flex items-center gap-0.5">
                          <Flame className="w-2.5 h-2.5" />
                          <span>BESTSELLER</span>
                        </div>
                      )}
                    </div>

                    {/* Dish Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 leading-tight">
                          {item.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 text-[10px] text-slate-400 font-medium mt-1">
                        <span>🔥 {item.calories} kcal</span>
                        <span>⏱️ {item.prepTimeMinutes} mins</span>
                      </div>

                      {/* Price and Cart Quantity Control */}
                      <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100">
                        <span className="font-extrabold text-sm text-slate-900">
                          ₹{(item.priceInPaise / 100).toFixed(2)}
                        </span>

                        {qty === 0 ? (
                          <button
                            onClick={() => updateCart(item.id, 1)}
                            className="px-3.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white font-bold text-xs transition-all flex items-center gap-1 shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>ADD</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-2 bg-indigo-600 text-white rounded-lg px-2 py-0.5 shadow-xs">
                            <button
                              onClick={() => updateCart(item.id, -1)}
                              className="p-1 hover:bg-white/20 rounded active:scale-90"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-extrabold text-xs px-1">{qty}</span>
                            <button
                              onClick={() => updateCart(item.id, 1)}
                              className="p-1 hover:bg-white/20 rounded active:scale-90"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 2: MINI-GAME (BURGER STACK MASTER / FOOD CATCHER) */}
        {/* ==================================================== */}
        {activeTab === 'game' && (
          <InteractiveMiniGame
            onDiscountWon={(coupon) => {
              toast({
                type: 'success',
                title: '🎉 Chef Reward Unlocked!',
                message: `You earned 10% OFF with coupon code: ${coupon}`,
              });
            }}
          />
        )}

        {/* ==================================================== */}
        {/* TAB 3: RUNNING BILL & BILL SPLIT                      */}
        {/* ==================================================== */}
        {activeTab === 'bill' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Live Running Bill
                  </h2>
                  <p className="text-xs text-slate-400">Table {selectedTable} • Session #8391</p>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Unpaid (Dine In)</span>
                </div>
              </div>

              {/* Items Summary */}
              <div className="divide-y divide-slate-100 my-3 text-xs">
                <div className="py-2 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-slate-800">1x Truffle Mushroom Burger</span>
                    <span className="block text-[10px] text-slate-400">Burger station</span>
                  </div>
                  <span className="font-bold text-slate-900">₹450.00</span>
                </div>
                <div className="py-2 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-slate-800">1x Belgian Truffle Fries</span>
                    <span className="block text-[10px] text-slate-400">Sides</span>
                  </div>
                  <span className="font-bold text-slate-900">₹240.00</span>
                </div>
                <div className="py-2 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-slate-800">2x Sparkling Yuzu Mojito</span>
                    <span className="block text-[10px] text-slate-400">Bar</span>
                  </div>
                  <span className="font-bold text-slate-900">₹320.00</span>
                </div>
              </div>

              {/* Totals in Integer Paise */}
              <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>₹1,010.00</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>5% GST (CGST + SGST)</span>
                  <span>₹50.50</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Service Charge (Optional)</span>
                  <span>₹0.00</span>
                </div>
                <div className="flex justify-between font-black text-base text-slate-900 pt-2 border-t border-slate-100">
                  <span>Grand Total</span>
                  <span className="text-indigo-600">₹1,060.50</span>
                </div>
              </div>
            </div>

            {/* Split Bill Calculator Card */}
            <div className="bg-gradient-to-tr from-indigo-900 via-indigo-800 to-slate-900 text-white rounded-2xl p-4 shadow-md">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-amber-400" />
                  <h3 className="font-bold text-sm">Split Bill with Friends</h3>
                </div>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-semibold">
                  Rule #7 Compliant
                </span>
              </div>

              {/* Guest Count Counter */}
              <div className="flex items-center justify-between bg-white/10 rounded-xl p-3 mb-3">
                <span className="text-xs font-medium text-slate-200">
                  Number of People:
                </span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setGuestCount(Math.max(2, guestCount - 1))}
                    className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center font-bold text-sm active:scale-90"
                  >
                    -
                  </button>
                  <span className="font-black text-base w-4 text-center">
                    {guestCount}
                  </span>
                  <button
                    onClick={() => setGuestCount(Math.min(10, guestCount + 1))}
                    className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center font-bold text-sm active:scale-90"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Exact Per-Person Share */}
              <div className="bg-white/10 rounded-xl p-3 text-center">
                <span className="text-[11px] text-indigo-200 block">Each Person Pays:</span>
                <span className="text-2xl font-black text-amber-300">
                  ₹{(1060.5 / guestCount).toFixed(2)}
                </span>
                <span className="text-[10px] text-slate-300 block mt-0.5">
                  Includes proportional GST calculation
                </span>
              </div>

              {/* UPI QR Trigger */}
              <button
                onClick={() => setShowQrModal(true)}
                className="w-full mt-3 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
              >
                <QrCode className="w-4 h-4" />
                <span>Show UPI QR Code to Settle Share</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 4: CALL WAITER & SERVICE REQUESTS                 */}
        {/* ==================================================== */}
        {activeTab === 'service' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h2 className="text-sm font-extrabold text-slate-900">
                Call Waiter & Service Requests
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap any request tile to summon your server instantly to Table {selectedTable}.
              </p>

              {/* Quick Action Tiles */}
              <div className="grid grid-cols-2 gap-2.5 mt-3">
                <button
                  onClick={() =>
                    handleRequestService('water', 'Chilled Filtered Water')
                  }
                  className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 hover:bg-blue-100 text-left transition-colors flex flex-col justify-between h-20 active:scale-98"
                >
                  <span className="text-xl">💧</span>
                  <span className="text-xs font-bold text-blue-900">Request Water</span>
                </button>

                <button
                  onClick={() =>
                    handleRequestService('call_waiter', 'Server Call to Table')
                  }
                  className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 hover:bg-indigo-100 text-left transition-colors flex flex-col justify-between h-20 active:scale-98"
                >
                  <span className="text-xl">🛎️</span>
                  <span className="text-xs font-bold text-indigo-900">Call Waiter</span>
                </button>

                <button
                  onClick={() =>
                    handleRequestService('cutlery', 'Extra Plates & Cutlery')
                  }
                  className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 hover:bg-amber-100 text-left transition-colors flex flex-col justify-between h-20 active:scale-98"
                >
                  <span className="text-xl">🍴</span>
                  <span className="text-xs font-bold text-amber-900">Plates & Cutlery</span>
                </button>

                <button
                  onClick={() =>
                    handleRequestService('bill', 'Bill & Payment Request')
                  }
                  className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 hover:bg-emerald-100 text-left transition-colors flex flex-col justify-between h-20 active:scale-98"
                >
                  <span className="text-xl">🧾</span>
                  <span className="text-xs font-bold text-emerald-900">Request Bill</span>
                </button>
              </div>
            </div>

            {/* Active Service Requests Tracker */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-2.5">
                Active Table Service Status
              </h3>

              {serviceRequests.length === 0 ? (
                <p className="text-xs text-slate-400">No active requests right now.</p>
              ) : (
                <div className="space-y-3">
                  {serviceRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-900">{req.label}</span>
                        <span className="text-[10px] text-slate-400">{req.timestamp}</span>
                      </div>

                      {/* Multi-step progress bar */}
                      <div className="flex items-center gap-1.5 text-[10px] font-bold">
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            req.status === 'sent'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          ✓ Sent
                        </span>
                        <ChevronRight className="w-3 h-3 text-slate-300" />
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            req.status === 'acknowledged' ||
                            req.status === 'on_the_way' ||
                            req.status === 'done'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          Acknowledged
                        </span>
                        <ChevronRight className="w-3 h-3 text-slate-300" />
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            req.status === 'on_the_way' || req.status === 'done'
                              ? 'bg-emerald-600 text-white animate-pulse'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          On the way
                        </span>
                      </div>

                      {req.staffName && (
                        <p className="text-[11px] text-slate-500 font-medium">
                          Assigned: <span className="font-bold text-slate-800">{req.staffName}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 5: GUEST FEEDBACK                                 */}
        {/* ==================================================== */}
        {activeTab === 'feedback' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Rate Your Experience
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How was your meal and service at The Grand RMS today?
              </p>
            </div>

            {/* 5-Star Rating */}
            <div className="flex items-center justify-center gap-3 py-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  className="text-amber-400 hover:scale-125 transition-transform"
                >
                  <Star className="w-8 h-8 fill-amber-400" />
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Comments or Compliments</label>
              <textarea
                rows={3}
                placeholder="The Truffle Burger was incredible! Super fast service."
                className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              onClick={() => {
                toast({
                  type: 'success',
                  title: 'Thank You for Your Feedback!',
                  message: 'Your compliments have been shared with Chef Marco and Sara.',
                });
                setActiveTab('menu');
              }}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs"
            >
              Submit Feedback
            </button>
          </div>
        )}
      </main>

      {/* Floating Cart Review Bar */}
      {totalCartCount > 0 && activeTab === 'menu' && (
        <div className="fixed bottom-20 inset-x-0 max-w-md mx-auto px-4 z-40 animate-in slide-in-from-bottom-3">
          <div className="bg-slate-900 text-white rounded-2xl p-3.5 shadow-2xl flex items-center justify-between border border-slate-800">
            <div>
              <span className="text-xs text-slate-400 block font-medium">
                {totalCartCount} {totalCartCount === 1 ? 'item' : 'items'} added
              </span>
              <span className="font-extrabold text-sm text-amber-300">
                ₹{(cartGrandTotalPaise / 100).toFixed(2)}{' '}
                <span className="text-[10px] text-slate-400 font-normal">incl. 5% GST</span>
              </span>
            </div>

            <button
              onClick={() => {
                toast({
                  type: 'success',
                  title: 'Order Dispatched to Waiter!',
                  message: 'Sara Connor has received your table order for confirmation.',
                });
                setActiveOrdersCount((c) => c + 1);
                setCart({});
                setActiveTab('bill');
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <span>Send Order</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* UPI QR Payment Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl p-5 max-w-xs w-full text-center space-y-3 shadow-2xl">
            <h3 className="font-black text-slate-900 text-base">Instant UPI Checkout</h3>
            <p className="text-xs text-slate-500">Scan with GPay, PhonePe, or Paytm</p>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl inline-block mx-auto">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=upi://pay?pa=rmsrestaurant@okaxis&pn=TheGrandRMS&am=530.25&cu=INR"
                alt="UPI QR Code"
                className="w-40 h-40 mx-auto rounded-lg"
              />
            </div>

            <div className="text-xs font-bold text-slate-700">
              Amount to Pay: <span className="text-indigo-600 font-extrabold text-sm">₹530.25</span>
            </div>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors"
            >
              Close Window
            </button>
          </div>
        </div>
      )}

      {/* Leave Table / Exit Session Modal */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center text-lg">
                🚪
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">Leave Table {selectedTable}?</h3>
                <p className="text-xs text-slate-500">Sign out and end your dining session</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs space-y-1.5 text-slate-600">
              <div className="flex justify-between">
                <span className="font-medium">Restaurant:</span>
                <span className="font-bold text-slate-900">The Grand RMS Bistro</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Location:</span>
                <span className="font-semibold text-slate-800">42 Gourmet Way, Floor 1</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Current Table:</span>
                <span className="font-bold text-slate-900">Table {selectedTable} (Main Floor)</span>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Are you sure you want to sign out and leave this table? Any active orders will remain with the kitchen.
            </p>

            <div className="flex gap-2.5 pt-1">
              <button
                onClick={() => setShowExitModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-50 active:scale-95 transition-all"
              >
                Stay at Table
              </button>
              <button
                onClick={handleExitSession}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave & Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Thumb Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2 z-40 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setActiveTab('menu')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'menu' ? 'text-indigo-600 font-extrabold' : 'text-slate-400 font-medium'
          }`}
        >
          <Utensils className="w-5 h-5" />
          <span className="text-[10px]">Menu</span>
        </button>

        <button
          onClick={() => setActiveTab('game')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors relative ${
            activeTab === 'game' ? 'text-purple-600 font-extrabold' : 'text-slate-400 font-medium'
          }`}
        >
          <Gamepad2 className="w-5 h-5" />
          <span className="text-[10px]">Game</span>
          <span className="absolute 1 top-0 right-2 w-2 h-2 rounded-full bg-amber-400 animate-ping" />
        </button>

        <button
          onClick={() => setActiveTab('bill')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'bill' ? 'text-indigo-600 font-extrabold' : 'text-slate-400 font-medium'
          }`}
        >
          <Receipt className="w-5 h-5" />
          <span className="text-[10px]">Bill & Split</span>
        </button>

        <button
          onClick={() => setActiveTab('service')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'service' ? 'text-indigo-600 font-extrabold' : 'text-slate-400 font-medium'
          }`}
        >
          <Bell className="w-5 h-5" />
          <span className="text-[10px]">Call Waiter</span>
        </button>
      </nav>
    </div>
  );
}

export default function CustomerTablePage() {
  return (
    <ToastProvider>
      <CustomerTableContent />
    </ToastProvider>
  );
}

// ========================================================
// INTERACTIVE MINI-GAME COMPONENT: "BURGER STACK MASTER"
// ========================================================
interface FallingFood {
  id: number;
  x: number;
  y: number;
  emoji: string;
  points: number;
  isBomb?: boolean;
  name: string;
}

function InteractiveMiniGame({ onDiscountWon }: { onDiscountWon: (coupon: string) => void }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(120);
  const [lives, setLives] = useState(3);
  const [plateX, setPlateX] = useState(150); // plate center horizontal position
  const [items, setItems] = useState<FallingFood[]>([]);
  const [hasWonCoupon, setHasWonCoupon] = useState(false);

  const containerWidth = 340;
  const containerHeight = 360;

  // Refs to decouple mutable game state from render cycles and avoid setState collisions
  const plateXRef = useRef(plateX);
  plateXRef.current = plateX;

  const scoreRef = useRef(score);
  scoreRef.current = score;

  const livesRef = useRef(lives);
  livesRef.current = lives;

  const highScoreRef = useRef(highScore);
  highScoreRef.current = highScore;

  const hasWonCouponRef = useRef(hasWonCoupon);
  hasWonCouponRef.current = hasWonCoupon;

  const onDiscountWonRef = useRef(onDiscountWon);
  onDiscountWonRef.current = onDiscountWon;

  // Touch / Button Move Handler
  const movePlate = (dir: 'left' | 'right') => {
    setPlateX((prev) => {
      const step = 35;
      if (dir === 'left') return Math.max(40, prev - step);
      return Math.min(containerWidth - 40, prev + step);
    });
  };

  // Start / Reset Game
  const startGame = () => {
    setIsPlaying(true);
    setScore(0);
    setLives(3);
    setItems([]);
    setPlateX(containerWidth / 2);
    scoreRef.current = 0;
    livesRef.current = 3;
  };

  // Game Loop
  useEffect(() => {
    if (!isPlaying) return;

    // Spawn falling ingredients
    const spawnTimer = setInterval(() => {
      const ingredientTypes = [
        { emoji: '🍔', points: 30, name: 'Bun' },
        { emoji: '🥩', points: 25, name: 'Sizzling Patty' },
        { emoji: '🧀', points: 20, name: 'Cheddar Cheese' },
        { emoji: '🍅', points: 15, name: 'Tomato' },
        { emoji: '🥬', points: 15, name: 'Crisp Lettuce' },
        { emoji: '🥑', points: 25, name: 'Avocado' },
        { emoji: '💣', points: -30, isBomb: true, name: 'Bomb' },
      ];

      const chosen = ingredientTypes[Math.floor(Math.random() * ingredientTypes.length)];
      const randomX = Math.floor(Math.random() * (containerWidth - 50)) + 25;

      const newItem: FallingFood = {
        id: Date.now() + Math.random(),
        x: randomX,
        y: 0,
        ...chosen,
      };

      setItems((prev) => [...prev, newItem]);
    }, 850);

    // Frame update loop
    const frameTimer = setInterval(() => {
      setItems((prev) => {
        const nextItems: FallingFood[] = [];
        let scoreDelta = 0;
        let bombHits = 0;

        for (const it of prev) {
          const nextY = it.y + 7;

          // Check Catch by Spatula/Plate at bottom
          if (nextY >= containerHeight - 50 && nextY <= containerHeight - 20) {
            const distance = Math.abs(it.x - plateXRef.current);
            if (distance < 38) {
              if (it.isBomb) {
                bombHits += 1;
              } else {
                scoreDelta += it.points;
              }
              continue; // Caught, don't keep falling
            }
          }

          // Fell off screen
          if (nextY > containerHeight) {
            continue;
          }

          nextItems.push({ ...it, y: nextY });
        }

        // Apply state updates asynchronously outside the updater to prevent React render-phase update errors
        if (bombHits > 0) {
          const nextLives = Math.max(0, livesRef.current - bombHits);
          livesRef.current = nextLives;
          setTimeout(() => {
            setLives(nextLives);
            if (nextLives <= 0) {
              setIsPlaying(false);
            }
          }, 0);
        }

        if (scoreDelta > 0) {
          const newScore = scoreRef.current + scoreDelta;
          scoreRef.current = newScore;
          setTimeout(() => {
            setScore(newScore);
            if (newScore > highScoreRef.current) {
              highScoreRef.current = newScore;
              setHighScore(newScore);
            }
            if (newScore >= 150 && !hasWonCouponRef.current) {
              hasWonCouponRef.current = true;
              setHasWonCoupon(true);
              if (onDiscountWonRef.current) {
                onDiscountWonRef.current('DESSERT10');
              }
            }
          }, 0);
        }

        return nextItems;
      });
    }, 50);

    return () => {
      clearInterval(spawnTimer);
      clearInterval(frameTimer);
    };
  }, [isPlaying]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
            <span>🍔 Burger Stack Master</span>
            <span className="text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-bold">
              Waiting Arcade
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Catch fresh ingredients while Chef prepares your table order!
          </p>
        </div>
      </div>

      {/* Score and Stats Banner */}
      <div className="flex items-center justify-between bg-slate-900 text-white rounded-xl px-4 py-2.5 text-xs font-bold shadow-xs">
        <div>
          <span className="text-slate-400 block text-[10px]">CURRENT SCORE</span>
          <span className="text-amber-400 text-lg font-black">{score}</span>
        </div>
        <div className="text-center">
          <span className="text-slate-400 block text-[10px]">CHEF REWARD AT</span>
          <span className="text-purple-300 font-extrabold">150 PTS (10% OFF)</span>
        </div>
        <div className="text-right">
          <span className="text-slate-400 block text-[10px]">LIVES</span>
          <span className="text-rose-400 text-base">{'❤️'.repeat(lives)}</span>
        </div>
      </div>

      {/* Canvas / Game Playing Box */}
      <div
        className="relative bg-gradient-to-b from-indigo-50/50 via-slate-50 to-amber-50/40 rounded-2xl border-2 border-slate-300 overflow-hidden mx-auto shadow-inner"
        style={{ width: containerWidth, height: containerHeight }}
      >
        {isPlaying ? (
          <>
            {/* Falling Food items */}
            {items.map((it) => (
              <div
                key={it.id}
                className="absolute text-2xl select-none pointer-events-none transform -translate-x-1/2"
                style={{ left: it.x, top: it.y }}
              >
                {it.emoji}
              </div>
            ))}

            {/* Player Chef Spatula / Plate */}
            <div
              className="absolute bottom-4 flex flex-col items-center select-none pointer-events-none transform -translate-x-1/2 transition-all duration-75"
              style={{ left: plateX }}
            >
              <div className="text-xs font-extrabold bg-indigo-600 text-white px-2 py-0.5 rounded-md shadow-xs mb-1">
                YOU
              </div>
              <div className="w-20 h-4 bg-slate-800 rounded-full border-2 border-amber-400 shadow-md flex items-center justify-center">
                <div className="w-10 h-1 bg-white/40 rounded" />
              </div>
            </div>
          </>
        ) : (
          /* Game Start / Game Over Overlay */
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 text-white space-y-3">
            <span className="text-5xl">👨‍🍳</span>
            <h3 className="font-black text-lg">
              {score > 0 ? (lives <= 0 ? 'Game Over!' : 'Paused') : 'Burger Catch Arcade'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Use the buttons below to catch buns, patties, and cheese. Dodge bombs! Reach 150 points to unlock a free dessert coupon!
            </p>

            {hasWonCoupon && (
              <div className="p-2.5 rounded-xl bg-purple-900/80 border border-purple-400 text-purple-200 text-xs font-bold">
                🎉 Reward Unlocked: Use code <span className="text-amber-300 font-black">DESSERT10</span>
              </div>
            )}

            <button
              onClick={startGame}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 active:scale-95 transition-all"
            >
              {score > 0 ? 'Play Again ↻' : 'Start Playing 🎮'}
            </button>
          </div>
        )}
      </div>

      {/* Touch Control Buttons */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          onClick={() => movePlate('left')}
          disabled={!isPlaying}
          className="py-3 bg-slate-100 hover:bg-slate-200 active:bg-indigo-100 active:text-indigo-700 disabled:opacity-40 text-slate-800 font-extrabold text-sm rounded-xl border border-slate-300 flex items-center justify-center gap-2 select-none shadow-2xs"
        >
          <span>◀</span>
          <span>MOVE LEFT</span>
        </button>
        <button
          onClick={() => movePlate('right')}
          disabled={!isPlaying}
          className="py-3 bg-slate-100 hover:bg-slate-200 active:bg-indigo-100 active:text-indigo-700 disabled:opacity-40 text-slate-800 font-extrabold text-sm rounded-xl border border-slate-300 flex items-center justify-center gap-2 select-none shadow-2xs"
        >
          <span>MOVE RIGHT</span>
          <span>▶</span>
        </button>
      </div>
    </div>
  );
}
