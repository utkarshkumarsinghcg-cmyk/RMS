'use client';

import React from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  value: string;
  label: React.ReactNode;
  count?: number;
}

export function Tabs({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem[];
  value: string;
  onChange: (next: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('scroll-thin flex gap-5 overflow-x-auto border-b border-line', className)} role="tablist">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative -mb-px flex shrink-0 items-center gap-2 border-b-2 pb-2.5 pt-1 text-[13.5px] font-medium transition-colors',
              active ? 'border-saffron text-ink' : 'border-transparent text-muted hover:text-ink'
            )}
          >
            {item.label}
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 font-mono text-[10.5px] leading-none',
                  active ? 'bg-saffron-soft text-[#6B4710]' : 'bg-bone text-muted'
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented({
  options,
  value,
  onChange,
  className,
  size = 'md',
}: {
  options: Array<{ value: string; label: React.ReactNode }>;
  value: string;
  onChange: (next: string) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={cn('inline-flex rounded-lg border border-line bg-bone/70 p-0.5', className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              'rounded-[6px] font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-[11.5px]' : 'px-3 py-1.5 text-[12.5px]',
              active ? 'bg-card text-ink shadow-[0_1px_0_rgba(22,33,28,0.08)]' : 'text-muted hover:text-ink'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
