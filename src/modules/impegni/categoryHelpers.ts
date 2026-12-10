import { AgendaCategory } from './types';

export const AGENDA_CATEGORY_PALETTE = [
  '#EF4444', // Rosso
  '#F97316', // Arancione
  '#F59E0B', // Ambra
  '#EAB308', // Giallo
  '#84CC16', // Lime
  '#10B981', // Smeraldo
  '#14B8A6', // Teal
  '#06B6D4', // Ciano
  '#3B82F6', // Blu Apple Calendar
  '#6366F1', // Indaco
  '#8B5CF6', // Viola
  '#EC4899', // Rosa
  '#E5737B', // Corallo
  '#827B6D', // Tortora
];

export type CategoryMutationResult =
  | { ok: true; categories: AgendaCategory[] }
  | { ok: false; error: string };

function generateCategoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Crea una nuova categoria validando nome non vuoto e assenza di duplicati (case-insensitive).
 */
export function createAgendaCategory(
  categories: AgendaCategory[],
  name: string,
  color: string
): CategoryMutationResult {
  const cleanName = name.trim();
  if (!cleanName) {
    return { ok: false, error: 'Inserisci il nome della categoria.' };
  }
  if (categories.some((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase())) {
    return { ok: false, error: 'Esiste già una categoria con questo nome.' };
  }
  const next: AgendaCategory = {
    id: generateCategoryId(),
    name: cleanName.slice(0, 40),
    color: color || AGENDA_CATEGORY_PALETTE[0],
  };
  return { ok: true, categories: [...categories, next] };
}

/**
 * Aggiorna nome e colore di una categoria esistente mantenendone stabile l'ID.
 */
export function updateAgendaCategory(
  categories: AgendaCategory[],
  id: string,
  name: string,
  color: string
): CategoryMutationResult {
  const cleanName = name.trim();
  if (!cleanName) {
    return { ok: false, error: 'Inserisci il nome della categoria.' };
  }
  if (
    categories.some(
      (c) => c.id !== id && c.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    return { ok: false, error: 'Esiste già una categoria con questo nome.' };
  }
  return {
    ok: true,
    categories: categories.map((c) =>
      c.id === id
        ? { ...c, name: cleanName.slice(0, 40), color: color || c.color }
        : c
    ),
  };
}

/**
 * Rimuove una categoria dall'elenco tramite ID.
 */
export function deleteAgendaCategory(
  categories: AgendaCategory[],
  id: string
): AgendaCategory[] {
  return categories.filter((c) => c.id !== id);
}

/**
 * Costruisce una mappa id -> AgendaCategory per lookup O(1) nelle viste.
 */
export function buildAgendaCategoryMap(
  categories: AgendaCategory[]
): Map<string, AgendaCategory> {
  return new Map(categories.map((c) => [c.id, c]));
}
