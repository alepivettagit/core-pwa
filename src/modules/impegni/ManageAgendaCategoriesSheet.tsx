import React, { useState, useEffect } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { AgendaCategory } from './types';
import {
  AGENDA_CATEGORY_PALETTE,
  createAgendaCategory,
  updateAgendaCategory,
  deleteAgendaCategory,
} from './categoryHelpers';
import { Plus, Trash2, Check, Pencil, X, Tag } from 'lucide-react';

interface ManageAgendaCategoriesSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categories: AgendaCategory[];
  onSaveCategories: (categories: AgendaCategory[]) => Promise<void>;
}

interface ColorPalettePickerProps {
  selectedColor: string;
  onSelect: (color: string) => void;
  size?: 'sm' | 'md';
}

const ColorPalettePicker: React.FC<ColorPalettePickerProps> = ({
  selectedColor,
  onSelect,
  size = 'md',
}) => {
  const dimClass = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const isCustom = !AGENDA_CATEGORY_PALETTE.some(
    (p) => p.toLowerCase() === selectedColor.toLowerCase()
  );

  return (
    <div className="flex flex-wrap gap-2 items-center">
      {AGENDA_CATEGORY_PALETTE.map((col) => {
        const isSelected = selectedColor.toLowerCase() === col.toLowerCase();
        return (
          <button
            key={col}
            type="button"
            onClick={() => onSelect(col)}
            aria-label={`Seleziona colore ${col}`}
            className={`${dimClass} rounded-full flex items-center justify-center transition-transform pressable`}
            style={{ backgroundColor: col }}
          >
            {isSelected && <Check className={`${iconClass} text-white stroke-[3]`} aria-hidden="true" />}
          </button>
        );
      })}

      <label
        title="Scegli un colore personalizzato"
        className={`${dimClass} rounded-full border border-dashed border-border-strong flex items-center justify-center cursor-pointer overflow-hidden relative pressable`}
        style={{ backgroundColor: isCustom ? selectedColor : undefined }}
      >
        <input
          type="color"
          value={selectedColor}
          onChange={(e) => onSelect(e.target.value)}
          aria-label="Colore personalizzato"
          className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
        />
        {isCustom ? (
          <Check className={`${iconClass} text-white stroke-[3] pointer-events-none`} aria-hidden="true" />
        ) : (
          <Plus className="w-3.5 h-3.5 text-text-muted pointer-events-none" aria-hidden="true" />
        )}
      </label>
    </div>
  );
};

/**
 * Foglio CRUD per gestire le categorie colorate degli impegni (stile Apple Calendar).
 * Nessuna categoria è predefinita: l'utente crea, modifica e rimuove le proprie.
 */
export const ManageAgendaCategoriesSheet: React.FC<ManageAgendaCategoriesSheetProps> = ({
  isOpen,
  onClose,
  categories,
  onSaveCategories,
}) => {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(AGENDA_CATEGORY_PALETTE[8]);
  const [createError, setCreateError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(AGENDA_CATEGORY_PALETTE[0]);
  const [editError, setEditError] = useState('');

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setEditingId(null);
      setCreateError('');
      setEditError('');
    }
  }, [isOpen]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = createAgendaCategory(categories, newName, newColor);
    if (!res.ok) {
      setCreateError(res.error);
      return;
    }

    setLoading(true);
    setCreateError('');
    try {
      await onSaveCategories(res.categories);
      setNewName('');
    } catch {
      setCreateError('Errore durante il salvataggio.');
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (cat: AgendaCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setEditError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditError('');
  };

  const handleUpdate = async (id: string) => {
    const res = updateAgendaCategory(categories, id, editName, editColor);
    if (!res.ok) {
      setEditError(res.error);
      return;
    }

    setLoading(true);
    setEditError('');
    try {
      await onSaveCategories(res.categories);
      setEditingId(null);
    } catch {
      setEditError('Errore durante la modifica.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setLoading(true);
    setCreateError('');
    setEditError('');
    try {
      const updated = deleteAgendaCategory(categories, id);
      await onSaveCategories(updated);
      if (editingId === id) {
        setEditingId(null);
      }
    } catch {
      setCreateError("Errore durante l'eliminazione.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Categorie Impegni"
      description="Crea, modifica o elimina le categorie con colori personalizzati."
      maxWidth="max-w-md"
    >
      <div className="space-y-4 my-1">
        {/* Form Creazione Nuova Categoria */}
        <form
          onSubmit={handleCreate}
          className="p-3.5 rounded-2xl bg-surface-2 border border-border-subtle space-y-3"
        >
          <span className="text-xs font-bold uppercase tracking-wider text-text-secondary block">
            Nuova Categoria
          </span>

          <Input
            placeholder="Es. Lavoro, Personale, Salute…"
            value={newName}
            maxLength={40}
            onChange={(e) => {
              setNewName(e.target.value);
              if (createError) setCreateError('');
            }}
            error={createError}
          />

          <div>
            <span className="block text-[11px] font-semibold text-text-muted mb-1.5">
              Colore calendario
            </span>
            <ColorPalettePicker selectedColor={newColor} onSelect={setNewColor} />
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
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {categories.length === 0 ? (
            <div className="p-4 rounded-2xl bg-surface-2/40 border border-dashed border-border-subtle text-center space-y-1">
              <Tag className="w-4 h-4 text-text-muted mx-auto" aria-hidden="true" />
              <p className="text-xs font-medium text-text-secondary">
                Nessuna categoria creata
              </p>
              <p className="text-[11px] text-text-muted">
                Aggiungi la tua prima categoria qui sopra per colorare gli impegni.
              </p>
            </div>
          ) : (
            categories.map((cat) => {
              const isEditing = editingId === cat.id;

              if (isEditing) {
                return (
                  <div
                    key={cat.id}
                    className="p-3 rounded-xl bg-surface-2 border border-primary/40 space-y-2.5"
                  >
                    <Input
                      value={editName}
                      maxLength={40}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        if (editError) setEditError('');
                      }}
                      error={editError}
                      placeholder="Nome categoria"
                      autoFocus
                    />
                    <ColorPalettePicker
                      selectedColor={editColor}
                      onSelect={setEditColor}
                      size="sm"
                    />
                    <div className="flex justify-end gap-1.5 pt-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={cancelEdit}
                        icon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        Annulla
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        loading={loading}
                        onClick={() => void handleUpdate(cat.id)}
                        icon={<Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        Salva
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={cat.id}
                  className="p-2.5 rounded-xl bg-surface-1 border border-border-subtle flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/10"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-text-main truncate">{cat.name}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      aria-label={`Modifica categoria ${cat.name}`}
                      className="text-text-muted hover:text-text-main p-1.5 rounded-md hover:bg-surface-2 transition-colors pressable"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cat.id)}
                      aria-label={`Elimina categoria ${cat.name}`}
                      className="text-text-muted hover:text-danger p-1.5 rounded-md hover:bg-surface-2 transition-colors pressable"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Sheet>
  );
};
