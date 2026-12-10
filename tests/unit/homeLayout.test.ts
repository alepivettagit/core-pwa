import { describe, it, expect } from 'vitest';
import {
  addHomeCard,
  filterAvailableHomeLayout,
  getHomeCardGridClasses,
  moveHomeCard,
  removeHomeCard,
  reorderHomeCards,
  resizeHomeCard,
  resolveDefaultHomeLayout,
} from '../../src/core/lib/homeLayout';
import {
  DEFAULT_AI_FEATURES,
  DEFAULT_BENESSERE_FEATURES,
  HomeCardConfig,
  ModuleId,
} from '../../src/core/types';

describe('HomeLayout & Modalità Costruttore', () => {
  const allModules: ModuleId[] = ['liste', 'impegni', 'portafoglio', 'palestra'];

  it('genera il layout predefinito coerente con i moduli attivi', () => {
    const layout = resolveDefaultHomeLayout(
      allModules,
      DEFAULT_AI_FEATURES,
      DEFAULT_BENESSERE_FEATURES
    );
    expect(layout.map((c) => c.id)).toEqual([
      'impegni',
      'liste',
      'core_assistant',
      'portafoglio',
    ]);
  });

  it('usa benessere_hub come fallback predefinito se è attivo solo il modulo palestra', () => {
    const layout = resolveDefaultHomeLayout(
      ['palestra'],
      { ...DEFAULT_AI_FEATURES, coreAssistant: false },
      DEFAULT_BENESSERE_FEATURES
    );
    expect(layout).toEqual([{ id: 'benessere_hub', size: 'wide' }]);
  });

  it('filtra le card dei moduli disattivati e rimuove eventuali duplicati', () => {
    const raw: HomeCardConfig[] = [
      { id: 'impegni', size: 'sm' },
      { id: 'impegni', size: 'wide' },
      { id: 'portafoglio_saldo', size: 'wide' },
      { id: 'peso', size: 'sm' },
    ];
    const filtered = filterAvailableHomeLayout(
      raw,
      ['impegni', 'palestra'],
      DEFAULT_AI_FEATURES,
      DEFAULT_BENESSERE_FEATURES
    );
    expect(filtered).toEqual([
      { id: 'impegni', size: 'sm' },
      { id: 'peso', size: 'sm' },
    ]);
  });

  it('aggiunge, ridimensiona, sposta e rimuove le card senza mutare l’originale', () => {
    const initial: HomeCardConfig[] = [
      { id: 'impegni', size: 'sm' },
      { id: 'liste', size: 'sm' },
    ];

    const added = addHomeCard(initial, 'peso');
    expect(added).toHaveLength(3);
    expect(added[2]).toEqual({ id: 'peso', size: 'sm' });
    // Nessun duplicato se già presente
    expect(addHomeCard(added, 'peso')).toHaveLength(3);

    const resized = resizeHomeCard(added, 'peso', 'wide');
    expect(resized[2].size).toBe('wide');

    const movedPrev = moveHomeCard(resized, 'peso', 'prev');
    expect(movedPrev.map((c) => c.id)).toEqual(['impegni', 'peso', 'liste']);

    const reordered = reorderHomeCards(movedPrev, 0, 2);
    expect(reordered.map((c) => c.id)).toEqual(['peso', 'liste', 'impegni']);

    const removed = removeHomeCard(reordered, 'liste');
    expect(removed.map((c) => c.id)).toEqual(['peso', 'impegni']);
    // Immutabilità
    expect(initial).toHaveLength(2);
  });

  it('mappa correttamente le classi CSS della griglia per ogni dimensione', () => {
    expect(getHomeCardGridClasses('sm')).toBe('col-span-1 row-span-1');
    expect(getHomeCardGridClasses('wide')).toBe('col-span-2 row-span-1');
    expect(getHomeCardGridClasses('tall')).toBe('col-span-1 row-span-2');
    expect(getHomeCardGridClasses('lg')).toBe('col-span-2 row-span-2');
  });
});
