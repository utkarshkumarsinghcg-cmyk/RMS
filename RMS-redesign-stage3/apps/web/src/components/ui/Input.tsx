import React, { useId } from 'react';
import { cn } from './Button';

export const fieldBase =
  'w-full rounded-lg border bg-white px-3 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-500/80 focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';
export const fieldBorder = 'border-slate-300 hover:border-slate-400 focus:border-brand-500';
export const fieldBorderError = 'border-red-600 focus:border-red-600 focus:ring-red-500/30';

export interface FieldShellProps {
  id: string;
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  children: React.ReactNode;
}

/** Label + helper/error wrapper shared by Input, Select and Textarea. */
export function FieldShell({ id, label, error, helperText, required, children }: FieldShellProps) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
          {required && (
            <span className="ml-0.5 text-red-700" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error && (
        <span id={`${id}-error`} role="alert" className="text-xs font-medium text-red-700">
          {error}
        </span>
      )}
      {!error && helperText && (
        <span id={`${id}-helper`} className="text-xs text-slate-600">
          {helperText}
        </span>
      )}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, leftIcon, rightIcon, id, required, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const describedBy = error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined;

    return (
      <FieldShell id={inputId} label={label} error={error} helperText={helperText} required={required}>
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="pointer-events-none absolute left-3 flex items-center text-slate-500">{leftIcon}</div>
          )}
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className={cn(
              fieldBase,
              'h-10',
              error ? fieldBorderError : fieldBorder,
              leftIcon ? 'pl-9' : '',
              rightIcon ? 'pr-9' : '',
              className
            )}
            {...props}
          />
          {rightIcon && (
            <div className="pointer-events-none absolute right-3 flex items-center text-slate-500">{rightIcon}</div>
          )}
        </div>
      </FieldShell>
    );
  }
);
Input.displayName = 'Input';
