/**
 * Informazioni sui partecipanti della lista.
 */
export interface MemberInfo {
  nickname: string;
}

/**
 * Documento principale di una Lista Condivisa (/lists/{code}).
 */
export interface SharedList {
  code: string;                          // Codice univoco a 6 caratteri (es. 'K7M9P2')
  name: string;                          // Nome della lista (es. 'Spesa Casa')
  createdBy: string;                     // UID del creatore
  members: string[];                     // Array di UID dei partecipanti autorizzati
  memberInfo: Record<string, MemberInfo>;// Mappa UID -> { nickname }
  createdAt: number;
}

/**
 * Metadati video YouTube estratti e cachati per mostrare miniatura, titolo e durata al posto del link.
 */
export interface YoutubeMeta {
  videoId: string;
  title?: string;
  durationSeconds?: number;
}

/**
 * Singolo elemento della lista salvato nella sottocollezione /lists/{code}/items/{itemId}.
 */
export interface ListItem {
  id: string;
  text: string;
  note?: string;
  youtube?: YoutubeMeta;
  checked: boolean;
  addedBy: string;                       // UID di chi ha inserito la voce
  createdAt: number;
  checkedAt?: number;
  deleted: boolean;                      // Soft-delete per consentire l'Annulla (Undo)
}

/**
 * Modalità di ordinamento locale della lista (ereditate da ListIt).
 */
export type ListSortMode = 'manual' | 'date';
export type SortDirection = 'desc' | 'asc';

/**
 * Preferenze di visualizzazione locali ("Solo per me").
 */
export interface LocalListPrefs {
  filterAuthor?: string;                 // Filtra per specifico partecipante (UID)
  sortMode?: ListSortMode;               // Modalità di ordinamento ('manual' | 'date')
  dateDir?: SortDirection;               // Direzione data ('desc' per più recenti, 'asc' per meno recenti)
}
