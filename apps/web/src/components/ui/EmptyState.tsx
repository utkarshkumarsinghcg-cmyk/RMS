import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon = <Inbox className="w-10 h-10 text-slate-300" />,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-10 px-4',
        className
      )}
    >
      <div className="mb-3 p-3 bg-slate-50 rounded-full border border-slate-100 flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 max-w-sm mt-1 mb-4">{description}</p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
