import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  accentColor?: string;
}

/**
 * Stato vuoto sobrio e operativo:
 * Spiega con precisione lo stato corrente e offre il percorso immediato per procedere.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  accentColor = 'var(--primary-text)',
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-10 text-center rounded-2xl border border-border-subtle bg-surface-1/60 my-4">
      {icon && (
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-3.5 border border-border-subtle"
          style={{
            backgroundColor: `color-mix(in srgb, ${accentColor} 12%, transparent)`,
            color: accentColor,
          }}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      <h3 className="text-sm sm:text-base font-bold text-text-main tracking-tight mb-1">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-text-secondary max-w-sm mb-5 leading-normal">
        {description}
      </p>

      {actionLabel && onAction && (
        <Button onClick={onAction} variant="primary" size="sm">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
