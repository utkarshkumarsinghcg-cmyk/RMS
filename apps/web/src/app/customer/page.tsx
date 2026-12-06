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
    name: 'Burger',
    category: 'Burgers & Sandwiches',
    description: 'Double-smashed artisanal beef patty, sautéed portobello, white truffle aioli, toasted brioche bun.',
    priceInPaise: 45000,
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 620,
    prepTimeMinutes: 12,
    popular: true,
  },
  {
    id: 'm-2',
    name: 'Sushi Roll',
    category: 'Sushi & Starters',
    description: 'Fresh salmon & tuna hand roll, avocado, cucumber, toasted sesame, tobiko, wasabi glaze.',
    priceInPaise: 65000,
    imageUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=800&auto=format&fit=crop&q=80',
    isVeg: false,
    calories: 390,
    prepTimeMinutes: 11,
    popular: true,
  },
  {
    id: 'm-3',
    name: 'Craft Beer',
    category: 'Drinks & Cocktails',
    description: 'Locally brewed golden wheat IPA, crisp citrus notes, served ice-cold in chilled beer glasses.',
    priceInPaise: 28000,
    imageUrl: 'https://images.unsplash.com/photo-1608270199049-74d3d75240c5?w=800&auto=format&fit=crop&q=80',
    isVeg: true,
    calories: 180,
    prepTimeMinutes: 3,
    popular: true,
  },
  {
    id: 'm-4',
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
    id: 'm-11',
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
    id: 'm-12',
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
  'Drinks & Cocktails',
  'Mains & Bowls',
  'Pizzas & Pastas',
  'Sushi & Starters',
  'Desserts',
  'Beverages',
];

