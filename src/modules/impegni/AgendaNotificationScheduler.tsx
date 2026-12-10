import React, { useEffect } from 'react';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { useToast } from '../../core/ui/Toast';
import { formatNotificationLeadLabel, scheduleWeekNotifications } from './impegniNotifications';

/**
 * Componente invisibile montato nel layout principale:
 * pianifica le notifiche locali PWA per gli impegni della settimana corrente
 * e ri-sincronizza quando l'app torna in primo piano.
 */
export const AgendaNotificationScheduler: React.FC = () => {
  const { enabledModules } = useAuth();
  const { currentWeekEvents } = useAppData();
  const { showToast } = useToast();

  const hasImpegni = enabledModules.includes('impegni');

  useEffect(() => {
    if (!hasImpegni || currentWeekEvents.length === 0) return;

    const notifyToast = (event: (typeof currentWeekEvents)[number]) => {
      const timeInfo = event.time ? `alle ${event.time}` : `(${event.slot})`;
      const lead = formatNotificationLeadLabel(event.notifyMinutesBefore);
      showToast({
        message: `Promemoria: ${event.title} • ${lead} ${timeInfo}`,
        type: 'info',
      });
    };

    let cleanup = scheduleWeekNotifications(currentWeekEvents, notifyToast);

    const reschedule = () => {
      cleanup();
      cleanup = scheduleWeekNotifications(currentWeekEvents, notifyToast);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        reschedule();
      }
    };

    // Ri-pianifica ogni 6 ore così eventi >24h vengono agganciati senza richiedere reload
    const periodicTimer = window.setInterval(reschedule, 6 * 60 * 60 * 1000);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(periodicTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      cleanup();
    };
  }, [hasImpegni, currentWeekEvents, showToast]);

  return null;
};
