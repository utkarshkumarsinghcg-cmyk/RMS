'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  Plus,
  Search,
  Filter,
  Clock,
  RotateCcw,
  Check,
  CheckCircle2,
  Users,
  LayoutGrid,
  List,
  AlertTriangle,
  ArrowRight,
  Flame,
  ShoppingBag,
  Utensils,
  Globe,
  XCircle,
} from 'lucide-react';

export type TicketStatus = 'to_cook' | 'ready' | 'completed';
export type TicketType = 'takeout' | 'dine_in' | 'delivery';

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  sides?: string;
  subItems?: { name: string; sides?: string }[];
  priceInPaise: number;
}

export interface DispatchTicket {
  id: string;
  ticketId: string; // e.g. "1005", "1006", "T9", "#MNHLAW3L", "Abigail Carter - C1", "T8"
  displayTitle: string;
  subtitle?: string; // e.g. "7:00pm Today", "Acknowledged"
  guestCount?: number;
  status: TicketStatus;
  type: TicketType;
  timerMinutes: number;
  isOverdue?: boolean;
  specialInstructions?: string; // e.g. "No mushrooms — they look suspicious"
  items: OrderItem[];
  // Optional customer preview card attached to left with arrow
  customerPreview?: {
    avatarBg: string;
    avatarColor: string;
    avatarEmoji: string;
    foodTitle: string;
    foodImage: string;
  };
}

const initialTickets: DispatchTicket[] = [
  {
    id: 't-1005',
    ticketId: '1005',
    displayTitle: '1005',
    subtitle: '7:00pm Today',
    guestCount: 1,
    status: 'to_cook',
    type: 'takeout',
    timerMinutes: 2,
    items: [
      {
        id: 'it-1',
        name: 'Salmon and Avocado',
        quantity: 1,
        priceInPaise: 45000,
      },
    ],
    customerPreview: {
      avatarBg: 'bg-amber-100',
      avatarColor: 'text-amber-800',
      avatarEmoji: '👩‍🦰',
      foodTitle: 'Salmon and avocado',
      foodImage: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=160&auto=format&fit=crop&q=80',
    },
  },
  {
    id: 't-1006',
    ticketId: '1006',
    displayTitle: '1006',
    subtitle: '6:00pm Today',
    guestCount: 1,
    status: 'ready',
    type: 'takeout',
    timerMinutes: 1,
    items: [
      {
        id: 'it-2',
        name: 'Spicy Tuna Sandwich',
        quantity: 1,
        priceInPaise: 38000,
      },
    ],
    customerPreview: {
      avatarBg: 'bg-sky-100',
      avatarColor: 'text-sky-800',
      avatarEmoji: '👨',
      foodTitle: 'Spicy tuna sandwich',
      foodImage: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=160&auto=format&fit=crop&q=80',
    },
  },
  {
    id: 't-t9',
    ticketId: 'T9',
    displayTitle: 'T9',
    guestCount: 2,
    status: 'to_cook',
    type: 'dine_in',
    timerMinutes: 18,
    isOverdue: true,
    items: [
      {
        id: 'it-3',
        name: 'Pasta Bolognese',
        quantity: 2,
        priceInPaise: 42000,
      },
    ],
  },
  {
    id: 't-online-1',
    ticketId: '#MNHLAW3L',
    displayTitle: '#MNHLAW3L',
    subtitle: 'Acknowledged',
    status: 'to_cook',
    type: 'takeout',
    timerMinutes: 0,
    specialInstructions: 'No mushrooms — they look suspicious',
    items: [
      {
        id: 'it-4',
        name: 'Lunch Temaki mix 3pc',
        quantity: 4,
        priceInPaise: 65000,
      },
    ],
  },
  {
    id: 't-abigail',
    ticketId: 'Abigail Carter - C1',
    displayTitle: 'Abigail Carter - C1',
    guestCount: 3,
    status: 'ready',
    type: 'dine_in',
    timerMinutes: 6,
    items: [
      {
        id: 'it-5',
        name: 'Lunch Maki 18pc',
        quantity: 1,
        priceInPaise: 89000,
      },
      {
        id: 'it-6',
        name: 'Lunch Temaki mix 3pc',
        quantity: 1,
        priceInPaise: 65000,
      },
      {
        id: 'it-7',
        name: 'Salmon and Avocado',
        quantity: 1,
        priceInPaise: 45000,
      },
    ],
  },
  {
    id: 't-t8',
    ticketId: 'T8',
    displayTitle: 'T8',
    guestCount: 4,
    status: 'completed',
    type: 'dine_in',
    timerMinutes: 14,
    items: [
      {
        id: 'it-8',
        name: 'Funghi',
        quantity: 1,
        priceInPaise: 48000,
      },
      {
        id: 'it-9',
        name: 'Cheese Burger',
        quantity: 1,
        sides: 'Sweet potato fries',
        priceInPaise: 39000,
      },
      {
        id: 'it-10',
        name: 'Bacon Burger',
        quantity: 1,
        sides: 'Potatoes with thyme',
        priceInPaise: 44000,
      },
      {
        id: 'it-11',
        name: 'Burger Menu Combo',
        quantity: 1,
        priceInPaise: 59000,
        subItems: [
          {
            name: 'Cheese Burger',
            sides: 'Belgian fresh homemade fries',
          },
        ],
      },
    ],
  },
];

