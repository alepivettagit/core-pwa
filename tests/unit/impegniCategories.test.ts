import { describe, expect, it } from 'vitest';
import {
  createAgendaCategory,
  updateAgendaCategory,
  deleteAgendaCategory,
  buildAgendaCategoryMap,
} from '../../src/modules/impegni/categoryHelpers';
import { AgendaCategory } from '../../src/modules/impegni/types';

describe('impegni categoryHelpers (CRUD)', () => {
  it('parte da lista vuota e crea una nuova categoria con id univoco', () => {
    const initial: AgendaCategory[] = [];
    const res = createAgendaCategory(initial, '  Lavoro  ', '#3B82F6');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.categories).toHaveLength(1);
    expect(res.categories[0].name).toBe('Lavoro');
    expect(res.categories[0].color).toBe('#3B82F6');
    expect(res.categories[0].id).toBeTruthy();
  });

  it('rifiuta nomi vuoti o duplicati (case-insensitive)', () => {
    const resEmpty = createAgendaCategory([], '   ', '#EF4444');
    expect(resEmpty.ok).toBe(false);

    const existing: AgendaCategory[] = [{ id: '1', name: 'Salute', color: '#10B981' }];
    const resDup = createAgendaCategory(existing, 'salute', '#EF4444');
    expect(resDup.ok).toBe(false);
  });

  it('aggiorna nome e colore mantenendo stabile ID e rifiutando duplicati con altre categorie', () => {
    const existing: AgendaCategory[] = [
      { id: 'cat-1', name: 'Lavoro', color: '#3B82F6' },
      { id: 'cat-2', name: 'Casa', color: '#10B981' },
    ];

    const bad = updateAgendaCategory(existing, 'cat-1', 'casa', '#F59E0B');
    expect(bad.ok).toBe(false);

    const ok = updateAgendaCategory(existing, 'cat-1', 'Ufficio', '#8B5CF6');
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;

    expect(ok.categories[0]).toEqual({
      id: 'cat-1',
      name: 'Ufficio',
      color: '#8B5CF6',
    });
    expect(ok.categories[1].name).toBe('Casa');
  });

  it('elimina una categoria anche fino a svuotare completamente la lista', () => {
    const existing: AgendaCategory[] = [{ id: 'cat-1', name: 'Lavoro', color: '#3B82F6' }];
    const afterDelete = deleteAgendaCategory(existing, 'cat-1');
    expect(afterDelete).toEqual([]);
  });

  it('costruisce una mappa id -> categoria per lookup veloce', () => {
    const cats: AgendaCategory[] = [
      { id: 'a', name: 'Lavoro', color: '#3B82F6' },
      { id: 'b', name: 'Personale', color: '#EC4899' },
    ];
    const map = buildAgendaCategoryMap(cats);
    expect(map.get('a')?.name).toBe('Lavoro');
    expect(map.get('b')?.color).toBe('#EC4899');
    expect(map.get('missing')).toBeUndefined();
  });
});
