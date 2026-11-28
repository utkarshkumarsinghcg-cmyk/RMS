'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  X,
  Send,
  Mic,
  MicOff,
  Plus,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  Maximize2,
  Minimize2,
  ShieldAlert,
  ArrowRight,
  UtensilsCrossed,
  Zap,
  DollarSign,
  ChefHat,
  RotateCcw,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  isNew?: boolean;
  actions?: { label: string; action: () => void; variant?: 'primary' | 'secondary' }[];
}

interface ManagerAICopilotProps {
  userRole?: string; // Only 'owner', 'manager', 'admin' can access
  branchName?: string;
}

export function ManagerAICopilot({
  userRole = 'owner',
  branchName = 'Main Branch (Downtown)',
}: ManagerAICopilotProps) {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Check if role is manager/owner/admin
  const isManager = ['owner', 'manager', 'admin'].includes(userRole.toLowerCase());

  // Initial messages matching the user's uploaded reference screenshot
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-1',
      sender: 'user',
      text: 'Tell me about table bookings for tomorrow.',
      timestamp: '10:30 PM',
    },
    {
      id: 'msg-2',
      sender: 'ai',
      text: `There are 10 table bookings scheduled for tomorrow, Wednesday, August 12:

• 1:00 PM: Mitchell - Table 4
• 2:00 PM: Anita - Table 6
• 2:00 PM: Oliver - Table 1
• 8:00 PM: Elisa - Table 11 - Table booking
• 8:30 PM: Nina - Table 9
• 8:45 PM: Audrey Peterson - Table 6 and 7
• 9:00 PM: John Doe - Table booking - 9
• 9:00 PM: Federico - Table 1
• 9:30 PM: Stefania - Table 8`,
      timestamp: '10:31 PM',
      isNew: true,
      actions: [
        {
          label: 'View Floor Plan',
          action: () => {
            window.location.href = '/tables';
          },
        },
        {
          label: 'Confirm All VIPs',
          action: () => {
            toast({
              type: 'success',
              title: 'Reservations Confirmed',
              message: 'Confirmation SMS sent to Mitchell, Elisa, and Audrey.',
            });
          },
          variant: 'primary',
        },
      ],
    },
  ]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isTyping]);

  // Voice Speech Recognition Setup
  const toggleSpeechRecognition = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast({
        type: 'warning',
        title: 'Voice Input Unsupported',
        message: 'Your browser does not support Web Speech Recognition. Type your command instead.',
      });
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputMessage(transcript);
        setIsListening(false);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  // Smart Operations Dispatcher for Restaurant & QSR
  const handleSend = (textToSend?: string) => {
    const query = (textToSend || inputMessage).trim();
    if (!query) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setShowQuickPrompts(false);
    setIsTyping(true);

    // AI Response generation tailored to Restaurant & QSR management
    setTimeout(() => {
      const lower = query.toLowerCase();
      let responseText = '';
      let actions: ChatMessage['actions'] = [];

      if (lower.includes('booking') || lower.includes('reservation')) {
        if (lower.includes('tomorrow')) {
          responseText = `There are 10 table bookings scheduled for tomorrow, Wednesday, August 12:

• 1:00 PM: Mitchell - Table 4
• 2:00 PM: Anita - Table 6
• 2:00 PM: Oliver - Table 1
• 8:00 PM: Elisa - Table 11 - Table booking
• 8:30 PM: Nina - Table 9
• 8:45 PM: Audrey Peterson - Table 6 and 7
• 9:00 PM: John Doe - Table booking - 9
• 9:00 PM: Federico - Table 1
• 9:30 PM: Stefania - Table 8`;
          actions = [
            { label: 'Open Floor Plan', action: () => (window.location.href = '/tables') },
            {
              label: 'Auto-Assign Tables',
              action: () =>
                toast({
                  type: 'success',
                  title: 'Tables Pre-allocated',
                  message: 'Assigned servers to tomorrow evening shift tables.',
                }),
              variant: 'primary',
            },
          ];
        } else {
          responseText = `Today's Active Table Reservations:

• 12:30 PM: Rohan Roy - Table 2 (2 Pax) - Seated
• 1:15 PM: Priya Nair - Table 5 (4 Pax) - Arriving Soon
• 7:45 PM: Corporate Group - Table 7 & 8 (12 Pax) - Confirmed
• 8:30 PM: Samantha K. - Table 3 (2 Pax) - Confirmed`;
          actions = [
            { label: 'View Floor Plan', action: () => (window.location.href = '/tables') },
          ];
        }
      } else if (lower.includes('qsr') || lower.includes('token') || lower.includes('rush') || lower.includes('counter')) {
        responseText = `⚡ Current QSR Counter Performance:

• Active Tokens in Queue: #104, #105, #106, #107 (4 tokens)
• Avg Fulfillment Time: 3.8 minutes (Target < 5 min)
• Total Counter Orders Today: 142 tickets
• Gross QSR Sales: ₹38,450 (68% UPI, 22% Cash, 10% Card)
• Highest Moving Item: Crispy Chicken Burger Combo (46 sold)`;
        actions = [
          { label: 'Open QSR Counter POS', action: () => (window.location.href = '/qsr'), variant: 'primary' },
          { label: 'Inspect KDS Queue', action: () => (window.location.href = '/kitchen') },
        ];
      } else if (lower.includes('table') || lower.includes('floor') || lower.includes('vacant') || lower.includes('free')) {
        responseText = `🍽️ Live Table Floor Status (Total: 8 Tables):

• Available / Free (5): Table 1 (2-seat), Table 4 (6-seat), Table 5 (2-seat), Table 7 (8-seat), Table 8 (4-seat)
• Occupied (2): Table 2 (Main Floor), Table 6 (Terrace)
• Bill Requested (1): Table 3 (₹1,480 pending payment)

Floor Occupancy Rate: 37.5%`;
        actions = [
          {
            label: 'Clear Table 3 & Settle',
            action: () =>
              toast({
                type: 'success',
                title: 'Table Cleared',
                message: 'Table 3 marked FREE after invoice settlement.',
              }),
            variant: 'primary',
          },
          { label: 'View Live Tables', action: () => (window.location.href = '/tables') },
        ];
      } else if (lower.includes('kitchen') || lower.includes('kds') || lower.includes('station') || lower.includes('cook')) {
        responseText = `🍳 Kitchen KDS Backlog & Station Distribution:

• Total Active Tickets: 6 tickets (2 Urgent, 4 In-Prep)
• Station 1 (Grill): 3 items (Truffle Burger, Paneer Tikka)
• Station 2 (Fryer): 4 items (Crispy Fries, Hot Wings)
• Station 3 (Beverage / Bar): 2 items (Cold Brew, Mint Mojito)
• Oldest Ticket: Token #103 (Waiting 8m 12s - Needs Expedite)`;
        actions = [
          { label: 'Expedite Token #103', action: () => toast({ type: 'warning', title: 'Expedite Pushed', message: 'Kitchen display flashed yellow alert.' }), variant: 'primary' },
          { label: 'Open Kitchen Display', action: () => (window.location.href = '/kitchen') },
        ];
      } else if (lower.includes('sales') || lower.includes('revenue') || lower.includes('report') || lower.includes('money')) {
        responseText = `💰 Today's Financial Overview (${branchName}):

• Total Gross Revenue: ₹64,250.00
• Net Sales (excl. Tax): ₹61,190.48
• 5% GST Collected: ₹3,059.52
• Total Settled Invoices: 78
• Dine-In Revenue: ₹25,800 (40.1%)
• QSR Counter & Takeaway: ₹38,450 (59.9%)
• Average Ticket Size: ₹823.71`;
        actions = [
          { label: 'Download Daily Sales Report', action: () => (window.location.href = '/reports'), variant: 'primary' },
          { label: 'View Invoices', action: () => (window.location.href = '/invoices') },
        ];
      } else if (lower.includes('stock') || lower.includes('86') || lower.includes('item') || lower.includes('menu')) {
        responseText = `📋 Menu Availability & 86 Items:

• Currently 86'd (Out of Stock):
  - Truffle Mushroom Pasta (Pasta station out of truffle cream)
• Low Stock Alert:
  - Brioche Buns (Only 14 remaining - estimated out by 8:30 PM)
• All other 48 menu items are in stock and ready.`;
        actions = [
          {
            label: '86 Brioche Buns Now',
            action: () =>
              toast({
                type: 'warning',
                title: 'Item 86’d',
                message: 'Brioche Buns marked unavailable across POS & QSR.',
              }),
            variant: 'primary',
          },
          { label: 'Manage Menu Catalog', action: () => (window.location.href = '/menu') },
        ];
      } else {
        responseText = `I have reviewed the operations for ${branchName}.

Here is what you can ask me to do:
• 📅 "Tell me about table bookings for tomorrow" (View reservations)
• ⚡ "QSR rush & token queue" (Live counter performance)
• 🍽️ "Which tables are free?" (Floor management & occupancy)
• 🍳 "Kitchen station load" (KDS delays & ticket distribution)
• 💰 "Today's sales report" (Gross sales, GST & payment splits)
• 🛑 "Out of stock items" (86 toggles & inventory alerts)`;
        actions = [
          { label: 'Show Tomorrow Bookings', action: () => handleSend('Tell me about table bookings for tomorrow.') },
          { label: 'Check QSR Status', action: () => handleSend('Tell me about QSR orders and tokens') },
        ];
      }

      const botMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: 'ai',
        text: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actions,
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 700);
  };

  // If component is not yet mounted on client or user is not manager, don't render
  if (!mounted || !isManager) {
    return null;
  }

  return (
    <>
      {/* Floating Trigger Button in Bottom Right */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-amber-500 via-rose-500 to-indigo-600 hover:from-amber-600 hover:via-rose-600 hover:to-indigo-700 text-white rounded-full shadow-2xl hover:shadow-indigo-500/25 transition-all transform hover:-translate-y-0.5 group focus:outline-none focus:ring-4 focus:ring-indigo-300"
          aria-label="Open Manager AI Copilot"
        >
          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center font-black text-sm tracking-tight text-white backdrop-blur-xs">
            Ai
          </div>
          <div className="flex flex-col text-left">
            <span className="text-xs font-bold leading-none flex items-center gap-1.5">
              Manager AI Sidekick
              <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
            </span>
            <span className="text-[10px] text-white/80 font-medium">Restaurant & QSR Operations</span>
          </div>
        </button>
      )}

      {/* Main AI Chatbot Drawer / Window */}
      {isOpen && (
        <div
          className={`fixed z-50 transition-all duration-300 ease-in-out bg-white border border-slate-200/90 shadow-2xl rounded-2xl flex flex-col overflow-hidden font-sans ${
            isExpanded
              ? 'bottom-4 right-4 left-4 top-4 md:left-auto md:w-[620px] md:h-[92vh]'
              : 'bottom-6 right-6 w-[94vw] sm:w-[410px] h-[640px] max-h-[88vh]'
          }`}
          style={{ boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.25)' }}
        >
          {/* Header styled faithfully after reference image */}
          <div className="px-4 py-3.5 bg-white border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Colorful AI Icon */}
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-base shadow-sm">
                Ai
              </div>
              <div className="flex flex-col text-left">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                    Restaurant reservation inquiry
                  </h3>
                  <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    Manager
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-normal">
                  Your RMS sidekick for most day-to-day tasks.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-slate-400">
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                title={isExpanded ? 'Restore size' : 'Expand window'}
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                title="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Action Category Bar */}
          <div className="px-3 py-2 bg-slate-50/70 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            <button
              onClick={() => handleSend('Tell me about table bookings for tomorrow.')}
              className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-600 font-medium transition-colors shadow-2xs flex items-center gap-1"
            >
              <Calendar className="w-3 h-3 text-amber-500" />
              Tomorrow Bookings
            </button>
            <button
              onClick={() => handleSend('What are the active QSR tokens & counter sales?')}
              className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-600 font-medium transition-colors shadow-2xs flex items-center gap-1"
            >
              <Zap className="w-3 h-3 text-indigo-500" />
              QSR Rush
            </button>
            <button
              onClick={() => handleSend('Which tables are available right now?')}
              className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-600 font-medium transition-colors shadow-2xs flex items-center gap-1"
            >
              <UtensilsCrossed className="w-3 h-3 text-emerald-500" />
              Free Tables
            </button>
            <button
              onClick={() => handleSend('Kitchen station load and delayed tickets')}
              className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-600 font-medium transition-colors shadow-2xs flex items-center gap-1"
            >
              <ChefHat className="w-3 h-3 text-rose-500" />
              KDS Load
            </button>
          </div>

          {/* Chat Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white/50">
            {/* Today Divider */}
            <div className="relative flex items-center justify-center my-2">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-[11px] font-semibold text-slate-400 tracking-wide absolute">
                Today
              </span>
            </div>

            {messages.map((msg, index) => {
              if (msg.sender === 'user') {
                return (
                  <div key={msg.id} className="flex flex-col items-end gap-1">
                    <span className="text-[10px] text-slate-400 pr-1">{msg.timestamp}</span>
                    <div className="flex items-start gap-2 max-w-[85%]">
                      {/* User Bubble styled with soft green tone matching image */}
                      <div className="bg-[#EBF7EE] border border-[#CDEED5] text-slate-800 rounded-2xl rounded-tr-xs px-3.5 py-2.5 text-xs font-medium shadow-2xs leading-relaxed">
                        {msg.text}
                      </div>
                      {/* User Avatar */}
                      <div className="w-6 h-6 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        👤
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex flex-col items-start gap-1">
                  {/* "NEW" Divider if flagged (as in screenshot) */}
                  {msg.isNew && (
                    <div className="w-full relative flex items-center justify-center my-3">
                      <div className="border-t border-rose-200 w-full" />
                      <span className="bg-[#FEF2F2] border border-rose-300 text-rose-700 text-[9px] font-black uppercase px-2 py-0.5 rounded-sm tracking-wider absolute">
                        NEW
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 pl-0.5">
                    <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 flex items-center justify-center text-[10px] font-black text-white">
                      Ai
                    </div>
                    <span className="text-xs font-bold text-slate-800">RMS AI</span>
                    <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
                  </div>

                  <div className="pl-6 pr-2 max-w-[95%]">
                    {/* Bot Message Body */}
                    <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed font-normal bg-slate-50/80 border border-slate-100 rounded-xl p-3 shadow-2xs">
                      {msg.text}
                    </div>

                    {/* Action Chips */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={idx}
                            onClick={act.action}
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors flex items-center gap-1.5 shadow-2xs ${
                              act.variant === 'primary'
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-transparent'
                                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex items-center gap-2 pl-6 text-slate-400 text-xs">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce"
                    style={{ animationDelay: '0.2s' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce"
                    style={{ animationDelay: '0.4s' }}
                  />
                </div>
                <span>Consulting restaurant & QSR registers...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts Popover when '+' is clicked */}
          {showQuickPrompts && (
            <div className="mx-3 mb-2 p-2.5 bg-white border border-slate-200 rounded-xl shadow-lg animate-in slide-in-from-bottom-2 text-xs">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Manager Quick Actions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <button
                  onClick={() => handleSend('Tell me about table bookings for tomorrow.')}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors flex items-center gap-2 font-medium"
                >
                  <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">Tomorrow Table Bookings</span>
                </button>
                <button
                  onClick={() => handleSend('Show active QSR tokens and counter sales')}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors flex items-center gap-2 font-medium"
                >
                  <Zap className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="truncate">QSR Live Rush & Sales</span>
                </button>
                <button
                  onClick={() => handleSend('Which tables are free on the floor right now?')}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors flex items-center gap-2 font-medium"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">Free Floor Tables</span>
                </button>
                <button
                  onClick={() => handleSend('What items are currently 86 (out of stock)?')}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors flex items-center gap-2 font-medium"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="truncate">List 86 / Out-of-Stock</span>
                </button>
              </div>
            </div>
          )}

          {/* Input Footer matching image */}
          <div className="p-3 bg-white border-t border-slate-100">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-xl focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
              {/* '+' button */}
              <button
                type="button"
                onClick={() => setShowQuickPrompts(!showQuickPrompts)}
                className={`p-1 rounded-md transition-colors ${
                  showQuickPrompts
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                }`}
                title="Quick Prompt Suggestions"
              >
                <Plus className="w-4 h-4" />
              </button>

              {/* Text Input */}
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSend();
                  }
                }}
                placeholder="Message Restaurant reservation inquiry"
                className="flex-1 bg-transparent border-none text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
              />

              {/* Microphone / Speech button */}
              <button
                type="button"
                onClick={toggleSpeechRecognition}
                className={`p-1.5 rounded-md transition-colors ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                }`}
                title={isListening ? 'Listening... click to stop' : 'Voice command'}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {/* Send Button */}
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!inputMessage.trim()}
                className={`p-1.5 rounded-md transition-colors ${
                  inputMessage.trim()
                    ? 'text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
                title="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 px-1">
              <span>Shift: Manager Mode active</span>
              <span>Ask reservations, floor, QSR & KDS</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
