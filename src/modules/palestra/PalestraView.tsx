import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { EmptyState } from '../../core/ui/EmptyState';
import { Skeleton } from '../../core/ui/Skeleton';
import { Button } from '../../core/ui/Button';
import { WorkoutRoutine, PersonalLoads, WorkoutDay, Exercise } from './types';
import {
  subscribePersonalLoads,
  createWorkout,
  joinWorkoutByCode,
  deleteWorkout,
  leaveWorkout,
  updateWorkout,
  updatePersonalLoad
} from './palestraService';

const CreateOrJoinWorkoutSheet = lazy(() =>
  import('./CreateOrJoinWorkoutSheet').then((m) => ({ default: m.CreateOrJoinWorkoutSheet }))
);
const WorkoutDetailSheet = lazy(() =>
  import('./WorkoutDetailSheet').then((m) => ({ default: m.WorkoutDetailSheet }))
);
const WorkoutEditorSheet = lazy(() =>
  import('./WorkoutEditorSheet').then((m) => ({ default: m.WorkoutEditorSheet }))
);
const WorkoutShareSheet = lazy(() =>
  import('./WorkoutShareSheet').then((m) => ({ default: m.WorkoutShareSheet }))
);
import {
  Dumbbell,
  Plus,
  Users,
  Share2,
  Pencil,
  ChevronRight,
  ArrowLeft
} from 'lucide-react';

/**
 * Modulo Palestra & Allenamento:
 * - Gestione delle schede di split con esercizi, serie, ripetizioni e carichi
 * - Carichi personali sincronizzati in real-time
 * - Condivisione con codice a 6 caratteri ed esportazione WhatsApp formattata
 */
