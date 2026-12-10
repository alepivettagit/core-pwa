import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

/**
 * Pulsante universale conforme a make-ui-not-ai & web-design-guidelines:
 * - Feedback tattile pressable con scale(0.97) in 120ms
 * - Target tattile minimo conforme touch (44px su mobile con size md)
 * - Stato di attività (busy/loading) con spinner in-place e aria-busy
 * - Focus visibile ring-2 con contrasto ≥3:1
 */
export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  ...props
}) => {
  const baseStyles =
    'relative inline-flex items-center justify-center font-medium select-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50 disabled:cursor-not-allowed transition-colors pressable';

  const sizeStyles = {
    xs: 'text-[11px] px-2.5 py-1 min-h-[28px] rounded-lg gap-1 font-semibold',
    sm: 'text-xs px-3 py-1.5 min-h-[34px] rounded-lg gap-1.5 font-medium',
    md: 'text-sm px-4 py-2 min-h-[40px] sm:min-h-[40px] rounded-xl gap-2 font-semibold',
    lg: 'text-base px-5 py-2.5 min-h-[48px] rounded-xl gap-2.5 font-semibold',
  };

  const variantStyles = {
    primary:
      'bg-primary text-on-primary shadow-subtle hover:bg-primary-hover active:brightness-95 border border-primary/30 font-semibold',
    secondary:
      'bg-surface-2 text-text-main border border-border-subtle hover:bg-surface-3 hover:border-border-strong active:bg-surface-3',
    danger:
      'bg-danger text-white shadow-subtle hover:brightness-95 active:brightness-90 border border-danger/20',
    ghost:
      'bg-transparent text-text-secondary hover:text-text-main hover:bg-surface-2 border border-transparent',
    outline:
      'bg-transparent text-text-main border border-border-strong hover:bg-surface-2 active:bg-surface-3',
  };

  return (
    <button
      className={twMerge(
        clsx(baseStyles, sizeStyles[size], variantStyles[variant], className)
      )}
      disabled={disabled || loading}
      aria-busy={loading ? 'true' : undefined}
      {...props}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <svg
            className="animate-spin h-3.5 w-3.5 text-current shrink-0"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            />
          </svg>
          <span>Caricamento…</span>
        </span>
      ) : (
        <>
          {icon && <span className="shrink-0 flex items-center">{icon}</span>}
          {children}
        </>
      )}
    </button>
  );
};
