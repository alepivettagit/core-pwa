import React, { useState } from 'react';
import { CategoryBreakdownItem } from './balance';
import { formatCents } from '../../core/lib/money';

interface DonutChartProps {
  items: CategoryBreakdownItem[];
  totalCents?: number;
  totalExpenseCents?: number;
  type?: 'expense' | 'income';
}

/**
 * Grafico a ciambella (Donut Chart) in SVG nativo ad altissime prestazioni.
 * Caratteristiche richieste:
 * - Nessuna libreria esterna pesante (Chart.js / Recharts)
 * - Totale al centro dell'anello; se l'utente tocca/passa sopra uno spicchio,
 *   il testo centrale si aggiorna con il nome della categoria e il suo importo
 * - Legenda interattiva con percentuali e barre di avanzamento
 */
export const DonutChart: React.FC<DonutChartProps> = ({
  items,
  totalCents,
  totalExpenseCents,
  type = 'expense'
}) => {
  const [hoveredCategory, setHoveredCategory] = useState<CategoryBreakdownItem | null>(null);

  const displayTotalCents = totalCents !== undefined ? totalCents : (totalExpenseCents || 0);
  const isIncome = type === 'income';
  const defaultCenterLabel = isIncome ? 'Totale Entrate' : 'Totale Uscite';

  const size = 220;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Calcola i segmenti di circonferenza
  let accumulatedPercent = 0;
  const segments = items.map((item) => {
    const strokeDasharray = `${(item.percentage / 100) * circumference} ${circumference}`;
    const strokeDashoffset = -((accumulatedPercent / 100) * circumference);
    accumulatedPercent += item.percentage;

    return {
      ...item,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  if (items.length === 0 || displayTotalCents === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center">
        <div className="w-32 h-32 rounded-full border-4 border-dashed border-border-subtle flex items-center justify-center mb-3">
          <span className="text-xs text-text-muted">
            {isIncome ? 'Nessuna entrata' : 'Nessuna spesa'}
          </span>
        </div>
        <p className="text-xs text-text-muted">
          {isIncome
            ? 'Nessuna entrata registrata per questo mese.'
            : 'Nessuna uscita registrata per questo mese.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-5 justify-between p-2">
      {/* Grafico SVG Circolare */}
      <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Anello di sfondo neutro */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-surface-2"
          />

          {/* Spicchi colorati per ciascuna categoria */}
          {segments.map((seg) => (
            <circle
              key={seg.category}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={seg.color}
              strokeWidth={hoveredCategory?.category === seg.category ? strokeWidth + 4 : strokeWidth}
              strokeDasharray={seg.strokeDasharray}
              strokeDashoffset={seg.strokeDashoffset}
              fill="transparent"
              onClick={() =>
                setHoveredCategory((prev) => (prev?.category === seg.category ? null : seg))
              }
              onMouseEnter={() => setHoveredCategory(seg)}
              onMouseLeave={() => setHoveredCategory(null)}
              className="cursor-pointer transition-[stroke-width] duration-300 ease-out"
            />
          ))}
        </svg>

        {/* Testo centrale dinamico */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
          <span className="text-[11px] font-semibold text-text-muted truncate max-w-[140px]">
            {hoveredCategory ? hoveredCategory.category : defaultCenterLabel}
          </span>
          <span className="text-xl font-bold text-text-main tabular-nums tracking-tight mt-0.5">
            {hoveredCategory
              ? formatCents(hoveredCategory.totalCents)
              : formatCents(displayTotalCents)}
          </span>
          {hoveredCategory && (
            <span className="text-xs font-semibold text-primary-text tabular-nums mt-0.5">
              {hoveredCategory.percentage}%
            </span>
          )}
        </div>
      </div>

      {/* Legenda Categorie con Barre di Avanzamento */}
      <div className="flex-1 min-w-0 w-full space-y-2.5 max-h-56 overflow-y-auto pr-1">
        {items.map((item) => {
          const isSelected = hoveredCategory?.category === item.category;
          return (
            <div
              key={item.category}
              onClick={() =>
                setHoveredCategory((prev) => (prev?.category === item.category ? null : item))
              }
              onMouseEnter={() => setHoveredCategory(item)}
              onMouseLeave={() => setHoveredCategory(null)}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                isSelected ? 'bg-surface-2' : 'hover:bg-surface-2/60'
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs mb-1">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span
                    title={item.category}
                    className="font-medium text-text-main truncate leading-snug"
                  >
                    {item.category}
                  </span>
                </div>
                <span className="font-semibold tabular-nums text-text-main shrink-0">
                  {formatCents(item.totalCents)}
                </span>
              </div>

              {/* Barra di avanzamento orizzontale */}
              <div className="w-full h-1.5 bg-surface-3 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
