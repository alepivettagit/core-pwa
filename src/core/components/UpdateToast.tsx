import React, { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;
const VISIBILITY_COOLDOWN_MS = 2 * 60 * 1000;

/**
 * Gestore silenzioso degli aggiornamenti del Service Worker della PWA.
 * Controlla e scarica in background le nuove versioni senza mostrare banner
 * né forzare ricaricamenti durante la sessione: il nuovo Service Worker
 * in attesa si attiverà automaticamente alla successiva riapertura dell'app.
 */
export const UpdateToast: React.FC = () => {
  const cleanupRef = useRef<(() => void) | null>(null);

  useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      cleanupRef.current?.();
      if (!r) return;

      let lastCheckedAt = Date.now();
      const checkUpdate = () => {
        if ('onLine' in navigator && !navigator.onLine) return;
        lastCheckedAt = Date.now();
        void r.update();
      };

      checkUpdate();

      const intervalId = window.setInterval(checkUpdate, UPDATE_CHECK_INTERVAL_MS);
      const handleVisibility = () => {
        if (
          document.visibilityState === 'visible' &&
          Date.now() - lastCheckedAt >= VISIBILITY_COOLDOWN_MS
        ) {
          checkUpdate();
        }
      };

      document.addEventListener('visibilitychange', handleVisibility);
      cleanupRef.current = () => {
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    },
    onRegisterError(error) {
      console.error('Errore registrazione Service Worker:', error);
    },
  });

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  return null;
};
