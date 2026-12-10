import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

/**
 * Placeholder animato per i caricamenti asincroni.
 * Evita salti di layout (Cumulative Layout Shift) e sostituisce gli spinner generici.
 */
export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      className={twMerge(
        clsx('animate-pulse rounded-lg bg-surface-2/80', className)
      )}
      {...props}
    />
  );
};
