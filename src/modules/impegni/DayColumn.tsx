import React, { useMemo } from 'react';
import { DayInfo } from './calendarEngine';
import { AgendaCategory, AgendaEvent, AgendaSlot, AGENDA_SLOTS } from './types';
import { sortEventsByTime } from './impegniService';
import { Plus, Clock, Sun, Sunset, Moon, Bell, Repeat } from 'lucide-react';

interface DayColumnProps {
  day: DayInfo;
  events: AgendaEvent[];
  categoriesById?: Map<string, AgendaCategory>;
  onAddEvent: (dateISO: string, slot: AgendaSlot) => void;
  onEditEvent: (event: AgendaEvent) => void;
}

const getSlotIcon = (slotId: AgendaSlot) => {
  switch (slotId) {
    case 'mattina':
      return <Sun className="w-3.5 h-3.5 text-warning" aria-hidden="true" />;
    case 'pome':
      return <Sunset className="w-3.5 h-3.5 text-slot-pome" aria-hidden="true" />;
    case 'sera':
      return <Moon className="w-3.5 h-3.5 text-mod-palestra" aria-hidden="true" />;
  }
};

/**
 * Colonna del giorno della settimana con grafica sobria e riposante.
 */
export const DayColumn: React.FC<DayColumnProps> = React.memo(({
  day,
  events,
  categoriesById,
  onAddEvent,
  onEditEvent,
}) => {
  const eventsBySlot = useMemo(() => {
    const grouped: Record<AgendaSlot, AgendaEvent[]> = {
      mattina: [],
      pome: [],
      sera: [],
    };
    for (const evt of events) {
      if (grouped[evt.slot]) {
        grouped[evt.slot].push(evt);
      }
    }
    return {
      mattina: sortEventsByTime(grouped.mattina),
      pome: sortEventsByTime(grouped.pome),
      sera: sortEventsByTime(grouped.sera),
    };
  }, [events]);

  return (
    <div
      className={`flex flex-col lg:row-span-4 lg:grid lg:grid-rows-subgrid bg-surface-1 rounded-2xl top-highlight shadow-card transition-colors lg:min-h-full ${
        day.isToday
          ? 'border-primary ring-1 ring-primary/30'
          : 'hover:border-border-strong'
      }`}
    >
      {/* Intestazione del giorno */}
      <div
        className={`px-3 py-2.5 flex items-center justify-between border-b transition-colors rounded-t-2xl ${
          day.isToday ? 'bg-primary/10 border-primary/20' : 'bg-surface-2/30 border-border-subtle'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-bold text-text-main">{day.dayName}</span>
          <span className="text-xs text-text-muted font-mono font-semibold tabular-nums">
            {day.dayNumber}
          </span>
        </div>
        {day.isToday && (
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary text-on-primary">
            Oggi
          </span>
        )}
      </div>

      {/* 3 Fasce Orarie (Mattina, Pomeriggio, Sera): 3 colonne affiancate in landscape mobile, impilate in portrait e desktop */}
      <div className="p-2 flex-1 grid grid-cols-1 sm:grid-cols-3 lg:row-span-3 lg:grid-cols-1 lg:grid-rows-subgrid gap-2">
        {AGENDA_SLOTS.map((slotConfig) => {
          const slotEvents = eventsBySlot[slotConfig.id];

          return (
            <div
              key={slotConfig.id}
              className="bg-surface-2/30 hover:bg-surface-2/50 rounded-xl p-2.5 border border-border-subtle transition-colors flex flex-col min-h-[72px]"
            >
              <div>
                {/* Header della fascia oraria */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {getSlotIcon(slotConfig.id)}
                    <span className="text-xs font-semibold text-text-muted tracking-tight">
                      {slotConfig.label}
                    </span>
                  </div>
                  <button
                    onClick={() => onAddEvent(day.dateISO, slotConfig.id)}
                    aria-label={`Aggiungi impegno per ${slotConfig.label}`}
                    className="p-1 rounded-md text-text-muted hover:text-text-main hover:bg-surface-3 transition-colors pressable"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Lista impegni */}
                <div className="space-y-1.5">
                  {slotEvents.map((evt) => {
                    const cat = evt.categoryId ? categoriesById?.get(evt.categoryId) : undefined;
                    return (
                      <div
                        key={`${evt.id}_${evt.dateISO}`}
                        onClick={() => onEditEvent(evt)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onEditEvent(evt)}
                        style={
                          cat
                            ? {
                                backgroundColor: `${cat.color}16`,
                                borderColor: `${cat.color}40`,
                                borderLeftColor: cat.color,
                                borderLeftWidth: '3px',
                              }
                            : undefined
                        }
                        className="group p-2 rounded-lg bg-surface-1 hover:bg-surface-2 border border-border-subtle hover:border-border-strong cursor-pointer transition-colors pressable select-none"
                      >
                        {(evt.time || evt.notifyEnabled || (evt.repeat && evt.repeat !== 'once') || cat) && (
                          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-text-muted tabular-nums mb-0.5">
                            <span className="flex items-center gap-1 min-w-0">
                              {evt.time && (
                                <>
                                  <Clock className="w-3 h-3 text-primary-text shrink-0" aria-hidden="true" />
                                  <span>{evt.time}</span>
                                </>
                              )}
                              {cat && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate max-w-[110px]"
                                  style={{
                                    backgroundColor: `${cat.color}24`,
                                    color: cat.color,
                                  }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: cat.color }}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{cat.name}</span>
                                </span>
                              )}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              {evt.repeat && evt.repeat !== 'once' && (
                                <Repeat className="w-3 h-3 text-text-muted" aria-hidden="true" />
                              )}
                              {evt.notifyEnabled && (
                                <Bell className="w-3 h-3 text-primary-text" aria-hidden="true" />
                              )}
                            </span>
                          </div>
                        )}
                        <p className="text-xs text-text-main font-medium leading-snug break-words">
                          {evt.title}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
