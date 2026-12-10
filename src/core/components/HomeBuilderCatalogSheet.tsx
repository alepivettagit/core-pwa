import React from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { HomeCardConfig, HomeCardId } from '../types';
import { HOME_CARD_CATALOG, isHomeCardAvailable } from '../lib/homeLayout';
import { useAuth } from '../context/AuthContext';

interface HomeBuilderCatalogSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currentLayout: HomeCardConfig[];
  onAddCard: (id: HomeCardId) => void;
  onRemoveCard: (id: HomeCardId) => void;
}

/**
 * Catalogo delle card disponibili per la Modalità Costruttore.
 * Permette di aggiungere o rimuovere qualsiasi card supportata dai moduli attivi.
 */
export const HomeBuilderCatalogSheet: React.FC<HomeBuilderCatalogSheetProps> = ({
  isOpen,
  onClose,
  currentLayout,
  onAddCard,
  onRemoveCard,
}) => {
  const { enabledModules, aiFeatures, benessereFeatures } = useAuth();
  const activeIds = new Set(currentLayout.map((c) => c.id));

  const availableItems = HOME_CARD_CATALOG.filter((item) =>
    isHomeCardAvailable(item, enabledModules, aiFeatures, benessereFeatures)
  );

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Catalogo Card Home"
      description="Scegli quali card mostrare nella tua schermata principale."
      maxWidth="max-w-lg"
    >
      {availableItems.length === 0 ? (
        <div className="p-6 text-center text-sm text-text-muted">
          Nessun modulo attivo disponibile. Attiva almeno un modulo nelle Impostazioni.
        </div>
      ) : (
        <div className="space-y-2.5">
          {availableItems.map((item) => {
            const isAdded = activeIds.has(item.id);
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                  isAdded
                    ? 'bg-primary/5 border-primary/30'
                    : 'bg-surface-2/60 border-border-subtle hover:border-border-strong'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.accentColor }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-bold text-text-main truncate">{item.title}</h3>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-surface-3 text-text-muted shrink-0">
                      {item.categoryLabel}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary mt-1 leading-snug">
                    {item.description}
                  </p>
                </div>

                {isAdded ? (
                  <button
                    type="button"
                    onClick={() => onRemoveCard(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-danger/10 hover:bg-danger/20 text-danger border border-danger/25 text-xs font-semibold transition-colors pressable shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Rimuovi</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddCard(item.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary-text border border-primary/30 text-xs font-semibold transition-colors pressable shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Aggiungi</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="pt-4 mt-4 border-t border-border-subtle flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold text-xs transition-colors pressable"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Chiudi</span>
        </button>
      </div>
    </Sheet>
  );
};
