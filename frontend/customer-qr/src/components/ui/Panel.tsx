import React from 'react';
import { cn } from '@/lib/cn';

export function Panel({
  children,
  className,
  as: Tag = 'section',
}: {
  children: React.ReactNode;
  className?: string;
  as?: React.ElementType;
}) {
  return <Tag className={cn('sheet', className)}>{children}</Tag>;
}

export function PanelHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5',
        className
      )}
    >
      <div className="min-w-0">
        <h2 className="font-display text-[18px] leading-tight text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PanelBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('p-4 sm:p-5', className)}>{children}</div>;
}

export function PanelFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5', className)}>
      {children}
    </div>
  );
}

export function Kpi({
  label,
  value,
  sub,
  tone,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'default' | 'saffron' | 'oxblood' | 'sage';
  className?: string;
}) {
  const color =
    tone === 'saffron'
      ? 'text-[#8A5B13]'
      : tone === 'oxblood'
        ? 'text-oxblood'
        : tone === 'sage'
          ? 'text-[#3D5233]'
          : 'text-ink';
  return (
    <div className={cn('min-w-0', className)}>
      <div className="label">{label}</div>
      <div className={cn('mt-1 font-display text-[27px] leading-none tracking-[-0.03em] mono', color)}>{value}</div>
      {sub && <div className="mt-1.5 text-[12px] text-muted">{sub}</div>}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} />;
}

export function Notice({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
  children: React.ReactNode;
  className?: string;
}) {
  const map = {
    neutral: 'border-line bg-bone text-ink-soft',
    warning: 'border-[#EAD3A1] bg-amber-bg text-[#6B4710]',
    danger: 'border-[#E6C2BE] bg-red-bg text-[#6E2427]',
    success: 'border-[#CFDCC5] bg-sage-bg text-[#3D5233]',
  };
  return (
    <div className={cn('rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed', map[tone], className)}>
      {children}
    </div>
  );
}
