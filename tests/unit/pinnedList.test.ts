import { describe, it, expect } from 'vitest';
import { SharedList, ListItem } from '../../src/modules/liste/types';

describe('Logica Lista in Evidenza / Pinned List per la Home', () => {
  const sampleLists: SharedList[] = [
    {
      code: 'LIST01',
      name: 'Spesa Settimanale',
      createdBy: 'user1',
      createdAt: 1000,
      members: ['user1'],
      memberInfo: { user1: { nickname: 'Ale' } },
    },
    {
      code: 'LIST02',
      name: 'To do Lavoro',
      createdBy: 'user1',
      createdAt: 2000,
      members: ['user1'],
      memberInfo: { user1: { nickname: 'Ale' } },
    },
  ];

  it('seleziona la lista esatta quando pinnedListCode corrisponde', () => {
    const pinnedCode = 'LIST02';
    const selected = sampleLists.find((l) => l.code === pinnedCode) || sampleLists[0];
    expect(selected).toBeDefined();
    expect(selected?.name).toBe('To do Lavoro');
    expect(selected?.code).toBe('LIST02');
  });

  it('effettua il fallback alla prima lista se pinnedListCode non è impostato', () => {
    const pinnedCode = undefined;
    const selected = sampleLists.find((l) => l.code === pinnedCode) || sampleLists[0];
    expect(selected).toBeDefined();
    expect(selected?.name).toBe('Spesa Settimanale');
    expect(selected?.code).toBe('LIST01');
  });

  it('gestisce correttamente il caso di nessuna lista creata', () => {
    const emptyLists: SharedList[] = [];
    const pinnedCode = 'LIST01';
    const selected = emptyLists.find((l) => l.code === pinnedCode) || emptyLists[0];
    expect(selected).toBeUndefined();
  });

  it('calcola correttamente i task pendenti escludendo completati e cancellati', () => {
    const items: ListItem[] = [
      { id: '1', text: 'Latte', checked: false, addedBy: 'user1', createdAt: 100, deleted: false },
      { id: '2', text: 'Pane', checked: true, addedBy: 'user1', createdAt: 200, deleted: false },
      { id: '3', text: 'Uova', checked: false, addedBy: 'user1', createdAt: 300, deleted: false },
      { id: '4', text: 'Mele', checked: false, addedBy: 'user1', createdAt: 400, deleted: true },
    ];

    const activeItems = items.filter((i) => !i.deleted);
    const uncompletedItems = activeItems.filter((i) => !i.checked);

    expect(activeItems).toHaveLength(3);
    expect(uncompletedItems).toHaveLength(2);
    expect(uncompletedItems.map((i) => i.text)).toEqual(['Latte', 'Uova']);
  });

  it('inverte correttamente lo stato di fissaggio (toggle pin)', () => {
    const getNextPinnedCode = (currentCode: string | null | undefined, targetCode: string) => {
      return currentCode === targetCode ? null : targetCode;
    };

    expect(getNextPinnedCode(undefined, 'LIST01')).toBe('LIST01');
    expect(getNextPinnedCode('LIST01', 'LIST01')).toBeNull();
    expect(getNextPinnedCode('LIST01', 'LIST02')).toBe('LIST02');
  });

  it('risolve la lista pinnata in Home anche se appena creata con zero elementi e stato caricato', () => {
    const isShowingLoadingSkeleton = (
      listsLoaded: boolean,
      listsCount: number,
      pinnedList: SharedList | undefined,
      pinnedItemsLoaded: boolean,
      pinnedItemsCount: number
    ) => {
      return (!listsLoaded && listsCount === 0) || Boolean(pinnedList && !pinnedItemsLoaded && pinnedItemsCount === 0);
    };

    const newlyCreatedList = sampleLists[0];
    // Prima del completamento caricamento mostra skeleton
    expect(isShowingLoadingSkeleton(true, 1, newlyCreatedList, false, 0)).toBe(true);
    // Dopo la risoluzione (anche con 0 elementi o fallback errore) non resta bloccata in caricamento
    expect(isShowingLoadingSkeleton(true, 1, newlyCreatedList, true, 0)).toBe(false);
  });
});
