import { describe, it, expect, beforeEach } from 'vitest';
import { dataCache, clearDataCache } from '../../src/core/lib/dataCache';
import { SharedList } from '../../src/modules/liste/types';

describe('dataCache', () => {
  beforeEach(() => {
    clearDataCache();
  });

  it('memorizza e restituisce le liste per UID in modo isolato', () => {
    const sampleLists: SharedList[] = [
      {
        code: 'AB12CD',
        name: 'Spesa',
        createdBy: 'user-1',
        members: ['user-1'],
        memberInfo: { 'user-1': { nickname: 'Ale' } },
        createdAt: 1000,
      },
    ];

    expect(dataCache.hasLists('user-1')).toBe(false);
    expect(dataCache.getLists('user-1')).toBeUndefined();

    dataCache.setLists('user-1', sampleLists);

    expect(dataCache.hasLists('user-1')).toBe(true);
    expect(dataCache.getLists('user-1')).toEqual(sampleLists);
    expect(dataCache.hasLists('user-2')).toBe(false);
    expect(dataCache.getLists('user-2')).toBeUndefined();
  });

  it('gestisce gli elementi di ciascuna lista e gli eventi agenda per range', () => {
    dataCache.setListItems('user-1', 'AB12CD', [
      { id: 'i1', text: 'Latte', checked: false, deleted: false, addedBy: 'user-1', createdAt: 100 },
    ]);
    dataCache.setAgendaEvents('user-1', '2026-11-23_2026-11-29', [
      { id: 'e1', dateISO: '2026-11-24', slot: 'mattina', title: 'Uni' },
    ]);

    expect(dataCache.hasListItems('user-1', 'AB12CD')).toBe(true);
    expect(dataCache.getListItems('user-1', 'AB12CD')).toHaveLength(1);
    expect(dataCache.hasAgendaEvents('user-1', '2026-11-23_2026-11-29')).toBe(true);
    expect(dataCache.getAgendaEvents('user-1', '2026-11-23_2026-11-29')?.[0].title).toBe('Uni');
  });

  it('svuota correttamente la cache per singolo UID o globalmente al logout', () => {
    dataCache.setWorkouts('user-1', []);
    dataCache.setWorkouts('user-2', []);

    clearDataCache('user-1');
    expect(dataCache.hasWorkouts('user-1')).toBe(false);
    expect(dataCache.hasWorkouts('user-2')).toBe(true);

    clearDataCache();
    expect(dataCache.hasWorkouts('user-2')).toBe(false);
  });
});
