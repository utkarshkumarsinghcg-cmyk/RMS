import React from 'react';
import { cn } from './Button';
import { EmptyState } from './EmptyState';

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
  className?: string;
  onRowClick?: (row: T) => void;
}

export function Table<T extends { id?: string | number }>({
  columns,
  data,
  isLoading = false,
  emptyTitle = 'No data available',
  emptyDescription = 'There are no records to display at this time.',
  className,
  onRowClick,
}: TableProps<T>) {
  if (isLoading) {
    return (
      <div className="w-full bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm p-4">
        <div className="animate-pulse flex flex-col gap-3">
          <div className="h-8 bg-slate-100 rounded w-full" />
          <div className="h-10 bg-slate-50 rounded w-full" />
          <div className="h-10 bg-slate-50 rounded w-full" />
          <div className="h-10 bg-slate-50 rounded w-full" />
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="w-full bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm p-8">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className={cn('w-full overflow-x-auto bg-white rounded-lg border border-slate-200 shadow-sm', className)}>
      <table className="w-full text-left text-sm text-slate-700">
        <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn('px-4 py-3', col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.map((row, index) => {
            const rowKey = row.id ? String(row.id) : index;
            return (
              <tr
                key={rowKey}
                onClick={() => onRowClick && onRowClick(row)}
                className={cn(
                  'transition-colors hover:bg-slate-50',
                  onRowClick ? 'cursor-pointer' : ''
                )}
              >
                {columns.map((col) => {
                  const content = col.render
                    ? col.render(row)
                    : (row as Record<string, unknown>)[col.key] as React.ReactNode;
                  return (
                    <td key={col.key} className={cn('px-4 py-3.5', col.className)}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
