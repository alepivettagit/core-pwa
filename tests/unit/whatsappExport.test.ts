import { describe, it, expect } from 'vitest';
import { formatRoutineForWhatsApp, getWhatsAppShareUrl } from '../../src/modules/palestra/whatsappExport';
import { WorkoutRoutine } from '../../src/modules/palestra/types';

describe('whatsappExport utility', () => {
  const dummyRoutine: WorkoutRoutine = {
    code: 'PLST88',
    name: 'Scheda Spinta & Trazione',
    description: '4 sedute settimanali',
    createdBy: 'user-1',
    members: ['user-1'],
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    days: [
      {
        id: 'day-1',
        label: 'Giorno A - Petto e Tricipiti',
        exercises: [
          {
            id: 'ex-1',
            name: 'Panca piana',
            sets: 4,
            reps: '8-10',
            defaultKg: 75,
            notes: 'Recupero 90s'
          },
          {
            id: 'ex-2',
            name: 'Piegamenti alle parallele',
            sets: 3,
            reps: 'Max',
            defaultKg: 0
          }
        ]
      },
      {
        id: 'day-2',
        label: 'Giorno B - Gambe',
        exercises: []
      }
    ]
  };

  it('formatta correttamente la scheda con i pesi di default', () => {
    const text = formatRoutineForWhatsApp(dummyRoutine);

    expect(text).toContain('🏋️ *SCHEDA SPINTA & TRAZIONE*');
    expect(text).toContain('Codice Core: *PLST88*');
    expect(text).toContain('📅 *GIORNO A - PETTO E TRICIPITI*');
    expect(text).toContain('▫️ *Panca piana*: 4 x 8-10 @ 75 kg');
    expect(text).toContain('📝 Recupero 90s');
    expect(text).toContain('▫️ *Piegamenti alle parallele*: 3 x Max'); // 0 kg non viene mostrato come "@ 0 kg"
    expect(text).toContain('📅 *GIORNO B - GAMBE*');
    expect(text).toContain('(Nessun esercizio inserito per questo giorno)');
    expect(text).toContain('👉 Unisciti a questa scheda su Core inserendo il codice: PLST88');
  });

  it('sostituisce i pesi con i carichi personali se forniti', () => {
    const personalLoads = {
      'ex-1': 82.5 // L'utente corrente alza 82.5 anziché i 75 di default
    };

    const text = formatRoutineForWhatsApp(dummyRoutine, personalLoads);
    expect(text).toContain('▫️ *Panca piana*: 4 x 8-10 @ 82.5 kg');
    expect(text).not.toContain('@ 75 kg');
  });

  it('costruisce un URL valido di condivisione WhatsApp', () => {
    const url = getWhatsAppShareUrl('Ciao *Mondo*');
    expect(url).toBe('https://api.whatsapp.com/send?text=Ciao%20*Mondo*');
  });
});
