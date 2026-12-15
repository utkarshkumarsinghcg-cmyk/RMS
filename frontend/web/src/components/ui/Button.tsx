import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'saffron' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-bottle text-paper border border-bottle hover:bg-cellar active:translate-y-px disabled:hover:bg-bottle',
  secondary:
    'bg-card text-ink border border-line-strong hover:border-ink hover:bg-bone active:translate-y-px',
  ghost:
    'bg-transparent text-ink border border-transparent hover:bg-bone active:translate-y-px',
  danger:
    'bg-oxblood text-paper border border-oxblood hover:bg-[#6a2226] active:translate-y-px',
  saffron:
    'bg-saffron text-[#20180a] border border-saffron hover:bg-[#b57815] active:translate-y-px',
  dark:
    'bg-ink text-paper border border-ink hover:bg-bottle active:translate-y-px',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-[14px] gap-2 rounded-lg',
  lg: 'h-12 px-6 text-[15px] gap-2.5 rounded-lg',
  icon: 'h-9 w-9 rounded-lg justify-center',
};

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string
) {
  return cn(
    'inline-flex select-none items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
    variants[variant],
    sizes[size],
    className
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={buttonStyles(variant, size, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});
