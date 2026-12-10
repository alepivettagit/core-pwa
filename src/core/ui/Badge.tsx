import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  size?: 'sm' | 'md';
  dot?: boolean;
}

/**
 * Badge di stato compatto e ad alto contrasto.
 * Usato per stati, categorie, tag e filtri.
 */
export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
  size = 'md',
  dot = false,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center font-medium select-none border tracking-tight';

  const sizeStyles = {
    sm: 'text-[10px] px-1.5 py-0.5 rounded-md gap-1 leading-none',
    md: 'text-xs px-2 py-0.5 rounded-lg gap-1.5 leading-tight',
  };

  const variantStyles = {
    default:
      'bg-primary/15 text-primary-text border-primary/30',
    success:
      'bg-success/10 text-success border-success/20',
    warning:
      'bg-warning/10 text-warning border-warning/20',
    danger:
      'bg-danger/10 text-danger border-danger/20',
    info:
      'bg-info/10 text-info border-info/20',
    neutral:
      'bg-surface-2 text-text-secondary border-border-subtle',
  };

  const dotColors = {
    default: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    info: 'bg-info',
    neutral: 'bg-text-muted',
  };

  return (
    <span
      className={twMerge(
        clsx(baseStyles, sizeStyles[size], variantStyles[variant], className)
      )}
      {...props}
    >
      {dot && (
        <span
          className={clsx('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
};
