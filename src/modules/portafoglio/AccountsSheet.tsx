import React, { useEffect, useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { Account, Transaction } from './types';
import { calculateAccountBalance } from './balance';
import { formatCents, parseToCents } from '../../core/lib/money';
import { Plus, Trash2, Wallet, AlertTriangle } from 'lucide-react';

interface AccountsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  transactions: Transaction[];
  onSaveAccount: (account: Omit<Account, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
}

export const AccountsSheet: React.FC<AccountsSheetProps> = ({
  isOpen,
  onClose,
  accounts,
  transactions,
  onSaveAccount,
  onDeleteAccount,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [initialBalance, setInitialBalance] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<Account | null>(null);

  useEffect(() => {
    if (isOpen && accounts.length === 0) {
      setIsCreating(true);
    }
  }, [isOpen, accounts.length]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Inserisci il nome del conto.');
      return;
    }

    setLoading(true);
    try {
      await onSaveAccount({
        name: name.trim(),
        initialBalanceCents: parseToCents(initialBalance),
      });
      setName('');
      setInitialBalance('');
      setIsCreating(false);
      setError('');
    } catch {
      setError('Errore durante la creazione del conto.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (accountId: string) => {
    setLoading(true);
    try {
      await onDeleteAccount(accountId);
      setConfirmDeleteAccount(null);
    } catch {
      setError('Errore durante l\'eliminazione del conto.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Gestione Conti"
      description="Visualizza i saldi di ciascun conto, aggiungine di nuovi o eliminali."
      maxWidth="max-w-md"
    >
      <div className="space-y-4 my-1">
        {/* Modale di Conferma Eliminazione Conto */}
        {confirmDeleteAccount && (
          <div
            role="alertdialog"
            aria-labelledby="del-dialog-title"
            aria-describedby="del-dialog-desc"
            className="p-4 rounded-2xl bg-danger/10 border border-danger/30 space-y-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h4 id="del-dialog-title" className="text-sm font-bold text-danger">Conferma Eliminazione</h4>
                <p id="del-dialog-desc" className="text-xs text-text-main mt-1 leading-normal">
                  Sei sicuro di voler eliminare il conto <strong>"{confirmDeleteAccount.name}"</strong>?
                  Tutte le transazioni collegate a questo conto verranno rimosse definitivamente.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDeleteAccount(null)}
              >
                Annulla
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={loading}
                onClick={() => handleDelete(confirmDeleteAccount.id)}
              >
                Elimina Conto
              </Button>
            </div>
          </div>
        )}

        {/* Lista Conti Esistenti */}
        <div className="space-y-2">
          {accounts.map((acc) => {
            const currentBal = calculateAccountBalance(acc, transactions);
            return (
              <div
                key={acc.id}
                className="p-3.5 rounded-xl bg-surface-2 border border-border-subtle flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-surface-3 flex items-center justify-center text-text-muted shrink-0">
                    <Wallet className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-text-main truncate">
                      {acc.name}
                    </h4>
                    <span className="text-xs text-text-muted font-mono tabular-nums">
                      Iniziale: {formatCents(acc.initialBalanceCents || 0)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold font-mono tabular-nums text-text-main">
                    {formatCents(currentBal)}
                  </span>
                  {accounts.length > 1 && (
                    <button
                      onClick={() => setConfirmDeleteAccount(acc)}
                      aria-label={`Elimina conto ${acc.name}`}
                      className="p-1.5 rounded-lg text-text-muted hover:text-danger hover:bg-surface-3 transition-colors pressable"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sezione Creazione Nuovo Conto */}
        {isCreating ? (
          <form onSubmit={handleCreate} className="p-4 rounded-2xl bg-surface-2/60 border border-border-subtle space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              Nuovo Conto
            </h4>

            <Input
              label="Nome del Conto"
              placeholder="Es. Intesa Sanpaolo, Revolut, Contanti…"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              error={error}
              autoFocus
              required
            />

            <Input
              label="Saldo Iniziale (€)"
              inputMode="decimal"
              placeholder="0,00"
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              className="font-mono tabular-nums"
            />

            <div className="flex justify-end gap-2 pt-2">
              {accounts.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsCreating(false);
                    setError('');
                  }}
                >
                  Annulla
                </Button>
              )}
              <Button type="submit" variant="primary" size="sm" loading={loading}>
                Crea Conto
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsCreating(true)}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            className="w-full"
          >
            Aggiungi Nuovo Conto
          </Button>
        )}
      </div>
    </Sheet>
  );
};
