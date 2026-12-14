import React from 'react';
import { cn } from './Button';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

export interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  className?: string;
  onRowClick?: (row: T) => void;
  /** Accessible name for the table. */
  caption?: string;
}

function cellContent<T>(row: T, col: Column<T>): React.ReactNode {
  return col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as React.ReactNode);
}

/**
 * Data table. At >= sm it is a normal table; on phones every row becomes a card
 * (header text becomes the label) instead of a sideways-scrolling grid.
 * Rows with `onRowClick` are focusable and activate with Enter / Space.
 */
export function Table<T extends { id?: string | number }>({
  columns,
  data,
  isLoading = false,
  emptyTitle = 'No data available',
  emptyDescription = 'There are no records to display at this time.',
  emptyAction,
  className,
  onRowClick,
  caption,
}: TableProps<T>) {
  const shell = 'w-full overflow-hidden rounded-xl bg-white shadow-card';

  if (isLoading) {
    return (
      <div className={cn(shell, 'p-4', className)} role="status" aria-label="Loading table">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-full" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className={cn(shell, 'p-8', className)}>
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      </div>
    );
  }

  const activate = (row: T) => onRowClick?.(row);
  const rowKey = (row: T, index: number) => (row.id !== undefined && row.id !== null ? String(row.id) : index);

  return (
    <div className={cn(shell, className)}>
      {/* Tablet / desktop */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm text-slate-800">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col" className={cn('px-4 py-3', col.className)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, index) => (
              <tr
                key={rowKey(row, index)}
                onClick={onRowClick ? () => activate(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          activate(row);
                        }
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
                className={cn(
                  'transition-colors hover:bg-slate-50',
                  onRowClick && 'cursor-pointer focus-visible:bg-brand-50'
                )}
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-4 py-3.5', col.className)}>
                    {cellContent(row, col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone: one card per row */}
      <ul className="divide-y divide-slate-100 sm:hidden">
        {data.map((row, index) => {
          const [primary, ...rest] = columns;
          const labelled = rest.filter((c) => typeof c.header === 'string' && c.header.trim() !== '');
          const actions = rest.filter((c) => !(typeof c.header === 'string' && c.header.trim() !== ''));
          return (
            <li
              key={rowKey(row, index)}
              onClick={onRowClick ? () => activate(row) : undefined}
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        activate(row);
                      }
                    }
                  : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              className={cn('flex flex-col gap-2 p-4', onRowClick && 'cursor-pointer active:bg-slate-50')}
            >
              <div className="font-medium text-slate-900">{cellContent(row, primary)}</div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {labelled.map((col) => (
                  <div key={col.key} className="min-w-0">
                    <dt className="text-xs text-slate-600">{col.header}</dt>
                    <dd className="truncate text-slate-900">{cellContent(row, col)}</dd>
                  </div>
                ))}
              </dl>
              {actions.length > 0 && (
                <div className="flex flex-wrap justify-end gap-2">
                  {actions.map((col) => (
                    <React.Fragment key={col.key}>{cellContent(row, col)}</React.Fragment>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
