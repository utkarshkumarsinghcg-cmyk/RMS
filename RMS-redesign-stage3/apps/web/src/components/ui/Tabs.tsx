'use client';

import React from 'react';
import { cn } from './Button';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  'aria-label'?: string;
}

/** Underline tabs with roving arrow-key navigation (WAI-ARIA tabs pattern). */
export function Tabs({ tabs, value, onChange, className, ...rest }: TabsProps) {
  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next >= 0) {
      e.preventDefault();
      onChange(tabs[next].id);
      (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={rest['aria-label']}
      className={cn('flex gap-1 overflow-x-auto border-b border-slate-200 scrollbar-thin', className)}
    >
      {tabs.map((tab, i) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              '-mb-px flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors',
              active
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className="num rounded-full bg-slate-100 px-1.5 text-xs text-slate-700">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
