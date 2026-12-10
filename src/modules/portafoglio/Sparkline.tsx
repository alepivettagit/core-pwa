import React, { useMemo } from 'react';
import { Account, Transaction } from './types';
import { formatCents } from '../../core/lib/money';
import { subDays, format } from 'date-fns';

interface SparklineProps {
  accounts: Account[];
  transactions: Transaction[];
  daysCount?: number;
}

/**
 * Grafico Sparkline SVG nativo per visualizzare l'andamento del patrimonio consolidato negli ultimi 30 giorni.
 */
export const Sparkline: React.FC<SparklineProps> = ({
  accounts,
  transactions,
  daysCount = 30,
}) => {
  const { points, values } = useMemo(() => {
    const activeAccounts = accounts.filter((a) => !a.archived);
    const activeIds = new Set(activeAccounts.map((a) => a.id));
    let runningNetWorth = activeAccounts.reduce(
      (sum, acc) => sum + (acc.initialBalanceCents || 0),
      0
    );

    const today = new Date();
    const dayKeys: string[] = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      dayKeys.push(format(subDays(today, i), 'yyyy-MM-dd'));
    }
    const firstDayISO = dayKeys[0] ?? '';

    const dailyDelta = new Map<string, number>();
    for (const tx of transactions) {
      let delta = 0;
      const fromActive = activeIds.has(tx.accountId);
      const toActive = tx.type === 'transfer' && tx.transferToAccountId ? activeIds.has(tx.transferToAccountId) : false;

      if (tx.type === 'income' && fromActive) {
        delta = tx.amountCents;
      } else if (tx.type === 'expense' && fromActive) {
        delta = -tx.amountCents;
      } else if (tx.type === 'transfer') {
        if (fromActive) delta -= tx.amountCents;
        if (toActive) delta += tx.amountCents;
      }

      if (delta === 0) continue;
      if (tx.date < firstDayISO) {
        runningNetWorth += delta;
      } else {
        dailyDelta.set(tx.date, (dailyDelta.get(tx.date) || 0) + delta);
      }
    }

    const computedPoints: { dateISO: string; balanceCents: number }[] = [];
    for (const dateISO of dayKeys) {
      runningNetWorth += dailyDelta.get(dateISO) || 0;
      computedPoints.push({ dateISO, balanceCents: runningNetWorth });
    }

    return {
      points: computedPoints,
      values: computedPoints.map((p) => p.balanceCents),
    };
  }, [accounts, transactions, daysCount]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1; // Evita divisione per zero se costante

  const width = 300;
  const height = 60;
  const padding = 6;

  // Calcola le coordinate X, Y
  const coordinates = points.map((p, index) => {
    const x = padding + (index / (points.length - 1)) * (width - 2 * padding);
    const y = height - padding - ((p.balanceCents - min) / range) * (height - 2 * padding);
    return { x, y };
  });

  const pathD = coordinates.reduce((acc, curr, index) => {
    return index === 0 ? `M ${curr.x} ${curr.y}` : `${acc} L ${curr.x} ${curr.y}`;
  }, '');

  // Area chiusa per il gradiente di riempimento
  const areaD = `${pathD} L ${coordinates[coordinates.length - 1].x} ${height} L ${coordinates[0].x} ${height} Z`;

  const firstValue = values[0];
  const lastValue = values[values.length - 1];
  const isPositiveTrend = lastValue >= firstValue;

  return (
    <div className="flex flex-col gap-1 p-3 rounded-2xl bg-surface-1 border border-border-subtle">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-text-muted font-medium">Trend ultimi 30 giorni</span>
        <span
          className={`font-semibold tabular-nums text-[11px] ${
            isPositiveTrend ? 'text-success' : 'text-danger'
          }`}
        >
          {isPositiveTrend ? '▲' : '▼'} {formatCents(Math.abs(lastValue - firstValue))}
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-14 overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={isPositiveTrend ? '#6BC492' : '#E5737B'}
                stopOpacity="0.25"
              />
              <stop
                offset="100%"
                stopColor={isPositiveTrend ? '#6BC492' : '#E5737B'}
                stopOpacity="0.0"
              />
            </linearGradient>
          </defs>

          {/* Area riempita con gradiente */}
          <path d={areaD} fill="url(#sparklineGrad)" />

          {/* Linea principale */}
          <path
            d={pathD}
            fill="none"
            stroke={isPositiveTrend ? '#6BC492' : '#E5737B'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
};
