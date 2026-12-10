import React, { useState, useEffect } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import {
  AgendaCategory,
  AgendaEvent,
  AgendaSlot,
  AGENDA_SLOTS,
  EVENT_REPEAT_OPTIONS,
  EventRepeat,
  NOTIFY_LEAD_OPTIONS,
} from './types';
import { Bell, Repeat, Trash2, Tag } from 'lucide-react';
import { formatItalianDate } from './calendarEngine';
import { requestAgendaNotificationPermission } from './impegniNotifications';

interface EventEditSheetProps {
  isOpen: boolean;
  onClose: () => void;
  dateISO: string;
  initialSlot: AgendaSlot;
  existingEvent?: AgendaEvent | null;
  categories?: AgendaCategory[];
  onOpenManageCategories?: () => void;
  onSave: (event: Omit<AgendaEvent, 'id'>, id?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const EventEditSheet: React.FC<EventEditSheetProps> = ({
  isOpen,
  onClose,
  dateISO,
  initialSlot,
  existingEvent,
  categories = [],
  onOpenManageCategories,
  onSave,
  onDelete,
}) => {
  const [slot, setSlot] = useState<AgendaSlot>(initialSlot);
  const [time, setTime] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [repeat, setRepeat] = useState<EventRepeat>('once');
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [notifyMinutesBefore, setNotifyMinutesBefore] = useState(15);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (existingEvent) {
      setSlot(existingEvent.slot);
      setTime(existingEvent.time || '');
      setTitle(existingEvent.title);
      setCategoryId(existingEvent.categoryId || '');
      setRepeat(existingEvent.repeat ?? 'once');
      setNotifyEnabled(Boolean(existingEvent.notifyEnabled));
      setNotifyMinutesBefore(existingEvent.notifyMinutesBefore ?? 15);
    } else {
      setSlot(initialSlot);
      setTime('');
      setTitle('');
      setCategoryId('');
      setRepeat('once');
      setNotifyEnabled(false);
      setNotifyMinutesBefore(15);
    }
    setPermissionDenied(
      typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'denied'
    );
    setError('');
  }, [existingEvent, initialSlot, isOpen]);

