import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import { BodyMetricEntry, BodyMetricGoal, WeightRangeFilter } from './types';
import {
  computeRollingMovingAverage,
  formatWeightKg,
  parseISODateUTC,
  sortBodyEntriesAsc
} from './bodyMetricsEngine';

interface WeightTrendChartProps {
  entries: BodyMetricEntry[];
  goal?: BodyMetricGoal | null;
}

const RANGE_OPTIONS: { id: WeightRangeFilter; label: string }[] = [
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: 'ALL', label: 'Tutto' },
];

const DAY_MS = 86_400_000;

/**
 * Grafico SVG nativo per l'andamento del peso:
 * - Calcola la media mobile a 7 giorni su tutto lo storico prima di tagliare la finestra visibile
 * - Mostra linea peso reale, curva continua media mobile e eventuale soglia obiettivo
 * - Supporta tap/hover sui punti per leggere peso e media del giorno esatto
 */
export const WeightTrendChart: React.FC<WeightTrendChartProps> = ({ entries, goal }) => {
  const [range, setRange] = useState<WeightRangeFilter>('1M');
  const [activeId, setActiveId] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const allSorted = sortBodyEntriesAsc(entries);
    if (allSorted.length === 0) return [];

    // Media mobile calcolata sullo storico completo così i bordi sinistri non si troncano
    const allWithMa = computeRollingMovingAverage(allSorted, 7);
    if (range === 'ALL') return allWithMa;

    const latestMs = parseISODateUTC(allSorted[allSorted.length - 1].dateISO);
    const days = range === '1M' ? 30 : range === '3M' ? 90 : 180;
    const minMs = latestMs - days * DAY_MS;

    const filtered = allWithMa.filter((pt) => parseISODateUTC(pt.entry.dateISO) >= minMs);
    return filtered.length > 0 ? filtered : allWithMa;
  }, [entries, range]);

  const width = 640;
  const height = 228;
  const pad = { top: 20, right: 16, bottom: 30, left: 46 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const { minY, maxY, yTicks, points } = useMemo(() => {
    if (chartData.length === 0) {
      return { minY: 60, maxY: 80, yTicks: [60, 70, 80], points: [] };
    }

    const vals: number[] = [];
    chartData.forEach((p) => {
      vals.push(p.entry.weightKg, p.movingAvgKg);
    });
    if (goal?.targetWeightKg && Number.isFinite(goal.targetWeightKg)) {
      vals.push(goal.targetWeightKg);
    }

    let rawMin = Math.min(...vals);
    let rawMax = Math.max(...vals);
    if (rawMax - rawMin < 2) {
      const mid = (rawMin + rawMax) / 2;
      rawMin = mid - 1;
      rawMax = mid + 1;
    }

    const span = rawMax - rawMin;
    const minBound = Math.floor((rawMin - span * 0.12) * 2) / 2;
    const maxBound = Math.ceil((rawMax + span * 0.12) * 2) / 2;
    const finalSpan = Math.max(1, maxBound - minBound);

    const ticks = [0, 1, 2, 3].map((i) => minBound + (finalSpan * i) / 3);

    const firstMs = parseISODateUTC(chartData[0].entry.dateISO);
    const lastMs = parseISODateUTC(chartData[chartData.length - 1].entry.dateISO);
    const msSpan = lastMs - firstMs;

    const mapped = chartData.map((pt, idx) => {
      const ms = parseISODateUTC(pt.entry.dateISO);
      const xRatio =
        chartData.length === 1
          ? 0.5
          : msSpan > 0
          ? (ms - firstMs) / msSpan
          : idx / Math.max(1, chartData.length - 1);

      const x = pad.left + xRatio * innerW;
      const yWeight = pad.top + ((maxBound - pt.entry.weightKg) / finalSpan) * innerH;
      const yMa = pad.top + ((maxBound - pt.movingAvgKg) / finalSpan) * innerH;

      return {
        ...pt,
        x,
        yWeight,
        yMa,
      };
    });

    return {
      minY: minBound,
      maxY: maxBound,
      yTicks: ticks,
      points: mapped,
    };
  }, [chartData, goal?.targetWeightKg, innerH, innerW, pad.left, pad.top]);

  const activePoint =
    points.find((p) => p.entry.id === activeId) ||
    (points.length > 0 ? points[points.length - 1] : null);

  const weightPolyline = points.map((p) => `${p.x.toFixed(1)},${p.yWeight.toFixed(1)}`).join(' ');
  const maPolyline = points.map((p) => `${p.x.toFixed(1)},${p.yMa.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x.toFixed(1)},${(pad.top + innerH).toFixed(1)} ` +
        points.map((p) => `L ${p.x.toFixed(1)},${p.yMa.toFixed(1)}`).join(' ') +
        ` L ${points[points.length - 1].x.toFixed(1)},${(pad.top + innerH).toFixed(1)} Z`
      : '';

  const goalY =
    goal?.targetWeightKg && maxY > minY
      ? pad.top + ((maxY - goal.targetWeightKg) / (maxY - minY)) * innerH
      : null;

  const formatShortDate = (dateISO: string) => {
    try {
      return format(parseISO(dateISO), 'd MMM', { locale: it });
    } catch {
      return dateISO;
    }
  };

  return (
    <section className="bg-surface-1 border border-border-subtle rounded-2xl p-4 sm:p-5 shadow-subtle space-y-3">
      {/* Header grafico + Selettore intervallo */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-text-main tracking-tight">
            Andamento &amp; Media Mobile (7g)
          </h2>
          {activePoint && (
            <p className="text-xs text-text-secondary mt-0.5 tabular-nums">
              <span className="font-medium text-text-main">
                {formatShortDate(activePoint.entry.dateISO)}:
              </span>{' '}
              <strong className="text-text-main">{formatWeightKg(activePoint.entry.weightKg)} kg</strong>
              {' · '}Media 7g{' '}
              <strong className="text-mod-palestra">{formatWeightKg(activePoint.movingAvgKg)} kg</strong>
            </p>
          )}
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-surface-2 border border-border-subtle">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setRange(opt.id);
                setActiveId(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                range === opt.id
                  ? 'bg-surface-1 text-text-main shadow-subtle'
                  : 'text-text-muted hover:text-text-main'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grafico SVG reattivo */}
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Grafico andamento peso corporeo con media mobile a 7 giorni"
        >
          <defs>
            <linearGradient id="peso-ma-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--mod-palestra)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--mod-palestra)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Griglia orizzontale ed etichette kg */}
          {yTicks.map((tick, idx) => {
            const y = pad.top + ((maxY - tick) / Math.max(0.01, maxY - minY)) * innerH;
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="1"
                  className="text-border-subtle"
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-text-muted text-[10px] font-mono tabular-nums"
                >
                  {formatWeightKg(tick)}
                </text>
              </g>
            );
          })}

          {/* Linea target obiettivo (se impostato) */}
          {goalY !== null && goal?.targetWeightKg && (
            <g>
              <line
                x1={pad.left}
                y1={goalY}
                x2={width - pad.right}
                y2={goalY}
                stroke="var(--success)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                strokeOpacity="0.85"
              />
              <text
                x={width - pad.right}
                y={Math.max(12, goalY - 5)}
                textAnchor="end"
                fill="var(--success)"
                className="text-[10px] font-semibold tabular-nums"
              >
                Target {formatWeightKg(goal.targetWeightKg)} kg
              </text>
            </g>
          )}

          {/* Area sfumata sotto media mobile */}
          {areaPath && <path d={areaPath} fill="url(#peso-ma-fill)" />}

          {/* Linea grezza delle singole pesate */}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.35"
              className="text-text-secondary"
              points={weightPolyline}
            />
          )}

          {/* Curva media mobile 7 giorni */}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--mod-palestra)"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={maPolyline}
            />
          )}

          {/* Etichette asse X (prima e ultima data visibili) */}
          {points.length > 0 && (
            <>
              <text
                x={points[0].x}
                y={height - 8}
                textAnchor={points.length === 1 ? 'middle' : 'start'}
                className="fill-text-muted text-[10px] font-medium"
              >
                {formatShortDate(points[0].entry.dateISO)}
              </text>
              {points.length > 1 && (
                <text
                  x={points[points.length - 1].x}
                  y={height - 8}
                  textAnchor="end"
                  className="fill-text-muted text-[10px] font-medium"
                >
                  {formatShortDate(points[points.length - 1].entry.dateISO)}
                </text>
              )}
            </>
          )}

          {/* Punti interattivi */}
          {points.map((pt) => {
            const isSelected = activePoint?.entry.id === pt.entry.id;
            return (
              <g key={pt.entry.id}>
                <circle
                  cx={pt.x}
                  cy={pt.yWeight}
                  r={isSelected ? 4.5 : 3}
                  className={isSelected ? 'fill-text-main' : 'fill-text-secondary'}
                  opacity={isSelected ? 1 : 0.7}
                />
                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.yMa}
                    r={4.5}
                    fill="var(--mod-palestra)"
                    stroke="var(--surface-1)"
                    strokeWidth="2"
                  />
                )}
                {/* Target touch/hover ampio e trasparente */}
                <circle
                  cx={pt.x}
                  cy={pt.yWeight}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveId(pt.entry.id)}
                  onClick={() => setActiveId(pt.entry.id)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legenda compatta */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-text-muted pt-1 border-t border-border-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded-full bg-mod-palestra" aria-hidden="true" />
          Media mobile 7 giorni
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-text-secondary/70" aria-hidden="true" />
          Peso giornaliero
        </span>
        {goal?.targetWeightKg && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-success" aria-hidden="true" />
            Obiettivo
          </span>
        )}
      </div>
    </section>
  );
};
