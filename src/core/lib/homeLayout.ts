import {
  AiFeatureId,
  AiFeaturesConfig,
  BenessereFeatureId,
  BenessereFeaturesConfig,
  HomeCardConfig,
  HomeCardId,
  HomeCardSize,
  ModuleId,
} from '../types';

export interface HomeCardCatalogItem {
  id: HomeCardId;
  title: string;
  description: string;
  categoryLabel: string;
  accentColor: string;
  defaultSize: HomeCardSize;
  requiredModule?: ModuleId;
  requiredAiFeature?: AiFeatureId;
  requiredBenessereFeature?: BenessereFeatureId;
}

export const HOME_CARD_SIZE_LABELS: Record<HomeCardSize, string> = {
  sm: '1×1',
  wide: '2×1',
  tall: '1×2',
  lg: '2×2',
};

export const HOME_CARD_SIZES: HomeCardSize[] = ['sm', 'wide', 'tall', 'lg'];

/**
 * Catalogo completo delle card disponibili nella Modalità Costruttore della Home.
 */
export const HOME_CARD_CATALOG: HomeCardCatalogItem[] = [
  {
    id: 'impegni',
    title: 'Impegni di Oggi',
    description: 'Eventi odierni in ordine cronologico con inserimento rapido.',
    categoryLabel: 'Impegni',
    accentColor: 'var(--mod-impegni)',
    defaultSize: 'sm',
    requiredModule: 'impegni',
  },
  {
    id: 'liste',
    title: 'Lista in Evidenza',
    description: 'Checklist fissata con spunta rapida e aggiunta elementi.',
    categoryLabel: 'Liste',
    accentColor: 'var(--mod-liste)',
    defaultSize: 'sm',
    requiredModule: 'liste',
  },
  {
    id: 'core_assistant',
    title: 'Inserisci con Core',
    description: 'Assistente IA vocale o testuale per aggiungere dati al volo.',
    categoryLabel: 'Assistente IA',
    accentColor: 'var(--primary-text)',
    defaultSize: 'sm',
    requiredAiFeature: 'coreAssistant',
  },
  {
    id: 'portafoglio',
    title: 'Azioni Rapide Portafoglio',
    description: 'Pulsanti immediati per registrare una spesa o un\'entrata.',
    categoryLabel: 'Portafoglio',
    accentColor: 'var(--mod-portafoglio)',
    defaultSize: 'sm',
    requiredModule: 'portafoglio',
  },
  {
    id: 'portafoglio_saldo',
    title: 'Saldo & Cashflow Mese',
    description: 'Riepilogo saldo complessivo, entrate, uscite e margine mensile.',
    categoryLabel: 'Portafoglio',
    accentColor: 'var(--mod-portafoglio)',
    defaultSize: 'wide',
    requiredModule: 'portafoglio',
  },
  {
    id: 'palestra',
    title: 'Palestra & Schede',
    description: 'Accesso veloce alle tue schede di allenamento attive.',
    categoryLabel: 'Benessere',
    accentColor: 'var(--mod-palestra)',
    defaultSize: 'sm',
    requiredModule: 'palestra',
    requiredBenessereFeature: 'workouts',
  },
  {
    id: 'peso',
    title: 'Peso & Progressi',
    description: 'Ultimo peso registrato, media mobile e distanza dall\'obiettivo.',
    categoryLabel: 'Benessere',
    accentColor: 'var(--mod-palestra)',
    defaultSize: 'sm',
    requiredModule: 'palestra',
    requiredBenessereFeature: 'weight',
  },
  {
    id: 'nutrizione',
    title: 'Scanner Cibo IA',
    description: 'Ultime analisi nutrizionali e avvio rapido scansione pasto.',
    categoryLabel: 'Benessere IA',
    accentColor: 'var(--mod-palestra)',
    defaultSize: 'sm',
    requiredModule: 'palestra',
    requiredAiFeature: 'foodScanner',
  },
  {
    id: 'benessere_hub',
    title: 'Benessere Rapido',
    description: 'Scorciatoia unificata verso Palestra, Peso e Scanner Cibo.',
    categoryLabel: 'Benessere',
    accentColor: 'var(--mod-palestra)',
    defaultSize: 'sm',
    requiredModule: 'palestra',
  },
];

export function isHomeCardAvailable(
  item: HomeCardCatalogItem,
  enabledModules: ModuleId[],
  aiFeatures: AiFeaturesConfig,
  benessereFeatures: BenessereFeaturesConfig
): boolean {
  if (item.requiredModule && !enabledModules.includes(item.requiredModule)) {
    return false;
  }
  if (item.requiredAiFeature && !aiFeatures[item.requiredAiFeature]) {
    return false;
  }
  if (item.requiredBenessereFeature && !benessereFeatures[item.requiredBenessereFeature]) {
    return false;
  }
  return true;
}

