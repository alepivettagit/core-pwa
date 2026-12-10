import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string; // es. 'max-w-lg' su desktop
}

/**
 * Modale & Bottom Sheet universale conforme a make-ui-not-ai:
 * - Mobile (<768px): Bottom Sheet scorrevole con overscroll-behavior: contain e maniglia
 * - Desktop (>=768px): Dialog centrato fluttuante con backdrop-blur e ombreggiatura card
 * - Chiusura con tasto Escape, click backdrop o pulsante X
 * - Preservazione dello stato di scroll e accessibilità da tastiera
 */
export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);

  // Chiudi premendo il tasto Escape (accessibilità WCAG)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Blocca lo scroll del body quando il modale è aperto per prevenire scroll retrostante
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center safe-x overscroll-contain">
      {/* Sfondo oscurato (Backdrop) */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity duration-150"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Contenitore Modale / Bottom Sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className={twMerge(
          clsx(
            'relative z-10 w-full bg-surface-1 border-t sm:border border-border-strong text-text-main shadow-card flex flex-col',
            'rounded-t-2xl sm:rounded-2xl max-h-[calc(100dvh-max(env(safe-area-inset-top,0px),12px)-12px)] sm:max-h-[85dvh] gpu-layer overscroll-contain',
            'animate-in fade-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-150',
            maxWidth
          )
        )}
      >
        {/* Maniglia di trascinamento touch su mobile */}
        <div className="flex sm:hidden justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <div className="w-10 h-1.5 rounded-full bg-border-strong" />
        </div>

        {/* Intestazione del foglio */}
        <div className="flex items-start justify-between px-5 pt-3.5 pb-3 border-b border-border-subtle shrink-0">
          <div className="pr-4">
            <h2 id="sheet-title" className="text-base sm:text-lg font-bold tracking-tight text-text-main">
              {title}
            </h2>
            {description && (
              <p className="text-xs text-text-muted mt-0.5 leading-normal">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="p-1.5 text-text-muted hover:text-text-main rounded-lg hover:bg-surface-2 transition-colors -mr-1 pressable"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo scrollabile con accelerazione inerziale, scroll-pb-8 per tastiera iOS e safe-bottom-sheet */}
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain flex-1 safe-bottom-sheet scroll-pb-8 momentum-scroll">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};
