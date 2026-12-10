import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { Button } from '../../core/ui/Button';
import { EmptyState } from '../../core/ui/EmptyState';
import { Skeleton } from '../../core/ui/Skeleton';
import { BodyMeasurements, BodyMetricEntry } from './types';
import {
  computeWeightSummary,
  formatDeltaKg,
  formatWeightKg,
  sortBodyEntriesDesc
} from './bodyMetricsEngine';
import { deleteBodyEntry, saveBodyEntry, saveBodyGoal } from './pesoService';
import { WeightTrendChart } from './WeightTrendChart';
import { AddBodyMetricSheet } from './AddBodyMetricSheet';
import {
  ArrowLeft,
  Scale,
  Plus,
  Target,
  Pencil,
  Trash2,
  Check,
  X
} from 'lucide-react';

function formatShortRefDate(dateISO: string): string {
  try {
    return format(parseISO(dateISO), 'd MMM', { locale: it });
  } catch {
    return dateISO;
  }
}

function formatEntryDate(dateISO: string): string {
  try {
    return format(parseISO(dateISO), 'EEE d MMM yyyy', { locale: it });
  } catch {
    return dateISO;
  }
}

function getDeltaToneClass(delta: number): string {
  if (delta < 0) return 'text-success';
  if (delta > 0) return 'text-mod-palestra';
  return 'text-text-secondary';
}

/**
 * Vista Peso Corporeo & Progressi Fisici (/benessere/peso).
 */
