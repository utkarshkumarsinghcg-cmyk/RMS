import React from 'react';
import type { RealtimeStatus } from '@/hooks/useRealtime';
import { cn } from '@/components/ui/Button';

/** Small live/offline indicator. Text + dot, never colour alone. */
export function ConnectionBadge({ status, className }: { status: RealtimeStatus; className?: string }) {
  const map = {
    live: { label: 'Live', dot: 'bg-emerald-600', text: 'text-emerald-800' },
    connecting: { label: 'Connecting…', dot: 'bg-amber-500', text: 'text-amber-800' },
    offline: { label: 'Reconnecting — updating every few seconds', dot: 'bg-amber-500', text: 'text-amber-800' },
  }[status];
  return (
    <span role="status" className={cn('inline-flex items-center gap-1.5 text-xs font-medium', map.text, className)}>
      <span className={cn('h-2 w-2 rounded-full', map.dot, status === 'live' && 'animate-pulse')} aria-hidden="true" />
      {map.label}
    </span>
  );
}
