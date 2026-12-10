import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { ArrowLeft, Flame, Trash2, Utensils } from 'lucide-react';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { EmptyState } from '../../core/ui/EmptyState';
import { Skeleton } from '../../core/ui/Skeleton';
import { useToast } from '../../core/ui/Toast';
import { FoodScannerCard } from './FoodScannerCard';
import { FoodResultSheet } from './FoodResultSheet';
import { deleteFoodScan, saveFoodScan } from './nutrizioneService';
import { FoodAnalysisResult, FoodScanEntry } from './types';

function getScorePillClass(score: number): string {
  if (score >= 7) return 'bg-success/15 text-success border-success/30';
  if (score >= 5) return 'bg-warning/15 text-warning border-warning/30';
  return 'bg-danger/15 text-danger border-danger/30';
}

/**
 * Vista Scanner Cibo IA (/benessere/nutrizione).
 * Permette di caricare 1-3 foto dello stesso alimento, ottenere kcal + voto 1-10
 * e consultare lo storico delle analisi salvate.
 */
export const NutrizioneView: React.FC = () => {
  const navigate = useNavigate();
  const { user, aiFeatures } = useAuth();
  const { foodScans, foodScansLoaded } = useAppData();
  const { showToast } = useToast();

  const [pendingResult, setPendingResult] = useState<{
    result: FoodAnalysisResult;
    imageCount: number;
  } | null>(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<FoodScanEntry | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [scannerResetKey, setScannerResetKey] = useState(0);

  const isLoading = !foodScansLoaded && foodScans.length === 0;

  const closePendingResult = () => {
    setPendingResult(null);
    setScannerResetKey((prev) => prev + 1);
  };

  const handleAnalyzed = (result: FoodAnalysisResult, imageCount: number) => {
    setSelectedHistoryItem(null);
    setPendingResult({ result, imageCount });
  };

  const handleSavePending = async () => {
    if (!user || !pendingResult || isSaving) return;
    setIsSaving(true);
    try {
      await saveFoodScan(user.uid, pendingResult.result, pendingResult.imageCount);
      showToast({ message: 'Analisi salvata nello storico.', type: 'success' });
      closePendingResult();
    } catch {
      showToast({ message: 'Impossibile salvare la scansione.', type: 'danger' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = async (scanId: string) => {
    if (!user || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteFoodScan(user.uid, scanId);
      if (selectedHistoryItem?.id === scanId) {
        setSelectedHistoryItem(null);
      }
      showToast({ message: 'Scansione eliminata.', type: 'info' });
    } catch {
      showToast({ message: 'Errore durante la rimozione.', type: 'danger' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 sm:py-6 space-y-5">
      {/* Header navigazione */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/benessere"
            aria-label="Torna a Benessere"
            className="w-9 h-9 rounded-xl bg-surface-1 border border-border-subtle hover:bg-surface-2 flex items-center justify-center text-text-secondary hover:text-text-main transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-text-main truncate">
              Scanner Cibo IA
            </h1>
            <p className="text-xs text-text-secondary truncate">
              Kcal e valutazione salute 1–10 con Gemini 3.5 Flash-Lite
            </p>
          </div>
        </div>
      </div>

      {!aiFeatures.foodScanner ? (
        <EmptyState
          icon={<Utensils className="w-6 h-6" aria-hidden="true" />}
          title="Scanner Cibo IA disattivato"
          description="Puoi riattivare questa funzionalità IA in qualsiasi momento dalle Impostazioni."
          actionLabel="Apri Impostazioni"
          onAction={() => navigate('/impostazioni')}
        />
      ) : (
        <>
      {/* Card Scanner multi-foto */}
      <FoodScannerCard onAnalyzed={handleAnalyzed} resetTrigger={scannerResetKey} />

      {/* Storico Scansioni */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-text-main">Scansioni recenti</h2>
          {foodScans.length > 0 && (
            <span className="text-xs text-text-muted tabular-nums">
              {foodScans.length} {foodScans.length === 1 ? 'alimento' : 'alimenti'}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-16 w-full rounded-2xl" />
          </div>
        ) : foodScans.length === 0 ? (
          <EmptyState
            icon={<Utensils className="w-6 h-6" aria-hidden="true" />}
            title="Nessuna analisi salvata"
            description="Scatta da 1 a 3 foto di un prodotto o piatto qui sopra per scoprire kcal e punteggio salute."
          />
        ) : (
          <div className="space-y-2">
            {foodScans.map((entry) => (
              <article
                key={entry.id}
                onClick={() => {
                  setPendingResult(null);
                  setSelectedHistoryItem(entry);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setPendingResult(null);
                    setSelectedHistoryItem(entry);
                  }
                }}
                className="group p-3.5 bg-surface-1 rounded-2xl border border-border-subtle hover:border-mod-palestra/40 shadow-subtle transition-colors cursor-pointer flex items-center justify-between gap-3 pressable"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-text-main truncate">
                      {entry.name}
                    </h3>
                    {entry.brand && (
                      <span className="text-[11px] text-text-muted truncate hidden sm:inline">
                        • {entry.brand}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-text-secondary mt-0.5">
                    <span className="inline-flex items-center gap-1 tabular-nums font-semibold text-text-main">
                      <Flame className="w-3.5 h-3.5 text-mod-palestra" aria-hidden="true" />
                      {entry.kcal} kcal
                    </span>
                    <span className="text-text-muted">•</span>
                    <span className="truncate">{entry.servingDescription}</span>
                    <span className="text-text-muted hidden sm:inline">•</span>
                    <span className="text-text-muted hidden sm:inline">
                      {format(new Date(entry.createdAt), 'd MMM HH:mm', { locale: it })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-extrabold px-2.5 py-1 rounded-xl border tabular-nums ${getScorePillClass(
                      entry.healthScore
                    )}`}
                  >
                    {entry.healthScore}/10
                  </span>

                  <button
                    type="button"
                    aria-label={`Elimina ${entry.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteEntry(entry.id);
                    }}
                    className="w-8 h-8 rounded-xl text-text-muted hover:text-danger hover:bg-danger/10 flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Sheet risultato appena analizzato */}
      <FoodResultSheet
        isOpen={pendingResult !== null}
        onClose={closePendingResult}
        result={pendingResult?.result ?? null}
        imageCount={pendingResult?.imageCount}
        isSaved={false}
        isSaving={isSaving}
        onSave={handleSavePending}
      />

      {/* Sheet dettaglio da storico */}
      <FoodResultSheet
        isOpen={selectedHistoryItem !== null}
        onClose={() => setSelectedHistoryItem(null)}
        result={selectedHistoryItem}
        imageCount={selectedHistoryItem?.imageCount}
        isSaved={true}
        isDeleting={isDeleting}
        onDelete={
          selectedHistoryItem
            ? () => void handleDeleteEntry(selectedHistoryItem.id)
            : undefined
        }
      />
        </>
      )}
    </div>
  );
};
