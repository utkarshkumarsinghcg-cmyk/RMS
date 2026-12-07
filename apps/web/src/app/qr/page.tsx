'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiFetch, ApiClientError } from '@/lib/api';
import {
  QrCode,
  Smartphone,
  ChefHat,
  LayoutDashboard,
  Utensils,
  ExternalLink,
  Printer,
  Copy,
  Check,
  Wifi,
  RefreshCw,
} from 'lucide-react';

interface TableRow {
  id: string;
  number: string;
  floor: string;
  capacity: number;
  status: string;
}

function makeQrUrl(targetUrl: string, size = 240) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(targetUrl)}`;
}

export default function AllQrHubPage() {
  const [hostIp, setHostIp] = useState('localhost');
  const [port, setPort] = useState('3000');
  const [protocol, setProtocol] = useState('http:');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState('Your Restaurant');
  const [branchName, setBranchName] = useState('Active Branch');
  const [tables, setTables] = useState<TableRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setHostIp(window.location.hostname || 'localhost');
      setPort(window.location.port || (window.location.protocol === 'https:' ? '' : '3000'));
      setProtocol(window.location.protocol || 'http:');
    }
  }, []);

  const loadWorkspaceQrs = useCallback(async () => {
    setIsLoading(true);
    setNeedsLogin(false);
    try {
      const [meRes, tblRes] = await Promise.all([
        apiFetch<any>('/auth/me'),
        apiFetch<TableRow[]>('/tables'),
      ]);
      if (meRes?.business?.name) setBusinessName(meRes.business.name);
      const branchMatch = (meRes?.branches || []).find(
        (b: any) => b.id === meRes?.scope?.activeBranchId
      );
      if (branchMatch?.name) setBranchName(branchMatch.name);
      setTables(Array.isArray(tblRes) ? tblRes : []);
    } catch (err: any) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setNeedsLogin(true);
      }
      setTables([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceQrs();
  }, [loadWorkspaceQrs]);

  const baseOrigin = `${protocol}//${hostIp}${port ? `:${port}` : ''}`;

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts
    }
  };

  const appCards = [
    {
      title: 'Manager Command Center',
      subtitle: 'Staff, menu catalog, analytics & tenant customization',
      url: `${baseOrigin}/dashboard`,
      localPath: '/dashboard',
      badge: 'WEB DASHBOARD',
      accent: 'from-indigo-600 to-violet-600',
      icon: LayoutDashboard,
    },
    {
      title: 'Kitchen Display System (KDS)',
      subtitle: 'Live station-routed tickets & chef preparation controls',
      url: `${baseOrigin}/kitchen`,
      localPath: '/kitchen',
      badge: 'KDS SCREEN',
      accent: 'from-emerald-600 to-teal-600',
      icon: ChefHat,
    },
    {
      title: 'Waiter App (Mobile Browser)',
      subtitle: 'Floor plan, order taking & shift punch-in via Metro web',
      url: `http://${hostIp}:8081`,
      localPath: `http://${hostIp}:8081`,
      badge: 'MOBILE WEB · 8081',
      accent: 'from-amber-500 to-orange-600',
      icon: Smartphone,
    },
    {
      title: 'Waiter App (Expo Go Native)',
      subtitle: 'Scan inside Expo Go app on Android / iOS (same Wi-Fi)',
      url: `exp://${hostIp}:8081`,
      localPath: `http://${hostIp}:8081`,
      badge: 'EXPO GO · 8081',
      accent: 'from-slate-800 to-slate-950',
      icon: QrCode,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-16">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                {businessName} · QR Launch Hub
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                {branchName} · Dynamic table &amp; staff QR codes tailored to your active restaurant
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <Wifi className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-bold text-slate-500">Host / LAN IP:</span>
              <input
                type="text"
                value={hostIp}
                onChange={(e) => setHostIp(e.target.value.trim())}
                className="w-36 text-xs font-mono font-bold text-slate-900 bg-white border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                aria-label="Host or LAN IP address"
              />
            </div>

            <button
              type="button"
              onClick={loadWorkspaceQrs}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print All QRs</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-10">
        {needsLogin && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-amber-900">Sign in to generate your restaurant&apos;s live table QRs</h2>
              <p className="text-xs text-amber-800 mt-0.5">
                Table QR codes are tenant-scoped to each restaurant &amp; branch. Sign in or register your venue first.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/login?next=/qr"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold"
              >
                Create Restaurant
              </Link>
            </div>
          </div>
        )}

        {/* Section 1: Core Staff Apps */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-900 uppercase tracking-wider">
                1. Core Staff Apps &amp; Displays
              </h2>
              <p className="text-xs text-slate-500">
                Pointing to <code className="font-mono bg-slate-200/70 px-1.5 py-0.5 rounded">{baseOrigin}</code>
              </p>
            </div>
            <Link
              href="/tables"
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              <span>Manage Tables</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {appCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r ${card.accent} text-white text-[10px] font-black tracking-wider`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {card.badge}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900">{card.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 min-h-[32px]">{card.subtitle}</p>

                    <div className="my-4 p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={makeQrUrl(card.url, 220)}
                        alt={card.title}
                        className="w-40 h-40 rounded-lg bg-white p-1"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <code className="block text-[11px] font-mono text-slate-700 bg-slate-100 px-2.5 py-1.5 rounded-lg break-all select-all">
                      {card.url}
                    </code>

                    <div className="flex items-center gap-2">
                      <a
                        href={card.url.startsWith('exp://') ? card.localPath : card.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => copyLink(card.url)}
                        className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                        title="Copy URL"
                      >
                        {copiedUrl === card.url ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Real Customer Dining Table QRs */}
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-black text-slate-900 uppercase tracking-wider">
                2. Customer Dining Table QR Codes ({tables.length} Tables)
              </h2>
              <p className="text-xs text-slate-500">
                Each QR links customers directly to {businessName}&apos;s live menu, pricing &amp; kitchen for that exact table.
              </p>
            </div>
            <Link
              href="/tables"
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              + Add / Configure Tables
            </Link>
          </div>

          {!isLoading && tables.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <p className="text-sm font-bold text-slate-800">No tables configured in {branchName} yet.</p>
              <p className="text-xs text-slate-500">
                Add tables on the Floor Manager to automatically generate printable QR tent cards.
              </p>
              <Link
                href="/tables"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Go to Table Floor
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {tables.map((tbl) => {
                const tableUrl = `${baseOrigin}/t/${tbl.id}`;
                return (
                  <div
                    key={tbl.id}
                    className="bg-white rounded-2xl border-2 border-dashed border-slate-300 hover:border-amber-500 transition-colors p-4 flex flex-col items-center text-center shadow-sm"
                  >
                    <div className="w-full flex items-center justify-between text-xs font-bold text-slate-500 mb-2">
                      <span className="inline-flex items-center gap-1 text-amber-700 truncate">
                        <Utensils className="w-3.5 h-3.5 shrink-0" /> {businessName}
                      </span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded-md text-[11px] text-slate-700 shrink-0">
                        {tbl.floor}
                      </span>
                    </div>

                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={makeQrUrl(tableUrl, 220)}
                      alt={`Table ${tbl.number} QR Code`}
                      className="w-40 h-40 rounded-xl border border-slate-100 my-2 p-1 bg-white"
                    />

                    <div className="mt-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">
                        SCAN TO ORDER
                      </span>
                      <span className="text-2xl font-black text-slate-900">
                        Table {tbl.number}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        {tbl.capacity} Seats · {branchName}
                      </p>
                    </div>

                    <code className="w-full mt-3 text-[10px] font-mono text-slate-600 bg-slate-100 px-2 py-1 rounded break-all select-all">
                      {tableUrl}
                    </code>

                    <div className="w-full flex items-center gap-2 mt-3 print:hidden">
                      <a
                        href={`/t/${tbl.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-colors"
                      >
                        <span>Open Menu</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => copyLink(tableUrl)}
                        className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                        title="Copy Table URL"
                      >
                        {copiedUrl === tableUrl ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
