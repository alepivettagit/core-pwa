/**
 * Tipi TypeScript per il Modulo Palestra (Schede di Allenamento Condivise).
 * Progettato per essere dichiarativo, chiaro e facile da condividere tra amici.
 */

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string; // Può essere '8-10', '12', 'Max', ecc.
  defaultKg: number; // Peso di riferimento (in kg, es. 80.5)
  notes?: string; // Indicazioni su recupero, esecuzione o attrezzo
}

export interface WorkoutDay {
  id: string;
  label: string; // Es: "Giorno A - Petto e Tricipiti", "Push Day"
  weekday?: number; // Giorno della settimana consigliato (1=Lunedì, 7=Domenica)
  exercises: Exercise[];
}

export interface WorkoutRoutine {
  code: string; // Codice univoco a 6 caratteri Base32 (es. 'PLST99')
  name: string; // Titolo della scheda (es. 'Ipertrofia Autunno')
  description?: string;
  createdBy: string; // UID del creatore
  members: string[]; // Lista degli UID che partecipano a questa scheda
  exercises?: Exercise[]; // Lista diretta degli esercizi della scheda
  days?: WorkoutDay[]; // Opzionale per retrocompatibilità
  createdAt: number;
  updatedAt: number;
}

export interface PersonalLoads {
  [exerciseId: string]: number; // Mappatura idEsercizio -> carico personale attuale in kg
}
