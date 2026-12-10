import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { RestaurantUsagePresets, RestaurantUsageType, SupportedCurrencies } from '@rms/constants';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Layers,
  Lock,
  QrCode,
  Receipt,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  SquareSlash,
  Store,
  Users,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'RMS — Multi-Tenant Restaurant, Café, QSR & Hospitality Platform',
  description:
    'Launch and customize your restaurant workspace in minutes: digital menu, modifier groups, custom kitchen stations, QR table ordering, staff roles, billing & live analytics.',
};

const WORKFLOW_CARDS = [
  {
    icon: Sliders,
    title: 'Customize App to Your Venue',
    description:
      'Set your restaurant name, logo, tagline, brand color, currency, GST/VAT & service charge rates, and turn modules on or off based on how your floor runs.',
    badge: '/settings',
  },
  {
    icon: Layers,
    title: 'Full Menu & Modifier Builder',
    description:
      'Create categories, Veg/Non-Veg tags, prep times, single or multi-select add-ons (crust, spice, extra toppings), and toggle 86 out-of-stock status instantly.',
    badge: '/menu',
  },
  {
    icon: QrCode,
    title: 'Instant Table QR Self-Ordering',
    description:
      'Generate printable QR tent cards for every real table. Guests scan to browse your branded live menu, customize items, call staff, and track kitchen status.',
    badge: '/qr · /t/[code]',
  },
  {
    icon: ChefHat,
    title: 'Station-Routed Kitchen Display',
    description:
      'Define custom stations like Main Kitchen, Bar, Grill, Espresso, or Matcha Bar. Orders split cleanly to each station screen with color-coded urgency timers.',
    badge: '/kitchen',
  },
  {
    icon: Users,
    title: 'Flexible Staff Onboarding & RBAC',
    description:
      'Add Waiters, Chefs, Cashiers, or Branch Managers using a shareable onboarding link or direct password. Assign multiple outlets and audit attendance punches.',
    badge: '/staff',
  },
  {
    icon: Receipt,
    title: 'Exact Billing, Invoices & Reports',
    description:
      'Server-calculated totals in integer minor units (paise/cents) eliminate rounding errors. Accept split Cash/Card/UPI payments, track refunds, and view daily KPIs.',
    badge: '/invoices · /reports',
  },
];

const ONBOARDING_STEPS = [
  {
    step: '01',
    title: 'Create Your Restaurant Account',
    description:
      'Sign up in under 2 minutes, pick your restaurant style preset, choose your local currency and timezone, and name your first branch.',
    cta: { label: 'Register Workspace', href: '/register' },
  },
  {
    step: '02',
    title: 'Configure Stations, Branding & Taxes',
    description:
      'Add your logo and brand color, set GST/VAT percentages, enable or hide modules (Dine-In, QSR, QR Menu, KDS), and create custom prep stations.',
    cta: { label: 'Settings Overview', href: '/settings' },
  },
  {
    step: '03',
    title: 'Build Your Menu, Floor & Team',
    description:
      'Add categories, dishes, and modifiers assigned to your stations, set up your floor tables, and onboard waiters, chefs, and cashiers.',
    cta: { label: 'Sign In to Manage', href: '/login' },
  },
  {
    step: '04',
    title: 'Print Table QRs & Go Live',
    description:
      'Open the QR Launch Hub to print table tent cards and launch the Kitchen Display and Waiter Mobile App — orders synchronize across screens in real time.',
    cta: { label: 'View QR Launch Hub', href: '/qr' },
  },
];

const ROLE_EXPERIENCE = [
  {
    role: 'Restaurant Owner',
    access: 'Full multi-branch control, customization, pricing, staff invites, tax rules & sales reports',
    highlight: 'Switch between branches live from the header without re-logging in.',
  },
  {
    role: 'Branch Manager',
    access: 'Assigned branch tables, menu 86 toggles, staff onboarding (Waiter/Chef/Cashier), shifts & refunds',
    highlight: 'Scoped strictly to assigned outlets; cannot escalate to Owner.',
  },
  {
    role: 'Waiter / Floor Staff',
    access: 'Expo Mobile Waiter App & Table Grid, shift selfie check-in, order taking & table status updates',
    highlight: 'Receives live KDS ready alerts and customer "Call Staff" notifications.',
  },
  {
    role: 'Chef / Kitchen Staff',
    access: 'Live Kitchen Display (/kitchen) filtered by custom station, item completion & recall controls',
    highlight: 'Audio alerts and >10 min escalation highlighting keep tickets moving.',
  },
  {
    role: 'Cashier / Counter POS',
    access: 'Fast QSR Counter POS (/qsr), order checkout, split Cash/Card/UPI settlements & receipts',
    highlight: 'Double-tap protection prevents duplicate orders or over-payments.',
  },
  {
    role: 'Dine-In Guest',
    access: 'Zero-login QR table menu (/t/[code]) with live prices, add-on selection, order tracker & waiter call',
    highlight: 'Shows your restaurant branding, currency, and live out-of-stock status.',
  },
];

