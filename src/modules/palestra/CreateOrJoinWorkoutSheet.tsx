import React, { useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { Plus, KeyRound, Dumbbell } from 'lucide-react';
import { normalizeShareCode } from '../../core/lib/shareCode';

interface CreateOrJoinWorkoutSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string) => Promise<void>;
  onJoin: (code: string) => Promise<void>;
}

export const CreateOrJoinWorkoutSheet: React.FC<CreateOrJoinWorkoutSheetProps> = ({
  isOpen,
  onClose,
  onCreate,
  onJoin
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onCreate(name, description);
      setName('');
      setDescription('');
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Errore durante la creazione.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeShareCode(code);
    if (normalized.length !== 6) {
      setErrorMessage('Il codice deve essere composto da esattamente 6 caratteri.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onJoin(normalized);
      setCode('');
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Codice non trovato o non valido.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={tab === 'create' ? 'Nuova Scheda Palestra' : 'Unisciti a una Scheda'}
      description="Crea una nuova routine atletica con split ed esercizi o accedi alla scheda condivisa di un amico."
      maxWidth="max-w-md"
    >
      <div className="space-y-4 my-1">
        {/* Selettore Tab Crea / Unisciti */}
        <div className="grid grid-cols-2 p-1 bg-surface-2 rounded-xl border border-border-subtle select-none">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setErrorMessage('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 pressable ${
              tab === 'create'
                ? 'bg-surface-1 text-text-main shadow-subtle border border-border-strong'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Crea Nuova
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              setErrorMessage('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 pressable ${
              tab === 'join'
                ? 'bg-surface-1 text-text-main shadow-subtle border border-border-strong'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            Inserisci Codice
          </button>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <Input
              label="Nome della Scheda"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMessage) setErrorMessage('');
              }}
              placeholder="es. Massa Inverno 4 Giorni, Push Pull Legs…"
              required
              autoFocus
              error={errorMessage}
            />

            <Input
              label="Descrizione o Obiettivo (opzionale)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="es. Focus pettorali e braccia, recuperi 90s…"
            />

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Annulla
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isSubmitting}
                disabled={!name.trim()}
                icon={<Dumbbell className="w-4 h-4" aria-hidden="true" />}
              >
                Crea Scheda
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <Input
                label="Codice Scheda a 6 caratteri"
                value={code}
                onChange={(e) => {
                  setCode(normalizeShareCode(e.target.value));
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="ABCDEF"
                maxLength={6}
                required
                className="text-center text-lg font-mono font-bold tracking-widest uppercase tabular-nums"
                autoFocus
                spellCheck={false}
                autoComplete="off"
                error={errorMessage}
              />
              <p className="text-[11px] text-text-muted mt-1.5 text-center">
                Inserisci il codice fornito dal proprietario della scheda.
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Annulla
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isSubmitting}
                disabled={code.trim().length !== 6}
              >
                Unisciti alla Scheda
              </Button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
};
