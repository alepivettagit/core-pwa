export type MicrophonePermissionState = 'granted' | 'denied' | 'prompt' | 'unavailable';

export type MicrophoneRequestResult =
  | { status: 'granted'; stream: MediaStream }
  | { status: 'denied'; reason: string }
  | { status: 'unavailable'; reason: string };

let pendingStreamPromise: Promise<MicrophoneRequestResult> | null = null;

/**
 * Interroga lo stato del permesso microfono in modo sicuro.
 * Su iOS Safari `permissions.query({ name: 'microphone' })` non è supportato:
 * in quel caso restituisce `'prompt'` così da tentare la richiesta nativa al tap.
 */
export async function queryMicrophonePermissionState(): Promise<MicrophonePermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unavailable';
  }
  if (!navigator.permissions?.query) {
    return 'prompt';
  }
  try {
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
      return status.state;
    }
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

/**
 * Richiede l'accesso al microfono tramite `getUserMedia({ audio: true })`,
 * l'API standard che innesca il popup nativo del sistema operativo/browser
 * sia su iPhone (iOS Safari/PWA) che su Android (Chrome/PWA).
 */
export async function requestMicrophoneStream(): Promise<MicrophoneRequestResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      status: 'unavailable',
      reason: 'Il microfono non è disponibile in questo browser o contesto (richiede HTTPS).',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { status: 'granted', stream };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      return {
        status: 'denied',
        reason:
          'Permesso microfono negato. Su iPhone abilitalo in Impostazioni > Safari > Microfono; su Android tocca il lucchetto nella barra URL > Autorizzazioni > Microfono.',
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        status: 'unavailable',
        reason: 'Nessun microfono rilevato sul dispositivo.',
      };
    }
    return {
      status: 'denied',
      reason: 'Impossibile accedere al microfono. Controlla i permessi del browser.',
    };
  }
}

/**
 * Avvia la richiesta `getUserMedia` in modo sincrono durante il tap/click dell'utente
 * prima che un componente lazy (CoreAssistantSheet) termini il caricamento,
 * preservando la user gesture richiesta da iOS Safari/PWA.
 */
export function primeMicrophoneStream(): void {
  if (pendingStreamPromise) return;
  pendingStreamPromise = requestMicrophoneStream();
}

/**
 * Consuma l'eventuale stream pre-richiesto durante il tap di apertura.
 */
export async function consumePrimedMicrophoneStream(): Promise<MicrophoneRequestResult | null> {
  if (!pendingStreamPromise) return null;
  const promise = pendingStreamPromise;
  pendingStreamPromise = null;
  return promise;
}

/**
 * Rilascia un eventuale stream pre-richiesto non utilizzato (es. chiusura immediata del modale).
 */
export async function releasePrimedMicrophoneStream(): Promise<void> {
  if (!pendingStreamPromise) return;
  const promise = pendingStreamPromise;
  pendingStreamPromise = null;
  try {
    const res = await promise;
    if (res.status === 'granted') {
      res.stream.getTracks().forEach((t) => t.stop());
    }
  } catch {
    // Ignora
  }
}