export default function OrdersPage() {
  const [tickets, setTickets] = useState<DispatchTicket[]>(initialTickets);
  const [filterType, setFilterType] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const { toast } = useToast();

  // New Order Form state
  const [newTitle, setNewTitle] = useState('Table T-03');
  const [newType, setNewType] = useState<TicketType>('dine_in');
  const [newGuests, setNewGuests] = useState('2');
  const [newNotes, setNewNotes] = useState('');
  const [newSelectedDish, setNewSelectedDish] = useState('Salmon and Avocado');

  // Filtered tickets
  const filteredTickets = tickets.filter((ticket) => {
    const matchesFilter =
      filterType === 'all'
        ? true
        : filterType === 'to_cook'
        ? ticket.status === 'to_cook'
        : filterType === 'ready'
        ? ticket.status === 'ready'
        : filterType === 'completed'
        ? ticket.status === 'completed'
        : filterType === 'takeout'
        ? ticket.type === 'takeout'
        : filterType === 'dine_in'
        ? ticket.type === 'dine_in'
        : true;

    const matchesSearch =
      ticket.displayTitle.toLowerCase().includes(search.toLowerCase()) ||
      ticket.items.some((i) => i.name.toLowerCase().includes(search.toLowerCase()));

    return matchesFilter && matchesSearch;
  });

  const handleUpdateStatus = (id: string, newStatus: TicketStatus) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextIsOverdue = newStatus === 'completed' ? false : t.isOverdue;
          return { ...t, status: newStatus, isOverdue: nextIsOverdue };
        }
        return t;
      })
    );
    toast({
      type: 'success',
      title: 'Ticket Updated',
      message: `Ticket status set to ${newStatus.replace('_', ' ').toUpperCase()}`,
    });
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    const newId = `t-${Date.now()}`;
    const createdTicket: DispatchTicket = {
      id: newId,
      ticketId: newTitle,
      displayTitle: newTitle,
      subtitle: newType === 'takeout' ? 'Just now' : undefined,
      guestCount: parseInt(newGuests, 10) || 1,
      status: 'to_cook',
      type: newType,
      timerMinutes: 0,
      specialInstructions: newNotes.trim() || undefined,
      items: [
        {
          id: `it-${Date.now()}`,
          name: newSelectedDish,
          quantity: 1,
          priceInPaise: 42000,
        },
      ],
    };

    setTickets((prev) => [createdTicket, ...prev]);
    setIsNewOrderModalOpen(false);
    setNewNotes('');
    toast({
      type: 'success',
      title: 'Order Dispatched',
      message: `${newTitle} dispatched to cooking line.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>Orders Dispatch & Kitchen Pipeline</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold">
              Live Feed
            </span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Visual order cards with station routing, preparation timers, customer previews, and instant kitchen status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 shadow-2xs">
            <button
              onClick={() => setViewMode('board')}
              className={`p-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'board'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>

          <Button onClick={() => setIsNewOrderModalOpen(true)} className="flex items-center gap-1.5 shadow-sm">
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          {[
            { id: 'all', label: 'All Orders', count: tickets.length },
            { id: 'to_cook', label: 'To Cook', count: tickets.filter((t) => t.status === 'to_cook').length },
            { id: 'ready', label: 'Ready for Pickup', count: tickets.filter((t) => t.status === 'ready').length },
            { id: 'completed', label: 'Completed', count: tickets.filter((t) => t.status === 'completed').length },
            { id: 'takeout', label: 'Takeout', count: tickets.filter((t) => t.type === 'takeout').length },
            { id: 'dine_in', label: 'Dine In', count: tickets.filter((t) => t.type === 'dine_in').length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`whitespace-nowrap px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 ${
                filterType === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  filterType === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="w-full sm:w-64">
          <Input
            placeholder="Search order #, table, dish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="text-xs h-9"
          />
        </div>
      </div>

      {/* Main Board View Styled after reference image */}
      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-start">
          {filteredTickets.map((ticket) => {
            return (
              <div key={ticket.id} className="relative flex flex-col group">
                {/* Optional Customer Preview Attached Card (as seen for 1005 & 1006) */}
                {ticket.customerPreview && (
                  <div className="flex items-center gap-2 mb-3 animate-in fade-in">
                    <div className="flex items-center gap-2 bg-white border border-slate-200/90 rounded-xl p-2 shadow-2xs">
                      {/* Avatar */}
                      <div
                        className={`w-10 h-10 rounded-lg ${ticket.customerPreview.avatarBg} ${ticket.customerPreview.avatarColor} flex items-center justify-center text-xl shrink-0 shadow-inner`}
                      >
                        {ticket.customerPreview.avatarEmoji}
                      </div>

                      {/* Food Thumbnail Card with bottom pink accent line */}
                      <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-100 shrink-0 bg-slate-50">
                        <img
                          src={ticket.customerPreview.foodImage}
                          alt={ticket.customerPreview.foodTitle}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-rose-400" />
                      </div>

                      <div className="flex flex-col pr-1">
                        <span className="text-[11px] font-bold text-slate-800 leading-tight">
                          {ticket.customerPreview.foodTitle}
                        </span>
                        <span className="text-[10px] text-slate-400">Customer Choice</span>
                      </div>
                    </div>

                    {/* Curved connecting SVG Arrow pointing into card */}
                    <svg
                      className="w-6 h-6 text-purple-600 shrink-0 transform translate-y-1"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
                      />
                    </svg>
                  </div>
                )}

                {/* The Ticket Card */}
                <div
                  className={`bg-white rounded-2xl border transition-all duration-200 shadow-sm hover:shadow-md flex flex-col overflow-hidden ${
                    ticket.isOverdue
                      ? 'border-rose-300 ring-2 ring-rose-100'
                      : 'border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  {/* Card Header */}
                  <div className="p-4 border-b border-slate-100 bg-white">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {/* If online order symbol */}
                        {ticket.displayTitle.startsWith('#') && (
                          <div className="w-5 h-5 rounded-full border border-rose-300 text-rose-500 flex items-center justify-center text-xs">
                            ⓧ
                          </div>
                        )}
                        <h3 className="font-bold text-base text-slate-900 tracking-tight">
                          {ticket.displayTitle}
                        </h3>
                        {ticket.subtitle && (
                          <span className="text-xs font-semibold text-slate-500">
                            {ticket.subtitle}
                          </span>
                        )}
                      </div>

                      {/* Guest Count */}
                      {ticket.guestCount !== undefined && (
                        <div className="flex items-center gap-1 text-slate-600 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100 text-xs font-semibold">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{ticket.guestCount}</span>
                        </div>
                      )}
                    </div>

                    {/* Status & Timing Badges Row */}
                    <div className="flex items-center justify-between mt-3 gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Preparation Status Badge */}
                        {ticket.status === 'to_cook' && (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-200 text-slate-700">
                            To cook
                          </span>
                        )}
                        {ticket.status === 'ready' && (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#3B82F6] text-white">
                            Ready
                          </span>
                        )}
                        {ticket.status === 'completed' && (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#16A34A] text-white">
                            Completed
                          </span>
                        )}

                        {/* Order Type Badge */}
                        {ticket.type === 'takeout' && (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#FEF3C7] text-[#92400E]">
                            Takeout
                          </span>
                        )}
                        {ticket.type === 'dine_in' && (
                          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#DBEAFE] text-[#1E40AF]">
                            Dine In
                          </span>
                        )}
                      </div>

                      {/* Timer Badge on the right */}
                      <div
                        className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${
                          ticket.isOverdue
                            ? 'bg-[#EF4444] text-white font-bold'
                            : 'border border-slate-300 text-slate-700 bg-white'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{ticket.timerMinutes}'</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Content - Line Items */}
                  <div className="p-4 space-y-2.5 flex-1 bg-white">
                    {ticket.items.map((item) => (
                      <div key={item.id} className="text-xs text-slate-800">
                        <div className="flex items-start justify-between">
                          <span className="font-semibold text-slate-900">
                            <span className="text-slate-600 font-bold mr-1">{item.quantity}x</span>
                            {item.name}
                          </span>
                        </div>

                        {/* Sides / Modifiers */}
                        {item.sides && (
                          <div className="text-[11px] text-slate-500 italic pl-5 mt-0.5">
                            - Sides : {item.sides}
                          </div>
                        )}

                        {/* Nested Combo Items */}
                        {item.subItems && (
                          <div className="pl-4 mt-1 space-y-1">
                            {item.subItems.map((sub, sIdx) => (
                              <div key={sIdx} className="text-[11px] text-slate-700">
                                <span className="font-semibold">1x {sub.name}</span>
                                {sub.sides && (
                                  <div className="text-[10px] text-slate-500 italic pl-3">
                                    - Sides : {sub.sides}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Special Instructions Note (dashed yellow callout box) */}
                    {ticket.specialInstructions && (
                      <div className="mt-3 p-2.5 rounded-md border border-dashed border-amber-300 bg-amber-50/60 text-[11px] text-amber-800 italic leading-relaxed">
                        {ticket.specialInstructions}
                      </div>
                    )}
                  </div>

                  {/* Action Footer (e.g. for Completed or in-progress tickets) */}
                  <div className="p-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleUpdateStatus(ticket.id, 'to_cook')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                      <span>Reset</span>
                    </button>

                    {ticket.status === 'to_cook' && (
                      <button
                        onClick={() => handleUpdateStatus(ticket.id, 'ready')}
                        className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Ready</span>
                      </button>
                    )}

                    {ticket.status === 'ready' && (
                      <button
                        onClick={() => handleUpdateStatus(ticket.id, 'completed')}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </button>
                    )}

                    {ticket.status === 'completed' && (
                      <button
                        disabled
                        className="px-3.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Alternative Table List View */
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Ticket # / Source</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Items Summary</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Timer</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <span>{t.displayTitle}</span>
                      {t.subtitle && (
                        <span className="block text-[11px] text-slate-400 font-normal">
                          {t.subtitle}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="capitalize px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                        {t.type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {t.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          t.status === 'to_cook'
                            ? 'bg-slate-200 text-slate-700'
                            : t.status === 'ready'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {t.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                          t.isOverdue ? 'bg-rose-100 text-rose-700' : 'text-slate-600'
                        }`}
                      >
                        {t.timerMinutes} mins
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1">
                      <button
                        onClick={() => handleUpdateStatus(t.id, 'to_cook')}
                        className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-md border border-slate-200"
                      >
                        Reset
                      </button>
                      <button
                        onClick={() =>
                          handleUpdateStatus(t.id, t.status === 'to_cook' ? 'ready' : 'completed')
                        }
                        className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md font-semibold"
                      >
                        {t.status === 'to_cook' ? 'Ready' : 'Done'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Order Modal */}
      <Modal
        isOpen={isNewOrderModalOpen}
        onClose={() => setIsNewOrderModalOpen(false)}
        title="Create New Order Ticket"
        maxWidth="md"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Table / Counter / Guest
            </label>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Table T-04 or Token 1007"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Order Type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as TicketType)}
                className="w-full text-xs h-10 px-3 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
              >
                <option value="dine_in">Dine In</option>
                <option value="takeout">Takeout</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Guests / Pax</label>
              <Input
                type="number"
                min="1"
                value={newGuests}
                onChange={(e) => setNewGuests(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Select Item</label>
            <select
              value={newSelectedDish}
              onChange={(e) => setNewSelectedDish(e.target.value)}
              className="w-full text-xs h-10 px-3 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            >
              <option value="Salmon and Avocado">Salmon and Avocado (₹450)</option>
              <option value="Spicy Tuna Sandwich">Spicy Tuna Sandwich (₹380)</option>
              <option value="Pasta Bolognese">Pasta Bolognese (₹420)</option>
              <option value="Lunch Temaki mix 3pc">Lunch Temaki mix 3pc (₹650)</option>
              <option value="Burger Menu Combo">Burger Menu Combo (₹590)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Chef / Special Notes
            </label>
            <textarea
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="e.g. Extra spicy, no mushrooms..."
              rows={2}
              className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsNewOrderModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Dispatch Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
