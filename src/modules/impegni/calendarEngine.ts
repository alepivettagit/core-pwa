import {
  startOfWeek,
  endOfWeek,
  format,
  getISOWeek,
  addDays,
  addWeeks,
  parseISO,
  eachDayOfInterval,
  getDaysInMonth,
  isToday as checkIsToday,
} from 'date-fns';
import { it } from 'date-fns/locale';
import { AgendaEvent } from './types';

/**
 * Ritorna la data odierna in formato ISO 'YYYY-MM-DD'.
 */
export function getTodayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/**
 * Calcola il Lunedì della settimana corrispondente a una determinata data.
 * Utilizziamo esplicitamente weekStartsOn: 1 per conformità ISO (la settimana inizia di Lunedì).
 */
export function getMondayOfWeek(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 });
}

/**
 * Calcola la Domenica della settimana.
 */
export function getSundayOfWeek(date: Date): Date {
  return endOfWeek(date, { weekStartsOn: 1 });
}

/**
 * Restituisce il numero di settimana ISO (1 - 53).
 */
export function getWeekNumber(date: Date): number {
  return getISOWeek(date);
}

export interface DayInfo {
  date: Date;
  dateISO: string;
  dayName: string;   // es. "Lunedì"
  shortDay: string;  // es. "Lun"
  dayNumber: number; // es. 23
  isToday: boolean;
}

/**
 * Genera l'elenco dei 7 giorni della settimana (da Lunedì a Domenica)
 * con tutte le informazioni per l'impaginazione sia su desktop che su mobile.
 */
export function getWeekDays(referenceDate: Date): DayInfo[] {
  const monday = getMondayOfWeek(referenceDate);
  const days: DayInfo[] = [];

  for (let i = 0; i < 7; i++) {
    const current = addDays(monday, i);
    const dateISO = format(current, 'yyyy-MM-dd');
    const dayName = format(current, 'EEEE', { locale: it });
    const capitalizedDay = dayName.charAt(0).toUpperCase() + dayName.slice(1);
    const shortDay = format(current, 'EEE', { locale: it });

    days.push({
      date: current,
      dateISO,
      dayName: capitalizedDay,
      shortDay: shortDay.charAt(0).toUpperCase() + shortDay.slice(1),
      dayNumber: current.getDate(),
      isToday: checkIsToday(current),
    });
  }

  return days;
}

/**
 * Formatta un intervallo settimanale in italiano (es. "17 - 23 Novembre 2026").
 */
export function formatWeekRange(referenceDate: Date): string {
  const monday = getMondayOfWeek(referenceDate);
  const sunday = getSundayOfWeek(referenceDate);

  const startDay = monday.getDate();
  const endDay = sunday.getDate();
  const startMonth = format(monday, 'MMMM', { locale: it });
  const endMonth = format(sunday, 'MMMM', { locale: it });
  const year = format(sunday, 'yyyy');

  if (startMonth === endMonth) {
    return `${startDay} - ${endDay} ${startMonth.charAt(0).toUpperCase() + startMonth.slice(1)} ${year}`;
  }
  return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${year}`;
}

/**
 * Sposta la data di riferimento di N settimane.
 */
export function shiftWeek(date: Date, offsetWeeks: number): Date {
  return addWeeks(date, offsetWeeks);
}

/**
 * Formatta una data ISO in esteso (es. "Lunedì 23 Novembre").
 */
export function formatItalianDate(dateISO: string): string {
  try {
    const date = parseISO(dateISO);
    const str = format(date, 'EEEE d MMMM', { locale: it });
    return str.charAt(0).toUpperCase() + str.slice(1);
  } catch {
    return dateISO;
  }
}

/**
 * Ordina una lista di impegni all'interno della stessa fascia:
 * 1. Gli impegni provvisti di orario compaiono per primi in ordine cronologico (es. "09:00", "11:30")
 * 2. Gli impegni senza orario compaiono in fondo alla fascia
 */
export function sortEventsByTime(events: AgendaEvent[]): AgendaEvent[] {
  return [...events].sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time && !b.time) return -1;
    if (!a.time && b.time) return 1;
    return a.title.localeCompare(b.title);
  });
}

/**
 * Espande gli impegni singoli e ricorrenti all'interno dell'intervallo [startISO, endISO].
 * Ogni occorrenza generata da una serie ricorrente conserva `id` del documento master
 * e `originDateISO` con la data di partenza della serie.
 */
export function expandEventsForRange(
  events: AgendaEvent[],
  startISO: string,
  endISO: string
): AgendaEvent[] {
  if (!startISO || !endISO || startISO > endISO) return [];

  let rangeDays: Date[];
  try {
    rangeDays = eachDayOfInterval({
      start: parseISO(startISO),
      end: parseISO(endISO),
    });
  } catch {
    return [];
  }

  const expanded: AgendaEvent[] = [];

  for (const evt of events) {
    const repeat = evt.repeat ?? 'once';
    if (repeat === 'once') {
      if (evt.dateISO >= startISO && evt.dateISO <= endISO) {
        expanded.push(evt);
      }
      continue;
    }

    let baseDate: Date;
    try {
      baseDate = parseISO(evt.dateISO);
    } catch {
      continue;
    }
    if (Number.isNaN(baseDate.getTime())) continue;

    const baseDayOfWeek = baseDate.getDay();
    const baseDayOfMonth = baseDate.getDate();
    const baseMonth = baseDate.getMonth();

    for (const day of rangeDays) {
      const dayISO = format(day, 'yyyy-MM-dd');
      if (dayISO < evt.dateISO) continue;

      let matches = false;
      if (repeat === 'daily') {
        matches = true;
      } else if (repeat === 'weekly') {
        matches = day.getDay() === baseDayOfWeek;
      } else if (repeat === 'monthly') {
        const clampedDay = Math.min(baseDayOfMonth, getDaysInMonth(day));
        matches = day.getDate() === clampedDay;
      } else if (repeat === 'yearly') {
        const clampedDay = Math.min(baseDayOfMonth, getDaysInMonth(day));
        matches = day.getMonth() === baseMonth && day.getDate() === clampedDay;
      }

      if (matches) {
        expanded.push({
          ...evt,
          dateISO: dayISO,
          originDateISO: evt.dateISO,
        });
      }
    }
  }

  return expanded;
}

const SLOT_CHRONO_ORDER: Record<string, number> = {
  mattina: 0,
  pome: 1,
  sera: 2,
};

/**
 * Ordina gli impegni di un'intera giornata in ordine cronologico naturale:
 * 1. Sequenza fasce orarie: Mattina (0) -> Pomeriggio (1) -> Sera (2)
 * 2. All'interno della stessa fascia, chi ha un orario specifico viene prima in ordine crescente (es. 09:00 prima di 11:30)
 * 3. Chi non ha orario viene posizionato a seguire
 */
export function sortEventsChronologically(events: AgendaEvent[]): AgendaEvent[] {
  return [...events].sort((a, b) => {
    const slotA = SLOT_CHRONO_ORDER[a.slot] ?? 99;
    const slotB = SLOT_CHRONO_ORDER[b.slot] ?? 99;
    if (slotA !== slotB) {
      return slotA - slotB;
    }

    if (a.time && b.time) {
      const timeDiff = a.time.localeCompare(b.time);
      if (timeDiff !== 0) return timeDiff;
    }

    if (a.time && !b.time) return -1;
    if (!a.time && b.time) return 1;

    return a.title.localeCompare(b.title);
  });
}
