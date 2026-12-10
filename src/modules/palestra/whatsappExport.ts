import { WorkoutRoutine, PersonalLoads } from './types';

/**
 * Converte una scheda di allenamento (con eventuali carichi personalizzati)
 * in una stringa pulita e ben formattata per WhatsApp o app di messaggistica.
 * 
 * @param {WorkoutRoutine} routine La scheda da esportare
 * @param {PersonalLoads} [personalLoads] Mappa facoltativa dei carichi personali dell'utente corrente
 * @returns {string} Testo formattato con markdown compatibile con WhatsApp (*grassetto*, ecc.)
 */
export function formatRoutineForWhatsApp(
  routine: WorkoutRoutine,
  personalLoads?: PersonalLoads
): string {
  const lines: string[] = [];

  lines.push(`🏋️ *${routine.name.toUpperCase()}*`);
  if (routine.description) {
    lines.push(`_${routine.description}_`);
  }
  lines.push(`Codice Core: *${routine.code}*`);
  lines.push('');

  if (routine.days && routine.days.length > 1) {
    const routineDays = routine.days;
    routineDays.forEach((day, index) => {
      lines.push(`📅 *${day.label.toUpperCase()}*`);

      if (day.exercises.length === 0) {
        lines.push('  _(Nessun esercizio inserito per questo giorno)_');
      } else {
        day.exercises.forEach((ex) => {
          const kg = personalLoads?.[ex.id] !== undefined ? personalLoads[ex.id] : ex.defaultKg;
          const kgText = kg > 0 ? ` @ ${kg} kg` : '';
          lines.push(`▫️ *${ex.name}*: ${ex.sets} x ${ex.reps}${kgText}`);
          if (ex.notes && ex.notes.trim()) {
            lines.push(`   📝 ${ex.notes.trim()}`);
          }
        });
      }

      if (index < routineDays.length - 1) {
        lines.push('');
      }
    });
  } else {
    const exercises =
      routine.exercises && routine.exercises.length > 0
        ? routine.exercises
        : routine.days?.[0]?.exercises || [];

    if (exercises.length === 0) {
      lines.push('_(Nessun esercizio inserito in questa scheda)_');
    } else {
      exercises.forEach((ex) => {
        const kg = personalLoads?.[ex.id] !== undefined ? personalLoads[ex.id] : ex.defaultKg;
        const kgText = kg > 0 ? ` @ ${kg} kg` : '';
        lines.push(`▫️ *${ex.name}*: ${ex.sets} x ${ex.reps}${kgText}`);
        if (ex.notes && ex.notes.trim()) {
          lines.push(`   📝 ${ex.notes.trim()}`);
        }
      });
    }
  }

  lines.push('');
  lines.push('👉 Unisciti a questa scheda su Core inserendo il codice: ' + routine.code);

  return lines.join('\n');
}

/**
 * Genera il link di condivisione universale di WhatsApp (apre la chat con il messaggio precompilato).
 * 
 * @param {string} text Testo formattato da condividere
 * @returns {string} URL WhatsApp cliccabile
 */
export function getWhatsAppShareUrl(text: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}
