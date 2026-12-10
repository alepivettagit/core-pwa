import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { Skeleton } from '../../core/ui/Skeleton';
import { EmptyState } from '../../core/ui/EmptyState';
import { formatWeightKg } from '../peso/bodyMetricsEngine';
import { Dumbbell, Scale, ChevronRight, Utensils, HeartPulse } from 'lucide-react';

/**
 * Hub Benessere:
 * Raccoglie Palestra (/benessere/palestra), Peso & Progressi (/benessere/peso)
 * e Scanner Cibo IA (/benessere/nutrizione).
 */
export const BenessereView: React.FC = () => {
  const navigate = useNavigate();
  const { aiFeatures, benessereFeatures } = useAuth();
  const { workouts, workoutsLoaded, bodyEntries, bodyEntriesLoaded, foodScans, foodScansLoaded } = useAppData();

  const showWorkouts = benessereFeatures.workouts;
  const showWeight = benessereFeatures.weight;
  const showFoodScanner = aiFeatures.foodScanner;
  const visibleCount = [showWorkouts, showWeight, showFoodScanner].filter(Boolean).length;

  const gridColsClass =
    visibleCount === 1
      ? 'grid-cols-1 max-w-xl'
      : visibleCount === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const handleOpenPalestra = () => {
    navigate('/benessere/palestra');
  };

  const handleOpenPeso = () => {
    navigate('/benessere/peso');
  };

  const handleOpenNutrizione = () => {
    navigate('/benessere/nutrizione');
  };

  const foodScansLabel =
    foodScans.length === 0
      ? 'Scanner IA'
      : foodScans.length === 1
      ? '1 analisi salvata'
      : `${foodScans.length} analisi salvate`;

  const countLabel =
    workouts.length === 0
      ? 'Nessuna scheda'
      : workouts.length === 1
      ? '1 scheda attiva'
      : `${workouts.length} schede attive`;

  const latestWeightLabel = useMemo(() => {
    if (bodyEntries.length === 0) return 'Nessun dato';
    const latest = bodyEntries[0];
    return `${formatWeightKg(latest.weightKg)} kg`;
  }, [bodyEntries]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 sm:py-6">
      {visibleCount === 0 ? (
        <EmptyState
          icon={<HeartPulse className="w-6 h-6" aria-hidden="true" />}
          title="Nessuna sezione Benessere attiva"
          description="Attiva almeno una zona (Palestra, Peso o Scanner Cibo IA) dalle Impostazioni."
          actionLabel="Apri Impostazioni"
          onAction={() => navigate('/impostazioni')}
          accentColor="var(--mod-palestra)"
        />
      ) : (
      <div className={`grid gap-4 ${gridColsClass}`}>
        {/* Card 1: Palestra */}
        {showWorkouts && (
        <article
          onClick={handleOpenPalestra}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleOpenPalestra()}
          className="group p-5 bg-surface-1 rounded-2xl border border-border-subtle hover:border-mod-palestra/40 shadow-subtle hover:shadow-card transition-colors cursor-pointer flex flex-col justify-between select-none pressable min-h-[176px]"
        >
          <div>
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="w-10 h-10 rounded-xl bg-mod-palestra/10 text-mod-palestra border border-mod-palestra/20 flex items-center justify-center shrink-0">
                <Dumbbell className="w-5 h-5" aria-hidden="true" />
              </div>
              {!workoutsLoaded && workouts.length === 0 ? (
                <Skeleton className="h-5 w-24 rounded-full" />
              ) : (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-2 text-text-secondary border border-border-subtle tabular-nums">
                  {countLabel}
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-text-main group-hover:text-mod-palestra transition-colors">
              Palestra
            </h2>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">
              Schede di allenamento, esercizi, serie, ripetizioni e carichi personali condivisibili.
            </p>
          </div>

          <div className="pt-3.5 mt-4 border-t border-border-subtle flex items-center justify-between text-xs font-semibold text-mod-palestra">
            <span>Apri schede</span>
            <ChevronRight
              className="w-4 h-4 text-text-muted/60 group-hover:text-mod-palestra group-hover:translate-x-0.5 transition-colors"
              aria-hidden="true"
            />
          </div>
        </article>
        )}

        {/* Card 2: Peso Corporeo & Progressi */}
        {showWeight && (
        <article
          onClick={handleOpenPeso}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleOpenPeso()}
          className="group p-5 bg-surface-1 rounded-2xl border border-border-subtle hover:border-mod-palestra/40 shadow-subtle hover:shadow-card transition-colors cursor-pointer flex flex-col justify-between select-none pressable min-h-[176px]"
        >
          <div>
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="w-10 h-10 rounded-xl bg-mod-palestra/10 text-mod-palestra border border-mod-palestra/20 flex items-center justify-center shrink-0">
                <Scale className="w-5 h-5" aria-hidden="true" />
              </div>
              {!bodyEntriesLoaded && bodyEntries.length === 0 ? (
                <Skeleton className="h-5 w-20 rounded-full" />
              ) : (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-2 text-text-secondary border border-border-subtle tabular-nums">
                  {latestWeightLabel}
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-text-main group-hover:text-mod-palestra transition-colors">
              Peso &amp; Progressi
            </h2>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">
              Peso corporeo, media mobile a 7 giorni, misure fisiche e andamento verso il tuo target.
            </p>
          </div>

          <div className="pt-3.5 mt-4 border-t border-border-subtle flex items-center justify-between text-xs font-semibold text-mod-palestra">
            <span>Apri andamento</span>
            <ChevronRight
              className="w-4 h-4 text-text-muted/60 group-hover:text-mod-palestra group-hover:translate-x-0.5 transition-colors"
              aria-hidden="true"
            />
          </div>
        </article>
        )}

        {/* Card 3: Scanner Cibo IA & Nutrizione */}
        {showFoodScanner && (
        <article
          onClick={handleOpenNutrizione}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleOpenNutrizione()}
          className="group p-5 bg-surface-1 rounded-2xl border border-border-subtle hover:border-mod-palestra/40 shadow-subtle hover:shadow-card transition-colors cursor-pointer flex flex-col justify-between select-none pressable min-h-[176px]"
        >
          <div>
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="w-10 h-10 rounded-xl bg-mod-palestra/10 text-mod-palestra border border-mod-palestra/20 flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" aria-hidden="true" />
              </div>
              {!foodScansLoaded && foodScans.length === 0 ? (
                <Skeleton className="h-5 w-24 rounded-full" />
              ) : (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-2 text-text-secondary border border-border-subtle tabular-nums">
                  {foodScansLabel}
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-text-main group-hover:text-mod-palestra transition-colors">
              Scanner Cibo IA
            </h2>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">
              Scatta fino a 3 foto di un cibo o etichetta per stimare kcal, macro e punteggio salute da 1 a 10.
            </p>
          </div>

          <div className="pt-3.5 mt-4 border-t border-border-subtle flex items-center justify-between text-xs font-semibold text-mod-palestra">
            <span>Analizza cibo</span>
            <ChevronRight
              className="w-4 h-4 text-text-muted/60 group-hover:text-mod-palestra group-hover:translate-x-0.5 transition-colors"
              aria-hidden="true"
            />
          </div>
        </article>
        )}
      </div>
      )}
    </div>
  );
};
