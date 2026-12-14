import React from 'react';
import { cn } from '@/lib/cn';
import { statusTone, titleCase } from '@/lib/format';

export type Tone = 'sage' | 'amber' | 'red' | 'blue' | 'neutral' | 'ink' | 'saffron';

const tones: Record<Tone, string> = {
  sage: 'bg-sage-bg text-[#3D5233] border-[#CFDCC5]',
  amber: 'bg-amber-bg text-[#7A5310] border-[#EAD3A1]',
  red: 'bg-red-bg text-[#6E2427] border-[#E6C2BE]',
  blue: 'bg-blue-bg text-blue-ink border-[#C9D7E0]',
  neutral: 'bg-bone text-ink-soft border-line',
  ink: 'bg-ink text-paper border-ink',
  saffron: 'bg-saffron-soft text-[#6B4710] border-[#E3C68C]',
};

export function Badge({
  children,
  tone = 'neutral',
  dot,
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium leading-[18px]',
        tones[tone],
        className
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const tone = (status && statusTone[status]) || 'neutral';
  return (
    <Badge tone={tone} dot className={className}>
      {titleCase(status || 'unknown')}
    </Badge>
  );
}

export function CountBadge({ count, tone = 'neutral' }: { count: number; tone?: Tone }) {
  return (
    <span
      className={cn(
        'ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none',
        tones[tone]
      )}
    >
      {count}
    </span>
  );
}