export const PalestraView: React.FC = () => {
  const navigate = useNavigate();
  const { user, benessereFeatures } = useAuth();
  const { workouts, workoutsLoaded } = useAppData();
  const isLoading = !workoutsLoaded;

  // Modali e fogli attivi
  const [isCreateOrJoinOpen, setIsCreateOrJoinOpen] = useState(false);
  const [selectedRoutine, setSelectedRoutine] = useState<WorkoutRoutine | null>(null);
  const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(null);
  const [sharingRoutine, setSharingRoutine] = useState<WorkoutRoutine | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  // Carichi personali per la scheda aperta
  const [personalLoads, setPersonalLoads] = useState<PersonalLoads>({});

  // Sincronizza la scheda selezionata quando arrivano aggiornamenti real-time da DataContext
  useEffect(() => {
    setSelectedRoutine((prev) => {
      if (!prev) return null;
      return workouts.find((r) => r.code === prev.code) || null;
    });
  }, [workouts]);

  // Sottoscrizione carichi personali
  const selectedCode = selectedRoutine?.code;
  const userId = user?.uid;
  useEffect(() => {
    if (!userId || !selectedCode) {
      setPersonalLoads({});
      return;
    }

    const unsubscribe = subscribePersonalLoads(userId, selectedCode, (loads) => {
      setPersonalLoads(loads);
    });

    return () => unsubscribe();
  }, [userId, selectedCode]);

  // Creazione scheda: salva e torna all'elenco senza aprire subito Modifica Scheda
  const handleCreate = async (name: string, description: string) => {
    if (!user) return;
    await createWorkout(user.uid, name, description, []);
  };

  const handleJoin = async (code: string) => {
    if (!user) return;
    await joinWorkoutByCode(user.uid, code);
  };

  const handleSaveEditor = async (routineData: {
    name: string;
    description: string;
    exercises: Exercise[];
    days: WorkoutDay[];
  }) => {
    if (!user) return;

    if (editingRoutine) {
      await updateWorkout(editingRoutine.code, routineData);
    } else {
      await createWorkout(
        user.uid,
        routineData.name,
        routineData.description,
        routineData.exercises,
        routineData.days
      );
    }
    setEditingRoutine(null);
  };

  const handleUpdatePersonalLoad = async (exerciseId: string, kg: number) => {
    if (!user || !selectedRoutine) return;
    await updatePersonalLoad(user.uid, selectedRoutine.code, exerciseId, kg);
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

      {/* Testata Modulo Palestra */}
      {!benessereFeatures.workouts ? (
        <EmptyState
          icon={<Dumbbell className="w-6 h-6" aria-hidden="true" />}
          title="Zona Palestra disattivata"
          description="Puoi riattivare la zona Palestra in qualsiasi momento dalle Impostazioni."
          actionLabel="Apri Impostazioni"
          onAction={() => navigate('/impostazioni')}
          accentColor="var(--mod-palestra)"
        />
      ) : isLoading ? (
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-36 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      ) : workouts.length === 0 ? (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-1 border border-border-subtle p-5 rounded-2xl shadow-subtle">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mod-palestra/10 text-mod-palestra border border-mod-palestra/20 flex items-center justify-center shrink-0">
              <Dumbbell className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-text-main tracking-tight">
                Schede Allenamento
              </h1>
              <p className="text-xs text-text-secondary mt-0.5">
                Gestisci esercizi, serie, ripetizioni e carichi personali.
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOrJoinOpen(true)}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Nuova Scheda
          </Button>
        </section>
      ) : (
        <div className="flex items-center justify-between">
          <h1 className="text-base sm:text-lg font-bold text-text-main tracking-tight">
            Le tue Schede ({workouts.length})
          </h1>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOrJoinOpen(true)}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Nuova Scheda
          </Button>
        </div>
      )}

      {/* Schede Utente */}
      {!benessereFeatures.workouts ? null : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : workouts.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="w-6 h-6" aria-hidden="true" />}
          title="Nessuna scheda di allenamento"
          description="Crea la tua prima scheda con split ed esercizi, oppure inserisci il codice di un amico per visualizzare la sua routine."
          actionLabel="Crea o Unisciti"
          onAction={() => setIsCreateOrJoinOpen(true)}
          accentColor="var(--mod-palestra)"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workouts.map((routine) => {
            const exercises =
              routine.exercises && routine.exercises.length > 0
                ? routine.exercises
                : routine.days
                ? routine.days.flatMap((d) => d.exercises || [])
                : [];
            const totalExercises = exercises.length;

            return (
              <article
                key={routine.code}
                onClick={() => setSelectedRoutine(routine)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedRoutine(routine)}
                className="group p-5 bg-surface-1 rounded-2xl border border-border-subtle hover:border-mod-palestra/40 shadow-subtle hover:shadow-card transition-colors cursor-pointer flex flex-col justify-between select-none pressable"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h2 className="text-sm sm:text-base font-bold text-text-main group-hover:text-mod-palestra transition-colors line-clamp-1">
                      {routine.name}
                    </h2>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSharingRoutine(routine)}
                        className="p-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-mod-palestra border border-border-subtle transition-colors pressable"
                        aria-label={`Condividi scheda ${routine.name}`}
                      >
                        <Share2 className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoutine(routine);
                          setIsEditorOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-mod-palestra border border-border-subtle transition-colors pressable"
                        aria-label={`Modifica scheda ${routine.name}`}
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {routine.description && (
                    <p className="text-xs text-text-secondary line-clamp-2 mb-3">
                      {routine.description}
                    </p>
                  )}

                  {/* Anteprima esercizi */}
                  {exercises.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {exercises.slice(0, 3).map((ex) => (
                        <span
                          key={ex.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-lg bg-surface-2 text-text-secondary border border-border-subtle"
                        >
                          <Dumbbell className="w-3 h-3 text-text-muted" aria-hidden="true" />
                          <span className="truncate max-w-[120px]">{ex.name}</span>
                        </span>
                      ))}
                      {exercises.length > 3 && (
                        <span className="px-1.5 py-0.5 text-[10px] text-text-muted font-mono">
                          +{exercises.length - 3} altri
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-between text-xs text-text-muted">
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums">{totalExercises} {totalExercises === 1 ? 'esercizio' : 'esercizi'}</span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {routine.members.length}
                    </span>
                  </div>

                  <ChevronRight className="w-4 h-4 text-text-muted/40 group-hover:text-mod-palestra transition-colors" aria-hidden="true" />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sheet Creazione o Unione */}
      {isCreateOrJoinOpen && (
        <Suspense fallback={null}>
          <CreateOrJoinWorkoutSheet
            isOpen={isCreateOrJoinOpen}
            onClose={() => setIsCreateOrJoinOpen(false)}
            onCreate={handleCreate}
            onJoin={handleJoin}
          />
        </Suspense>
      )}

      {/* Sheet Dettaglio Scheda */}
      {selectedRoutine && (
        <Suspense fallback={null}>
          <WorkoutDetailSheet
            isOpen={Boolean(selectedRoutine)}
            onClose={() => setSelectedRoutine(null)}
            routine={selectedRoutine}
            currentUserId={user?.uid || ''}
            personalLoads={personalLoads}
            onEdit={(routine) => {
              setEditingRoutine(routine);
              setIsEditorOpen(true);
            }}
            onDelete={async (code) => {
              await deleteWorkout(code);
            }}
            onLeave={async (code) => {
              if (user) {
                await leaveWorkout(user.uid, code);
              }
            }}
            onUpdatePersonalLoad={handleUpdatePersonalLoad}
          />
        </Suspense>
      )}

      {/* Sheet Condivisione Scheda */}
      {sharingRoutine && (
        <Suspense fallback={null}>
          <WorkoutShareSheet
            isOpen={Boolean(sharingRoutine)}
            onClose={() => setSharingRoutine(null)}
            routine={sharingRoutine}
            personalLoads={personalLoads}
          />
        </Suspense>
      )}

      {/* Sheet Editor Scheda */}
      {isEditorOpen && (
        <Suspense fallback={null}>
          <WorkoutEditorSheet
            isOpen={isEditorOpen}
            onClose={() => {
              setIsEditorOpen(false);
              setEditingRoutine(null);
            }}
            initialRoutine={editingRoutine}
            onSave={handleSaveEditor}
            onDelete={async (code) => {
              await deleteWorkout(code);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
