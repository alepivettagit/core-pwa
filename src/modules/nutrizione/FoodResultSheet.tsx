import React from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Flame,
  Info,
  Trash2,
} from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { FoodAnalysisResult, FoodConfidence } from './types';

interface FoodResultSheetProps {
  isOpen: boolean;
  onClose: () => void;
  result: FoodAnalysisResult | null;
  imageCount?: number;
  isSaved?: boolean;
  isSaving?: boolean;
  isDeleting?: boolean;
  onSave?: () => void;
  onDelete?: () => void;
}

function getScoreBadgeClasses(score: number): {
  ring: string;
  text: string;
  label: string;
} {
  if (score >= 7) {
    return {
      ring: 'bg-success/15 border-success/40',
      text: 'text-success',
      label: 'Ottima scelta',
    };
  }
  if (score >= 5) {
    return {
      ring: 'bg-warning/15 border-warning/40',
      text: 'text-warning',
      label: 'Discreto / Con moderazione',
    };
  }
  return {
    ring: 'bg-danger/15 border-danger/40',
    text: 'text-danger',
    label: 'Da limitare',
  };
}

const CONFIDENCE_LABELS: Record<FoodConfidence, string> = {
  high: 'Affidabilità alta',
  medium: 'Affidabilità media',
  low: 'Stima indicativa',
};

/**
 * Sheet di dettaglio con Kcal, voto salute 1-10, macro, pro/contro e salvataggio storico.
 */
export const FoodResultSheet: React.FC<FoodResultSheetProps> = ({
  isOpen,
  onClose,
  result,
  imageCount,
  isSaved = false,
  isSaving = false,
  isDeleting = false,
  onSave,
  onDelete,
}) => {
  if (!result) return null;

  const scoreStyle = getScoreBadgeClasses(result.healthScore);

  const macroItems: { label: string; value: number | null }[] = [
    { label: 'Proteine', value: result.macros.proteinG },
    { label: 'Carboidrati', value: result.macros.carbsG },
    { label: 'Grassi', value: result.macros.fatG },
    { label: 'Zuccheri', value: result.macros.sugarG },
    { label: 'Fibre', value: result.macros.fiberG },
  ];

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={result.name}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 my-1">
        {/* Intestazione Brand / Porzione / Confidenza */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
          {result.brand && (
            <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-border-subtle font-semibold text-text-main">
              {result.brand}
            </span>
          )}
          <span>{result.servingDescription}</span>
          <span className="text-text-muted">•</span>
          <span className="text-text-muted">{CONFIDENCE_LABELS[result.confidence]}</span>
          {imageCount !== undefined && imageCount > 0 && (
            <>
              <span className="text-text-muted">•</span>
              <span className="text-text-muted tabular-nums">
                {imageCount} {imageCount === 1 ? 'foto' : 'foto'}
              </span>
            </>
          )}
        </div>

        {/* Blocco principale: Voto 1-10 + Kcal */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`p-3.5 rounded-2xl border flex flex-col justify-between ${scoreStyle.ring}`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Voto Salute
            </span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className={`text-3xl font-extrabold tabular-nums ${scoreStyle.text}`}>
                {result.healthScore}
              </span>
              <span className="text-sm font-semibold text-text-muted">/ 10</span>
            </div>
            <span className={`text-[11px] font-semibold mt-1 ${scoreStyle.text}`}>
              {scoreStyle.label}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-2/80 border border-border-subtle flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-mod-palestra" aria-hidden="true" />
              Calorie stimate
            </span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold text-text-main tabular-nums">
                {result.kcal}
              </span>
              <span className="text-sm font-semibold text-text-muted">kcal</span>
            </div>
            <span className="text-[11px] text-text-muted mt-1 tabular-nums">
              {result.kcalPer100g !== undefined
                ? `${result.kcalPer100g} kcal / 100g`
                : 'Per porzione indicata'}
            </span>
          </div>
        </div>

        {/* Macronutrienti */}
        <div className="p-3.5 rounded-2xl bg-surface-2/50 border border-border-subtle space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
            Macronutrienti stimati (per porzione)
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-center">
            {macroItems.map((m) => (
              <div
                key={m.label}
                className="p-2 rounded-xl bg-surface-1 border border-border-subtle"
              >
                <p className="text-xs font-bold text-text-main tabular-nums">
                  {m.value !== null ? `${m.value}g` : '—'}
                </p>
                <p className="text-[10px] text-text-muted truncate mt-0.5">{m.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Verdetto */}
        <div className="p-3.5 rounded-2xl bg-surface-2/60 border border-border-subtle">
          <p className="text-xs text-text-main leading-relaxed">{result.verdict}</p>
        </div>

        {/* Pro & Contro */}
        {(result.pros.length > 0 || result.cons.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {result.pros.length > 0 && (
              <div className="p-3 rounded-xl bg-success/5 border border-success/20 space-y-1.5">
                <p className="text-[11px] font-bold text-success flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Punti di forza
                </p>
                <ul className="space-y-1 text-xs text-text-secondary">
                  {result.pros.map((pro, idx) => (
                    <li key={idx} className="leading-snug">
                      • {pro}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.cons.length > 0 && (
              <div className="p-3 rounded-xl bg-warning/5 border border-warning/20 space-y-1.5">
                <p className="text-[11px] font-bold text-warning flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Aspetti da considerare
                </p>
                <ul className="space-y-1 text-xs text-text-secondary">
                  {result.cons.map((con, idx) => (
                    <li key={idx} className="leading-snug">
                      • {con}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-[11px] text-text-muted flex items-start gap-1.5 leading-snug">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Stima generata da IA a scopo informativo: non sostituisce il parere di un medico o nutrizionista.
          </span>
        </p>

        {/* Azioni */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          {onDelete && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={isDeleting}
              onClick={onDelete}
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Elimina
            </Button>
          )}

          {onSave && !isSaved && (
            <Button
              type="button"
              variant="primary"
              loading={isSaving}
              onClick={onSave}
            >
              <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
              Salva nello storico
            </Button>
          )}

          <Button type="button" variant="secondary" onClick={onClose}>
            Chiudi
          </Button>
        </div>
      </div>
    </Sheet>
  );
};
