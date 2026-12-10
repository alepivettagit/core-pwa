import React, { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../core/ui/Sheet';
import { Button } from '../../core/ui/Button';
import { WorkoutRoutine, PersonalLoads } from './types';
import { formatRoutineForWhatsApp, getWhatsAppShareUrl } from './whatsappExport';
import { Copy, Check, Send, Share2, Users } from 'lucide-react';
import { useToast } from '../../core/ui/Toast';

interface WorkoutShareSheetProps {
  isOpen: boolean;
  onClose: () => void;
  routine: WorkoutRoutine | null;
  personalLoads: PersonalLoads;
}

/**
 * Foglio dedicato alle funzioni di condivisione della scheda palestra:
 * - Codice scheda a 6 caratteri con copia rapida per sincronizzazione real-time tra utenti
 * - Esportazione formattata istantanea per WhatsApp
 * - Copia testo formattato completo per appunti
 * - Condivisione nativa da mobile (se supportata)
 */
export const WorkoutShareSheet: React.FC<WorkoutShareSheetProps> = ({
  isOpen,
  onClose,
  routine,
  personalLoads,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const { showToast } = useToast();
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!routine) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(routine.code);
      setCopiedCode(true);
      showToast({ message: `Codice ${routine.code} copiato!`, type: 'success' });
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast({ message: `Codice: ${routine.code}`, type: 'info' });
    }
  };

  const handleWhatsApp = () => {
    const text = formatRoutineForWhatsApp(routine, personalLoads);
    const url = getWhatsAppShareUrl(text);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    const text = formatRoutineForWhatsApp(routine, personalLoads);
    try {
      await navigator.clipboard.writeText(text);
      showToast({ message: 'Scheda formattata copiata negli appunti!', type: 'success' });
    } catch {
      showToast({ message: 'Errore durante la copia.', type: 'danger' });
    }
  };

  const handleNativeShare = async () => {
    const text = formatRoutineForWhatsApp(routine, personalLoads);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Scheda ${routine.name}`,
          text,
        });
      } catch {
        // Ignora eventuale annullamento da parte dell'utente
      }
    } else {
      handleCopyText();
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Condividi "${routine.name}"`}
      maxWidth="max-w-md"
    >
      <div className="space-y-4 pb-4">
        {/* Box Codice Sincronizzazione */}
        <div className="p-4 bg-surface-2 rounded-2xl border border-border-subtle text-center space-y-2.5">
          <p className="text-xs font-semibold text-text-muted">Codice sincronizzazione scheda:</p>
          <div className="flex items-center justify-center gap-2">
            <span className="font-mono text-xl font-extrabold tracking-widest text-mod-palestra bg-surface-1 px-4 py-1.5 rounded-xl border border-border-subtle shadow-subtle select-all">
              {routine.code}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyCode}
              icon={copiedCode ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
            >
              {copiedCode ? 'Copiato' : 'Copia'}
            </Button>
          </div>
          <p className="text-[11px] text-text-muted leading-tight max-w-xs mx-auto">
            I tuoi compagni di allenamento possono inserire questo codice nella sezione Palestra cliccando su &quot;Partecipa&quot; per sincronizzare la scheda.
          </p>
          <div className="pt-2 border-t border-border-subtle/60 flex items-center justify-center gap-1.5 text-xs text-text-muted">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums font-medium">
              {routine.members.length} {routine.members.length === 1 ? 'membro collegato' : 'membri collegati'}
            </span>
          </div>
        </div>

        {/* Azioni di Esportazione */}
        <div className="space-y-2 pt-1">
          <Button
            variant="primary"
            onClick={handleWhatsApp}
            className="w-full justify-center text-xs bg-[#25D366] hover:bg-[#20ba59] text-white border-none shadow-subtle pressable"
            icon={<Send className="w-4 h-4" aria-hidden="true" />}
          >
            Invia su WhatsApp
          </Button>

          <Button
            variant="outline"
            onClick={handleCopyText}
            className="w-full justify-center text-xs pressable"
            icon={<Copy className="w-4 h-4" aria-hidden="true" />}
          >
            Copia Testo per Appunti
          </Button>

          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <Button
              variant="ghost"
              onClick={handleNativeShare}
              className="w-full justify-center text-xs text-text-muted hover:text-text-main pressable"
              icon={<Share2 className="w-4 h-4" aria-hidden="true" />}
            >
              Altre opzioni di condivisione...
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
};
