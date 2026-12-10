import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Skeleton } from '../../core/ui/Skeleton';
import { dataCache } from '../../core/lib/dataCache';
import { SharedList, ListItem, LocalListPrefs } from './types';
import {
  subscribeListItems,
  addListItem,
  updateListItem,
  updateListItemYoutubeMeta,
  toggleItemChecked,
  softDeleteItem,
  restoreItem,
  uncheckAllItems,
  softDeleteCompletedItems,
  leaveSharedList,
  deleteSharedList
} from './listeService';
import { getMemberColor } from '../../core/lib/memberColor';
import {
  extractYoutubeVideoId,
  extractYoutubeUrl,
  stripYoutubeUrls,
  formatVideoDuration,
} from './youtube';
import { fetchYoutubeMetadata, useYoutubeMetadata } from './youtubeMetadataService';
import { YoutubeVideoCard } from './YoutubeVideoCard';
import { linkifyText } from './linkify';
import { useToast } from '../../core/ui/Toast';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import {
  Plus,
  Trash2,
  RotateCcw,
  Check,
  LogOut,
  User,
  ChevronDown,
  Pin,
  Pencil,
  X
} from 'lucide-react';

interface CompletedItemRowProps {
  item: ListItem;
  onToggle: (item: ListItem) => void;
  onDelete: (item: ListItem) => void;
}

