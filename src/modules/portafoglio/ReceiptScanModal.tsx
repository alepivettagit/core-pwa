import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, Sparkles } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { useToast } from '../../core/ui/Toast';
import { CategoryConfig } from './types';
import { analyzeReceiptImage, ReceiptScanResult } from './geminiReceiptService';

interface ReceiptPickerControlsProps {
  categories: CategoryConfig[];
  onResult: (result: ReceiptScanResult) => void;
  onScanningChange?: (isScanning: boolean) => void;
  compact?: boolean;
}

/**
 * Controlli condivisi per acquisire scontrini o screenshot pagamenti (Fotocamera, Galleria, Ctrl+V)
 * ed eseguire l'analisi ottimizzata tramite Gemini IA.
 */
export const ReceiptPickerControls: React.FC<ReceiptPickerControlsProps> = ({
  categories,
  onResult,
  onScanningChange,
  compact = false,
}) => {
  const { showToast } = useToast();
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File | Blob) => {
      setScanError('');
      setIsScanning(true);
      onScanningChange?.(true);

      try {
        const result = await analyzeReceiptImage({ file, categories });
        onResult(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Errore durante la lettura IA.';
        setScanError(message);
        showToast({ message, type: 'danger' });
      } finally {
        setIsScanning(false);
        onScanningChange?.(false);
      }
    },
    [categories, onResult, onScanningChange, showToast]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void processFile(file);
    }
  };

  // Supporto Ctrl+V / Cmd+V di screenshot negli appunti su desktop
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (isScanning) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            void processFile(blob);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isScanning, processFile]);

  return (
    <div className="space-y-2.5">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {isScanning ? (
        <div className="p-4 rounded-2xl bg-mod-portafoglio/10 border border-mod-portafoglio/30 flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-mod-portafoglio animate-spin shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-text-main">
              Gemini sta leggendo l'immagine…
            </p>
            <p className="text-[11px] text-text-muted">
              Estrazione importo, esercente, data e categoria
            </p>
          </div>
        </div>
      ) : (
        <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className={`flex items-center gap-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle transition-colors text-left pressable ${
              compact ? 'p-2.5 justify-center' : 'p-3'
            }`}
          >
            <span className="w-8 h-8 rounded-lg bg-mod-portafoglio/15 text-mod-portafoglio flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-text-main leading-tight">Scatta Foto</p>
              {!compact && (
                <p className="text-[11px] text-text-muted mt-0.5">
                  Inquadra scontrino cartaceo o ricevuta
                </p>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className={`flex items-center gap-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle transition-colors text-left pressable ${
              compact ? 'p-2.5 justify-center' : 'p-3'
            }`}
          >
            <span className="w-8 h-8 rounded-lg bg-primary/15 text-primary-text flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-text-main leading-tight">
                {compact ? 'Galleria / Screen' : 'Carica da Galleria o Screen'}
              </p>
              {!compact && (
                <p className="text-[11px] text-text-muted mt-0.5">
                  Scegli foto, screenshot Satispay, PayPal, banca o incolla (Ctrl+V)
                </p>
              )}
            </div>
          </button>
        </div>
      )}

      {scanError && (
        <p role="alert" className="text-xs text-danger font-medium">
          {scanError}
        </p>
      )}
    </div>
  );
};

interface ReceiptScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryConfig[];
  onScanned: (result: ReceiptScanResult) => void;
}

/**
 * Sheet dedicato alla scansione rapida direttamente dalla vista Portafoglio.
 */
export const ReceiptScanModal: React.FC<ReceiptScanModalProps> = ({
  isOpen,
  onClose,
  categories,
  onScanned,
}) => {
  const [isScanning, setIsScanning] = useState(false);

  return (
    <Sheet
      isOpen={isOpen}
      onClose={() => {
        if (!isScanning) onClose();
      }}
      title="Scansiona Scontrino o Screen"
      maxWidth="max-w-md"
    >
      <div className="space-y-4 my-1">
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-2/70 border border-border-subtle text-xs text-text-secondary">
          <Sparkles className="w-4 h-4 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Carica uno scontrino cartaceo o uno screenshot di pagamento (Satispay, PayPal, carta, bonifico): l'IA compilerà automaticamente importo, tipo, nome, data e categoria.
          </p>
        </div>

        <ReceiptPickerControls
          categories={categories}
          onScanningChange={setIsScanning}
          onResult={(result) => {
            onClose();
            onScanned(result);
          }}
        />
      </div>
    </Sheet>
  );
};
