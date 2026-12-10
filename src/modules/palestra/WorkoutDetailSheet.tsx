import React, { useState, useEffect } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { WorkoutRoutine, PersonalLoads } from './types';
import {
  Edit2,
  Check,
  Pencil,
  Trash2,
  LogOut,
  Eye,
  EyeOff
} from 'lucide-react';

interface WorkoutDetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  routine: WorkoutRoutine | null;
  currentUserId?: string;
  personalLoads: PersonalLoads;
  onEdit?: (routine: WorkoutRoutine) => void;
  onDelete?: (code: string) => Promise<void>;
  onLeave?: (code: string) => Promise<void>;
  onUpdatePersonalLoad: (exerciseId: string, kg: number) => Promise<void>;
}

const HIDE_LOADS_STORAGE_KEY = 'core_palestra_hide_loads';

/**
 * Vista di dettaglio della scheda di allenamento:
 * Focalizzata interamente sull'esecuzione degli esercizi e sul tracciamento rapido
 * dei carichi personali in kg per ciascun esercizio.
 */
export const WorkoutDetailSheet: React.FC<WorkoutDetailSheetProps> = ({
  isOpen,
  onClose,
  routine,
  currentUserId,
  personalLoads,
  onEdit,
  onDelete,
  onLeave,
  onUpdatePersonalLoad
}) => {
  const [editingLoadId, setEditingLoadId] = useState<string | null>(null);
  const [tempKg, setTempKg] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [hideLoads, setHideLoads] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_LOADS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleHideLoads = () => {
    setHideLoads((prev) => {
      const next = !prev;
      if (next) {
        setEditingLoadId(null);
      }
      try {
        localStorage.setItem(HIDE_LOADS_STORAGE_KEY, String(next));
      } catch {
        // Ignora errori localStorage in contesti privati
      }
      return next;
    });
  };

  useEffect(() => {
    setConfirmDelete(false);
    setEditingLoadId(null);
  }, [isOpen, routine?.code]);

  if (!routine) return null;

  const isCreator = Boolean(currentUserId && routine.createdBy === currentUserId);

  const exercises =
    routine.exercises && routine.exercises.length > 0
      ? routine.exercises
      : routine.days
      ? routine.days.flatMap((d) => d.exercises || [])
      : [];

  const handleSavePersonalKg = async (exerciseId: string) => {
    const val = parseFloat(tempKg.replace(',', '.'));
    if (!isNaN(val) && val >= 0) {
      try {
        await onUpdatePersonalLoad(exerciseId, val);
      } catch (err) {
        console.error('Errore salvataggio carico personale:', err);
      }
    }
    setEditingLoadId(null);
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={routine.name}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4 pb-4 my-1">
        {/* Descrizione opzionale scheda */}
        {routine.description && (
          <p className="text-xs text-text-secondary italic px-1">
            {routine.description}
          </p>
        )}

        {/* Lista Esercizi della Scheda */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-text-muted px-1">
            <span>Esercizi ({exercises.length})</span>
            <div className="flex items-center gap-2.5">
              {exercises.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleHideLoads}
                  aria-pressed={hideLoads}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold normal-case border transition-colors pressable ${
                    hideLoads
                      ? 'bg-mod-palestra/10 text-mod-palestra border-mod-palestra/30'
                      : 'bg-surface-2 text-text-secondary hover:text-text-main hover:bg-surface-3 border-border-subtle'
                  }`}
                >
                  {hideLoads ? (
                    <>
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      <span>Mostra carichi</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3" aria-hidden="true" />
                      <span>Nascondi carichi</span>
                    </>
                  )}
                </button>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(routine)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold normal-case text-mod-palestra hover:text-mod-palestra/80 transition-colors pressable"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  <span>Modifica scheda</span>
                </button>
              )}
            </div>
          </div>

          {exercises.length === 0 ? (
            <div className="py-8 text-center text-xs text-text-muted bg-surface-2/40 rounded-2xl border border-dashed border-border-subtle">
              Nessun esercizio registrato in questa scheda.{' '}
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(routine)}
                  className="text-mod-palestra font-semibold hover:underline ml-1"
                >
                  Aggiungi esercizi
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {exercises.map((ex, index) => {
                const personalKg = personalLoads[ex.id];
                const currentKg = personalKg !== undefined ? personalKg : ex.defaultKg;
                const isEditing = editingLoadId === ex.id;

                return (
                  <div
                    key={ex.id}
                    className="p-3.5 bg-surface-1 top-highlight rounded-2xl shadow-card hover:border-border-strong transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 flex-1 min-w-0">
                        <span className="text-xs font-mono font-bold text-text-muted mt-0.5 tabular-nums">
                          {index + 1}.
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-text-main break-words leading-snug">
                            {ex.name}
                          </h3>
                          {ex.notes && (
                            <p className="text-xs text-text-muted mt-0.5 break-words">
                              {ex.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Badge Serie e Ripetizioni */}
                      <div className="shrink-0 text-right">
                        <span className="inline-block px-2.5 py-1 text-xs font-mono font-bold bg-mod-palestra/10 text-mod-palestra rounded-lg border border-mod-palestra/20 tabular-nums">
                          {ex.sets} × {ex.reps}
                        </span>
                      </div>
                    </div>

                    {/* Sezione Carico / Pesi */}
                    <div className="mt-2.5 pt-2 border-t border-border-subtle flex items-center justify-between text-xs">
                      <span className="text-text-muted font-medium">Carico personale:</span>

                      {hideLoads ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-surface-2 border border-border-subtle text-text-muted font-mono font-semibold select-none"
                          aria-label="Carico nascosto"
                        >
                          <EyeOff className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>•••</span>
                        </span>
                      ) : isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            autoFocus
                            value={tempKg}
                            onChange={(e) => setTempKg(e.target.value)}
                            placeholder="0"
                            className="w-16 px-2 py-0.5 text-xs font-mono tabular-nums rounded-lg bg-surface-2 border border-primary text-text-main text-right outline-none"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSavePersonalKg(ex.id);
                              if (e.key === 'Escape') setEditingLoadId(null);
                            }}
                          />
                          <span className="text-xs text-text-muted font-medium">kg</span>
                          <button
                            type="button"
                            onClick={() => handleSavePersonalKg(ex.id)}
                            className="p-1 rounded bg-mod-palestra text-white hover:bg-mod-palestra/90"
                            aria-label="Salva carico"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setTempKg(currentKg ? String(currentKg) : '');
                            setEditingLoadId(ex.id);
                          }}
                          className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border-subtle text-text-main font-mono font-semibold tabular-nums transition-colors pressable"
                          aria-label="Modifica carico personale"
                        >
                          <span>{currentKg > 0 ? `${currentKg} kg` : 'Nessun carico'}</span>
                          <Edit2 className="w-2.5 h-2.5 text-text-muted" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Azioni Scheda (Elimina per creatore / Abbandona per membri) */}
        {(isCreator ? onDelete : onLeave) && (
          <div className="pt-3 border-t border-border-subtle">
            {isCreator && onDelete ? (
              confirmDelete ? (
                <div
                  role="alertdialog"
                  aria-label="Conferma eliminazione scheda"
                  className="p-3.5 rounded-2xl bg-danger/10 border border-danger/30 space-y-2.5"
                >
                  <p className="text-xs text-text-main leading-snug">
                    Eliminare definitivamente la scheda <strong>&quot;{routine.name}&quot;</strong>?
                  </p>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isActionLoading}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Annulla
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      loading={isActionLoading}
                      onClick={async () => {
                        setIsActionLoading(true);
                        try {
                          await onDelete(routine.code);
                          onClose();
                        } finally {
                          setIsActionLoading(false);
                        }
                      }}
                    >
                      Elimina Scheda
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                    icon={<Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />}
                  >
                    Elimina Scheda
                  </Button>
                </div>
              )
            ) : !isCreator && onLeave ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={isActionLoading}
                  onClick={async () => {
                    setIsActionLoading(true);
                    try {
                      await onLeave(routine.code);
                      onClose();
                    } finally {
                      setIsActionLoading(false);
                    }
                  }}
                  icon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Abbandona Scheda
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Sheet>
  );
};
