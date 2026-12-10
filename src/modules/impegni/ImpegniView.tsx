import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  getWeekDays,
  shiftWeek,
  formatWeekRange,
  getWeekNumber,
  getTodayISO
} from './calendarEngine';
import {
  subscribeWeekEvents,
  saveAgendaEvent,
  deleteAgendaEvent,
  saveAgendaCategories,
} from './impegniService';
import { AgendaEvent, AgendaSlot, AgendaCategory } from './types';
import { DayColumn } from './DayColumn';
import { EventEditSheet } from './EventEditSheet';
import { InteractiveCalendarModal } from './InteractiveCalendarModal';
import { ManageAgendaCategoriesSheet } from './ManageAgendaCategoriesSheet';
import { buildAgendaCategoryMap } from './categoryHelpers';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { ChevronLeft, ChevronRight, CalendarDays, Tag } from 'lucide-react';
import { Button } from '../../core/ui/Button';
import { Badge } from '../../core/ui/Badge';
import { dataCache } from '../../core/lib/dataCache';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

/**
 * Vista Agenda Settimanale:
 * - Vista desktop sincronizzata a 7 colonne (Lunedì-Domenica)
 * - Vista mobile con barra selettrice a 7 pillole e indicatore puntino
 * - Barra di navigazione delle settimane posizionata in basso sotto i giorni
 * - Fasce orarie (Mattina, Pomeriggio, Sera) a contrasto elevato e riposante
 */
