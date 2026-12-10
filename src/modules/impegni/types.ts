/**
 * Fasce orarie fisse della giornata.
 */
export type AgendaSlot = 'mattina' | 'pome' | 'sera';

/**
 * Frequenza di ripetizione di un impegno.
 */
export type EventRepeat = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export const EVENT_REPEAT_OPTIONS: { id: EventRepeat; label: string }[] = [
  { id: 'once', label: '1 volta' },
  { id: 'daily', label: 'Ogni giorno' },
  { id: 'weekly', label: 'Ogni settimana' },
  { id: 'monthly', label: 'Ogni mese' },
  { id: 'yearly', label: 'Ogni anno' },
];

export const NOTIFY_LEAD_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 0, label: "All'ora esatta" },
  { minutes: 5, label: '5 min prima' },
  { minutes: 10, label: '10 min prima' },
  { minutes: 15, label: '15 min prima' },
  { minutes: 30, label: '30 min prima' },
  { minutes: 60, label: '1 ora prima' },
  { minutes: 120, label: '2 ore prima' },
  { minutes: 1440, label: '1 giorno prima' },
];

/**
 * Categoria personalizzata per gli impegni (stile Apple Calendar).
 */
export interface AgendaCategory {
  id: string;                 // ID univoco stabile della categoria
  name: string;               // Nome visibile (es. 'Lavoro', 'Personale')
  color: string;              // Colore esadecimale (es. '#3B82F6')
}

/**
 * Record di un singolo impegno salvato in /users/{uid}/agenda/{eventId}.
 */
export interface AgendaEvent {
  id: string;                 // ID documento Firestore
  dateISO: string;            // 'YYYY-MM-DD' (per occorrenze espanse è la data dell'occorrenza)
  originDateISO?: string;     // Data iniziale della serie ricorrente se espansa
  slot: AgendaSlot;           // 'mattina' | 'pome' | 'sera'
  time?: string;              // 'HH:mm' opzionale (es. '10:30')
  title: string;              // Titolo o descrizione (max 140 caratteri)
  categoryId?: string;        // ID categoria personalizzata opzionale
  repeat?: EventRepeat;       // 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly'
  isRecurring?: boolean;      // true se repeat !== 'once' (per query Firestore dedicata)
  notifyEnabled?: boolean;    // true se è richiesta la notifica promemoria
  notifyMinutesBefore?: number; // Minuti di anticipo rispetto all'orario
  updatedAt?: number;         // Millisecondi
}

/**
 * Metadati per visualizzare e colorare le 3 fasce orarie.
 */
export interface SlotConfig {
  id: AgendaSlot;
  label: string;
  color: string;
  borderColor: string;
  badgeBg: string;
}

export const AGENDA_SLOTS: SlotConfig[] = [
  {
    id: 'mattina',
    label: 'Mattina',
    color: '#94A3B8',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    badgeBg: 'rgba(148, 163, 184, 0.08)',
  },
  {
    id: 'pome',
    label: 'Pomeriggio',
    color: '#94A3B8',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    badgeBg: 'rgba(148, 163, 184, 0.08)',
  },
  {
    id: 'sera',
    label: 'Sera',
    color: '#94A3B8',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    badgeBg: 'rgba(148, 163, 184, 0.08)',
  },
];
