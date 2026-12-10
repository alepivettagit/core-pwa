import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, Plus, Sparkles, X } from 'lucide-react';
import { Button } from '../../core/ui/Button';
import { useToast } from '../../core/ui/Toast';
import { analyzeFoodImages, MAX_FOOD_IMAGES } from './geminiFoodService';
import { FoodAnalysisResult } from './types';

interface SelectedFoodImage {
  id: string;
  file: Blob;
  previewUrl: string;
}

interface FoodScannerCardProps {
  onAnalyzed: (result: FoodAnalysisResult, imageCount: number) => void;
  resetTrigger?: number;
}

/**
 * Scheda di acquisizione multi-foto (fino a 3 immagini dello stesso cibo)
 * con supporto fotocamera, galleria multipla e incolla da appunti (Ctrl+V).
 */
export const FoodScannerCard: React.FC<FoodScannerCardProps> = ({
  onAnalyzed,
  resetTrigger = 0,
}) => {
  const { showToast } = useToast();
  const [images, setImages] = useState<SelectedFoodImage[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<SelectedFoodImage[]>([]);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  // Pulizia objectURL alla dismissione del componente
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, []);

  const addFiles = useCallback(
    (incoming: Blob[]) => {
      if (incoming.length === 0 || isAnalyzing) return;
      setErrorMsg('');

      setImages((prev) => {
        const remaining = MAX_FOOD_IMAGES - prev.length;
        if (remaining <= 0) {
          showToast({
            message: `Puoi allegare al massimo ${MAX_FOOD_IMAGES} foto dello stesso cibo.`,
            type: 'info',
          });
          return prev;
        }

        const accepted = incoming.slice(0, remaining);
        if (incoming.length > remaining) {
          showToast({
            message: `Aggiunte ${accepted.length} foto (limite massimo ${MAX_FOOD_IMAGES}).`,
            type: 'info',
          });
        }

        const nextItems: SelectedFoodImage[] = accepted.map((file, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
        }));

        return [...prev, ...nextItems];
      });
    },
    [isAnalyzing, showToast]
  );

  const removeImage = (id: string) => {
    if (isAnalyzing) return;
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearAllImages = useCallback(() => {
    if (isAnalyzing) return;
    setImages((prev) => {
      prev.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      return [];
    });
    setErrorMsg('');
  }, [isAnalyzing]);

  useEffect(() => {
    if (resetTrigger > 0) {
      clearAllImages();
    }
  }, [resetTrigger, clearAllImages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (fileList.length > 0) {
      addFiles(fileList);
    }
  };

  // Supporto Ctrl+V / Cmd+V per incollare immagini dagli appunti su desktop
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (isAnalyzing) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const blobs: Blob[] = [];
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) blobs.push(blob);
        }
      }
      if (blobs.length > 0) {
        e.preventDefault();
        addFiles(blobs);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isAnalyzing, addFiles]);

  const handleAnalyze = async () => {
    if (images.length === 0 || isAnalyzing) return;
    setErrorMsg('');
    setIsAnalyzing(true);

    try {
      const files = images.map((i) => i.file);
      const result = await analyzeFoodImages(files);
      onAnalyzed(result, files.length);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Errore durante l'analisi IA del cibo.";
      setErrorMsg(message);
      showToast({ message, type: 'danger' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const slotsRemaining = MAX_FOOD_IMAGES - images.length;

  return (
    <section className="p-4 sm:p-5 bg-surface-1 rounded-2xl border border-border-subtle shadow-subtle space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-mod-palestra/15 text-mod-palestra flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm sm:text-base font-bold text-text-main">
              Analizza un alimento
            </h2>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Aggiungi fino a <strong className="text-text-main">3 foto dello stesso cibo</strong> (es. fronte confezione, tabella nutrizionale, lista ingredienti o piatto da più angolazioni) per una stima più accurata.
          </p>
        </div>

        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-2 text-text-secondary border border-border-subtle tabular-nums shrink-0">
          {images.length}/{MAX_FOOD_IMAGES} foto
        </span>
      </div>

      {/* Input nascosti */}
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
        multiple
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Griglia 3 slot immagini */}
      <div className="grid grid-cols-3 gap-2.5">
        {Array.from({ length: MAX_FOOD_IMAGES }).map((_, idx) => {
          const item = images[idx];
          if (item) {
            return (
              <div
                key={item.id}
                className="relative aspect-square rounded-xl overflow-hidden bg-surface-2 border border-border-strong group"
              >
                <img
                  src={item.previewUrl}
                  alt={`Foto cibo ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-black/65 text-white tabular-nums">
                  {idx + 1}/{MAX_FOOD_IMAGES}
                </span>
                {!isAnalyzing && (
                  <button
                    type="button"
                    onClick={() => removeImage(item.id)}
                    aria-label={`Rimuovi foto ${idx + 1}`}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-danger text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          }

          return (
            <button
              key={`empty-${idx}`}
              type="button"
              disabled={isAnalyzing}
              onClick={() => galleryInputRef.current?.click()}
              className="aspect-square rounded-xl border border-dashed border-border-strong bg-surface-2/40 hover:bg-surface-2/80 hover:border-mod-palestra/50 transition-colors flex flex-col items-center justify-center gap-1 text-text-muted disabled:opacity-50 pressable"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">Foto {idx + 1}</span>
            </button>
          );
        })}
      </div>

      {/* Controlli acquisizione */}
      {slotsRemaining > 0 && !isAnalyzing && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-xs font-semibold text-text-main transition-colors pressable"
          >
            <Camera className="w-4 h-4 text-mod-palestra" aria-hidden="true" />
            <span>Scatta Foto</span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-xs font-semibold text-text-main transition-colors pressable"
          >
            <ImageIcon className="w-4 h-4 text-primary-text" aria-hidden="true" />
            <span>Galleria / Incolla</span>
          </button>
        </div>
      )}

      {/* Stato caricamento oppure azioni */}
      {isAnalyzing ? (
        <div className="p-3.5 rounded-xl bg-mod-palestra/10 border border-mod-palestra/30 flex items-center gap-3">
          <Loader2
            className="w-5 h-5 text-mod-palestra animate-spin shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs font-bold text-text-main">
              Gemini 3.5 Flash-Lite sta analizzando {images.length}{' '}
              {images.length === 1 ? 'immagine' : 'immagini'}…
            </p>
            <p className="text-[11px] text-text-muted">
              Stima di calorie, macronutrienti e punteggio salute
            </p>
          </div>
        </div>
      ) : (
        images.length > 0 && (
          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearAllImages}
              className="shrink-0"
            >
              Svuota
            </Button>
            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={handleAnalyze}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Analizza con IA ({images.length} {images.length === 1 ? 'foto' : 'foto'})
            </Button>
          </div>
        )
      )}

      {errorMsg && (
        <p role="alert" className="text-xs text-danger font-medium">
          {errorMsg}
        </p>
      )}
    </section>
  );
};
