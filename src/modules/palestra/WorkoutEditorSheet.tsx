import React, { useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { WorkoutRoutine, WorkoutDay, Exercise } from './types';
import { Plus, Trash2, Dumbbell } from 'lucide-react';

interface WorkoutEditorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialRoutine?: WorkoutRoutine | null;
  onSave: (routineData: {
    name: string;
    description: string;
    exercises: Exercise[];
    days: WorkoutDay[];
  }) => Promise<void>;
  onDelete?: (code: string) => Promise<void>;
}

export const WorkoutEditorSheet: React.FC<WorkoutEditorSheetProps> = ({
  isOpen,
  onClose,
  initialRoutine,
  onSave,
  onDelete
}) => {
  const [name, setName] = useState(initialRoutine?.name || '');
  const [description, setDescription] = useState(initialRoutine?.description || '');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteRoutine, setConfirmDeleteRoutine] = useState(false);

  React.useEffect(() => {
    setConfirmDeleteRoutine(false);
    if (initialRoutine) {
      setName(initialRoutine.name);
      setDescription(initialRoutine.description || '');
      const initialExercises =
        initialRoutine.exercises && initialRoutine.exercises.length > 0
          ? initialRoutine.exercises
          : initialRoutine.days
          ? initialRoutine.days.flatMap((d) => d.exercises || [])
          : [];
      setExercises(initialExercises);
    } else {
      setName('');
      setDescription('');
      setExercises([]);
    }
  }, [initialRoutine, isOpen]);

  const handleAddExercise = () => {
    const newEx: Exercise = {
      id: crypto.randomUUID(),
      name: '',
      sets: 3,
      reps: '10',
      defaultKg: 0,
      notes: ''
    };
    setExercises([...exercises, newEx]);
  };

  const handleUpdateExercise = (
    index: number,
    updates: Partial<Exercise>
  ) => {
    const updated = [...exercises];
    updated[index] = { ...updated[index], ...updates };
    setExercises(updated);
  };

  const handleRemoveExercise = (index: number) => {
    setExercises(exercises.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanedExercises = exercises.filter((ex) => ex.name.trim().length > 0);

    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        exercises: cleanedExercises,
        days: [
          {
            id: 'default',
            label: 'Esercizi',
            exercises: cleanedExercises
          }
        ]
      });
      onClose();
    } catch (err) {
      console.error('Errore salvataggio scheda:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={initialRoutine ? 'Modifica Scheda' : 'Configura Nuova Scheda'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pb-4 my-1">
        {/* Intestazione Scheda */}
        <div className="space-y-3">
          <Input
            label="Nome Scheda"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="es. Ipertrofia Push-Pull o Scheda Palestra"
            required
            autoFocus
          />

          <Input
            label="Descrizione o Obiettivo (opzionale)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="es. Focus braccia e spalle, 90s di recupero"
          />
        </div>

        {/* Gestione Esercizi Diretta */}
        <div className="pt-2 border-t border-border-subtle space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              Esercizi ({exercises.length})
            </h3>
            <button
              type="button"
              onClick={handleAddExercise}
              className="text-xs font-semibold text-primary-text hover:opacity-80 flex items-center gap-1 transition-colors pressable"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Aggiungi Esercizio
            </button>
          </div>

          {exercises.length === 0 ? (
            <div className="py-8 text-center text-xs text-text-muted bg-surface-2/40 rounded-2xl border border-dashed border-border-subtle">
              Nessun esercizio inserito.{' '}
              <button
                type="button"
                onClick={handleAddExercise}
                className="text-primary-text font-semibold hover:underline ml-1"
              >
                Aggiungine uno
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {exercises.map((ex, exIdx) => (
                <div
                  key={ex.id}
                  className="p-3 bg-surface-2 rounded-2xl border border-border-subtle space-y-2.5 shadow-subtle"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-text-muted font-bold w-5 text-center tabular-nums">
                      {exIdx + 1}.
                    </span>
                    <input
                      type="text"
                      value={ex.name}
                      onChange={(e) =>
                        handleUpdateExercise(exIdx, {
                          name: e.target.value
                        })
                      }
                      placeholder="Nome esercizio (es. Panca Piana, Squat…)"
                      aria-label={`Nome esercizio ${exIdx + 1}`}
                      className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-xl border border-border-subtle bg-surface-1 text-text-main placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-primary outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(exIdx)}
                      aria-label={`Rimuovi esercizio ${ex.name || exIdx + 1}`}
                      className="p-1.5 text-text-muted hover:text-danger rounded-lg transition-colors pressable"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Serie, Ripetizioni e Carico default */}
                  <div className="grid grid-cols-3 gap-2 pl-7">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-text-muted mb-0.5">
                        Serie
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={ex.sets}
                        onChange={(e) =>
                          handleUpdateExercise(exIdx, {
                            sets: Math.max(1, parseInt(e.target.value) || 1)
                          })
                        }
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-lg border border-border-subtle bg-surface-1 text-text-main text-center outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-text-muted mb-0.5">
                        Ripetizioni
                      </label>
                      <input
                        type="text"
                        value={ex.reps}
                        onChange={(e) =>
                          handleUpdateExercise(exIdx, {
                            reps: e.target.value
                          })
                        }
                        placeholder="es. 8-10 o Max"
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-lg border border-border-subtle bg-surface-1 text-text-main text-center outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-text-muted mb-0.5">
                        Default Kg
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={ex.defaultKg || ''}
                        onChange={(e) =>
                          handleUpdateExercise(exIdx, {
                            defaultKg: parseFloat(e.target.value) || 0
                          })
                        }
                        placeholder="0"
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded-lg border border-border-subtle bg-surface-1 text-text-main text-center outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      />
                    </div>
                  </div>

                  {/* Note opzionali */}
                  <div className="pl-7">
                    <input
                      type="text"
                      value={ex.notes || ''}
                      onChange={(e) =>
                        handleUpdateExercise(exIdx, {
                          notes: e.target.value
                        })
                      }
                      placeholder="Note (es. Recupero 90s, salita lenta…)"
                      aria-label={`Note esercizio ${ex.name || exIdx + 1}`}
                      className="w-full px-2.5 py-1 text-[11px] rounded-lg border border-border-subtle bg-surface-1 text-text-main placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pulsanti di azione */}
        {confirmDeleteRoutine && initialRoutine && onDelete ? (
          <div
            role="alertdialog"
            aria-label="Conferma eliminazione scheda"
            className="p-3.5 rounded-2xl bg-danger/10 border border-danger/30 space-y-2.5"
          >
            <p className="text-xs text-text-main leading-snug">
              Eliminare definitivamente la scheda <strong>&quot;{initialRoutine.name}&quot;</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={() => setConfirmDeleteRoutine(false)}
              >
                Annulla
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={isSaving}
                onClick={async () => {
                  setIsSaving(true);
                  try {
                    await onDelete(initialRoutine.code);
                    onClose();
                  } catch (err) {
                    console.error('Errore eliminazione scheda:', err);
                  } finally {
                    setIsSaving(false);
                  }
                }}
              >
                Elimina Scheda
              </Button>
            </div>
          </div>
        ) : (
          <div className="pt-3 flex items-center justify-between gap-2 border-t border-border-subtle">
            <div>
              {initialRoutine && onDelete && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDeleteRoutine(true)}
                  disabled={isSaving}
                  icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                >
                  Elimina Scheda
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving}>
                Annulla
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={isSaving}
                disabled={!name.trim()}
                icon={<Dumbbell className="w-4 h-4" aria-hidden="true" />}
              >
                Salva Scheda
              </Button>
            </div>
          </div>
        )}
      </form>
    </Sheet>
  );
};