const FAQS = [
  {
    q: 'Can each restaurant add its own menu, categories, and add-ons?',
    a: 'Yes. Every registered business gets an isolated menu catalog where owners and managers can create, edit, and delete categories, dishes, Veg/Non-Veg badges, prep times, custom station routing, and single/multi-choice modifier groups.',
  },
  {
    q: 'How do we customize the app if we only run a QSR counter or café?',
    a: 'During registration or inside Settings (/settings), pick a usage preset (Full-Service Restaurant, QSR Counter, Café & Bakery, Cloud Kitchen, or Hotel + Restaurant) and toggle individual screens like Dine-In Tables, QSR Counter, QR Self-Ordering, KDS, or Reports.',
  },
  {
    q: 'Does it work outside India / INR?',
    a: `Yes. You can configure your currency (${SupportedCurrencies.map((c) => c.code).join(', ')}), timezone, and tax/service charge percentages per business, and all prices update across Web, QR Menu, Invoices, and the Waiter Mobile App.`,
  },
  {
    q: 'How do staff members join without sharing passwords?',
    a: 'Inside /staff you can either generate a secure one-time onboarding link (/accept-invite?token=...) to copy and share with your employee, or set an initial password for immediate login on shared floor tablets.',
  },
];

export default function LandingPage() {
  const presetList = (Object.keys(RestaurantUsagePresets) as RestaurantUsageType[]).map((key) => ({
    key,
    ...RestaurantUsagePresets[key],
  }));

  return (
    <div className="min-h-screen bg-surface-light text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.svg"
              alt="RMS Logo"
              className="w-9 h-9 rounded-xl border border-slate-200 shadow-sm"
            />
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 block leading-none">
                RMS Platform
              </span>
              <span className="text-[11px] font-semibold text-brand-600">
                Restaurants · Cafés · QSR · Hotels
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <a href="#workflows" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#presets" className="hover:text-slate-900 transition-colors">
              Venue Presets
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
              Setup Guide
            </a>
            <a href="#roles" className="hover:text-slate-900 transition-colors">
              Team Roles
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Reliability
            </a>
            <a href="#faq" className="hover:text-slate-900 transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Launch Restaurant</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Self-Service Multi-Tenant Hospitality Operating System</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.12]">
                Run your entire restaurant from one customizable command center.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Register your outlet in minutes, build your own menu &amp; modifier pricing, assign custom
                kitchen stations, onboard waiters and chefs, print table QR codes, and track live sales — all
                tailored to your restaurant, café, QSR counter, or cloud kitchen.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/register"
                  className="px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm inline-flex items-center gap-2 transition-colors"
                >
                  <Store className="w-4 h-4" />
                  <span>Create Your Restaurant Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/login"
                  className="px-5 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Staff &amp; Owner Sign In</span>
                </Link>
                <Link
                  href="/qr"
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <QrCode className="w-4 h-4 text-brand-600" />
                  <span>QR Launch Hub</span>
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
                {[
                  { label: 'Multi-Branch', value: 'Isolated Tenants' },
                  { label: 'Currencies', value: '8 Supported' },
                  { label: 'Kitchen Display', value: 'Custom Stations' },
                  { label: 'Money Math', value: 'Exact Integer Units' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                    <div className="font-extrabold text-slate-900">{stat.value}</div>
                    <div className="text-slate-500 mt-0.5">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Visual Connected Flow Card */}
            <div className="lg:col-span-5">
              <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-300">
                      Connected Live Flow
                    </span>
                    <h2 className="text-base font-extrabold">Table to Kitchen to Settlement</h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Real-Time Sync
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      icon: QrCode,
                      color: 'bg-amber-500 text-slate-950',
                      title: '1. Guest Scans Table QR',
                      desc: 'Opens your branded menu, picks add-ons, calls staff, or places a live order.',
                    },
                    {
                      icon: Smartphone,
                      color: 'bg-sky-500 text-slate-950',
                      title: '2. Waiter Mobile & Floor Grid',
                      desc: 'Waiters seat guests, take orders at the table, punch shifts, and get ready alerts.',
                    },
                    {
                      icon: ChefHat,
                      color: 'bg-emerald-500 text-slate-950',
                      title: '3. Custom Station KDS',
                      desc: 'Tickets route automatically to your kitchen, bar, grill, or bakery display.',
                    },
                    {
                      icon: CreditCard,
                      color: 'bg-indigo-500 text-white',
                      title: '4. Checkout & Sales Analytics',
                      desc: 'Split Cash/Card/UPI invoices settle tables free and update revenue reports.',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/80 border border-slate-700/80"
                      >
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${item.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-white">{item.title}</div>
                          <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{item.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities Section */}
      <section id="workflows" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
            Complete Restaurant Suite
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            Everything a restaurant owner needs — customizable per business
          </h2>
          <p className="text-sm text-slate-600">
            Every business workspace stays completely isolated. Change your menu, staff permissions, currency,
            and active modules anytime without touching code.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WORKFLOW_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <code className="text-[10px] font-mono font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {card.badge}
                    </code>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{card.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{card.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Venue Usage Presets Section */}
      <section id="presets" className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
                Built For Your Format
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                Pick your venue preset, then toggle any feature on or off
              </h2>
              <p className="text-sm text-slate-600">
                Only see the screens your staff actually uses. Hide dining tables for a Cloud Kitchen, or add
                QSR Fast POS and Coffee Stations for a busy café.
              </p>
            </div>
            <Link
              href="/register"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <span>Choose Your Preset</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {presetList.map((preset) => (
              <div
                key={preset.key}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900">{preset.label}</h3>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                      {preset.key}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{preset.description}</p>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-200/80">
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {preset.features.dineIn && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 inline-flex items-center gap-1">
                        <SquareSlash className="w-3 h-3 text-brand-600" /> Tables
                      </span>
                    )}
                    {preset.features.qsr && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-600" /> QSR POS
                      </span>
                    )}
                    {preset.features.qrOrdering && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 inline-flex items-center gap-1">
                        <QrCode className="w-3 h-3 text-emerald-600" /> QR Menu
                      </span>
                    )}
                    {preset.features.kitchenDisplay && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 inline-flex items-center gap-1">
                        <ChefHat className="w-3 h-3 text-indigo-600" /> KDS
                      </span>
                    )}
                    {preset.modules.hotel && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-purple-600" /> Hotel PMS
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    <strong className="text-slate-700">Default Stations:</strong>{' '}
                    {preset.kitchenStations.map((s) => s.label).join(', ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
            Owner Onboarding Guide
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            From zero to live service in four steps
          </h2>
          <p className="text-sm text-slate-600">
            No developer needed. Configure everything right inside your browser dashboard.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ONBOARDING_STEPS.map((item) => (
            <div
              key={item.step}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-5 shadow-2xs"
            >
              <div className="space-y-2.5">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-brand-600 text-white text-xs font-black">
                  {item.step}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
              </div>
              <Link
                href={item.cta.href}
                className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
              >
                <span>{item.cta.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Role-Based Experience Matrix */}
      <section id="roles" className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
              Built For Every Team Member
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Focused workspaces &amp; permissions for each role
            </h2>
            <p className="text-sm text-slate-600">
              Waiters only manage floor tables and orders; Chefs see live preparation tickets; Cashiers handle
              settlements; Owners retain full multi-branch visibility and financial governance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ROLE_EXPERIENCE.map((row) => (
              <div
                key={row.role}
                className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">{row.role}</h3>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                </div>
                <p className="text-xs text-slate-700 font-medium">{row.access}</p>
                <p className="text-[11px] text-slate-500">{row.highlight}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Financial Accuracy & Security Trust Section */}
      <section id="security" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-slate-900 text-white rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              <ShieldCheck className="w-4 h-4" />
              <span>Engineered For Operational Trust</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black leading-tight">
              No tampered prices. No duplicate charges. Clean tenant boundaries.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every financial calculation, tax rule, permission check, and tenant boundary runs on the server
              before data reaches your kitchen or ledger.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                icon: Lock,
                title: 'Server-Verified Menu & Modifiers',
                desc: 'Customer and waiter apps cannot alter dish or add-on prices — totals and taxes always recompute server-side.',
              },
              {
                icon: UtensilsCrossed,
                title: 'Idempotent Orders & Payments',
                desc: 'Unstable Wi-Fi taps won’t create double kitchen tickets, over-payments, or cumulative refund overflows.',
              },
              {
                icon: Building2,
                title: 'Strict Restaurant Isolation',
                desc: 'Menus, tables, branches, staff rosters, Socket.IO rooms, and invoices are scoped to your business ID.',
              },
              {
                icon: BarChart3,
                title: 'Auditable Financial Ledger',
                desc: 'Settled invoices remain append-only with traceable audit records for refunds, role edits, and tax changes.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-2"
                >
                  <Icon className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
              Common Questions
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Answers for restaurant owners
            </h2>
          </div>

          <div className="space-y-4">
            {FAQS.map((faq) => (
              <div
                key={faq.q}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-1.5"
              >
                <h3 className="text-sm font-extrabold text-slate-900">{faq.q}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Footer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="rounded-3xl bg-gradient-to-r from-brand-600 to-indigo-700 text-white p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-black">
              Ready to set up your restaurant on RMS?
            </h2>
            <p className="text-xs sm:text-sm text-indigo-100">
              Launch your isolated workspace right now, customize your stations &amp; menu, invite your staff,
              and print your table QR codes in minutes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register"
              className="px-5 py-3 rounded-xl bg-white text-brand-700 hover:bg-indigo-50 text-sm font-extrabold inline-flex items-center gap-2 transition-colors"
            >
              <span>Create Restaurant Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="px-5 py-3 rounded-xl bg-brand-800/70 hover:bg-brand-800 text-white border border-indigo-400/40 text-sm font-bold transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="font-semibold text-slate-700">
            RMS Hospitality Platform — Multi-Tenant Restaurant, Café, QSR &amp; Hotel Operations
          </div>
          <div className="flex items-center gap-5">
            <Link href="/register" className="hover:text-slate-900">
              Register
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link href="/qr" className="hover:text-slate-900">
              QR Hub
            </Link>
            <Link href="/kitchen" className="hover:text-slate-900">
              KDS
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
