import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { BodyMeasurements, BodyMetricEntry } from './types';
import { ChevronDown, ChevronUp, Scale } from 'lucide-react';

interface AddBodyMetricSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialEntry?: BodyMetricEntry | null;
  latestWeightKg?: number;
  onSave: (
    payload: {
      dateISO: string;
      weightKg: number;
      measurements?: BodyMeasurements;
      note?: string;
    },
    previousEntryId?: string
  ) => Promise<void>;
}

function toInputString(val?: number): string {
  return val !== undefined && Number.isFinite(val) ? String(val) : '';
}

function parseOptionalNumber(raw: string): number | undefined {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return undefined;
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Sheet di inserimento rapido peso (2 secondi) con misure corporee opzionali espandibili.
 */
export const AddBodyMetricSheet: React.FC<AddBodyMetricSheetProps> = ({
  isOpen,
  onClose,
  initialEntry,
  latestWeightKg,
  onSave,
}) => {
  const todayISO = format(new Date(), 'yyyy-MM-dd');

  const [dateISO, setDateISO] = useState(todayISO);
  const [weightStr, setWeightStr] = useState('');
  const [showMeasurements, setShowMeasurements] = useState(false);

  const [waistStr, setWaistStr] = useState('');
  const [chestStr, setChestStr] = useState('');
  const [armStr, setArmStr] = useState('');
  const [thighStr, setThighStr] = useState('');
  const [bodyFatStr, setBodyFatStr] = useState('');
  const [note, setNote] = useState('');

  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');

    if (initialEntry) {
      setDateISO(initialEntry.dateISO);
      setWeightStr(String(initialEntry.weightKg));
      setWaistStr(toInputString(initialEntry.measurements?.waistCm));
      setChestStr(toInputString(initialEntry.measurements?.chestCm));
      setArmStr(toInputString(initialEntry.measurements?.armCm));
      setThighStr(toInputString(initialEntry.measurements?.thighCm));
      setBodyFatStr(toInputString(initialEntry.measurements?.bodyFatPct));
      setNote(initialEntry.note || '');
      setShowMeasurements(Boolean(initialEntry.measurements || initialEntry.note));
    } else {
      setDateISO(format(new Date(), 'yyyy-MM-dd'));
      setWeightStr('');
      setWaistStr('');
      setChestStr('');
      setArmStr('');
      setThighStr('');
      setBodyFatStr('');
      setNote('');
      setShowMeasurements(false);
    }
  }, [isOpen, initialEntry]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = parseOptionalNumber(weightStr);
    if (!parsedWeight || parsedWeight < 20 || parsedWeight > 350) {
      setError('Inserisci un peso valido in kg (es. 75,4).');
      return;
    }
    if (!dateISO) {
      setError('Seleziona una data valida.');
      return;
    }

    const measurements: BodyMeasurements = {
      waistCm: parseOptionalNumber(waistStr),
      chestCm: parseOptionalNumber(chestStr),
      armCm: parseOptionalNumber(armStr),
      thighCm: parseOptionalNumber(thighStr),
      bodyFatPct: parseOptionalNumber(bodyFatStr),
    };

    setIsSaving(true);
    setError('');
    try {
      await onSave(
        {
          dateISO,
          weightKg: parsedWeight,
          measurements,
          note,
        },
        initialEntry?.id
      );
      onClose();
    } catch (err) {
      console.error('Errore salvataggio pesata:', err);
      setError('Impossibile salvare la rilevazione. Riprova.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={initialEntry ? 'Modifica Rilevazione' : 'Registra Peso'}
      description="Inserimento rapido: una voce per giorno per un andamento sempre pulito."
    >
      <form onSubmit={handleSubmit} className="space-y-4 my-1">
        {error && (
          <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs text-danger font-medium">
            {error}
          </div>
        )}

        {/* Peso (kg) + Data in primo piano */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="peso-weight-input" className="block text-xs font-semibold text-text-muted mb-1">
              Peso (kg) *
            </label>
            <div className="relative">
              <Scale className="w-4 h-4 text-mod-palestra absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="peso-weight-input"
                type="number"
                step="0.1"
                min="20"
                max="350"
                inputMode="decimal"
                autoFocus
                placeholder={latestWeightKg ? String(latestWeightKg) : '75.0'}
                value={weightStr}
                onChange={(e) => setWeightStr(e.target.value)}
                className="w-full bg-surface-2 border border-border-strong rounded-xl pl-9 pr-10 py-2.5 text-base font-mono font-bold text-text-main placeholder:text-text-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-text-muted">
                kg
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="peso-date-input" className="block text-xs font-semibold text-text-muted mb-1">
              Data
            </label>
            <input
              id="peso-date-input"
              type="date"
              value={dateISO}
              onChange={(e) => setDateISO(e.target.value)}
              className="w-full bg-surface-2 border border-border-strong rounded-xl px-3 py-2.5 text-sm font-medium text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
        </div>

        {/* Toggle misure fisiche opzionali */}
        <div className="border border-border-subtle rounded-xl overflow-hidden bg-surface-2/40">
          <button
            type="button"
            onClick={() => setShowMeasurements((prev) => !prev)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-text-secondary hover:text-text-main transition-colors"
          >
            <span>Misure fisiche &amp; % grasso (opzionale)</span>
            {showMeasurements ? (
              <ChevronUp className="w-4 h-4 text-text-muted" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-text-muted" aria-hidden="true" />
            )}
          </button>

          {showMeasurements && (
            <div className="p-3.5 pt-1 space-y-3 border-t border-border-subtle">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-text-muted mb-1">Vita (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="30"
                    max="250"
                    inputMode="decimal"
                    placeholder="es. 80"
                    value={waistStr}
                    onChange={(e) => setWaistStr(e.target.value)}
                    className="w-full bg-surface-1 border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs font-mono text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-text-muted mb-1">Petto (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="40"
                    max="250"
                    inputMode="decimal"
                    placeholder="es. 100"
                    value={chestStr}
                    onChange={(e) => setChestStr(e.target.value)}
                    className="w-full bg-surface-1 border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs font-mono text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-text-muted mb-1">Braccio (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="15"
                    max="100"
                    inputMode="decimal"
                    placeholder="es. 36"
                    value={armStr}
                    onChange={(e) => setArmStr(e.target.value)}
                    className="w-full bg-surface-1 border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs font-mono text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-text-muted mb-1">Coscia (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="25"
                    max="150"
                    inputMode="decimal"
                    placeholder="es. 56"
                    value={thighStr}
                    onChange={(e) => setThighStr(e.target.value)}
                    className="w-full bg-surface-1 border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs font-mono text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-text-muted mb-1">Massa grassa (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="3"
                    max="70"
                    inputMode="decimal"
                    placeholder="es. 14.5"
                    value={bodyFatStr}
                    onChange={(e) => setBodyFatStr(e.target.value)}
                    className="w-full bg-surface-1 border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs font-mono text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-text-muted mb-1">Nota</label>
                <input
                  type="text"
                  maxLength={120}
                  placeholder="es. Pesata mattutina a digiuno"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full bg-surface-1 border border-border-subtle rounded-lg px-2.5 py-1.5 text-xs text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Annulla
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={isSaving}>
            {initialEntry ? 'Aggiorna' : 'Salva peso'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
};
