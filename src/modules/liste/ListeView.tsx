import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createSharedList, joinSharedList } from './listeService';
import { SharedList } from './types';
import { CreateOrJoinSheet } from './CreateOrJoinSheet';
import { ListDetailSheet } from './ListDetailSheet';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { useToast } from '../../core/ui/Toast';
import { EmptyState } from '../../core/ui/EmptyState';
import { Skeleton } from '../../core/ui/Skeleton';
import { Button } from '../../core/ui/Button';
import { CheckSquare, Plus, Users, Copy, ChevronRight, Pin, Search, X } from 'lucide-react';

/**
 * Vista principale Liste Condivise:
 * - Checklist sincronizzate in tempo reale tramite Cloud Firestore
 * - Inviti veloci con codice a 6 caratteri
 * - Visualizzazione card compatta ad alta densità con opzione fissa in Home
 */
export const ListeView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile, updatePinnedList } = useAuth();
  const { showToast } = useToast();

  const { lists, listsLoaded, upsertListOptimistic } = useAppData();
  const isLoading = !listsLoaded;
  const [isCreateOrJoinOpen, setIsCreateOrJoinOpen] = useState(false);
  const [selectedList, setSelectedList] = useState<SharedList | null>(null);

  // Ricerca contestuale tra le liste (attivata da lente Header)
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ascolto dell'evento dalla testata Header
  useEffect(() => {
    const handleToggleSearch = () => {
      setIsSearchOpen((prev) => {
        const next = !prev;
        if (next) {
          setTimeout(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          }, 50);
        }
        return next;
      });
    };

    window.addEventListener('liste:toggle-search', handleToggleSearch);
    return () => window.removeEventListener('liste:toggle-search', handleToggleSearch);
  }, []);

  // Filtraggio liste in tempo reale per nome e per codice invito
  const filteredLists = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return lists;
    return lists.filter((list) => {
      const matchesName = list.name.toLowerCase().includes(q);
      const matchesCode = list.code.toLowerCase().includes(q);
      return matchesName || matchesCode;
    });
  }, [lists, searchQuery]);

  // Aggiorna la lista selezionata se è correntemente aperta
  useEffect(() => {
    setSelectedList((prev) => {
      if (!prev) return null;
      return lists.find((l) => l.code === prev.code) || prev;
    });
  }, [lists]);

  // Gestione apertura automatica lista da parametro URL (?open=CODICE)
  useEffect(() => {
    const openCode = searchParams.get('open');
    if (openCode && lists.length > 0) {
      const target = lists.find((l) => l.code === openCode);
      if (target) {
        setSelectedList(target);
        // Rimuove immediatamente il parametro ?open dall'URL per evitare loop di riapertura alla chiusura
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('open');
        setSearchParams(newParams, { replace: true });
      }
    }
  }, [searchParams, lists, setSearchParams]);

  const handleCloseDetail = () => {
    setSelectedList(null);
    if (searchParams.get('open')) {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('open');
      setSearchParams(newParams, { replace: true });
    }
  };

  const handleTogglePin = async (e: React.MouseEvent, list: SharedList) => {
    e.stopPropagation();
    if (!user) return;
    const isCurrentlyPinned = profile?.pinnedListCode === list.code;
    const newCode = isCurrentlyPinned ? null : list.code;
    try {
      await updatePinnedList(newCode);
    } catch {
      showToast({ message: 'Errore aggiornamento lista in Home.', type: 'danger' });
    }
  };

  const handleCreate = async (name: string) => {
    if (!user) return;
    const createdList = await createSharedList(name, user.uid, profile?.nickname || 'Utente');
    upsertListOptimistic(createdList);
  };

  const handleJoin = async (code: string) => {
    if (!user) return;
    const joinedList = await joinSharedList(code, user.uid, profile?.nickname || 'Utente');
    upsertListOptimistic(joinedList);
  };

  const handleCopyCode = async (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      showToast({ message: `Codice ${code} copiato negli appunti.`, type: 'info' });
    } catch {
      showToast({ message: `Codice lista: ${code}`, type: 'info' });
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 sm:py-6 space-y-6">
      {/* Testata Modulo Liste */}
      {isLoading && lists.length === 0 ? (
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-36 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      ) : lists.length === 0 ? (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-1 border border-border-subtle p-5 rounded-2xl shadow-subtle">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mod-liste/10 text-mod-liste border border-mod-liste/20 flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-text-main tracking-tight">
                Liste Condivise
              </h1>
              <p className="text-xs text-text-secondary mt-0.5">
                Checklist sincronizzate in tempo reale con collaboratori e familiari.
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOrJoinOpen(true)}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Crea o Partecipa
          </Button>
        </section>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-text-main tracking-tight">
              Le tue Liste ({filteredLists.length})
            </h1>
            {searchQuery && (
              <span className="text-xs text-text-muted font-medium">
                di {lists.length}
              </span>
            )}
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOrJoinOpen(true)}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            Nuova Lista
          </Button>
        </div>
      )}

      {/* Barra di ricerca liste (a comparsa su richiesta dalla lente Header) */}
      {(isSearchOpen || searchQuery) && lists.length > 0 && (
        <div className="relative animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-text-muted absolute left-3.5 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca per nome o codice lista (es. To do, AB12CD)..."
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-surface-1 border border-border-subtle hover:border-mod-liste/40 focus:border-mod-liste focus:ring-1 focus:ring-mod-liste text-xs sm:text-sm text-text-main placeholder:text-text-muted transition-colors outline-none shadow-subtle"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setIsSearchOpen(false);
              }}
              aria-label="Chiudi ricerca"
              className="absolute right-2.5 p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-2 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Griglia delle Liste */}
      {isLoading && lists.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ) : lists.length === 0 ? (
        <EmptyState
          title="Nessuna lista attiva"
          description="Crea una lista per la spesa, un viaggio o i task quotidiani, oppure unisciti a una checklist condivisa con un codice."
          icon={<CheckSquare className="w-6 h-6" aria-hidden="true" />}
          actionLabel="Crea la tua prima lista"
          onAction={() => setIsCreateOrJoinOpen(true)}
          accentColor="var(--mod-liste)"
        />
      ) : filteredLists.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-1 border border-border-subtle text-center flex flex-col items-center justify-center gap-3 shadow-subtle">
          <div className="w-10 h-10 rounded-xl bg-surface-2 flex items-center justify-center text-text-muted">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-main">Nessuna lista trovata</p>
            <p className="text-xs text-text-muted mt-0.5">
              Nessuna corrispondenza per &quot;{searchQuery}&quot;.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery('');
              setIsSearchOpen(false);
            }}
          >
            Azzera ricerca
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredLists.map((list) => {
            const memberCount = list.members ? list.members.length : 1;
            return (
              <article
                key={list.code}
                onClick={() => setSelectedList(list)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedList(list)}
                className="p-4 rounded-2xl bg-surface-1 hover:bg-surface-2/60 border border-border-subtle hover:border-mod-liste/40 cursor-pointer transition-colors shadow-subtle flex flex-col justify-between gap-4 group select-none pressable"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-bold text-text-main group-hover:text-mod-liste transition-colors truncate">
                        {list.name}
                      </h2>
                      {profile?.pinnedListCode === list.code && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-mod-liste/15 border border-mod-liste/30 text-[10px] font-bold text-mod-liste shrink-0">
                          <Pin className="w-2.5 h-2.5 fill-current" />
                          In Home
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleTogglePin(e, list)}
                        aria-label={profile?.pinnedListCode === list.code ? 'Rimuovi dalla Home' : 'Mostra nella Home'}
                        className={`p-1.5 rounded-xl border transition-colors pressable ${
                          profile?.pinnedListCode === list.code
                            ? 'bg-mod-liste/15 border-mod-liste text-mod-liste shadow-subtle'
                            : 'bg-surface-2 hover:bg-surface-3 border-border-subtle text-text-muted hover:text-mod-liste'
                        }`}
                      >
                        <Pin className={`w-3.5 h-3.5 ${profile?.pinnedListCode === list.code ? 'fill-current' : ''}`} />
                      </button>
                      <ChevronRight className="w-4 h-4 text-text-muted group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <Users className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                    <span>
                      {memberCount} {memberCount === 1 ? 'partecipante' : 'partecipanti'}
                    </span>
                  </div>
                </div>

                {/* Footer Card con Pillola Codice Condivisione */}
                <div className="flex items-center justify-between pt-3 border-t border-border-subtle text-xs">
                  <span className="text-[11px] text-text-muted font-medium">Codice:</span>
                  <button
                    onClick={(e) => handleCopyCode(e, list.code)}
                    aria-label={`Copia codice lista ${list.code}`}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border-subtle text-xs font-bold font-mono text-mod-liste tracking-wider uppercase tabular-nums transition-colors pressable"
                  >
                    <span>{list.code}</span>
                    <Copy className="w-3 h-3 text-text-muted" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modale Crea o Partecipa */}
      <CreateOrJoinSheet
        isOpen={isCreateOrJoinOpen}
        onClose={() => setIsCreateOrJoinOpen(false)}
        onCreate={handleCreate}
        onJoin={handleJoin}
      />

      {/* Modale Dettaglio Checklist della Lista Selezionata */}
      {selectedList && user && (
        <ListDetailSheet
          isOpen={Boolean(selectedList)}
          onClose={handleCloseDetail}
          list={selectedList}
          currentUid={user.uid}
        />
      )}
    </div>
  );
};
