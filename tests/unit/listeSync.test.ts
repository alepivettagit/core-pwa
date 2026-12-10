import { describe, expect, it } from 'vitest';
import { SharedList } from '../../src/modules/liste/types';
import {
  removeListFromCollection,
  sortListsByCreatedAtDesc,
  upsertListInCollection,
} from '../../src/modules/liste/listeStateHelpers';

const makeList = (code: string, name: string, createdAt: number): SharedList => ({
  code,
  name,
  createdBy: 'u1',
  members: ['u1'],
  memberInfo: { u1: { nickname: 'Ale' } },
  createdAt,
});

describe('listeStateHelpers', () => {
  it('ordina le liste dalla più recente alla meno recente', () => {
    const a = makeList('AAAAAA', 'Vecchia', 100);
    const b = makeList('BBBBBB', 'Nuova', 300);
    const c = makeList('CCCCCC', 'Media', 200);

    expect(sortListsByCreatedAtDesc([a, b, c]).map((l) => l.code)).toEqual([
      'BBBBBB',
      'CCCCCC',
      'AAAAAA',
    ]);
  });

  it('inserisce subito una nuova lista in cima e aggiorna senza duplicare', () => {
    const existing = [makeList('AAAAAA', 'Spesa', 100)];
    const created = makeList('BBBBBB', 'Nuova', 500);

    const afterInsert = upsertListInCollection(existing, created);
    expect(afterInsert).toHaveLength(2);
    expect(afterInsert[0].code).toBe('BBBBBB');

    const updated = makeList('BBBBBB', 'Nuova Rinominata', 500);
    const afterUpdate = upsertListInCollection(afterInsert, updated);
    expect(afterUpdate).toHaveLength(2);
    expect(afterUpdate[0].name).toBe('Nuova Rinominata');
  });

  it('rimuove immediatamente una lista eliminata o abbandonata', () => {
    const lists = [makeList('AAAAAA', 'Spesa', 100), makeList('BBBBBB', 'Viaggio', 200)];
    const afterRemove = removeListFromCollection(lists, 'AAAAAA');

    expect(afterRemove).toHaveLength(1);
    expect(afterRemove[0].code).toBe('BBBBBB');
  });
});