export const PesoView: React.FC = () => {
  const navigate = useNavigate();
  const { user, benessereFeatures } = useAuth();
  const { bodyEntries, bodyEntriesLoaded, bodyGoal } = useAppData();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BodyMetricEntry | null>(null);
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [goalError, setGoalError] = useState('');
  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sortedDesc = useMemo(() => sortBodyEntriesDesc(bodyEntries), [bodyEntries]);
  const summary = useMemo(
    () => computeWeightSummary(bodyEntries, bodyGoal),
    [bodyEntries, bodyGoal]
  );

  const isLoading = !bodyEntriesLoaded && bodyEntries.length === 0;

  const handleOpenGoalEditor = () => {
    setGoalInput(bodyGoal?.targetWeightKg ? String(bodyGoal.targetWeightKg) : '');
    setGoalError('');
    setIsEditingGoal((prev) => !prev);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const normalized = goalInput.replace(',', '.').trim();
    const parsed = normalized ? parseFloat(normalized) : null;

    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 20 || parsed > 350)) {
      setGoalError('Inserisci un peso obiettivo tra 20 e 350 kg.');
      return;
    }

    setGoalError('');
    setIsSavingGoal(true);
    try {
      await saveBodyGoal(user.uid, parsed);
      setIsEditingGoal(false);
    } catch {
      setGoalError('Impossibile salvare l\'obiettivo. Riprova.');
    } finally {
      setIsSavingGoal(false);
    }
  };

  const handleSaveEntry = async (
    payload: {
      dateISO: string;
      weightKg: number;
      measurements?: BodyMeasurements;
      note?: string;
    },
    previousEntryId?: string
  ) => {
    if (!user) return;
    await saveBodyEntry(user.uid, payload, previousEntryId);
  };

  const handleDelete = async (entryId: string) => {
    if (!user || deletingId) return;
    setDeletingId(entryId);
    try {
      await deleteBodyEntry(user.uid, entryId);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('Errore eliminazione rilevazione peso:', err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 sm:py-6 space-y-5">
      {/* Ritorno all'hub Benessere */}
      <div>
        <Link
          to="/benessere"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-mod-palestra transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Torna a Benessere</span>
        </Link>
      </div>

      {/* Testata & Azioni Rapide */}
      {!benessereFeatures.weight ? (
        <EmptyState
          icon={<Scale className="w-6 h-6" aria-hidden="true" />}
          title="Zona Peso disattivata"
          description="Puoi riattivare la zona Peso & Progressi in qualsiasi momento dalle Impostazioni."
          actionLabel="Apri Impostazioni"
          onAction={() => navigate('/impostazioni')}
          accentColor="var(--mod-palestra)"
        />
      ) : (
        <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-text-main tracking-tight">
            Peso Corporeo &amp; Progressi
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Registra il peso in un attimo e segui la media mobile reale.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleOpenGoalEditor}
            icon={<Target className="w-3.5 h-3.5 text-mod-palestra" aria-hidden="true" />}
          >
            {bodyGoal?.targetWeightKg
              ? `Target ${formatWeightKg(bodyGoal.targetWeightKg)} kg`
              : 'Imposta target'}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingEntry(null);
              setIsAddOpen(true);
            }}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Registra peso
          </Button>
        </div>
      </div>

      {/* Editor inline Obiettivo Peso */}
      {isEditingGoal && (
        <form
          onSubmit={handleSaveGoal}
          className="p-3.5 rounded-2xl bg-surface-1 border border-mod-palestra/30 shadow-subtle flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <Target className="w-4 h-4 text-mod-palestra shrink-0" aria-hidden="true" />
            <span>Peso obiettivo in kg (lascia vuoto per rimuovere):</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              min="20"
              max="350"
              inputMode="decimal"
              autoFocus
              placeholder="es. 74.0"
              value={goalInput}
              onChange={(e) => {
                setGoalInput(e.target.value);
                if (goalError) setGoalError('');
              }}
              className="w-24 bg-surface-2 border border-border-strong rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
            />
            <Button type="submit" variant="primary" size="sm" loading={isSavingGoal}>
              Salva
            </Button>
            <button
              type="button"
              onClick={() => setIsEditingGoal(false)}
              aria-label="Chiudi modifica obiettivo"
              className="p-1.5 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-2 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {goalError && (
            <p role="alert" className="w-full text-xs text-danger font-medium">
              {goalError}
            </p>
          )}
        </form>
      )}

      {/* KPI Principali */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : bodyEntries.length === 0 ? (
        <EmptyState
          icon={<Scale className="w-6 h-6" aria-hidden="true" />}
          title="Nessuna pesata registrata"
          description="Inserisci la tua prima rilevazione: bastano due secondi per vedere la curva del peso, la media mobile a 7 giorni e i progressi nel tempo."
          actionLabel="Registra primo peso"
          onAction={() => {
            setEditingEntry(null);
            setIsAddOpen(true);
          }}
          accentColor="var(--mod-palestra)"
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* KPI 1: Ultimo peso */}
            <div className="p-4 rounded-2xl bg-surface-1 border border-border-subtle shadow-subtle">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Ultimo peso
              </p>
              <p className="text-xl sm:text-2xl font-bold text-text-main mt-1 tabular-nums">
                {summary.latest ? `${formatWeightKg(summary.latest.weightKg)} kg` : '—'}
              </p>
              <p className="text-[11px] text-text-secondary mt-1 tabular-nums">
                {summary.latestMovingAvgKg !== null
                  ? `Media 7g: ${formatWeightKg(summary.latestMovingAvgKg)} kg`
                  : '—'}
              </p>
            </div>

            {/* KPI 2: Confronto 7 giorni */}
            <div className="p-4 rounded-2xl bg-surface-1 border border-border-subtle shadow-subtle">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Vs 7 giorni fa
              </p>
              <p
                className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${
                  summary.delta7d ? getDeltaToneClass(summary.delta7d.deltaKg) : 'text-text-muted'
                }`}
              >
                {summary.delta7d ? formatDeltaKg(summary.delta7d.deltaKg) : '—'}
              </p>
              <p className="text-[11px] text-text-secondary mt-1">
                {summary.delta7d
                  ? `da ${formatWeightKg(summary.delta7d.referenceWeightKg)} kg (${formatShortRefDate(
                      summary.delta7d.referenceDateISO
                    )})`
                  : 'Servono almeno 4gg'}
              </p>
            </div>

            {/* KPI 3: Confronto 30 giorni */}
            <div className="p-4 rounded-2xl bg-surface-1 border border-border-subtle shadow-subtle">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Vs 30 giorni fa
              </p>
              <p
                className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${
                  summary.delta30d ? getDeltaToneClass(summary.delta30d.deltaKg) : 'text-text-muted'
                }`}
              >
                {summary.delta30d ? formatDeltaKg(summary.delta30d.deltaKg) : '—'}
              </p>
              <p className="text-[11px] text-text-secondary mt-1">
                {summary.delta30d
                  ? `da ${formatWeightKg(summary.delta30d.referenceWeightKg)} kg (${formatShortRefDate(
                      summary.delta30d.referenceDateISO
                    )})`
                  : 'Disponibile dopo ~23gg'}
              </p>
            </div>

            {/* KPI 4: Obiettivo */}
            <div
              onClick={handleOpenGoalEditor}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleOpenGoalEditor()}
              className="p-4 rounded-2xl bg-surface-1 border border-border-subtle hover:border-mod-palestra/40 shadow-subtle transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Obiettivo
              </p>
              <p className="text-xl sm:text-2xl font-bold text-text-main mt-1 tabular-nums">
                {bodyGoal?.targetWeightKg
                  ? `${formatWeightKg(bodyGoal.targetWeightKg)} kg`
                  : 'Non impostato'}
              </p>
              <p className="text-[11px] text-text-secondary mt-1 tabular-nums">
                {summary.toGoalKg === null ? (
                  'Tocca per impostare'
                ) : summary.toGoalKg === 0 ? (
                  <span className="inline-flex items-center gap-1 text-success font-semibold">
                    <Check className="w-3 h-3" /> Raggiunto!
                  </span>
                ) : (
                  `Distanza: ${formatWeightKg(Math.abs(summary.toGoalKg))} kg`
                )}
              </p>
            </div>
          </div>

          {/* Grafico Andamento con Media Mobile */}
          <WeightTrendChart entries={bodyEntries} goal={bodyGoal} />

          {/* Storico Rilevazioni */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted px-1">
              Storico Rilevazioni ({sortedDesc.length})
            </h2>

            <div className="space-y-2">
              {sortedDesc.map((entry) => {
                const m = entry.measurements;
                const chips: string[] = [];
                if (m?.waistCm) chips.push(`Vita ${m.waistCm} cm`);
                if (m?.chestCm) chips.push(`Petto ${m.chestCm} cm`);
                if (m?.armCm) chips.push(`Braccio ${m.armCm} cm`);
                if (m?.thighCm) chips.push(`Coscia ${m.thighCm} cm`);
                if (m?.bodyFatPct) chips.push(`BF ${String(m.bodyFatPct).replace('.', ',')}%`);

                const isConfirmingDelete = confirmDeleteId === entry.id;

                return (
                  <div
                    key={entry.id}
                    className="p-3.5 sm:px-4 rounded-2xl bg-surface-1 border border-border-subtle shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-sm font-bold text-text-main font-mono tabular-nums">
                          {formatWeightKg(entry.weightKg)} kg
                        </span>
                        <span className="text-xs text-text-muted capitalize">
                          {formatEntryDate(entry.dateISO)}
                        </span>
                      </div>

                      {chips.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {chips.map((chip) => (
                            <span
                              key={chip}
                              className="px-2 py-0.5 rounded-md bg-surface-2 border border-border-subtle text-[11px] font-medium text-text-secondary tabular-nums"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}

                      {entry.note && (
                        <p className="text-xs text-text-muted italic break-words">
                          {entry.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Annulla
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            loading={deletingId === entry.id}
                            onClick={() => handleDelete(entry.id)}
                          >
                            Elimina
                          </Button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              setIsAddOpen(true);
                            }}
                            aria-label={`Modifica rilevazione del ${entry.dateISO}`}
                            className="p-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-mod-palestra border border-border-subtle transition-colors pressable"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label={`Elimina rilevazione del ${entry.dateISO}`}
                            className="p-1.5 rounded-lg bg-surface-2 hover:bg-danger/10 text-text-muted hover:text-danger border border-border-subtle transition-colors pressable"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
        </>
      )}

      {/* Modale inserimento/modifica rilevazione */}
      <AddBodyMetricSheet
        isOpen={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          setEditingEntry(null);
        }}
        initialEntry={editingEntry}
        latestWeightKg={summary.latest?.weightKg}
        onSave={handleSaveEntry}
      />
    </div>
  );
};
