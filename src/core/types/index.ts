/**
 * Moduli funzionali attivabili in Core.
 */
export type ModuleId = 'liste' | 'impegni' | 'portafoglio' | 'palestra';

/**
 * Funzionalità basate su IA attivabili/disattivabili dalle Impostazioni.
 */
export type AiFeatureId = 'coreAssistant' | 'foodScanner' | 'receiptScanner';

export interface AiFeaturesConfig {
  coreAssistant: boolean;
  foodScanner: boolean;
  receiptScanner: boolean;
}

export const DEFAULT_AI_FEATURES: AiFeaturesConfig = {
  coreAssistant: true,
  foodScanner: true,
  receiptScanner: true,
};

export function resolveAiFeatures(raw?: Partial<AiFeaturesConfig>): AiFeaturesConfig {
  return {
    coreAssistant: raw?.coreAssistant ?? DEFAULT_AI_FEATURES.coreAssistant,
    foodScanner: raw?.foodScanner ?? DEFAULT_AI_FEATURES.foodScanner,
    receiptScanner: raw?.receiptScanner ?? DEFAULT_AI_FEATURES.receiptScanner,
  };
}

/**
 * Sotto-sezioni attivabili del modulo Benessere.
 */
export type BenessereFeatureId = 'workouts' | 'weight';

export interface BenessereFeaturesConfig {
  workouts: boolean;
  weight: boolean;
}

export const DEFAULT_BENESSERE_FEATURES: BenessereFeaturesConfig = {
  workouts: true,
  weight: true,
};

export function resolveBenessereFeatures(
  raw?: Partial<BenessereFeaturesConfig>
): BenessereFeaturesConfig {
  return {
    workouts: raw?.workouts ?? DEFAULT_BENESSERE_FEATURES.workouts,
    weight: raw?.weight ?? DEFAULT_BENESSERE_FEATURES.weight,
  };
}

/**
 * Tema effettivo risolto dell'interfaccia.
 */
export type ResolvedTheme = 'dark' | 'light' | 'yellow' | 'futuristic' | 'multicolor';

/**
 * Preferenza tema dell'interfaccia: include anche 'system'.
 */
export type ThemePreference = ResolvedTheme | 'system';

/**
 * Identificativi univoci delle card posizionabili nella Home tramite Modalità Costruttore.
 */
export type HomeCardId =
  | 'impegni'
  | 'liste'
  | 'portafoglio'
  | 'core_assistant'
  | 'portafoglio_saldo'
  | 'palestra'
  | 'peso'
  | 'nutrizione'
  | 'benessere_hub';

/**
 * Dimensioni supportate per ciascuna card nella griglia della Home:
 * - sm: 1 colonna × 1 riga (compatta)
 * - wide: 2 colonne × 1 riga (larga)
 * - tall: 1 colonna × 2 righe (alta)
 * - lg: 2 colonne × 2 righe (grande)
 */
export type HomeCardSize = 'sm' | 'wide' | 'tall' | 'lg';

export interface HomeCardConfig {
  id: HomeCardId;
  size: HomeCardSize;
}

/**
 * Profilo dell'utente salvato su Firestore nel documento /users/{uid}.
 */
export interface UserProfile {
  uid: string;
  email: string;
  nickname: string;
  enabledModules: ModuleId[];
  aiFeatures?: Partial<AiFeaturesConfig>;
  benessereFeatures?: Partial<BenessereFeaturesConfig>;
  themePref: ThemePreference;
  joinedLists: string[];      // codici delle liste a cui l'utente partecipa
  joinedWorkouts: string[];   // codici delle schede palestra a cui l'utente partecipa
  pinnedListCode?: string | null; // Codice della lista preferita/in evidenza sulla Home
  homeLayout?: HomeCardConfig[];  // Layout personalizzato delle card in Home (Modalità Costruttore)
  createdAt: number;          // timestamp millisecondi
}
