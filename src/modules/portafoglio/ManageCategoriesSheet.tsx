import React, { useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { CategoryConfig, PRESET_CATEGORIES } from './types';
import { Plus, Trash2, Check } from 'lucide-react';

interface ManageCategoriesSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryConfig[];
  onSaveCategories: (categories: CategoryConfig[]) => Promise<void>;
}

const PALETTE = [
  '#E5737B', // Corallo morbido
  '#EF4444', // Rosso rubino
  '#E89B6C', // Pesca calda
  '#F59E0B', // Arancio ambra
  '#E8C55A', // Giallo burro
  '#84CC16', // Lime
  '#6BC492', // Oliva menta
  '#10B981', // Verde smeraldo
  '#15803D', // Verde bosco
  '#5BB5A8', // Salvia teal
  '#06B6D4', // Ciano
  '#6EB5C9', // Carta da zucchero
  '#3B82F6', // Blu oceano
  '#6366F1', // Indaco
  '#9493D9', // Pervinca tenue
  '#8B5CF6', // Viola ametista
  '#C88EA7', // Malva
  '#D48CA8', // Rosa antico
  '#EC4899', // Fucsia
  '#827B6D', // Tortora caldo
];

export const ManageCategoriesSheet: React.FC<ManageCategoriesSheetProps> = ({
  isOpen,
  onClose,
  categories,
  onSaveCategories,
}) => {
  const currentCategories = categories.length > 0 ? categories : PRESET_CATEGORIES;

  const [activeTab, setActiveTab] = useState<'expense' | 'income'>('expense');
  const [newCatName, setNewCatName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PALETTE[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filteredCategories = currentCategories.filter((c) => c.type === activeTab);

  // Aggiunta nuova categoria
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCatName.trim();
    if (!cleanName) {
      setError('Inserisci il nome della categoria.');
      return;
    }

    if (
      currentCategories.some(
        (c) => c.type === activeTab && c.name.toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      setError('Una categoria con questo nome esiste già.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const updated: CategoryConfig[] = [
        ...currentCategories,
        {
          name: cleanName,
          color: selectedColor,
          type: activeTab,
        },
      ];
      await onSaveCategories(updated);
      setNewCatName('');
    } catch {
      setError('Errore durante il salvataggio.');
    } finally {
      setLoading(false);
    }
  };

  // Eliminazione categoria
  const handleDeleteCategory = async (nameToDelete: string) => {
    if (filteredCategories.length <= 1) {
      setError('Devi mantenere almeno una categoria per questa tipologia.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const updated = currentCategories.filter(
        (c) => !(c.type === activeTab && c.name === nameToDelete)
      );
      await onSaveCategories(updated);
    } catch {
      setError('Errore durante l\'eliminazione della categoria.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Gestione Categorie"
      description="Crea categorie personalizzate con colori dedicati o rimuovi quelle esistenti."
      maxWidth="max-w-md"
    >
      <div className="space-y-4 my-1">
        {/* Toggle Tipologia (Spese / Entrate) */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-2 rounded-xl border border-border-subtle select-none">
          <button
            type="button"
            onClick={() => {
              setActiveTab('expense');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors pressable ${
              activeTab === 'expense'
                ? 'bg-surface-1 text-danger shadow-subtle border border-border-strong'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            Spese ({currentCategories.filter((c) => c.type === 'expense').length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('income');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors pressable ${
              activeTab === 'income'
                ? 'bg-surface-1 text-success shadow-subtle border border-border-strong'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            Entrate ({currentCategories.filter((c) => c.type === 'income').length})
          </button>
        </div>

        {/* Form Creazione Nuova Categoria */}
        <form onSubmit={handleAddCategory} className="p-3.5 rounded-2xl bg-surface-2 border border-border-subtle space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-text-secondary block">
            Aggiungi Categoria {activeTab === 'expense' ? 'Spesa' : 'Entrata'}
          </span>

          <Input
            placeholder="Nome categoria (es. Caffè, Taxi, Bonus…)…"
            value={newCatName}
            onChange={(e) => {
              setNewCatName(e.target.value);
              if (error) setError('');
            }}
            error={error}
          />

          {/* Tavolozza 20 Colori + Selettore personalizzato */}
          <div>
            <span className="block text-[11px] font-semibold text-text-muted mb-1.5">
              Colore identificativo
            </span>
            <div className="grid grid-cols-7 sm:grid-cols-10 gap-2 items-center">
              {PALETTE.map((col) => {
                const isSelected = selectedColor.toLowerCase() === col.toLowerCase();
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setSelectedColor(col)}
                    aria-label={`Seleziona colore ${col}`}
                    className="w-7 h-7 rounded-full flex items-center justify-center transition-transform pressable"
                    style={{ backgroundColor: col }}
                  >
                    {isSelected && <Check className="w-4 h-4 text-white stroke-[3]" aria-hidden="true" />}
                  </button>
                );
              })}
              <label
                title="Scegli un colore personalizzato"
                className="w-7 h-7 rounded-full border border-dashed border-border-strong flex items-center justify-center cursor-pointer overflow-hidden relative pressable"
                style={{
                  backgroundColor: !PALETTE.some((p) => p.toLowerCase() === selectedColor.toLowerCase())
                    ? selectedColor
                    : undefined,
                }}
              >
                <input
                  type="color"
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  aria-label="Colore personalizzato"
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
                {!PALETTE.some((p) => p.toLowerCase() === selectedColor.toLowerCase()) ? (
                  <Check className="w-4 h-4 text-white stroke-[3] pointer-events-none" aria-hidden="true" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-text-muted pointer-events-none" aria-hidden="true" />
                )}
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={loading}
              icon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Aggiungi
            </Button>
          </div>
        </form>

        {/* Lista Categorie Esistenti */}
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
          {filteredCategories.map((cat) => (
            <div
              key={cat.name}
              className="p-2.5 rounded-xl bg-surface-1 border border-border-subtle flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-text-main truncate">{cat.name}</span>
              </div>

              <button
                type="button"
                onClick={() => handleDeleteCategory(cat.name)}
                aria-label={`Elimina categoria ${cat.name}`}
                className="text-text-muted hover:text-danger p-1 rounded-md transition-colors pressable"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
};
