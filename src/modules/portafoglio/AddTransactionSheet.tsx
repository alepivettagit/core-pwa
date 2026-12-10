import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { Input } from '../../core/ui/Input';
import { Account, Transaction, TransactionType, CategoryConfig, PRESET_CATEGORIES } from './types';
import type { ReceiptScanResult } from './geminiReceiptService';
import { parseToCents, formatCents } from '../../core/lib/money';
import { useAuth } from '../../core/context/AuthContext';
import { format } from 'date-fns';
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Trash2, ScanLine, ChevronDown } from 'lucide-react';

const ReceiptPickerControls = lazy(() =>
  import('./ReceiptScanModal').then((m) => ({ default: m.ReceiptPickerControls }))
);

interface AddTransactionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  defaultAccountId?: string;
  categories?: CategoryConfig[];
  existingTx?: Transaction | null;
  initialType?: TransactionType;
  initialScanResult?: ReceiptScanResult | null;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>, id?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onOpenManageCategories?: () => void;
}

export const AddTransactionSheet: React.FC<AddTransactionSheetProps> = ({
  isOpen,
  onClose,
  accounts,
  defaultAccountId,
  categories = PRESET_CATEGORIES,
  existingTx,
  initialType = 'expense',
  initialScanResult = null,
  onSave,
  onDelete,
  onOpenManageCategories,
}) => {
  const { aiFeatures } = useAuth();
  const activeAccounts = accounts.filter((a) => !a.archived);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAiPicker, setShowAiPicker] = useState(false);
  const suppressNextResetRef = useRef(false);
  const wasOpenRef = useRef(false);

  const isTransferEdit = existingTx?.type === 'transfer';

  const resolvedAccountId = existingTx
    ? existingTx.accountId
    : defaultAccountId && activeAccounts.some((a) => a.id === defaultAccountId)
    ? defaultAccountId
    : activeAccounts[0]?.id || '';

  // Categorie per tipologia (Spesa / Entrata)
  const categoriesForType = (categories.length > 0 ? categories : PRESET_CATEGORIES).filter((c) =>
    type === 'income' ? c.type === 'income' : c.type === 'expense'
  );

  const applyScanResult = (scan: ReceiptScanResult) => {
    setType(scan.type);
    if (scan.amountCents && scan.amountCents > 0) {
      setAmountInput((scan.amountCents / 100).toFixed(2).replace('.', ','));
    }
    if (scan.title) {
      setTitle(scan.title);
    }
    if (scan.category) {
      setCategory(scan.category);
    }
    if (scan.date) {
      setDate(scan.date);
    }
    if (scan.note) {
      setNote(scan.note);
    }
    setError('');
    setShowAiPicker(false);
  };

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }

    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;
    if (!justOpened && !existingTx && !initialScanResult) {
      return;
    }

    if (suppressNextResetRef.current) {
      suppressNextResetRef.current = false;
      return;
    }

    setShowAiPicker(false);
    if (existingTx) {
      setType(existingTx.type);
      setAmountInput((existingTx.amountCents / 100).toFixed(2).replace('.', ','));
      setCategory(existingTx.category);
      setTitle(existingTx.title || existingTx.note || '');
      setDate(existingTx.date);
      setNote(existingTx.title ? (existingTx.note || '') : '');
    } else {
      const initT = initialScanResult?.type || initialType || 'expense';
      setType(initT);
      setAmountInput(
        initialScanResult?.amountCents && initialScanResult.amountCents > 0
          ? (initialScanResult.amountCents / 100).toFixed(2).replace('.', ',')
          : ''
      );
      const catsForInit = (categories.length > 0 ? categories : PRESET_CATEGORIES).filter((c) =>
        initT === 'income' ? c.type === 'income' : c.type === 'expense'
      );
      const defaultCat =
        initialScanResult?.category ||
        catsForInit[0]?.name ||
        (initT === 'income' ? 'Stipendio' : 'Spesa e Cibo');
      setCategory(defaultCat);
      setTitle(initialScanResult?.title || '');
      setDate(initialScanResult?.date || format(new Date(), 'yyyy-MM-dd'));
      setNote(initialScanResult?.note || '');
    }
    setError('');
  }, [existingTx, isOpen, defaultAccountId, initialType, initialScanResult]);

  // Se l'utente elimina la categoria selezionata durante la gestione categorie, ripiega sulla prima disponibile
  useEffect(() => {
    if (!isOpen || isTransferEdit || categoriesForType.length === 0) return;
    const stillExists = categoriesForType.some((c) => c.name === category);
    if (!stillExists) {
      setCategory(categoriesForType[0].name);
    }
  }, [isOpen, isTransferEdit, categoriesForType, category]);

  const handleOpenCategories = () => {
    suppressNextResetRef.current = true;
    onOpenManageCategories?.();
  };

  const handleCloseSheet = () => {
    suppressNextResetRef.current = false;
    onClose();
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const available = (categories.length > 0 ? categories : PRESET_CATEGORIES).filter(
      (c) => c.type === nextType
    );
    if (available.length > 0) {
      setCategory(available[0].name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseToCents(amountInput);

    if (cents <= 0) {
      setError('Inserisci un importo valido superiore a zero.');
      return;
    }

    if (!resolvedAccountId) {
      setError('Crea prima un conto in Portafoglio per salvare il movimento.');
      return;
    }

    const finalCategory =
      type === 'transfer'
        ? category.trim() || 'Trasferimento'
        : category.trim() || (type === 'income' ? 'Entrata generica' : 'Spesa generica');

    setLoading(true);
    try {
      await onSave(
        {
          accountId: resolvedAccountId,
          type,
          amountCents: cents,
          category: finalCategory,
          title: title.trim() || undefined,
          date,
          note: note.trim() || undefined,
          ...(existingTx?.transferToAccountId
            ? { transferToAccountId: existingTx.transferToAccountId }
            : {}),
        },
        existingTx?.id
      );
      handleCloseSheet();
    } catch (err) {
      console.error(err);
      setError('Errore durante il salvataggio del movimento.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!existingTx || !onDelete) return;
    setLoading(true);
    try {
      await onDelete(existingTx.id);
      handleCloseSheet();
    } catch {
      setError('Errore durante l\'eliminazione.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={handleCloseSheet}
      title={existingTx ? 'Modifica Movimento' : 'Nuovo Movimento'}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 my-1">
        {!existingTx && aiFeatures.receiptScanner && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowAiPicker((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-mod-portafoglio/10 hover:bg-mod-portafoglio/15 border border-mod-portafoglio/30 text-mod-portafoglio font-semibold text-xs transition-colors pressable"
            >
              <span className="flex items-center gap-2">
                <ScanLine className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Scansiona Scontrino / Screen con IA</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showAiPicker ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {showAiPicker && (
              <Suspense fallback={null}>
                <ReceiptPickerControls
                  compact
                  categories={categories}
                  onResult={applyScanResult}
                />
              </Suspense>
            )}
          </div>
        )}

        {/* Toggle Tipologia (Spesa ed Entrata, oppure badge Trasferimento in modifica) */}
        {isTransferEdit ? (
          <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-primary/10 border border-primary/25 text-xs font-semibold text-primary-text">
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trasferimento interno tra conti</span>
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-2 rounded-xl border border-border-subtle select-none">
          {[
            { id: 'expense' as TransactionType, label: 'Spesa', icon: <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />, color: 'text-danger' },
            { id: 'income' as TransactionType, label: 'Entrata', icon: <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />, color: 'text-success' },
          ].map((t) => {
            const isSelected = type === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTypeChange(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors pressable ${
                  isSelected
                    ? 'bg-surface-1 text-text-main shadow-subtle border border-border-strong'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                <span className={isSelected ? t.color : 'text-inherit'}>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        )}

        {/* Input Importo Denaro */}
        <div>
          <label htmlFor="tx-amount" className="block text-xs font-semibold text-text-secondary mb-1">
            Importo (€)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-2.5 text-lg font-bold text-text-muted select-none">€</span>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError('');
              }}
              className="w-full bg-surface-2 border border-border-subtle rounded-xl pl-9 pr-4 py-2 text-xl font-bold font-mono tabular-nums text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
              autoFocus
              required
            />
          </div>
          {amountInput && parseToCents(amountInput) > 0 && (
            <p className="text-[11px] text-text-muted mt-1 tabular-nums font-mono">
              Registrato come: {formatCents(parseToCents(amountInput))}
            </p>
          )}
        </div>

        {activeAccounts.length === 0 && (
          <div className="p-3 rounded-xl bg-warning/10 border border-warning/30 text-xs text-warning font-medium">
            Nessun conto disponibile. Crea prima un conto in Portafoglio per poter salvare il movimento.
          </div>
        )}

        {/* Nome Movimento (stile Money Manager) */}
        <Input
          label="Nome Movimento (opzionale)"
          placeholder={type === 'income' ? 'es. Stipendio, Vendita online, Regalo…' : 'es. Spesa Esselunga, Pranzo sushi, Benzina…'}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {/* Scelta Categoria con scorciatoia + Gestisci */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-text-secondary">
              Categoria
            </label>
            {onOpenManageCategories && (
              <button
                type="button"
                onClick={handleOpenCategories}
                className="text-[11px] font-semibold text-primary-text hover:underline transition-colors pressable"
              >
                + Gestisci Categorie
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
            {categoriesForType.map((cat) => {
              const isSelected = category === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setCategory(cat.name)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors pressable ${
                    isSelected
                      ? 'bg-surface-2 border-border-strong text-text-main font-semibold shadow-subtle'
                      : 'bg-surface-1/40 border-border-subtle text-text-muted hover:text-text-main'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Data e Note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label htmlFor="tx-date" className="block text-xs font-semibold text-text-secondary mb-1">
              Data
            </label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 min-w-0 max-w-full appearance-none bg-surface-2 border border-border-subtle rounded-xl px-3 py-2 text-sm text-text-main tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent"
            />
          </div>
          <Input
            label="Note (opzionale)"
            placeholder="Dettagli spesa…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {error && <p role="alert" className="text-xs text-danger font-medium mt-1">{error}</p>}

        {/* Azioni */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border-subtle">
          {existingTx && onDelete ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={loading}
              onClick={handleDelete}
              icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Elimina
            </Button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleCloseSheet}>
              Annulla
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={loading}
              disabled={activeAccounts.length === 0}
            >
              {existingTx ? 'Salva Modifiche' : 'Salva Movimento'}
            </Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
};
