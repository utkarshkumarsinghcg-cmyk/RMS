'use client';

import React, { useState } from 'react';
import Link from 'next/link';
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
} from 'lucide-react';

const DEFAULT_LAN_HOST = '192.168.1.195';

const TABLES = [
  { number: 'T-01', floor: 'Main Floor', capacity: 2 },
  { number: 'T-02', floor: 'Main Floor', capacity: 4 },
  { number: 'T-03', floor: 'Main Floor', capacity: 4 },
  { number: 'T-04', floor: 'Main Floor', capacity: 6 },
  { number: 'T-05', floor: 'Terrace', capacity: 2 },
  { number: 'T-06', floor: 'Terrace', capacity: 4 },
  { number: 'T-07', floor: 'Patio', capacity: 8 },
  { number: 'T-08', floor: 'Patio', capacity: 4 },
];

function makeQrUrl(targetUrl: string, size = 240) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(targetUrl)}`;
}

export default function AllQrHubPage() {
  const [hostIp, setHostIp] = useState(DEFAULT_LAN_HOST);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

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
      subtitle: 'Staff attendance photos, GPS zones, revenue & operations',
      url: `http://${hostIp}:3000/dashboard`,
      localPath: '/dashboard',
      badge: 'WEB · PORT 3000',
      accent: 'from-indigo-600 to-violet-600',
      icon: LayoutDashboard,
    },
    {
      title: 'Kitchen Display System (KDS)',
      subtitle: 'High-contrast light KDS · Zero-login live station screen',
      url: `http://${hostIp}:3000/kitchen`,
      localPath: '/kitchen',
      badge: 'KDS · PORT 3000',
      accent: 'from-emerald-600 to-teal-600',
      icon: ChefHat,
    },
    {
      title: 'Waiter App (Mobile Browser)',
      subtitle: 'Selfie & GPS shift punch + live table floor plan on web',
      url: `http://${hostIp}:8081`,
      localPath: `http://localhost:8081`,
      badge: 'WEB · PORT 8081',
      accent: 'from-amber-500 to-orange-600',
      icon: Smartphone,
    },
    {
      title: 'Waiter App (Expo Go Native)',
      subtitle: 'Scan inside Expo Go app on Android / iOS (same Wi-Fi)',
      url: `exp://${hostIp}:8081`,
      localPath: `http://localhost:8081`,
      badge: 'EXPO GO · PORT 8081',
      accent: 'from-slate-800 to-slate-950',
      icon: QrCode,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-16">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                RMS All-in-One QR Launch Hub
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                Scan any QR code on phone/tablet (same Wi-Fi) or open directly in browser
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              <Wifi className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-bold text-slate-500">LAN IP:</span>
              <input
                type="text"
                value={hostIp}
                onChange={(e) => setHostIp(e.target.value.trim())}
                className="w-32 text-xs font-mono font-bold text-slate-900 bg-white border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                aria-label="LAN IP address"
              />
            </div>

            <button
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
        {/* Section 1: Core System Apps */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-900 uppercase tracking-wider">
                1. Core Apps & Displays
              </h2>
              <p className="text-xs text-slate-500">
                API Server running on <code className="font-mono bg-slate-200/70 px-1.5 py-0.5 rounded">http://{hostIp}:5000</code>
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

        {/* Section 2: Customer Dining Table QRs */}
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-black text-slate-900 uppercase tracking-wider">
              2. Customer Dining Table QR Codes (T-01 to T-08)
            </h2>
            <p className="text-xs text-slate-500">
              Scan with any phone camera to unlock the contactless digital menu, Call Staff button & UPI checkout for that specific table
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TABLES.map((tbl) => {
              const tableUrl = `http://${hostIp}:3000/t/${tbl.number}`;
              return (
                <div
                  key={tbl.number}
                  className="bg-white rounded-2xl border-2 border-dashed border-slate-300 hover:border-amber-500 transition-colors p-4 flex flex-col items-center text-center shadow-sm"
                >
                  <div className="w-full flex items-center justify-between text-xs font-bold text-slate-500 mb-2">
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <Utensils className="w-3.5 h-3.5" /> The Grand RMS
                    </span>
                    <span className="bg-slate-100 px-2 py-0.5 rounded-md text-[11px] text-slate-700">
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
                      {tbl.capacity} Guests · Contactless Menu
                    </p>
                  </div>

                  <code className="w-full mt-3 text-[10px] font-mono text-slate-600 bg-slate-100 px-2 py-1 rounded break-all select-all">
                    {tableUrl}
                  </code>

                  <div className="w-full flex items-center gap-2 mt-3">
                    <a
                      href={`/t/${tbl.number}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-colors"
                    >
                      <span>Open Menu</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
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
        </section>
      </main>
    </div>
  );
}

