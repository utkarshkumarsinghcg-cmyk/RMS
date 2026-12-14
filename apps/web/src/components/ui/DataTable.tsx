import React from 'react';
import { cn } from '@/lib/cn';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render: (row: T) => React.ReactNode;
  className?: string;
  headerClassName?: string;
  align?: 'left' | 'right' | 'center';
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  loading,
  empty,
  className,
  dense,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  empty?: React.ReactNode;
  className?: string;
  dense?: boolean;
}) {
  const alignClass = (align?: 'left' | 'right' | 'center') =>
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';

  return (
    <div className={cn('scroll-thin overflow-x-auto', className)}>
      <table className="w-full min-w-[640px] border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-line">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'whitespace-nowrap px-3 py-2.5 text-[11.5px] font-medium text-muted',
                  alignClass(col.align),
                  col.headerClassName
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`sk-${i}`} className="border-b border-line/70">
                {columns.map((col) => (
                  <td key={col.key} className="px-3 py-3">
                    <div className="h-3.5 w-3/4 animate-pulse rounded bg-bone" />
                  </td>
                ))}
              </tr>
            ))}
          {!loading &&
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'border-b border-line/70 transition-colors last:border-0',
                  onRowClick && 'cursor-pointer hover:bg-bone/50'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      dense ? 'px-3 py-2.5' : 'px-3 py-3.5',
                      alignClass(col.align),
                      'align-middle text-ink-soft',
                      col.className
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {!loading && rows.length === 0 && (
        <div className="px-4 py-8">{empty || <EmptyState compact title="Nothing here yet" description="Records will appear as the day gets going." />}</div>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  compact,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-8' : 'px-6 py-16')}>
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-bone text-muted">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="mt-3 font-display text-[18px] text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={cn('rounded-xl border border-[#E6C2BE] bg-red-bg/50 px-4 py-5 text-center', className)}>
      <p className="text-[13px] font-medium text-[#6E2427]">Could not load this view</p>
      <p className="mt-1 text-[12.5px] text-[#6E2427]/80">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-bone', className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-block h-5 w-5 animate-spin rounded-full border-2 border-line-strong border-t-ink', className)}
      aria-label="Loading"
    />
  );
}
