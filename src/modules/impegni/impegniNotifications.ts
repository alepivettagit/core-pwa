import { AgendaEvent, AgendaSlot } from './types';

const DEFAULT_SLOT_TIME: Record<AgendaSlot, string> = {
  mattina: '09:00',
  pome: '14:30',
  sera: '20:00',
};

const NOTIFIED_STORAGE_KEY = 'core_notified_agenda_events';
const MAX_CATCHUP_MS = 10 * 60 * 1000; // Tolleranza fino a 10 min se il tab era in background

/**
 * Calcola il timestamp (ms) esatto in cui deve partire la notifica per un impegno,
 * sottraendo `notifyMinutesBefore` all'orario dell'impegno (o all'inizio fascia predefinito).
 */
export function computeNotificationTimestamp(event: AgendaEvent): number | null {
  if (!event.notifyEnabled || !event.dateISO) return null;

  const dateMatch = event.dateISO.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return null;

  const timeStr = event.time?.trim() || DEFAULT_SLOT_TIME[event.slot] || '09:00';
  const timeMatch = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (!timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  const eventDate = new Date(year, month, day, hour, minute, 0, 0);
  if (Number.isNaN(eventDate.getTime())) return null;

  const leadMinutes = Math.max(0, Math.round(event.notifyMinutesBefore ?? 15));
  return eventDate.getTime() - leadMinutes * 60 * 1000;
}

export function formatNotificationLeadLabel(minutes?: number): string {
  const mins = Math.max(0, Math.round(minutes ?? 0));
  if (mins === 0) return 'Adesso';
  if (mins < 60) return `Tra ${mins} min`;
  if (mins === 60) return 'Tra 1 ora';
  if (mins % 1440 === 0) {
    const days = mins / 1440;
    return days === 1 ? 'Domani' : `Tra ${days} giorni`;
  }
  if (mins % 60 === 0) {
    return `Tra ${mins / 60} ore`;
  }
  return `Tra ${mins} min`;
}

function getNotificationKey(event: AgendaEvent): string {
  const lead = Math.max(0, Math.round(event.notifyMinutesBefore ?? 15));
  return `${event.id}_${event.dateISO}_${lead}`;
}

function loadNotifiedMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const cleaned: Record<string, number> = {};
    for (const [k, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && ts >= cutoff) {
        cleaned[k] = ts;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function saveNotifiedMap(map: Record<string, number>): void {
  try {
    localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignora errori storage
  }
}

export async function requestAgendaNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

async function dispatchBrowserNotification(event: AgendaEvent): Promise<void> {
  const timeInfo = event.time ? `alle ${event.time}` : `(${event.slot})`;
  const leadLabel = formatNotificationLeadLabel(event.notifyMinutesBefore);
  const title = `Promemoria: ${event.title}`;
  const body = `${leadLabel} • ${timeInfo}`;
  const tag = getNotificationKey(event);

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag,
        });
        return;
      }
    }
  } catch {
    // Fallback a Notification standard
  }

  try {
    new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag,
    });
  } catch {
    // Ignora su contesti senza supporto Notification constructor
  }
}

/**
 * Pianifica i timer client-side per gli impegni della settimana corrente con notifica abilitata.
 * Restituisce una funzione di cleanup per annullare i timeout attivi.
 */
export function scheduleWeekNotifications(
  events: AgendaEvent[],
  onFallbackToast?: (event: AgendaEvent) => void
): () => void {
  const now = Date.now();
  const timers: number[] = [];
  const notifiedMap = loadNotifiedMap();

  for (const event of events) {
    if (!event.notifyEnabled) continue;
    const targetMs = computeNotificationTimestamp(event);
    if (targetMs === null) continue;

    const key = getNotificationKey(event);
    if (notifiedMap[key]) continue;

    const delayMs = targetMs - now;
    // Ignora notifiche già scadute da oltre 10 minuti o oltre 24 ore nel futuro (setTimeout max safe window)
    if (delayMs < -MAX_CATCHUP_MS || delayMs > 24 * 60 * 60 * 1000) {
      continue;
    }

    const trigger = () => {
      if (notifiedMap[key]) return;
      const latestMap = loadNotifiedMap();
      if (latestMap[key]) {
        notifiedMap[key] = latestMap[key];
        return;
      }
      const ts = Date.now();
      notifiedMap[key] = ts;
      latestMap[key] = ts;
      saveNotifiedMap(latestMap);
      void dispatchBrowserNotification(event);
      onFallbackToast?.(event);
    };

    if (delayMs <= 0) {
      trigger();
    } else {
      const timerId = window.setTimeout(trigger, delayMs);
      timers.push(timerId);
    }
  }

  return () => {
    timers.forEach((id) => window.clearTimeout(id));
  };
}