const CompletedItemRow: React.FC<CompletedItemRowProps> = ({ item, onToggle, onDelete }) => {
  const combinedText = `${item.text} ${item.note || ''}`.trim();
  const ytId = extractYoutubeVideoId(combinedText);
  const { meta } = useYoutubeMetadata(ytId, item.youtube);
  const cleanText = ytId ? stripYoutubeUrls(item.text) : item.text;
  const durationLabel = ytId ? formatVideoDuration(meta?.durationSeconds) : null;

  const displayLabel = ytId
    ? cleanText
      ? `${cleanText} — ${meta?.title || 'Video YouTube'}`
      : meta?.title || 'Video YouTube'
    : item.text;

  return (
    <div className="p-2.5 rounded-xl bg-surface-1 border border-border-subtle flex items-start justify-between gap-3 text-xs">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <button
          onClick={() => onToggle(item)}
          aria-label={`Riattiva ${displayLabel}`}
          className="w-4 h-4 mt-0.5 rounded-[6px] bg-success/80 text-black flex items-center justify-center shrink-0 squircle-check"
        >
          <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
        </button>
        <span className="line-through text-text-muted break-words leading-snug flex-1 min-w-0 opacity-80">
          {displayLabel}
          {durationLabel ? ` (${durationLabel})` : ''}
        </span>
      </div>

      <button
        onClick={() => onDelete(item)}
        aria-label={`Elimina ${displayLabel}`}
        className="text-text-muted hover:text-danger p-1 shrink-0 pressable"
      >
        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

interface ListDetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  list: SharedList;
  currentUid: string;
}

export const ListDetailSheet: React.FC<ListDetailSheetProps> = ({
  isOpen,
  onClose,
  list,
  currentUid,
}) => {
  const [items, setItems] = useState<ListItem[]>(() =>
    dataCache.getListItems(currentUid, list.code) ?? []
  );
  const [isLoadingItems, setIsLoadingItems] = useState<boolean>(() =>
    !dataCache.hasListItems(currentUid, list.code)
  );
  const [newText, setNewText] = useState('');
  const [loadingAdd, setLoadingAdd] = useState(false);
  const [prefs, setPrefs] = useState<LocalListPrefs>(() => {
    try {
      const raw = localStorage.getItem(`core_list_prefs_${list.code}`);
      if (raw) {
        return JSON.parse(raw);
      }
      return { sortMode: 'manual', dateDir: 'desc' };
    } catch {
      return { sortMode: 'manual', dateDir: 'desc' };
    }
  });
  const [animatingCheckIds, setAnimatingCheckIds] = useState<Set<string>>(() => new Set());
  const [confirmDeleteList, setConfirmDeleteList] = useState(false);
  const [isDeletingList, setIsDeletingList] = useState(false);
  const [isLeavingList, setIsLeavingList] = useState(false);
  const checkTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingCheckFlushesRef = useRef<Map<string, () => void>>(new Map());

  const flushPendingChecks = () => {
    checkTimersRef.current.forEach((timer) => clearTimeout(timer));
    checkTimersRef.current.clear();
    pendingCheckFlushesRef.current.forEach((flushFn) => flushFn());
    pendingCheckFlushesRef.current.clear();
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`core_list_prefs_${list.code}`);
      setPrefs(raw ? JSON.parse(raw) : { sortMode: 'manual', dateDir: 'desc' });
    } catch {
      setPrefs({ sortMode: 'manual', dateDir: 'desc' });
    }
  }, [list.code]);

  useEffect(() => {
    return () => {
      flushPendingChecks();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      flushPendingChecks();
      setAnimatingCheckIds(new Set());
    }
  }, [isOpen]);

  const { profile, updatePinnedList } = useAuth();
  const { removeListOptimistic } = useAppData();
  const { showToast } = useToast();

  const isPinned = profile?.pinnedListCode === list.code;

  const handleTogglePin = async () => {
    const newCode = isPinned ? null : list.code;
    try {
      await updatePinnedList(newCode);
    } catch {
      showToast({ message: 'Errore durante l\'aggiornamento della lista in Home.', type: 'danger' });
    }
  };

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const handleStartEdit = (item: ListItem) => {
    setEditingItemId(item.id);
    setEditText(item.text);
    setEditNote(item.note || '');
  };

  const handleCancelEdit = () => {
    setEditingItemId(null);
    setEditText('');
    setEditNote('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItemId) return;
    const trimmed = editText.trim();
    if (!trimmed) return;

    setSavingEdit(true);
    try {
      await updateListItem(list.code, editingItemId, trimmed, editNote);
      handleCancelEdit();
    } catch {
      showToast({ message: 'Errore durante la modifica dell\'elemento.', type: 'danger' });
    } finally {
      setSavingEdit(false);
    }
  };

  // Sincronizzazione real-time sottocollezione elementi
  useEffect(() => {
    setConfirmDeleteList(false);
    if (!isOpen) return;

    if (dataCache.hasListItems(currentUid, list.code)) {
      setItems(dataCache.getListItems(currentUid, list.code)!);
      setIsLoadingItems(false);
    } else {
      setItems([]);
      setIsLoadingItems(true);
    }

    const unsubscribe = subscribeListItems(
      list.code,
      (itemList) => {
        dataCache.setListItems(currentUid, list.code, itemList);
        setItems(itemList);
        setIsLoadingItems(false);
      },
      () => {
        setIsLoadingItems(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [list.code, isOpen, currentUid]);

  const savePrefs = (newPrefs: LocalListPrefs) => {
    setPrefs(newPrefs);
    try {
      localStorage.setItem(`core_list_prefs_${list.code}`, JSON.stringify(newPrefs));
    } catch {
      // Ignora quote storage
    }
  };

  const handleSetSortManual = () => {
    savePrefs({ ...prefs, sortMode: 'manual' });
  };

  const handleToggleDateSort = () => {
    if (prefs.sortMode !== 'date') {
      savePrefs({ ...prefs, sortMode: 'date', dateDir: 'desc' });
    } else {
      const nextDir = prefs.dateDir === 'asc' ? 'desc' : 'asc';
      savePrefs({ ...prefs, sortMode: 'date', dateDir: nextDir });
    }
  };

  const handleSelectAuthor = (authorUid: string) => {
    savePrefs({ ...prefs, filterAuthor: authorUid || undefined });
  };

  // Aggiunta elemento singolo (con arricchimento automatico metadati YouTube in background)
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;

    setLoadingAdd(true);
    try {
      const newId = await addListItem(list.code, trimmed, undefined, currentUid);
      setNewText('');

      const ytId = extractYoutubeVideoId(trimmed);
      if (ytId) {
        fetchYoutubeMetadata(ytId)
          .then((meta) => {
            if (meta.title || meta.durationSeconds) {
              return updateListItemYoutubeMeta(list.code, newId, meta);
            }
          })
          .catch(() => {
            // Ignora errori metadati opzionali
          });
      }
    } catch {
      showToast({ message: 'Errore durante l\'aggiunta dell\'elemento.', type: 'danger' });
    } finally {
      setLoadingAdd(false);
    }
  };

  // Spunta fluida con delay di 500ms (con flush automatico se chiuso prima dello scadere)
  const handleToggleCheck = async (item: ListItem) => {
    const existingTimer = checkTimersRef.current.get(item.id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      checkTimersRef.current.delete(item.id);
    }
    pendingCheckFlushesRef.current.delete(item.id);

    const nextChecked = !item.checked;

    if (nextChecked) {
      setAnimatingCheckIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
      const commitCheck = () => {
        pendingCheckFlushesRef.current.delete(item.id);
        void toggleItemChecked(list.code, item.id, true).catch(() => {
          showToast({ message: 'Errore aggiornamento voce.', type: 'danger' });
        });
      };
      pendingCheckFlushesRef.current.set(item.id, commitCheck);
      const timer = setTimeout(() => {
        checkTimersRef.current.delete(item.id);
        commitCheck();
        setAnimatingCheckIds((prev) => {
          if (!prev.has(item.id)) return prev;
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }, 500);
      checkTimersRef.current.set(item.id, timer);
    } else {
      setAnimatingCheckIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      await toggleItemChecked(list.code, item.id, false);
    }
  };

  // Cancellazione con soft-delete e Undo a 6 secondi
  const handleDeleteItem = async (item: ListItem) => {
    await softDeleteItem(list.code, item.id);
    showToast({
      message: 'Elemento rimosso.',
      type: 'info',
      duration: 6000,
      onUndo: async () => {
        await restoreItem(list.code, item.id);
      },
    });
  };

  // Filtraggio e ordinamento memoizzati
  const activeItems = useMemo(() => items.filter((i) => !i.deleted), [items]);

  // Lista di tutti i possibili autori (partecipanti + creatori item)
  const availableAuthors = useMemo(() => {
    const authorMap = new Map<string, string>();
    list.members.forEach((uid) => {
      const nick = list.memberInfo[uid]?.nickname || (uid === currentUid ? 'Tu' : uid.slice(0, 5));
      authorMap.set(uid, uid === currentUid ? `${nick} (tu)` : nick);
    });
    activeItems.forEach((item) => {
      if (item.addedBy && !authorMap.has(item.addedBy)) {
        const nick = list.memberInfo[item.addedBy]?.nickname || (item.addedBy === currentUid ? 'Tu' : 'Partecipante');
        authorMap.set(item.addedBy, item.addedBy === currentUid ? `${nick} (tu)` : nick);
      }
    });
    return Array.from(authorMap.entries()).map(([uid, name]) => ({ uid, name }));
  }, [list.members, list.memberInfo, activeItems, currentUid]);

  const displayedItems = useMemo(() => {
    let result = [...activeItems];

    if (prefs.filterAuthor) {
      result = result.filter((i) => i.addedBy === prefs.filterAuthor);
    }

    if (prefs.sortMode === 'date') {
      const isDesc = (prefs.dateDir || 'desc') === 'desc';
      result.sort((a, b) => {
        const diff = isDesc ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
        if (diff !== 0) return diff;
        return a.id.localeCompare(b.id);
      });
    } else {
      result.sort((a, b) => a.createdAt - b.createdAt);
    }

    return result;
  }, [activeItems, prefs.filterAuthor, prefs.sortMode, prefs.dateDir]);

  const pendingItems = useMemo(
    () => displayedItems.filter((i) => !i.checked || animatingCheckIds.has(i.id)),
    [displayedItems, animatingCheckIds]
  );
  const completedItems = useMemo(
    () => displayedItems.filter((i) => i.checked && !animatingCheckIds.has(i.id)),
    [displayedItems, animatingCheckIds]
  );

  const isCreator = list.createdBy === currentUid;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={list.name}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 my-1">
        {/* Barra di stato: Codice lista & Tasto Spilla Home */}
        <div className="flex items-center justify-between pb-1 text-xs">
          <div className="flex items-center gap-1.5 text-text-muted">
            <span>Codice:</span>
            <span className="font-mono font-bold text-mod-liste tracking-wider uppercase">{list.code}</span>
          </div>

          <button
            type="button"
            onClick={handleTogglePin}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors pressable ${
              isPinned
                ? 'bg-mod-liste/15 border-mod-liste text-mod-liste shadow-subtle'
                : 'bg-surface-2 hover:bg-surface-3 border-border-subtle text-text-muted hover:text-text-main'
            }`}
          >
            <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
            <span>{isPinned ? 'Fissata in Home 📌' : 'Mostra in Home'}</span>
          </button>
        </div>

        {/* Form Aggiunta Nuovo Elemento con margini calibrati */}
        <form onSubmit={handleAddItem} className="flex items-center gap-2 px-1">
          <input
            type="text"
            placeholder="Aggiungi alla lista…"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            className="flex-1 min-w-0 bg-surface-2 border border-border-subtle rounded-xl px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={loadingAdd}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            className="shrink-0"
          >
            Aggiungi
          </Button>
        </form>

        {/* Toolbar stile ListIt: Gruppo Pillole a Sinistra + Filtro Persona a Destra */}
        {activeItems.length > 0 && (
          <div className="pt-2.5 border-t border-border-subtle space-y-2 select-none">
            <div className="flex items-center justify-between gap-2">
              {/* Gruppo Pillole Ordinamento */}
              <div className="inline-flex items-center p-1 rounded-xl bg-surface-2 border border-border-subtle text-xs gap-1">
                <button
                  type="button"
                  onClick={handleSetSortManual}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-bold text-[11px] sm:text-xs whitespace-nowrap transition-colors pressable ${
                    (prefs.sortMode || 'manual') === 'manual'
                      ? 'bg-surface-1 text-mod-liste shadow-subtle border border-border-subtle'
                      : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  Manuale
                </button>

                <button
                  type="button"
                  onClick={handleToggleDateSort}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-bold text-[11px] sm:text-xs whitespace-nowrap transition-colors pressable flex items-center gap-1 ${
                    prefs.sortMode === 'date'
                      ? 'bg-surface-1 text-mod-liste shadow-subtle border border-border-subtle'
                      : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  <span className="text-xs leading-none">🕒</span>
                  <span>{prefs.dateDir === 'asc' ? 'Meno recenti ↑' : 'Più recenti ↓'}</span>
                </button>
              </div>

              {/* Selettore Persona (Filtro Autore) */}
              <div className="relative">
                <div
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    prefs.filterAuthor
                      ? 'bg-mod-liste/10 border-mod-liste/50 text-mod-liste shadow-subtle'
                      : 'bg-surface-2 border-border-subtle text-text-main hover:border-border-strong'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-mod-liste shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[110px]">
                    {prefs.filterAuthor
                      ? availableAuthors.find((a) => a.uid === prefs.filterAuthor)?.name || 'Persona'
                      : 'Tutti'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0 ml-0.5" aria-hidden="true" />

                  <select
                    value={prefs.filterAuthor || ''}
                    onChange={(e) => handleSelectAuthor(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                    aria-label="Filtra per persona"
                  >
                    <option value="" className="bg-surface-1 text-text-main">👤 Tutti</option>
                    {availableAuthors.map((author) => (
                      <option key={author.uid} value={author.uid} className="bg-surface-1 text-text-main">
                        👤 {author.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Azioni secondarie (Deseleziona tutti / Rimuovi completati) */}
            {completedItems.length > 0 && (
              <div className="flex items-center gap-3 text-xs pt-1">
                <button
                  type="button"
                  onClick={() => uncheckAllItems(list.code, items)}
                  className="text-text-muted hover:text-text-main flex items-center gap-1.5 transition-colors py-1 pressable"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Deseleziona tutti</span>
                </button>
                <button
                  type="button"
                  onClick={() => softDeleteCompletedItems(list.code, items)}
                  className="text-text-muted hover:text-danger flex items-center gap-1.5 transition-colors py-1 pressable"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rimuovi completati</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Lista Elementi Attivi */}
        <div className="space-y-2">
          {pendingItems.map((item) => {
            const authorColor = getMemberColor(item.addedBy);
            const authorNick = list.memberInfo[item.addedBy]?.nickname || 'Utente';
            const combinedText = `${item.text} ${item.note || ''}`.trim();
            const ytId = extractYoutubeVideoId(combinedText);
            const watchUrl = ytId ? extractYoutubeUrl(combinedText, ytId) : null;
            const cleanText = ytId ? stripYoutubeUrls(item.text) : item.text;
            const cleanNote = ytId && item.note ? stripYoutubeUrls(item.note) : item.note;
            const extraText = [cleanText, cleanNote].filter(Boolean).join(' · ');

            const authorControls = (
              <>
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full border tabular-nums max-w-[160px] truncate"
                  style={{
                    backgroundColor: authorColor.bg,
                    color: authorColor.text,
                    borderColor: authorColor.border,
                  }}
                >
                  {authorNick}
                </span>

                <button
                  type="button"
                  onClick={() => handleStartEdit(item)}
                  aria-label={`Modifica ${item.text}`}
                  className="text-text-muted hover:text-mod-liste p-1 rounded-md transition-colors pressable shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  onClick={() => handleDeleteItem(item)}
                  aria-label={`Elimina ${item.text}`}
                  className="text-text-muted hover:text-danger p-1 rounded-md transition-colors pressable shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            );

            if (editingItemId === item.id) {
              return (
                <form
                  key={item.id}
                  onSubmit={handleSaveEdit}
                  className="p-3 rounded-2xl bg-surface-2 border border-mod-liste/50 space-y-2"
                >
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    placeholder="Testo elemento…"
                    autoFocus
                    className="w-full bg-surface-1 border border-border-subtle rounded-xl px-3 py-2 text-sm text-text-main outline-none focus-visible:ring-2 focus-visible:ring-mod-liste"
                  />
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Nota (opzionale)…"
                    className="w-full bg-surface-1 border border-border-subtle rounded-xl px-3 py-1.5 text-xs text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-mod-liste"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-1 text-text-muted hover:text-text-main border border-border-subtle text-xs font-semibold pressable"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Annulla</span>
                    </button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      loading={savingEdit}
                      icon={<Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Salva
                    </Button>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={item.id}
                className={`p-3 rounded-2xl bg-surface-2 border border-border-subtle flex flex-col gap-2 overflow-hidden transition-colors ${
                  animatingCheckIds.has(item.id) ? 'opacity-40 scale-[0.98]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {/* Checkbox custom stile Things 3 */}
                    <button
                      type="button"
                      onClick={() => handleToggleCheck(item)}
                      aria-label={`Segna completato: ${item.text}`}
                      className={`w-5 h-5 rounded-[7px] border-[1.5px] flex items-center justify-center transition-colors mt-0.5 shrink-0 squircle-check ${
                        item.checked
                          ? 'bg-success border-success text-black'
                          : 'border-border-strong bg-surface-1 hover:border-text-muted text-transparent'
                      }`}
                    >
                      {item.checked && <Check className="w-3.5 h-3.5 stroke-[3] scale-100" aria-hidden="true" />}
                    </button>

                    {ytId && watchUrl ? (
                      <YoutubeVideoCard
                        videoId={ytId}
                        watchUrl={watchUrl}
                        initialMeta={item.youtube}
                        extraText={extraText || undefined}
                        listCode={list.code}
                        itemId={item.id}
                      />
                    ) : (
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium break-words leading-snug task-strike-through ${
                          item.checked ? 'completed' : 'text-text-main'
                        }`}>
                          {linkifyText(item.text)}
                        </p>
                        {item.note && (
                          <p className="text-xs text-text-muted mt-0.5 break-words">
                            {linkifyText(item.note)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Per gli elementi testuali standard badge autore e cestino restano a destra */}
                  {!(ytId && watchUrl) && (
                    <div className="flex items-center gap-2 shrink-0">
                      {authorControls}
                    </div>
                  )}
                </div>

                {/* Per le card YouTube badge autore e cestino occupano la riga inferiore a tutta larghezza */}
                {ytId && watchUrl && (
                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    {authorControls}
                  </div>
                )}
              </div>
            );
          })}

          {isLoadingItems && pendingItems.length === 0 && completedItems.length === 0 ? (
            <div className="space-y-2 py-2">
              <Skeleton className="h-12 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" />
            </div>
          ) : pendingItems.length === 0 && completedItems.length === 0 ? (
            <p className="text-xs text-text-muted text-center py-8">
              La lista è vuota. Aggiungi il primo elemento con il campo sopra!
            </p>
          ) : null}
        </div>

        {/* Sezione Elementi Completati */}
        {completedItems.length > 0 && (
          <div className="pt-3 border-t border-border-subtle space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted block px-1">
              Completati ({completedItems.length})
            </span>

            <div className="space-y-1.5 opacity-65 hover:opacity-100 transition-opacity">
              {completedItems.map((item) => (
                <CompletedItemRow
                  key={item.id}
                  item={item}
                  onToggle={handleToggleCheck}
                  onDelete={handleDeleteItem}
                />
              ))}
            </div>
          </div>
        )}

        {/* Gestione Uscita / Eliminazione Lista */}
        <div className="pt-4 border-t border-border-subtle">
          {isCreator ? (
            confirmDeleteList ? (
              <div
                role="alertdialog"
                aria-label="Conferma eliminazione lista"
                className="p-3.5 rounded-2xl bg-danger/10 border border-danger/30 space-y-2.5"
              >
                <p className="text-xs text-text-main leading-snug">
                  Eliminare definitivamente la lista <strong>&quot;{list.name}&quot;</strong> per tutti i partecipanti?
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isDeletingList}
                    onClick={() => setConfirmDeleteList(false)}
                  >
                    Annulla
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={isDeletingList}
                    onClick={async () => {
                      setIsDeletingList(true);
                      try {
                        await deleteSharedList(list.code, currentUid);
                        removeListOptimistic(list.code);
                        onClose();
                      } finally {
                        setIsDeletingList(false);
                      }
                    }}
                  >
                    Elimina Lista
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteList(true)}
                  icon={<Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />}
                >
                  Elimina Lista
                </Button>
              </div>
            )
          ) : (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                loading={isLeavingList}
                onClick={async () => {
                  setIsLeavingList(true);
                  try {
                    await leaveSharedList(list.code, currentUid);
                    removeListOptimistic(list.code);
                    onClose();
                  } catch {
                    showToast({ message: 'Errore durante l\'uscita dalla lista.', type: 'danger' });
                  } finally {
                    setIsLeavingList(false);
                  }
                }}
                icon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Esci dalla Lista
              </Button>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
};