/**
 * Restituisce il layout predefinito coerente con i moduli attivi dell'utente
 * quando `profile.homeLayout` non è ancora stato personalizzato.
 */
export function resolveDefaultHomeLayout(
  enabledModules: ModuleId[],
  aiFeatures: AiFeaturesConfig,
  benessereFeatures: BenessereFeaturesConfig
): HomeCardConfig[] {
  const preferredOrder: HomeCardId[] = ['impegni', 'liste', 'core_assistant', 'portafoglio'];
  const cards: HomeCardConfig[] = [];

  for (const id of preferredOrder) {
    const meta = HOME_CARD_CATALOG.find((c) => c.id === id);
    if (meta && isHomeCardAvailable(meta, enabledModules, aiFeatures, benessereFeatures)) {
      cards.push({ id, size: meta.defaultSize });
    }
  }

  if (cards.length === 0 && enabledModules.includes('palestra')) {
    const benessereMeta = HOME_CARD_CATALOG.find((c) => c.id === 'benessere_hub');
    if (benessereMeta && isHomeCardAvailable(benessereMeta, enabledModules, aiFeatures, benessereFeatures)) {
      cards.push({ id: 'benessere_hub', size: 'wide' });
    }
  }

  return cards;
}

/**
 * Filtra e normalizza un layout salvato rimuovendo eventuali duplicati,
 * dimensioni non valide o card relative a moduli disattivati.
 */
export function filterAvailableHomeLayout(
  rawLayout: HomeCardConfig[] | undefined,
  enabledModules: ModuleId[],
  aiFeatures: AiFeaturesConfig,
  benessereFeatures: BenessereFeaturesConfig
): HomeCardConfig[] {
  if (!rawLayout) {
    return resolveDefaultHomeLayout(enabledModules, aiFeatures, benessereFeatures);
  }

  const seen = new Set<HomeCardId>();
  const validSizes = new Set<HomeCardSize>(HOME_CARD_SIZES);
  const result: HomeCardConfig[] = [];

  for (const entry of rawLayout) {
    if (!entry || seen.has(entry.id)) continue;
    const meta = HOME_CARD_CATALOG.find((c) => c.id === entry.id);
    if (!meta || !isHomeCardAvailable(meta, enabledModules, aiFeatures, benessereFeatures)) {
      continue;
    }
    seen.add(entry.id);
    result.push({
      id: entry.id,
      size: validSizes.has(entry.size) ? entry.size : meta.defaultSize,
    });
  }

  return result;
}

export function reorderHomeCards(
  layout: HomeCardConfig[],
  fromIndex: number,
  toIndex: number
): HomeCardConfig[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= layout.length ||
    toIndex >= layout.length ||
    fromIndex === toIndex
  ) {
    return layout;
  }
  const next = [...layout];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveHomeCard(
  layout: HomeCardConfig[],
  id: HomeCardId,
  direction: 'prev' | 'next'
): HomeCardConfig[] {
  const index = layout.findIndex((c) => c.id === id);
  if (index === -1) return layout;
  const targetIndex = direction === 'prev' ? index - 1 : index + 1;
  return reorderHomeCards(layout, index, targetIndex);
}

export function resizeHomeCard(
  layout: HomeCardConfig[],
  id: HomeCardId,
  size: HomeCardSize
): HomeCardConfig[] {
  return layout.map((c) => (c.id === id ? { ...c, size } : c));
}

export function addHomeCard(
  layout: HomeCardConfig[],
  id: HomeCardId,
  size?: HomeCardSize
): HomeCardConfig[] {
  if (layout.some((c) => c.id === id)) return layout;
  const meta = HOME_CARD_CATALOG.find((c) => c.id === id);
  return [...layout, { id, size: size ?? meta?.defaultSize ?? 'sm' }];
}

export function removeHomeCard(
  layout: HomeCardConfig[],
  id: HomeCardId
): HomeCardConfig[] {
  return layout.filter((c) => c.id !== id);
}

export function getHomeCardGridClasses(size: HomeCardSize): string {
  switch (size) {
    case 'wide':
      return 'col-span-2 row-span-1';
    case 'tall':
      return 'col-span-1 row-span-2';
    case 'lg':
      return 'col-span-2 row-span-2';
    case 'sm':
    default:
      return 'col-span-1 row-span-1';
  }
}
