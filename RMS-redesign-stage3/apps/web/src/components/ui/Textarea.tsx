import React, { useId } from 'react';
import { cn } from './Button';
import { FieldShell, fieldBase, fieldBorder, fieldBorderError } from './Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, id, required, rows = 3, ...props }, ref) => {
    const generatedId = useId();
    const areaId = id || generatedId;
    const describedBy = error ? `${areaId}-error` : helperText ? `${areaId}-helper` : undefined;
    return (
      <FieldShell id={areaId} label={label} error={error} helperText={helperText} required={required}>
        <textarea
          ref={ref}
          id={areaId}
          rows={rows}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(fieldBase, 'py-2', error ? fieldBorderError : fieldBorder, className)}
          {...props}
        />
      </FieldShell>
    );
  }
);
Textarea.displayName = 'Textarea';
