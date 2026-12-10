import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { TrendingUp, TrendingDown } from 'lucide-react';

export interface KpiCardProps {
  title: string;
  value: string | React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  iconColor?: string;
  trend?: string;
  trendType?: 'positive' | 'negative' | 'neutral';
  onClick?: () => void;
  className?: string;
}

/**
 * Card KPI operativa ad alta densità:
 * - Valore numerico in evidenza con numeri tabulari (.tabular-nums)
 * - Icona con badge discreto
 * - Feedback tattile se cliccabile
 */
export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconColor = 'var(--primary-text)',
  trend,
  trendType = 'neutral',
  onClick,
  className,
}) => {
  const isClickable = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={twMerge(
        clsx(
          'p-4 sm:p-5 rounded-2xl bg-surface-1 top-highlight shadow-card flex flex-col justify-between transition-colors select-none',
          isClickable &&
            'cursor-pointer hover:border-border-strong hover:bg-surface-2/40 pressable'
        ),
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-[10px] font-semibold text-text-muted uppercase tracking-widest">
          {title}
        </span>
        {icon && (
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-border-subtle"
            style={{
              backgroundColor: `color-mix(in srgb, ${iconColor} 14%, transparent)`,
              color: iconColor,
            }}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>

      <div className="my-1">
        <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-text-main tabular-nums">
          {value}
        </div>
      </div>

      {(subtitle || trend) && (
        <div className="flex items-center justify-between text-xs text-text-muted mt-1 gap-2">
          {subtitle && <span className="truncate">{subtitle}</span>}
          {trend && (
            <span
              className={clsx(
                'inline-flex items-center gap-1 font-semibold tabular-nums shrink-0',
                trendType === 'positive' && 'text-success',
                trendType === 'negative' && 'text-danger',
                trendType === 'neutral' && 'text-text-muted'
              )}
            >
              {trendType === 'positive' && <TrendingUp className="w-3 h-3" aria-hidden="true" />}
              {trendType === 'negative' && <TrendingDown className="w-3 h-3" aria-hidden="true" />}
              {trend}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
