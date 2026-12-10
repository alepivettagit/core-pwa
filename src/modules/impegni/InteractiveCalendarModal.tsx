import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  isSameDay,
  parseISO
} from 'date-fns';
import { it } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, X, Calendar as CalendarIcon } from 'lucide-react';
import { Button } from '../../core/ui/Button';
import { AgendaCategory, AgendaEvent } from './types';
import { subscribeWeekEvents } from './impegniService';

interface InteractiveCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDateISO: string;
  onSelectDate: (date: Date, dateISO: string) => void;
  events?: AgendaEvent[];
  categoriesById?: Map<string, AgendaCategory>;
  userId?: string;
}

const WEEKDAY_NAMES = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

/**
 * Modale Calendario Interattivo per Impegni:
 * - Navigazione mese/anno fluida
 * - Griglia completa Lunedì-Domenica
 * - Evidenziazione di Oggi, del giorno attivo e indicatore puntino per impegni
 * - Salto rapido a Oggi
 */
export const InteractiveCalendarModal: React.FC<InteractiveCalendarModalProps> = ({
  isOpen,
  onClose,
  selectedDateISO,
  onSelectDate,
  events = [],
  categoriesById,
  userId
}) => {
  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    try {
      return parseISO(selectedDateISO);
    } catch {
      return new Date();
    }
  });
  const [monthEvents, setMonthEvents] = useState<AgendaEvent[]>(events);

  // Sincronizza il mese se cambia la data selezionata
  useEffect(() => {
    if (selectedDateISO) {
      try {
        setCurrentMonth(parseISO(selectedDateISO));
      } catch {
        // Ignora date malformate
      }
    }
  }, [selectedDateISO]);

  // Chiusura con tasto Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const rangeStartISO = format(calendarStart, 'yyyy-MM-dd');
  const rangeEndISO = format(calendarEnd, 'yyyy-MM-dd');

  useEffect(() => {
    if (!isOpen || userId) return;
    setMonthEvents(events);
  }, [isOpen, userId, events]);

  useEffect(() => {
    if (!isOpen || !userId) return;

    const unsubscribe = subscribeWeekEvents(userId, rangeStartISO, rangeEndISO, (evts) => {
      setMonthEvents(evts);
    });
    return () => unsubscribe();
  }, [isOpen, userId, rangeStartISO, rangeEndISO]);

  const dayDotColors = useMemo(() => {
    const source = userId ? monthEvents : events;
    const map = new Map<string, string[]>();
    for (const evt of source) {
      const cat = evt.categoryId ? categoriesById?.get(evt.categoryId) : undefined;
      const color = cat ? cat.color : '__default__';
      const existing = map.get(evt.dateISO);
      if (!existing) {
        map.set(evt.dateISO, [color]);
      } else if (!existing.includes(color) && existing.length < 3) {
        existing.push(color);
      }
    }
    return map;
  }, [userId, monthEvents, events, categoriesById]);

  if (!isOpen) return null;

  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const activeDate = (() => {
    try {
      return parseISO(selectedDateISO);
    } catch {
      return new Date();
    }
  })();

  const monthTitle = format(currentMonth, 'MMMM yyyy', { locale: it });
  const capitalizedMonthTitle = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1);

  const handlePrevMonth = () => setCurrentMonth((prev) => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentMonth((prev) => addMonths(prev, 1));
  const handleGoToday = () => {
    const today = new Date();
    setCurrentMonth(today);
    const todayISO = format(today, 'yyyy-MM-dd');
    onSelectDate(today, todayISO);
    onClose();
  };

  const handleSelectDay = (day: Date) => {
    const dayISO = format(day, 'yyyy-MM-dd');
    onSelectDate(day, dayISO);
    onClose();
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 safe-x bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-surface-1 rounded-t-3xl sm:rounded-3xl border border-border-subtle shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-max(env(safe-area-inset-top,0px),12px)-12px)] sm:max-h-[85dvh] animate-slide-up"
        role="dialog"
        aria-modal="true"
        aria-label="Scegli giorno dal calendario"
      >
        {/* Testata Modale */}
        <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between gap-3 bg-surface-2/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-mod-impegni/15 text-mod-impegni flex items-center justify-center">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-text-main">
                Calendario Impegni
              </h2>
              <p className="text-[11px] text-text-muted">
                Tocca un giorno per visualizzarlo nell&apos;agenda
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi calendario"
            className="p-1.5 rounded-xl text-text-muted hover:text-text-main hover:bg-surface-2 transition-colors pressable"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra di Navigazione Mese e Tasto Oggi */}
        <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mese precedente"
              className="p-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-text-muted hover:text-text-main transition-colors pressable"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Mese successivo"
              className="p-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-text-muted hover:text-text-main transition-colors pressable"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-bold text-text-main tracking-tight ml-2">
              {capitalizedMonthTitle}
            </h3>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleGoToday}
            className="text-xs text-primary-text font-semibold px-2.5 py-1 h-auto"
          >
            Oggi
          </Button>
        </div>

        {/* Intestazione Giorni Settimana (Lun - Dom) */}
        <div className="px-5 pt-2 grid grid-cols-7 gap-1 text-center select-none">
          {WEEKDAY_NAMES.map((name, idx) => (
            <span
              key={name}
              className={`text-[11px] font-bold uppercase py-1 ${
                idx >= 5 ? 'text-mod-impegni/70' : 'text-text-muted'
              }`}
            >
              {name}
            </span>
          ))}
        </div>

        {/* Griglia Giorni del Calendario */}
        <div className="px-5 pb-5 pt-1 grid grid-cols-7 gap-1 select-none">
          {calendarDays.map((day) => {
            const isCurrentMonth = isSameMonth(day, monthStart);
            const isSelected = isSameDay(day, activeDate);
            const isDayToday = isToday(day);
            const dayISO = format(day, 'yyyy-MM-dd');
            const dotColors = dayDotColors.get(dayISO) ?? [];

            return (
              <button
                key={dayISO}
                type="button"
                onClick={() => handleSelectDay(day)}
                className={`h-11 sm:h-10 rounded-xl flex flex-col items-center justify-center relative transition-colors pressable ${
                  isSelected
                    ? 'bg-primary text-on-primary shadow-subtle font-bold scale-[1.02]'
                    : isDayToday
                    ? 'border-2 border-primary text-primary-text font-bold bg-primary/15'
                    : isCurrentMonth
                    ? 'text-text-main hover:bg-surface-2 font-medium'
                    : 'text-text-muted/35 hover:bg-surface-2/40'
                }`}
              >
                <span className="text-xs sm:text-sm leading-none tabular-nums">
                  {format(day, 'd')}
                </span>

                {/* Puntini indicatori presenza impegni (colorati per categoria stile Apple Calendar) */}
                {dotColors.length > 0 && (
                  <span className="flex items-center justify-center gap-0.5 mt-1" aria-hidden="true">
                    {dotColors.map((col) => (
                      <span
                        key={col}
                        className={`w-1.5 h-1.5 rounded-full ${
                          col === '__default__'
                            ? isSelected
                              ? 'bg-on-primary'
                              : isDayToday
                              ? 'bg-primary-text'
                              : 'bg-mod-impegni'
                            : isSelected
                            ? 'ring-1 ring-on-primary/60'
                            : ''
                        }`}
                        style={col !== '__default__' ? { backgroundColor: col } : undefined}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
};
