import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from './Button';
import { FieldShell, fieldBase, fieldBorder, fieldBorderError } from './Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

/** Native <select> (best on touch devices) with the shared field styling. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, helperText, id, required, children, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id || generatedId;
    const describedBy = error ? `${selectId}-error` : helperText ? `${selectId}-helper` : undefined;
    return (
      <FieldShell id={selectId} label={label} error={error} helperText={helperText} required={required}>
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className={cn(fieldBase, 'h-10 appearance-none pr-9', error ? fieldBorderError : fieldBorder, className)}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
        </div>
      </FieldShell>
    );
  }
);
Select.displayName = 'Select';
