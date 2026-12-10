import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../ui/Button';
import { PwaInstallModal } from './PwaInstallModal';
import {
  BeforeInstallPromptEvent,
  InstallEnvironment,
  clearDeferredInstallPrompt,
  detectInstallEnvironment,
  isStandaloneApp,
  subscribeDeferredInstallPrompt
} from '../lib/pwaInstall';

interface PwaInstallButtonProps {
  className?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

/**
 * Pulsante intelligente di installazione PWA:
 * - Si nasconde se l'app è già avviata in modalità standalone.
 * - Rileva esattamente iOS/iPadOS, macOS, Android, Windows e il browser attivo.
 * - Su Chromium con beforeinstallprompt già catturato avvia l'installazione nativa a 1 click;
 *   altrimenti apre la guida con i passaggi specifici per il dispositivo rilevato.
 */
export const PwaInstallButton: React.FC<PwaInstallButtonProps> = ({
  className,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [environment, setEnvironment] = useState<InstallEnvironment>(() => detectInstallEnvironment());
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    setIsStandalone(isStandaloneApp());
    setEnvironment(detectInstallEnvironment());

    return subscribeDeferredInstallPrompt((prompt) => {
      setDeferredPrompt(prompt);
    });
  }, []);

  if (isStandalone) {
    return null;
  }

  const triggerNativePrompt = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      clearDeferredInstallPrompt();
      setShowGuideModal(false);
    }
    return true;
  };

  const handleInstallClick = async () => {
    const currentEnv = detectInstallEnvironment();
    setEnvironment(currentEnv);

    if (currentEnv.platform !== 'ios' && deferredPrompt) {
      await triggerNativePrompt();
      return;
    }

    setShowGuideModal(true);
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={handleInstallClick}
        className={fullWidth ? 'w-full ' + (className || '') : className}
        icon={<Download className="w-4 h-4" />}
      >
        Installa App (PWA)
      </Button>

      <PwaInstallModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        environment={environment}
        hasNativePrompt={Boolean(deferredPrompt)}
        onTriggerNativePrompt={triggerNativePrompt}
      />
    </>
  );
};
