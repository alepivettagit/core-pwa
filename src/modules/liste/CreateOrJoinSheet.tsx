import React, { useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { Plus, KeyRound } from 'lucide-react';
import { normalizeShareCode } from '../../core/lib/shareCode';

interface CreateOrJoinSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
  onJoin: (code: string) => Promise<void>;
}

/**
 * Modale unificato per creare una nuova lista o partecipare tramite codice.
 */
export const CreateOrJoinSheet: React.FC<CreateOrJoinSheetProps> = ({
  isOpen,
  onClose,
  onCreate,
  onJoin,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Inserisci il nome della lista.');
      return;
    }

    setLoading(true);
    try {
      await onCreate(name.trim());
      setName('');
      onClose();
    } catch {
      setError('Errore durante la creazione della lista.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeShareCode(code);
    if (cleanCode.length !== 6) {
      setError('Il codice di condivisione deve contenere esattamente 6 caratteri.');
      return;
    }

    setLoading(true);
    try {
      await onJoin(cleanCode);
      setCode('');
      onClose();
    } catch (err: unknown) {
      const errorObj = err as { message?: string };
      setError(errorObj.message || 'Codice non valido o lista non trovata.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={tab === 'create' ? 'Crea Nuova Lista' : 'Entra con Codice'}
      description="Crea una lista personale/condivisa o partecipa inserendo il codice di condivisione a 6 caratteri."
      maxWidth="max-w-md"
    >
      <div className="space-y-4 my-1">
        {/* Toggle tra Crea e Entra (Segmented Control) */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-2 rounded-xl border border-border-subtle select-none">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError('');
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-colors pressable ${
              tab === 'create'
                ? 'bg-surface-1 text-text-main shadow-subtle border border-border-strong'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nuova Lista</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('join');
              setError('');
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-colors pressable ${
              tab === 'join'
                ? 'bg-surface-1 text-text-main shadow-subtle border border-border-strong'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Entra con Codice</span>
          </button>
        </div>

        {/* Form Creazione */}
        {tab === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <Input
              label="Nome della Lista"
              placeholder="Es. Spesa Casa, Valigia Viaggio, Regali…"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              error={error}
              autoFocus
              required
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Annulla
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={loading}>
                Crea Lista
              </Button>
            </div>
          </form>
        ) : (
          /* Form Entra con Codice */
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div>
              <Input
                label="Codice a 6 caratteri"
                placeholder="Es. K7M9P2"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setCode(normalizeShareCode(e.target.value));
                  if (error) setError('');
                }}
                error={error}
                className="text-lg font-bold font-mono tracking-widest uppercase text-center tabular-nums"
                autoFocus
                spellCheck={false}
                autoComplete="off"
                required
              />
              <p className="text-[11px] text-text-muted mt-1.5 text-center">
                Richiede una connessione attiva per la sincronizzazione cloud.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Annulla
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={loading}>
                Unisciti alla Lista
              </Button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
};
