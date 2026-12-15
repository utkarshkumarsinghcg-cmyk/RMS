'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, ChefHat, QrCode, Utensils } from 'lucide-react';
import { RestaurantUsagePresets, RestaurantUsageType } from '@rms/constants';
import { cn } from '@/lib/cn';

const order: Array<{ type: RestaurantUsageType; note: string }> = [
  { type: RestaurantUsageType.DINE_IN, note: 'Best for thali rooms, neighbourhood dining, and busy dinner services.' },
  { type: RestaurantUsageType.QSR, note: 'Built for queues that move: counter orders, tokens, and pickup.' },
  { type: RestaurantUsageType.CAFE, note: 'Espresso bar, bakery counter, and all-day tables under one roof.' },
  { type: RestaurantUsageType.CLOUD_KITCHEN, note: 'No floor, no problem. Dispatch, packing, and delivery-first reporting.' },
  { type: RestaurantUsageType.HOTEL_RESTAURANT, note: 'Room folios, housekeeping turns, and in-room dining from one screen.' },
];

const featureLabels: Array<[keyof (typeof RestaurantUsagePresets)[RestaurantUsageType]['features'], string]> = [
  ['dineIn', 'Dine-in floor'],
  ['qsr', 'Counter POS'],
  ['qrOrdering', 'QR self-ordering'],
  ['kitchenDisplay', 'Kitchen display'],
  ['reservations', 'Hotel reservations'],
  ['reports', 'Sales reporting'],
];

export function VenuePresets() {
  const [active, setActive] = useState<RestaurantUsageType>(RestaurantUsageType.DINE_IN);
  const preset = RestaurantUsagePresets[active];
  const current = order.find((o) => o.type === active)!;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="scroll-thin flex overflow-x-auto border-b border-line">
        {order.map(({ type }) => {
          const p = RestaurantUsagePresets[type];
          const isActive = type === active;
          return (
            <button
              key={type}
              onClick={() => setActive(type)}
              className={cn(
                'relative shrink-0 px-4 py-3.5 text-left transition-colors sm:px-5',
                isActive ? 'bg-bone/60' : 'hover:bg-bone/30'
              )}
            >
              <span className={cn('block text-[13px] font-medium', isActive ? 'text-ink' : 'text-muted')}>
                {p.label}
              </span>
              {isActive && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-saffron" />}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
        <div>
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <Utensils className="h-3.5 w-3.5" />
            {preset.label}
          </div>
          <h3 className="mt-3 font-display text-[27px] leading-[1.12] tracking-[-0.025em] text-ink sm:text-[32px]">
            {preset.description}
          </h3>
          <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">{current.note}</p>
          <Link
            href="/register"
            className="mt-6 inline-flex items-center gap-1.5 border-b border-ink pb-1 text-[13.5px] font-medium text-ink transition-colors hover:border-saffron hover:text-[#8A5B13]"
          >
            Start with this preset <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="space-y-5">
          <div>
            <div className="label mb-2.5">Switched on</div>
            <div className="flex flex-wrap gap-1.5">
              {preset.modules.restaurant && <Pill>Restaurant</Pill>}
              {preset.modules.cafe && <Pill>Café</Pill>}
              {preset.modules.hotel && <Pill>Hotel</Pill>}
              {featureLabels.filter(([key]) => preset.features[key]).map(([key, label]) => (
                <Pill key={key} muted>
                  {label}
                </Pill>
              ))}
            </div>
          </div>
          <div>
            <div className="label mb-2.5">Kitchen stations created</div>
            <div className="flex flex-wrap gap-1.5">
              {preset.kitchenStations.map((station) => (
                <span
                  key={station.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-bone/60 px-2 py-1 text-[12px] text-ink-soft"
                >
                  <ChefHat className="h-3 w-3 text-muted" />
                  {station.label}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg border border-line bg-paper px-3 py-2.5 text-[12px] leading-relaxed text-muted">
            <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0 text-saffron" />
            Table QR cards are generated with your branch code, so guests always land on the right menu.
          </div>
        </div>
      </div>
    </div>
  );
}

function Pill({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium',
        muted ? 'border-line bg-card text-ink-soft' : 'border-[#CFDCC5] bg-sage-bg text-[#3D5233]'
      )}
    >
      {!muted && <Check className="h-3 w-3" />}
      {children}
    </span>
  );
}