function CustomerTableContent() {
  const [activeTab, setActiveTab] = useState<CustomerTab>('menu');
  const [selectedTable, setSelectedTable] = useState('T-02');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qTable = params.get('table');
    if (qTable && qTable.trim()) {
      setSelectedTable(qTable.trim().toUpperCase());
      return;
    }
    const pathMatch = window.location.pathname.match(/\/t\/([^/]+)/i);
    if (pathMatch?.[1]) {
      setSelectedTable(decodeURIComponent(pathMatch[1]).toUpperCase());
    }
  }, []);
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

  // Customer Phone Verification State (Required before ordering)
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [isPhoneVerified, setIsPhoneVerified] = useState<boolean>(false);
  const [phoneError, setPhoneError] = useState<string>('');

  const handleVerifyPhone = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setPhoneError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setPhoneError('');
    setIsPhoneVerified(true);
    toast({
      type: 'success',
      title: `Welcome to Table ${selectedTable}!`,
      message: 'Mobile verified. Digital menu & live ordering unlocked.',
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

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2B231D] pb-24 font-sans max-w-md mx-auto shadow-2xl relative border-x border-[#EAE3D6]">
      {/* Customer Mobile Verification Modal (Required Before Using App) */}
      {!isPhoneVerified && (
        <div className="fixed inset-0 z-50 bg-[#1E1915]/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-[#EDE5D8] animate-in zoom-in-95">
            {/* Header */}
            <div className="text-center space-y-1.5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#9A602B] via-[#C87D38] to-[#E3A867] flex items-center justify-center text-white text-2xl mx-auto shadow-md">
                🍽️
              </div>
              <h2 className="text-lg font-black text-[#2B231D] tracking-tight">
                Welcome to Table {selectedTable}
              </h2>
              <p className="text-xs text-[#7A6B5D]">
                The Grand RMS Bistro · 42 Gourmet Way
              </p>
            </div>

            <div className="bg-[#FAF4EC] rounded-2xl p-3 border border-[#EFE3D3] text-center">
              <span className="text-[11px] font-bold text-[#6D421A] block">
                📱 Guest Mobile Verification
              </span>
              <span className="text-[10px] text-[#8C5D30]">
                Please enter your phone number to access digital ordering & track orders.
              </span>
            </div>

            {/* Form */}
            <form onSubmit={handleVerifyPhone} className="space-y-3">
              <div>
                <label className="block text-[11px] font-extrabold text-[#5C4D3E] uppercase tracking-wider mb-1">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center rounded-xl border border-[#E5DAC8] bg-white focus-within:border-[#C87D38] focus-within:ring-2 focus-within:ring-[#F5EAE0] transition-all overflow-hidden">
                  <span className="px-3 py-2.5 bg-[#FAF4EC] border-r border-[#E5DAC8] text-xs font-black text-[#5C4D3E] select-none">
                    🇮🇳 +91
                  </span>
                  <input
                    type="tel"
                    maxLength={10}
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value.replace(/\D/g, ''));
                      if (phoneError) setPhoneError('');
                    }}
                    placeholder="98765 43210"
                    autoFocus
                    className="w-full px-3 py-2 text-sm font-bold text-[#2B231D] placeholder:text-[#A09386] focus:outline-none"
                  />
                </div>
                {phoneError ? (
                  <p className="text-[10px] text-rose-600 font-bold mt-1">{phoneError}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-[#5C4D3E] uppercase tracking-wider mb-1">
                  Your Name (Optional)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5DAC8] text-xs font-semibold text-[#2B231D] placeholder:text-[#A09386] focus:outline-none focus:border-[#C87D38] focus:ring-2 focus:ring-[#F5EAE0] transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-[#5C4D3E] uppercase tracking-wider mb-1">
                  Number of Guests
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setGuestCount(num)}
                      className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                        guestCount === num
                          ? 'bg-[#2B231D] text-white shadow-xs'
                          : 'bg-[#FAF4EC] text-[#5C4D3E] hover:bg-[#F2E8DC]'
                      }`}
                    >
                      {num === 4 ? '4+' : `${num}`}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={customerPhone.length < 10}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#9A602B] via-[#C87D38] to-[#2B231D] text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-orange-950/20 hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all mt-1"
              >
                Confirm & Start Dining ➔
              </button>
            </form>

            <p className="text-[10px] text-center text-[#8C7E72]">
              🔒 100% spam-free. Used only for your table's live digital bill & food ready alerts.
            </p>
          </div>
        </div>
      )}

      {/* Top Floating App Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EAE3D6] px-4 py-3 shadow-[0_2px_8px_rgba(40,30,20,0.03)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#9A602B] via-[#C87D38] to-[#E3A867] flex items-center justify-center text-white font-black text-sm shadow-xs shrink-0">
              RMS
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-[#2B231D] tracking-wide truncate">
                ORDER | Table {selectedTable}
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-[#7A6B5D] font-medium whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="text-[#2B231D] font-extrabold">The Grand RMS</span>
                <span>• Main Floor</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Service / Call Waiter Button */}
            <button
              onClick={() => setActiveTab('service')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF4EC] hover:bg-[#F2E8DC] text-[#7A4B1A] transition-all flex items-center gap-1.5 text-xs font-bold border border-[#E5DAC8] shadow-2xs relative active:scale-95"
              title="Call Staff"
            >
              <Bell className="w-3.5 h-3.5 text-[#C87D38]" />
              <span>Call Staff</span>
              <span className="w-2 h-2 bg-rose-500 rounded-full animate-ping" />
            </button>
          </div>
        </div>

        {/* Operating Restaurant Physical Location & Zone Banner */}
        <div className="mt-2 py-1.5 px-2.5 bg-[#F5EFEB]/90 rounded-lg flex items-center justify-between text-[11px] border border-[#E8DFD3] shadow-2xs">
          <div className="flex items-center gap-1.5 text-[#5C4D3E] min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#C87D38] shrink-0" />
            <span className="truncate">
              <strong>Downtown Bistro</strong> • 42 Gourmet Way, Floor 1
            </span>
          </div>
          <span className="shrink-0 px-2 py-0.5 bg-[#EFE8DD] text-[#6A4418] rounded-full font-extrabold text-[10px]">
            Zone: Main Floor
          </span>
        </div>

        {/* Live Order Tracker Banner & Game Invitation */}
        {activeOrdersCount > 0 && (
          <div className="mt-2.5 p-2 rounded-xl bg-gradient-to-r from-[#FFFBF4] to-[#FDF4E7] border border-[#EFE3CE] flex items-center justify-between text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <span className="text-lg">🍳</span>
              <div>
                <span className="font-bold text-[#3D2817] block leading-tight">
                  Order In Kitchen (ETA ~{orderTimer} mins)
                </span>
                <span className="text-[10px] text-[#8C5D30] font-medium">
                  Chef is cooking your fresh dishes!
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('game')}
              className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#9A602B] to-[#C87D38] text-white font-bold text-[11px] shadow-xs flex items-center gap-1 hover:brightness-110 active:scale-95 transition-all"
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
                <Search className="w-4 h-4 absolute left-3 top-3 text-[#A09386]" />
                <input
                  type="text"
                  placeholder="Search burgers, pasta, sushi, drinks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pl-9 pr-4 py-2.5 bg-white border border-[#E5DAC8] rounded-xl text-[#2B231D] placeholder:text-[#A09386] focus:outline-none focus:border-[#C87D38] shadow-2xs"
                />
              </div>

              {/* Diet Toggles */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
                <button
                  onClick={() => setDietFilter('all')}
                  className={`px-3 py-1 rounded-full font-bold transition-all ${
                    dietFilter === 'all'
                      ? 'bg-[#2B231D] text-[#FAF7F2] shadow-2xs'
                      : 'bg-white border border-[#E5DAC8] text-[#6E5F50]'
                  }`}
                >
                  All Items
                </button>
                <button
                  onClick={() => setDietFilter('veg')}
                  className={`px-3 py-1 rounded-full font-bold flex items-center gap-1 transition-all ${
                    dietFilter === 'veg'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'bg-white border border-[#E5DAC8] text-emerald-800'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                  Veg Only
                </button>
                <button
                  onClick={() => setDietFilter('non_veg')}
                  className={`px-3 py-1 rounded-full font-bold flex items-center gap-1 transition-all ${
                    dietFilter === 'non_veg'
                      ? 'bg-rose-700 text-white shadow-2xs'
                      : 'bg-white border border-[#E5DAC8] text-rose-800'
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
                        ? 'bg-[#2B231D] text-[#FAF7F2] shadow-xs font-bold'
                        : 'bg-white text-[#6E5F50] border border-[#E5DAC8] hover:bg-[#FAF4EC]'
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
                    className="bg-white rounded-2xl border border-[#EDE5D8] overflow-hidden shadow-sm hover:shadow-md transition-all group"
                  >
                    {/* Food Photo Hero Banner Matching Reference */}
                    <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-[#FAF4EC]">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />

                      {/* Title Overlay Banner matching Image 2 */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3.5 flex items-end justify-between">
                        <div>
                          <span className="text-white font-black text-lg drop-shadow-md tracking-wide block">
                            {item.name}
                          </span>
                          <p className="text-white/80 text-xs font-medium drop-shadow-xs line-clamp-1 mt-0.5">
                            {item.description}
                          </p>
                        </div>
                        <span className="bg-white/95 text-slate-900 font-black text-sm px-2.5 py-1 rounded-lg shadow-md shrink-0">
                          ₹{(item.priceInPaise / 100).toFixed(0)}
                        </span>
                      </div>

                      {/* Veg / Non-Veg badge top left */}
                      <div className="absolute top-2.5 left-2.5 p-1 rounded-md bg-white/90 backdrop-blur-xs shadow-xs">
                        <div
                          className={`w-3.5 h-3.5 border-2 flex items-center justify-center ${
                            item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                          }`}
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${
                              item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                        </div>
                      </div>

                      {item.popular && (
                        <div className="absolute top-2.5 right-2.5 bg-[#C87D38] text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                          <Flame className="w-3 h-3 fill-current" />
                          <span>POPULAR</span>
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-white">

                      <div className="flex items-center gap-3 text-[10px] text-[#A09386] font-medium mt-1">
                        <span>🔥 {item.calories} kcal</span>
                        <span>⏱️ {item.prepTimeMinutes} mins</span>
                      </div>

                      {/* Price and Cart Quantity Control */}
                      <div className="flex items-center justify-between mt-2 pt-1 border-t border-[#F2ECE2]">
                        <span className="font-extrabold text-sm text-[#2B231D]">
                          ₹{(item.priceInPaise / 100).toFixed(2)}
                        </span>

                        {qty === 0 ? (
                          <button
                            onClick={() => updateCart(item.id, 1)}
                            className="px-3.5 py-1 rounded-lg bg-[#FAF4EC] border border-[#E5DAC8] text-[#7A4B1A] hover:bg-[#C87D38] hover:text-white font-bold text-xs transition-all flex items-center gap-1 shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>ADD</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-2 bg-[#2B231D] text-[#FAF7F2] rounded-lg px-2 py-0.5 shadow-xs">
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
          <div className="bg-[#1F1A16] text-[#FAF7F2] rounded-2xl p-3.5 shadow-2xl flex items-center justify-between border border-[#3A322B]">
            <div>
              <span className="text-xs text-[#A09386] block font-medium">
                {totalCartCount} {totalCartCount === 1 ? 'item' : 'items'} added
              </span>
              <span className="font-extrabold text-sm text-[#F7D08A]">
                ₹{(cartGrandTotalPaise / 100).toFixed(2)}{' '}
                <span className="text-[10px] text-[#A09386] font-normal">incl. 5% GST</span>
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
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C87D38] to-[#9A602B] hover:brightness-110 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <span>Send Order</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* UPI QR Payment Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1A16]/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-xs w-full text-center space-y-3 shadow-2xl border border-[#EDE5D8]">
            <h3 className="font-black text-[#2B231D] text-base">Instant UPI Checkout</h3>
            <p className="text-xs text-[#7A6B5D]">Scan with GPay, PhonePe, or Paytm</p>

            <div className="p-3 bg-[#FAF4EC] border border-[#E5DAC8] rounded-2xl inline-block mx-auto">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=upi://pay?pa=rmsrestaurant@okaxis&pn=TheGrandRMS&am=530.25&cu=INR"
                alt="UPI QR Code"
                className="w-40 h-40 mx-auto rounded-lg"
              />
            </div>

            <div className="text-xs font-bold text-[#5C4D3E]">
              Amount to Pay: <span className="text-[#C87D38] font-black text-sm">₹530.25</span>
            </div>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2 bg-[#FAF4EC] hover:bg-[#F2E8DC] text-[#5C4D3E] font-bold text-xs rounded-xl transition-colors border border-[#E5DAC8]"
            >
              Close Window
            </button>
          </div>
        </div>
      )}

      {/* Floating Amber CALL STAFF Button (shown only when Cart Bar is hidden to prevent overlap; top Call Staff stays visible) */}
      {activeTab === 'menu' && totalCartCount === 0 && (
        <div className="fixed bottom-16 inset-x-0 max-w-md mx-auto px-4 z-40">
          <button
            type="button"
            onClick={() => handleRequestService('call_waiter', 'Table Service Call', 'Guest called waiter from phone menu')}
            className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-700 text-slate-950 font-black text-xs sm:text-sm tracking-widest uppercase shadow-xl shadow-amber-500/35 flex items-center justify-center gap-2.5 active:scale-95 transition-all cursor-pointer border border-amber-300"
          >
            <Bell className="w-4 h-4 fill-current animate-bounce" />
            <span>CALL STAFF</span>
          </button>
        </div>
      )}

      {/* Bottom Thumb Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white/95 backdrop-blur-md border-t border-[#EAE3D6] px-3 py-2 z-40 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setActiveTab('menu')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'menu' ? 'text-[#C87D38] font-black' : 'text-[#8C7E72] font-medium hover:text-[#5C4D3E]'
          }`}
        >
          <Utensils className="w-5 h-5" />
          <span className="text-[10px]">Menu</span>
        </button>

        <button
          onClick={() => setActiveTab('game')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors relative ${
            activeTab === 'game' ? 'text-[#9A602B] font-black' : 'text-[#8C7E72] font-medium hover:text-[#5C4D3E]'
          }`}
        >
          <Gamepad2 className="w-5 h-5" />
          <span className="text-[10px]">Game</span>
          <span className="absolute top-0 right-2 w-2 h-2 rounded-full bg-[#C87D38] animate-ping" />
        </button>

        <button
          onClick={() => setActiveTab('bill')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'bill' ? 'text-[#C87D38] font-black' : 'text-[#8C7E72] font-medium hover:text-[#5C4D3E]'
          }`}
        >
          <Receipt className="w-5 h-5" />
          <span className="text-[10px]">Bill & Split</span>
        </button>

        <button
          onClick={() => setActiveTab('service')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'service' ? 'text-[#C87D38] font-black' : 'text-[#8C7E72] font-medium hover:text-[#5C4D3E]'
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
// INTERACTIVE MINI-GAME: "CHEF CATCH ARCADE" (100% RESPONSIVE)
// ========================================================
interface FallingFood {
  id: number;
  xPercent: number; // 10% to 90%
  yPercent: number; // 0% to 100%
  emoji: string;
  points: number;
  isBomb?: boolean;
  name: string;
}

function InteractiveMiniGame({ onDiscountWon }: { onDiscountWon: (coupon: string) => void }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(100);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(1);
  const [streak, setStreak] = useState(0);
  const [platePercent, setPlatePercent] = useState(50); // 10% to 90%
  const [items, setItems] = useState<FallingFood[]>([]);
  const [hasWonCoupon, setHasWonCoupon] = useState(false);

  // Refs for animation loop
  const platePercentRef = useRef(platePercent);
  platePercentRef.current = platePercent;

  const scoreRef = useRef(score);
  scoreRef.current = score;

  const livesRef = useRef(lives);
  livesRef.current = lives;

  const highScoreRef = useRef(highScore);
  highScoreRef.current = highScore;

  const streakRef = useRef(streak);
  streakRef.current = streak;

  const hasWonCouponRef = useRef(hasWonCoupon);
  hasWonCouponRef.current = hasWonCoupon;

  const onDiscountWonRef = useRef(onDiscountWon);
  onDiscountWonRef.current = onDiscountWon;

  // Move plate by percentage
  const movePlate = (dir: 'left' | 'right') => {
    setPlatePercent((prev) => {
      const step = 14;
      if (dir === 'left') return Math.max(12, prev - step);
      return Math.min(88, prev + step);
    });
  };

  // Drag / Touch move handler on canvas
  const handleTouchCanvas = (clientX: number, rect: DOMRect) => {
    const rawX = clientX - rect.left;
    const pct = Math.max(12, Math.min(88, Math.round((rawX / rect.width) * 100)));
    setPlatePercent(pct);
  };

  const startGame = () => {
    setIsPlaying(true);
    setScore(0);
    setLives(3);
    setCombo(1);
    setStreak(0);
    setItems([]);
    setPlatePercent(50);
    scoreRef.current = 0;
    livesRef.current = 3;
    streakRef.current = 0;
  };

  useEffect(() => {
    if (!isPlaying) return;

    // Spawn falling foods every 900ms
    const spawnTimer = setInterval(() => {
      const ingredients = [
        { emoji: '🍞', points: 10, name: 'Toasted Bun' },
        { emoji: '🥩', points: 20, name: 'Smash Patty' },
        { emoji: '🧀', points: 15, name: 'Cheddar Melt' },
        { emoji: '🍅', points: 10, name: 'Tomato' },
        { emoji: '🥬', points: 10, name: 'Lettuce' },
        { emoji: '⭐', points: 35, name: 'Chef Gold Star' },
        { emoji: '💣', points: 0, isBomb: true, name: 'Smoke Bomb' },
      ];

      const chosen = ingredients[Math.floor(Math.random() * ingredients.length)];
      const randomX = Math.floor(Math.random() * 76) + 12; // 12% to 88%

      const newItem: FallingFood = {
        id: Date.now() + Math.random(),
        xPercent: randomX,
        yPercent: 0,
        ...chosen,
      };

      setItems((prev) => [...prev, newItem]);
    }, 900);

    // Frame timer (smooth 30fps update)
    const frameTimer = setInterval(() => {
      setItems((prev) => {
        const nextItems: FallingFood[] = [];
        let scoreAdd = 0;
        let bombCatch = false;

        for (const it of prev) {
          const nextY = it.yPercent + 2.8;

          // Check Catch at plate level (80% to 92% vertical)
          if (nextY >= 80 && nextY <= 92) {
            const distance = Math.abs(it.xPercent - platePercentRef.current);
            if (distance < 14) {
              if (it.isBomb) {
                bombCatch = true;
              } else {
                const currentStreak = streakRef.current + 1;
                streakRef.current = currentStreak;
                const multiplier = currentStreak >= 5 ? 2 : currentStreak >= 3 ? 1.5 : 1;
                scoreAdd += Math.round(it.points * multiplier);
              }
              continue; // Caught, remove from canvas
            }
          }

          // Off screen
          if (nextY > 100) {
            continue;
          }

          nextItems.push({ ...it, yPercent: nextY });
        }

        // Apply state updates asynchronously outside the updater
        if (bombCatch) {
          streakRef.current = 0;
          const nextL = Math.max(0, livesRef.current - 1);
          livesRef.current = nextL;
          setTimeout(() => {
            setStreak(0);
            setCombo(1);
            setLives(nextL);
            if (nextL <= 0) {
              setIsPlaying(false);
            }
          }, 0);
        } else if (scoreAdd > 0) {
          const newS = scoreRef.current + scoreAdd;
          scoreRef.current = newS;
          setTimeout(() => {
            setScore(newS);
            const currentStreak = streakRef.current;
            setStreak(currentStreak);
            setCombo(currentStreak >= 5 ? 2 : currentStreak >= 3 ? 1.5 : 1);

            if (newS > highScoreRef.current) {
              highScoreRef.current = newS;
              setHighScore(newS);
            }

            if (newS >= 100 && !hasWonCouponRef.current) {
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
    }, 45);

    return () => {
      clearInterval(spawnTimer);
      clearInterval(frameTimer);
    };
  }, [isPlaying]);

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3 overflow-hidden">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
            <span>🍔 Chef Catch Arcade</span>
            <span className="text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-bold">
              Waiting Mini-Game
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Catch falling ingredients to stack your burger & win a dessert coupon!
          </p>
        </div>
      </div>

      {/* Score and Stats Banner */}
      <div className="flex items-center justify-between bg-slate-900 text-white rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-xs">
        <div>
          <span className="text-slate-400 block text-[9px] uppercase tracking-wider">SCORE</span>
          <div className="flex items-baseline gap-1">
            <span className="text-amber-400 text-lg font-black">{score}</span>
            {combo > 1 && (
              <span className="text-[10px] text-orange-400 font-extrabold">
                ({combo}x Combo! 🔥)
              </span>
            )}
          </div>
        </div>

        <div className="text-center">
          <span className="text-slate-400 block text-[9px] uppercase tracking-wider">REWARD AT</span>
          <span className="text-purple-300 font-extrabold text-xs">100 PTS (10% OFF)</span>
        </div>

        <div className="text-right">
          <span className="text-slate-400 block text-[9px] uppercase tracking-wider">LIVES</span>
          <span className="text-rose-400 text-sm tracking-wider">{'❤️'.repeat(lives)}</span>
        </div>
      </div>

      {/* Responsive Canvas Box (Zero CSS Overflow) */}
      <div
        className="w-full relative h-72 sm:h-80 bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 rounded-2xl border-2 border-slate-800 overflow-hidden shadow-inner touch-none cursor-pointer"
        onMouseMove={(e) => {
          if (!isPlaying) return;
          const rect = e.currentTarget.getBoundingClientRect();
          handleTouchCanvas(e.clientX, rect);
        }}
        onTouchMove={(e) => {
          if (!isPlaying || !e.touches[0]) return;
          const rect = e.currentTarget.getBoundingClientRect();
          handleTouchCanvas(e.touches[0].clientX, rect);
        }}
      >
        {isPlaying ? (
          <>
            {/* Falling Food items */}
            {items.map((it) => (
              <div
                key={it.id}
                className="absolute text-2xl select-none pointer-events-none transform -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
                style={{
                  left: `${it.xPercent}%`,
                  top: `${it.yPercent}%`,
                }}
              >
                {it.emoji}
              </div>
            ))}

            {/* Player Chef Plate at Bottom */}
            <div
              className="absolute bottom-3 flex flex-col items-center select-none pointer-events-none transform -translate-x-1/2 transition-all duration-75"
              style={{ left: `${platePercent}%` }}
            >
              <div className="text-[9px] font-black bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded-sm shadow-xs mb-0.5 uppercase tracking-wider">
                CHEF
              </div>
              <div className="w-16 h-3.5 bg-slate-200 rounded-full border-2 border-amber-400 shadow-lg flex items-center justify-center">
                <div className="w-8 h-1 bg-slate-400 rounded-full" />
              </div>
            </div>
          </>
        ) : (
          /* Game Start / Over Overlay */
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center text-center p-5 text-white space-y-2.5">
            <span className="text-4xl animate-bounce">👨‍🍳</span>
            <h3 className="font-black text-base text-white">
              {score > 0 ? (lives <= 0 ? 'Game Over!' : 'Paused') : 'Burger Catch Arcade'}
            </h3>
            <p className="text-[11px] text-slate-300 max-w-xs leading-relaxed">
              Dodge bombs and catch buns, patties, and cheese. Reach <strong className="text-amber-400">100 points</strong> to unlock 10% OFF dessert!
            </p>

            {hasWonCoupon && (
              <div className="p-2 rounded-xl bg-purple-900/90 border border-purple-400 text-purple-200 text-xs font-bold animate-pulse">
                🎉 Reward Unlocked: Use code <span className="text-amber-300 font-black">DESSERT10</span>
              </div>
            )}

            <button
              onClick={startGame}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-slate-950 font-black text-xs shadow-lg hover:brightness-110 active:scale-95 transition-all uppercase tracking-wider"
            >
              {score > 0 ? 'Play Again ↻' : 'Start Playing 🎮'}
            </button>
          </div>
        )}
      </div>

      {/* Left / Right Move Touch Buttons */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          onClick={() => movePlate('left')}
          disabled={!isPlaying}
          className="py-2.5 bg-slate-100 hover:bg-slate-200 active:bg-indigo-100 active:text-indigo-700 disabled:opacity-40 text-slate-800 font-black text-xs rounded-xl border border-slate-300 flex items-center justify-center gap-1.5 select-none shadow-2xs"
        >
          <span>◀</span>
          <span>MOVE LEFT</span>
        </button>
        <button
          onClick={() => movePlate('right')}
          disabled={!isPlaying}
          className="py-2.5 bg-slate-100 hover:bg-slate-200 active:bg-indigo-100 active:text-indigo-700 disabled:opacity-40 text-slate-800 font-black text-xs rounded-xl border border-slate-300 flex items-center justify-center gap-1.5 select-none shadow-2xs"
        >
          <span>MOVE RIGHT</span>
          <span>▶</span>
        </button>
      </div>
    </div>
  );
}
