import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { DesktopSidebar } from './DesktopSidebar';
import { DataProvider } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { AgendaNotificationScheduler } from '../../modules/impegni/AgendaNotificationScheduler';
import { primeMicrophoneStream, releasePrimedMicrophoneStream } from '../lib/voicePermission';

const CommandPalette = lazy(() =>
  import('../ui/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const CoreAssistantSheet = lazy(() =>
  import('./CoreAssistantSheet').then((m) => ({ default: m.CoreAssistantSheet }))
);

/**
 * Layout principale dell'applicazione Core:
 * - Desktop: Sidebar laterale a sinistra, header minimale in alto, area centrale scrollabile.
 * - Mobile: Header in alto con indicatore offline, contenuto scrollabile con padding per evitare collisioni, e BottomNav fissa in basso a 56px + safe-area.
 * - Supporta la scorciatoia da tastiera globale Ctrl+K / Cmd+K per aprire la Command Palette.
 */
export const AppLayout: React.FC = () => {
  const { aiFeatures } = useAuth();
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [hasOpenedPalette, setHasOpenedPalette] = useState(false);
  const [isCoreAssistantOpen, setIsCoreAssistantOpen] = useState(false);
  const [hasOpenedAssistant, setHasOpenedAssistant] = useState(false);
  const [autoStartVoice, setAutoStartVoice] = useState(false);

  // Ascolta la combinazione di tasti Ctrl+K o Cmd+K e l'evento apertura Inserisci con Core
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setHasOpenedPalette(true);
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };

    const handleOpenAssistant = (e: Event) => {
      if (!aiFeatures.coreAssistant) return;
      const detail = (e as CustomEvent<{ autoVoice?: boolean }>).detail;
      const shouldAutoVoice = Boolean(detail?.autoVoice);
      if (shouldAutoVoice) {
        // Avvia getUserMedia sincronicamente sul tap prima del mount lazy (necessario su iOS Safari/PWA)
        primeMicrophoneStream();
      }
      setAutoStartVoice(shouldAutoVoice);
      setHasOpenedAssistant(true);
      setIsCoreAssistantOpen(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('core:open-assistant', handleOpenAssistant);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('core:open-assistant', handleOpenAssistant);
    };
  }, [aiFeatures.coreAssistant]);

  return (
    <DataProvider>
      <AgendaNotificationScheduler />
      <div className="fixed inset-0 flex flex-col sm:flex-row overflow-hidden bg-bg text-text-main">
        {/* Area Principale */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <Header
            onOpenCommandPalette={() => {
              setHasOpenedPalette(true);
              setIsCommandPaletteOpen(true);
            }}
          />

          {/* Contenuto della pagina attiva con scorrimento inerziale WebKit e protezione Dynamic Island */}
          <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain app-bg-atmosphere safe-main-x pb-4 sm:pb-6 momentum-scroll">
            <Outlet />
          </main>
        </div>

        {/* Sidebar Desktop / Landscape posizionata a destra */}
        <DesktopSidebar />

        {/* Navigazione mobile inferiore nel flusso flex (evita bug 100dvh / fixed bottom-0 su iOS) */}
        <BottomNav />

        {/* Palette comandi per desktop */}
        {(hasOpenedPalette || isCommandPaletteOpen) && (
          <Suspense fallback={null}>
            <CommandPalette
              isOpen={isCommandPaletteOpen}
              onClose={() => setIsCommandPaletteOpen(false)}
            />
          </Suspense>
        )}

        {/* Assistente rapido Inserisci con Core (Voce + IA) */}
        {aiFeatures.coreAssistant && (hasOpenedAssistant || isCoreAssistantOpen) && (
          <Suspense fallback={null}>
            <CoreAssistantSheet
              isOpen={isCoreAssistantOpen}
              autoStartVoice={autoStartVoice}
              onClose={() => {
                setIsCoreAssistantOpen(false);
                void releasePrimedMicrophoneStream();
              }}
            />
          </Suspense>
        )}
      </div>
    </DataProvider>
  );
};