  const handleToggleNotify = async (checked: boolean) => {
    setNotifyEnabled(checked);
    if (checked) {
      const perm = await requestAgendaNotificationPermission();
      setPermissionDenied(perm === 'denied');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Inserisci una descrizione per l'impegno.");
      return;
    }

    setLoading(true);
    try {
      await onSave(
        {
          dateISO: existingEvent?.originDateISO ?? dateISO,
          originDateISO: existingEvent?.originDateISO,
          slot,
          time: time.trim() || undefined,
          title: title.trim(),
          categoryId: categoryId || undefined,
          repeat,
          isRecurring: repeat !== 'once',
          notifyEnabled,
          notifyMinutesBefore: notifyEnabled ? notifyMinutesBefore : undefined,
        },
        existingEvent?.id
      );
      onClose();
    } catch (err) {
      console.error(err);
      setError('Errore durante il salvataggio.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!existingEvent || !onDelete) return;
    setLoading(true);
    try {
      await onDelete(existingEvent.id);
      onClose();
    } catch (err) {
      console.error(err);
      setError("Errore durante l'eliminazione.");
    } finally {
      setLoading(false);
    }
  };

  const sheetDescription = existingEvent?.originDateISO && existingEvent.originDateISO !== dateISO
    ? `${formatItalianDate(dateISO)} • Serie dal ${formatItalianDate(existingEvent.originDateISO)}`
    : formatItalianDate(dateISO);

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={existingEvent ? 'Modifica Impegno' : 'Nuovo Impegno'}
      description={sheetDescription}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-3 my-1">
        {/* Selettore Fascia Oraria */}
        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1.5">
            Fascia della giornata
          </label>
          <div className="grid grid-cols-3 gap-2">
            {AGENDA_SLOTS.map((s) => {
              const isSelected = slot === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlot(s.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-medium transition-colors pressable ${
                    isSelected
                      ? 'bg-surface-2 border-border-strong text-text-main shadow-subtle'
                      : 'bg-surface-1/40 border-border-subtle text-text-muted hover:text-text-main'
                  }`}
                  style={{
                    borderColor: isSelected ? s.borderColor : undefined,
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selettore Categoria (opz.) */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
              <Tag className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
              <span>Categoria (opz.)</span>
            </label>
            {onOpenManageCategories && (
              <button
                type="button"
                onClick={onOpenManageCategories}
                className="text-[11px] font-semibold text-primary-text hover:underline pressable"
              >
                {categories.length === 0 ? '+ Crea categoria' : 'Gestisci'}
              </button>
            )}
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryId('')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors pressable ${
                  categoryId === ''
                    ? 'bg-surface-2 border-border-strong text-text-main shadow-subtle'
                    : 'bg-surface-1/40 border-border-subtle text-text-muted hover:text-text-main'
                }`}
              >
                <span>Nessuna</span>
              </button>
              {categories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors pressable ${
                      isSelected
                        ? 'text-text-main shadow-subtle font-semibold'
                        : 'bg-surface-1/40 border-border-subtle text-text-muted hover:text-text-main'
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: `${cat.color}20`,
                            borderColor: cat.color,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[140px]">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-text-muted">
              Nessuna categoria creata. Usa &ldquo;+ Crea categoria&rdquo; per aggiungerne una.
            </p>
          )}
        </div>

        {/* Riga compatta Orario + Ripetizione */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <label htmlFor="event-time" className="block text-xs font-semibold text-text-secondary truncate">
                Orario (opz.)
              </label>
              {time && (
                <button
                  type="button"
                  onClick={() => setTime('')}
                  aria-label="Rimuovi orario"
                  className="text-[11px] font-semibold text-danger hover:underline shrink-0 pressable"
                >
                  Rimuovi
                </button>
              )}
            </div>
            <input
              id="event-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full h-10 min-w-0 max-w-full appearance-none bg-surface-2 border border-border-subtle rounded-xl px-2.5 sm:px-3 py-2 text-sm text-text-main tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="event-repeat" className="block text-xs font-semibold text-text-secondary mb-1 truncate">
              Ripetizione
            </label>
            <div className="relative">
              <Repeat
                className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="event-repeat"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as EventRepeat)}
                className="w-full h-10 min-w-0 bg-surface-2 border border-border-subtle rounded-xl pl-8 pr-2.5 py-2 text-sm text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors appearance-none cursor-pointer"
              >
                {EVENT_REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Riga compatta Notifica + Preavviso inline */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-2/80 border border-border-subtle">
            <label
              htmlFor="event-notify"
              className="flex items-center gap-2 cursor-pointer select-none min-w-0"
            >
              <input
                id="event-notify"
                type="checkbox"
                checked={notifyEnabled}
                onChange={(e) => void handleToggleNotify(e.target.checked)}
                className="w-4 h-4 rounded accent-primary border-border-strong cursor-pointer shrink-0"
              />
              <Bell
                className={`w-3.5 h-3.5 shrink-0 ${
                  notifyEnabled ? 'text-primary-text' : 'text-text-muted'
                }`}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-text-main truncate">
                Notifica
              </span>
            </label>

            {notifyEnabled && (
              <select
                aria-label="Quanto prima notificare"
                value={notifyMinutesBefore}
                onChange={(e) => setNotifyMinutesBefore(Number(e.target.value))}
                className="bg-surface-1 border border-border-strong rounded-lg px-2.5 py-1 text-xs font-medium text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
              >
                {NOTIFY_LEAD_OPTIONS.map((opt) => (
                  <option key={opt.minutes} value={opt.minutes}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {notifyEnabled && permissionDenied && (
            <p className="text-[11px] text-warning px-1">
              Notifiche bloccate nel browser: abilita i permessi del sito per riceverle.
            </p>
          )}
        </div>

        {/* Descrizione / Titolo Impegno */}
        <div>
          <label htmlFor="event-title" className="block text-xs font-semibold text-text-secondary mb-1">
            Descrizione impegno
          </label>
          <textarea
            id="event-title"
            rows={2}
            placeholder="Es. Visita medica, Riunione progetto, Spesa…"
            value={title}
            maxLength={140}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            className="w-full bg-surface-2 border border-border-subtle rounded-xl p-2.5 text-sm text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors resize-none placeholder:text-text-muted"
            autoFocus
          />
          {error && <p role="alert" className="text-xs text-danger mt-1 font-medium">{error}</p>}
        </div>

        {/* Azioni del Foglio */}
        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-border-subtle">
          {existingEvent && onDelete ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={loading}
              onClick={handleDelete}
              icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Elimina
            </Button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Annulla
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={loading}>
              {existingEvent ? 'Salva Modifiche' : 'Aggiungi Impegno'}
            </Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
};