export const ImpegniView: React.FC = () => {
  const { user } = useAuth();

  const [referenceDate, setReferenceDate] = useState<Date>(new Date());

  // Giorni della settimana corrente (da Lunedì a Domenica)
  const weekDays = useMemo(() => getWeekDays(referenceDate), [referenceDate]);
  const startISO = weekDays[0].dateISO;
  const endISO = weekDays[6].dateISO;
  const rangeKey = `${startISO}_${endISO}`;
  const weekNum = getWeekNumber(referenceDate);

  const {
    currentWeekEvents,
    currentWeekRangeKey,
    agendaCategories,
    setAgendaCategoriesOptimistic,
  } = useAppData();
  const isCurrentWeek = rangeKey === currentWeekRangeKey;

  const [otherWeekEvents, setOtherWeekEvents] = useState<AgendaEvent[]>(() =>
    user && !isCurrentWeek ? dataCache.getAgendaEvents(user.uid, rangeKey) ?? [] : []
  );
  const events = isCurrentWeek ? currentWeekEvents : otherWeekEvents;

  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const categoriesById = useMemo(
    () => buildAgendaCategoryMap(agendaCategories),
    [agendaCategories]
  );

  // Se la categoria filtrata viene eliminata, resetta su 'all'
  useEffect(() => {
    if (selectedCategoryFilter !== 'all' && !categoriesById.has(selectedCategoryFilter)) {
      setSelectedCategoryFilter('all');
    }
  }, [selectedCategoryFilter, categoriesById]);

  const filteredEvents = useMemo(() => {
    if (selectedCategoryFilter === 'all') return events;
    return events.filter((e) => e.categoryId === selectedCategoryFilter);
  }, [events, selectedCategoryFilter]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, AgendaEvent[]>();
    for (const evt of filteredEvents) {
      const bucket = map.get(evt.dateISO);
      if (bucket) {
        bucket.push(evt);
      } else {
        map.set(evt.dateISO, [evt]);
      }
    }
    return map;
  }, [filteredEvents]);

  // Giorno attivo su mobile (default: oggi se nella settimana corrente, altrimenti lunedì)
  const [activeMobileDayISO, setActiveMobileDayISO] = useState<string>(() => {
    const today = getTodayISO();
    const hasToday = weekDays.some((d) => d.dateISO === today);
    return hasToday ? today : weekDays[0].dateISO;
  });
  const [showFullWeekMobile, setShowFullWeekMobile] = useState(false);

  // Modale creazione/modifica
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [sheetDateISO, setSheetDateISO] = useState(getTodayISO());
  const [sheetSlot, setSheetSlot] = useState<AgendaSlot>('mattina');
  const [editingEvent, setEditingEvent] = useState<AgendaEvent | null>(null);

  // Modale Calendario Interattivo aperto dalla barra superiore o da azione
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);

  // Modale Gestione Categorie Impegni (CRUD)
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);

  useEffect(() => {
    const handleOpenCalendar = () => {
      setIsCalendarModalOpen(true);
    };

    window.addEventListener('impegni:open-calendar', handleOpenCalendar);
    return () => window.removeEventListener('impegni:open-calendar', handleOpenCalendar);
  }, []);

  const handleSelectDateFromCalendar = (date: Date, dateISO: string) => {
    setReferenceDate(date);
    setActiveMobileDayISO(dateISO);
  };

  // Sincronizzazione real-time Firestore per settimane diverse da quella corrente (già in DataContext)
  useEffect(() => {
    if (!user || isCurrentWeek) return;

    if (dataCache.hasAgendaEvents(user.uid, rangeKey)) {
      setOtherWeekEvents(dataCache.getAgendaEvents(user.uid, rangeKey)!);
    }

    const unsubscribe = subscribeWeekEvents(user.uid, startISO, endISO, (evts) => {
      dataCache.setAgendaEvents(user.uid, rangeKey, evts);
      setOtherWeekEvents(evts);
    });

    return () => {
      unsubscribe();
    };
  }, [user, isCurrentWeek, startISO, endISO, rangeKey]);

  const syncMobileDayForDate = (targetDate: Date) => {
    const days = getWeekDays(targetDate);
    const today = getTodayISO();
    const hasToday = days.some((d) => d.dateISO === today);
    setActiveMobileDayISO(hasToday ? today : days[0].dateISO);
  };

  const handlePrevWeek = () => {
    setReferenceDate((prev) => {
      const next = shiftWeek(prev, -1);
      syncMobileDayForDate(next);
      return next;
    });
  };

  const handleNextWeek = () => {
    setReferenceDate((prev) => {
      const next = shiftWeek(prev, 1);
      syncMobileDayForDate(next);
      return next;
    });
  };

  const handleCurrentWeek = () => {
    const today = new Date();
    setReferenceDate(today);
    setActiveMobileDayISO(getTodayISO());
  };

  const handleOpenAdd = useCallback((dateISO: string, slot: AgendaSlot) => {
    setSheetDateISO(dateISO);
    setSheetSlot(slot);
    setEditingEvent(null);
    setIsSheetOpen(true);
  }, []);

  const handleOpenEdit = useCallback((event: AgendaEvent) => {
    setSheetDateISO(event.dateISO);
    setSheetSlot(event.slot);
    setEditingEvent(event);
    setIsSheetOpen(true);
  }, []);

  const handleSave = async (eventData: Omit<AgendaEvent, 'id'>, id?: string) => {
    if (!user) return;
    await saveAgendaEvent(user.uid, eventData, id);
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    await deleteAgendaEvent(user.uid, id);
  };

  const handleSaveCategories = async (next: AgendaCategory[]) => {
    if (!user) return;
    await saveAgendaCategories(user.uid, next);
    setAgendaCategoriesOptimistic(next);
  };

  const activeMobileDay = weekDays.find((d) => d.dateISO === activeMobileDayISO) || weekDays[0];
  const emptyDayEvents = useMemo<AgendaEvent[]>(() => [], []);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col lg:min-h-full space-y-4 lg:pb-4">
      {/* VISTA MOBILE & LANDSCAPE COMPATTO (<1024px): Selettore a 7 pillole + Giorno Singolo */}
      <div className="flex lg:hidden flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-text-main capitalize">
              {format(referenceDate, 'MMMM yyyy', { locale: it })}
            </span>
            <Badge variant="warning" size="sm">
              Sett. {weekNum}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {!weekDays.some((d) => d.dateISO === getTodayISO()) && (
              <button
                type="button"
                onClick={handleCurrentWeek}
                className="text-xs font-semibold text-primary-text hover:opacity-80 transition-colors pressable"
              >
                Vai a Oggi
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsCategoriesOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-1 hover:bg-surface-2 border border-border-subtle text-[11px] font-semibold text-text-main transition-colors pressable"
            >
              <Tag className="w-3 h-3 text-mod-impegni" aria-hidden="true" />
              <span>Categorie</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 select-none">
          <button
            type="button"
            onClick={handlePrevWeek}
            aria-label="Settimana precedente"
            className="p-2 rounded-xl bg-surface-1 hover:bg-surface-2 border border-border-subtle text-text-muted hover:text-text-main transition-colors pressable shrink-0 shadow-subtle"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex-1 grid grid-cols-7 gap-1 min-w-0 overflow-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {weekDays.map((day) => {
              const isSelected = day.dateISO === activeMobileDayISO;
              const dayHasEvents = (eventsByDay.get(day.dateISO)?.length ?? 0) > 0;

              return (
                <button
                  key={day.dateISO}
                  onClick={() => {
                    setActiveMobileDayISO(day.dateISO);
                    if (showFullWeekMobile) setShowFullWeekMobile(false);
                  }}
                  className={`w-full flex flex-col items-center py-2 px-0.5 rounded-xl transition-colors pressable min-w-0 ${
                    isSelected && !showFullWeekMobile
                      ? 'bg-primary text-on-primary shadow-subtle'
                      : 'bg-surface-1 border border-border-subtle text-text-muted hover:text-text-main'
                  }`}
                >
                  <span className="text-[10px] uppercase font-semibold leading-none">
                    {day.shortDay}
                  </span>
                  <span className="text-sm font-bold tabular-nums mt-1 leading-none">
                    {day.dayNumber}
                  </span>
                  {/* Puntino indicatore presenza impegni */}
                  <span
                    className={`w-1 h-1 rounded-full mt-1.5 ${
                      dayHasEvents
                        ? isSelected && !showFullWeekMobile
                          ? 'bg-on-primary'
                          : 'bg-mod-impegni'
                        : 'opacity-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleNextWeek}
            aria-label="Settimana successiva"
            className="p-2 rounded-xl bg-surface-1 hover:bg-surface-2 border border-border-subtle text-text-muted hover:text-text-main transition-colors pressable shrink-0 shadow-subtle"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Vista Giorno Singolo oppure Intera Settimana impilata (solo schermi <1024px) */}
        {showFullWeekMobile ? (
          <div className="flex flex-col gap-3">
            {weekDays.map((day) => (
              <DayColumn
                key={day.dateISO}
                day={day}
                events={eventsByDay.get(day.dateISO) ?? emptyDayEvents}
                categoriesById={categoriesById}
                onAddEvent={handleOpenAdd}
                onEditEvent={handleOpenEdit}
              />
            ))}
          </div>
        ) : (
          <div>
            <DayColumn
              day={activeMobileDay}
              events={eventsByDay.get(activeMobileDay.dateISO) ?? emptyDayEvents}
              categoriesById={categoriesById}
              onAddEvent={handleOpenAdd}
              onEditEvent={handleOpenEdit}
            />
          </div>
        )}

        {/* Pulsante in basso per alternare tra giorno singolo e intera settimana impilata */}
        <div className="pt-1 flex justify-center">
          <button
            type="button"
            onClick={() => setShowFullWeekMobile((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-1 hover:bg-surface-2 border border-border-strong text-xs font-semibold text-text-main shadow-subtle transition-colors pressable"
          >
            <CalendarDays className="w-3.5 h-3.5 text-mod-impegni" aria-hidden="true" />
            <span>
              {showFullWeekMobile ? 'Mostra giorno singolo' : "Visualizza l'intera settimana"}
            </span>
          </button>
        </div>
      </div>

      {/* VISTA DESKTOP (>=1024px): Testata Settimana con Frecce di Navigazione in Cima */}
      <div className="hidden lg:flex items-center justify-between gap-3 shrink-0 bg-surface-1 border border-border-subtle px-4 py-2.5 rounded-2xl shadow-subtle">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-bold text-text-main tracking-tight tabular-nums">
            {formatWeekRange(referenceDate)}
          </span>
          <Badge variant="warning" size="sm">
            Sett. {weekNum}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCurrentWeek}
            className="text-xs text-primary-text hover:opacity-80 font-semibold px-2 py-1 h-auto"
          >
            Oggi
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsCategoriesOpen(true)}
            className="p-2 px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-text-main border border-border-subtle transition-colors pressable flex items-center gap-1.5 text-xs font-semibold mr-1"
          >
            <Tag className="w-3.5 h-3.5 text-mod-impegni" aria-hidden="true" />
            <span>Categorie</span>
          </button>
          <button
            type="button"
            onClick={handlePrevWeek}
            aria-label="Settimana precedente"
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-text-main border border-border-subtle transition-colors pressable flex items-center gap-1 text-xs font-semibold"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Prec</span>
          </button>
          <button
            type="button"
            onClick={handleNextWeek}
            aria-label="Settimana successiva"
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-text-main border border-border-subtle transition-colors pressable flex items-center gap-1 text-xs font-semibold"
          >
            <span>Succ</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Barra filtro per categoria (visibile solo se l'utente ha creato almeno 1 categoria) */}
      {agendaCategories.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 select-none">
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter('all')}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors shrink-0 pressable ${
              selectedCategoryFilter === 'all'
                ? 'bg-primary text-on-primary border-primary shadow-subtle'
                : 'bg-surface-1 border-border-subtle text-text-muted hover:text-text-main'
            }`}
          >
            Tutte
          </button>
          {agendaCategories.map((cat) => {
            const isSelected = selectedCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryFilter(isSelected ? 'all' : cat.id)}
                style={
                  isSelected
                    ? {
                        backgroundColor: `${cat.color}24`,
                        borderColor: cat.color,
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors shrink-0 pressable ${
                  isSelected
                    ? 'text-text-main shadow-subtle'
                    : 'bg-surface-1 border-border-subtle text-text-muted hover:text-text-main'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* VISTA DESKTOP (>=1024px): Griglia a 7 Colonne con righe fasce orarie allineate */}
      <div className="hidden lg:grid grid-cols-7 lg:grid-rows-[auto_minmax(72px,1fr)_minmax(72px,1fr)_minmax(72px,1fr)] gap-3 flex-1">
        {weekDays.map((day) => (
          <DayColumn
            key={day.dateISO}
            day={day}
            events={eventsByDay.get(day.dateISO) ?? emptyDayEvents}
            categoriesById={categoriesById}
            onAddEvent={handleOpenAdd}
            onEditEvent={handleOpenEdit}
          />
        ))}
      </div>

      {/* Modale Inserimento / Modifica Impegno */}
      {isSheetOpen && (
        <EventEditSheet
          isOpen={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
          dateISO={sheetDateISO}
          initialSlot={sheetSlot}
          existingEvent={editingEvent}
          categories={agendaCategories}
          onOpenManageCategories={() => setIsCategoriesOpen(true)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}

      {/* Modale Calendario Interattivo Mese */}
      {isCalendarModalOpen && (
        <InteractiveCalendarModal
          isOpen={isCalendarModalOpen}
          onClose={() => setIsCalendarModalOpen(false)}
          selectedDateISO={activeMobileDayISO}
          onSelectDate={handleSelectDateFromCalendar}
          events={events}
          categoriesById={categoriesById}
          userId={user?.uid}
        />
      )}

      {/* Modale Gestione Categorie Impegni (CRUD) */}
      {isCategoriesOpen && (
        <ManageAgendaCategoriesSheet
          isOpen={isCategoriesOpen}
          onClose={() => setIsCategoriesOpen(false)}
          categories={agendaCategories}
          onSaveCategories={handleSaveCategories}
        />
      )}
    </div>
  );
};
