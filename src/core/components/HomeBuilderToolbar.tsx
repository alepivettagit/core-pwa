import React from 'react';
import { Check, LayoutGrid, Plus, RotateCcw } from 'lucide-react';

interface HomeBuilderToolbarProps {
  saving: boolean;
  onOpenCatalog: () => void;
  onResetDefault: () => void;
  onSaveAndExit: () => void;
}

/**
 * Barra superiore della Modalità Costruttore nella Home:
 * - Pulsante "+ Aggiungi Card" per aprire il catalogo completo
 * - Pulsante "Ripristina" per tornare al layout predefinito
 * - Pulsante spunta (✓) in alto a destra per salvare e uscire dalla modalità
 */
export const HomeBuilderToolbar: React.FC<HomeBuilderToolbarProps> = ({
  saving,
  onOpenCatalog,
  onResetDefault,
  onSaveAndExit,
}) => {
  return (
    <section
      aria-label="Barra Modalità Costruttore"
      className="px-3.5 py-3 sm:px-5 sm:py-3.5 rounded-2xl bg-primary/10 border border-primary/35 shadow-card flex flex-wrap items-center justify-between gap-2.5 shrink-0"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-primary/20 text-primary-text flex items-center justify-center border border-primary/30 shrink-0">
          <LayoutGrid className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight">
            Modalità Costruttore
          </h1>
          <p className="text-[11px] text-text-secondary leading-tight">
            Scegli, ridimensiona e sposta le card della Home
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
        <button
          type="button"
          onClick={onOpenCatalog}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-surface-1 hover:bg-surface-2 text-text-main border border-border-strong text-xs font-semibold transition-colors pressable shadow-subtle"
        >
          <Plus className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
          <span>Aggiungi</span>
        </button>

        <button
          type="button"
          onClick={onResetDefault}
          aria-label="Ripristina layout predefinito"
          title="Ripristina layout predefinito"
          className="p-2 rounded-xl bg-surface-1 hover:bg-surface-2 text-text-muted hover:text-text-main border border-border-subtle transition-colors pressable shadow-subtle"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSaveAndExit}
          disabled={saving}
          aria-label="Salva ed esci dalla Modalità Costruttore"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold text-xs shadow-subtle transition-colors pressable disabled:opacity-60"
        >
          <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span className="hidden sm:inline">{saving ? 'Salvataggio…' : 'Fatto'}</span>
        </button>
      </div>
    </section>
  );
};
