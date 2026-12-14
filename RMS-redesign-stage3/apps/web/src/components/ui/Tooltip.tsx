import React from 'react';
import { cn } from './Button';

/**
 * CSS-only tooltip: shows on hover and keyboard focus. For short hints only
 * (it is not announced as a description; never put essential info here).
 */
export function Tooltip({ text, children, className }: { text: string; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-pop transition-opacity duration-100 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}
