import React, { useCallback, useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/DataContext';
import {
  CoreExecutionResultItem,
  UndoRecord,
  executeCoreActions,
  interpretPromptWithCore,
  transcribeAudioWithGemini,
  undoCoreActions
} from '../lib/coreAssistantService';
import {
  consumePrimedMicrophoneStream,
  releasePrimedMicrophoneStream,
  requestMicrophoneStream,
} from '../lib/voicePermission';
import { Mic, MicOff, Send, Sparkles, Check, RotateCcw, Loader2 } from 'lucide-react';

interface CoreAssistantSheetProps {
  isOpen: boolean;
  autoStartVoice?: boolean;
  onClose: () => void;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/**
 * Modale "Inserisci con Core":
 * - Consente dettatura vocale (Web Speech API live o fallback MediaRecorder -> Gemini Audio)
 * - Mostra SEMPRE il prompt trascritto nella casella modificabile prima dell'invio
 * - Al click su "Invia a Core", interpreta via Gemini 3.5 Flash-Lite ed esegue inserimenti, spunte e annullamenti
 */
export const CoreAssistantSheet: React.FC<CoreAssistantSheetProps> = ({
  isOpen,
  autoStartVoice = false,
  onClose,
}) => {
  const { user, profile } = useAuth();
  const {
    accounts,
    categories,
    lists,
    pinnedList,
    pinnedItems,
    transactions,
    currentWeekEvents,
  } = useAppData();

  const [promptText, setPromptText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<CoreExecutionResultItem[] | null>(null);
  const [undoRecords, setUndoRecords] = useState<UndoRecord[]>([]);
  const [isUndoing, setIsUndoing] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const baseTextBeforeDictationRef = useRef('');
  const cancelledCaptureRef = useRef(false);
  const mediaTranscribePromiseRef = useRef<Promise<string> | null>(null);

  const stopVoiceCapture = useCallback((cancelTranscription = false) => {
    if (cancelTranscription) {
      cancelledCaptureRef.current = true;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignora errori in chiusura
      }
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignora errori stop
      }
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    setIsListening(false);
    setInterimText('');
  }, []);

  const startMediaRecorderCapture = useCallback((stream: MediaStream) => {
    if (typeof MediaRecorder === 'undefined') {
      stream.getTracks().forEach((t) => t.stop());
      setIsListening(false);
      setError('La registrazione vocale non è supportata su questo browser. Scrivi il comando qui sotto.');
      return;
    }

    try {
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeOptions = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) =>
        MediaRecorder.isTypeSupported(m)
      );

      const recorder = new MediaRecorder(stream, {
        ...(mimeOptions ? { mimeType: mimeOptions } : {}),
        audioBitsPerSecond: 32000,
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      let resolveTranscription!: (text: string) => void;
      mediaTranscribePromiseRef.current = new Promise<string>((res) => {
        resolveTranscription = res;
      });

      recorder.onstop = async () => {
        setIsListening(false);
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        const chunks = audioChunksRef.current;
        if (chunks.length === 0 || cancelledCaptureRef.current) {
          mediaTranscribePromiseRef.current = null;
          resolveTranscription('');
          return;
        }

        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        setIsTranscribing(true);
        try {
          const text = await transcribeAudioWithGemini(blob);
          if (cancelledCaptureRef.current) {
            resolveTranscription('');
            return;
          }
          if (text) {
            setPromptText((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          } else {
            setError('Non ho sentito alcun comando. Riprova o scrivi il prompt.');
          }
          resolveTranscription(text || '');
        } catch (err) {
          if (!cancelledCaptureRef.current) {
            setError(err instanceof Error ? err.message : 'Errore trascrizione audio.');
          }
          resolveTranscription('');
        } finally {
          setIsTranscribing(false);
          mediaTranscribePromiseRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      setIsListening(true);
      recorder.start();
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setIsListening(false);
      setError('Accesso al microfono non disponibile. Scrivi il comando nella casella.');
    }
  }, []);

  const startVoiceCapture = useCallback(async () => {
    cancelledCaptureRef.current = false;
    setError('');
    setResults(null);
    setUndoRecords([]);

    // 1. Richiedi prima il microfono via getUserMedia: innesca il popup nativo su iPhone (iOS) e Android
    const primed = await consumePrimedMicrophoneStream();
    const micResult = primed ?? (await requestMicrophoneStream());

    if (micResult.status !== 'granted') {
      setIsListening(false);
      setError(micResult.reason);
      return;
    }

    const authorizedStream = micResult.stream;

    // 2. Prova SpeechRecognition se disponibile; se la PWA/WebView lo blocca (es. iOS standalone),
    //    passa automaticamente a MediaRecorder + Gemini usando lo stream già autorizzato.
    const SpeechCtor = getSpeechRecognitionCtor();
    if (SpeechCtor) {
      let recognitionStarted = false;
      let streamReleased = false;
      const releaseAuthorizedStream = () => {
        if (!streamReleased) {
          streamReleased = true;
          authorizedStream.getTracks().forEach((t) => t.stop());
        }
      };

      try {
        const recognition = new SpeechCtor();
        recognition.lang = 'it-IT';
        recognition.interimResults = true;
        recognition.continuous = false;

        baseTextBeforeDictationRef.current = promptText.trim();
        let latestTranscript = '';

        // Rilascia lo stream di probe appena SpeechRecognition parte davvero
        // (su alcuni Android i due stream simultanei possono interferire)
        (recognition as unknown as { onstart?: () => void }).onstart = () => {
          recognitionStarted = true;
          releaseAuthorizedStream();
        };

        recognition.onresult = (event) => {
          recognitionStarted = true;
          releaseAuthorizedStream();

          let finalPart = '';
          let interimPart = '';

          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const chunk = res[0]?.transcript || '';
            if (res.isFinal) {
              finalPart += `${chunk} `;
            } else {
              interimPart += chunk;
            }
          }

          const combinedSpeech = `${finalPart}${interimPart}`.trim();
          latestTranscript = combinedSpeech;

          const base = baseTextBeforeDictationRef.current;
          if (finalPart.trim()) {
            const updated = base ? `${base} ${finalPart.trim()}` : finalPart.trim();
            setPromptText(updated);
            setInterimText(interimPart.trim());
          } else {
            setInterimText(combinedSpeech);
          }
        };

        recognition.onerror = (ev) => {
          recognitionRef.current = null;
          setInterimText('');

          if (
            !recognitionStarted &&
            (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')
          ) {
            // Il microfono è stato autorizzato via getUserMedia ma SpeechRecognition è bloccato
            // (tipico su iOS PWA standalone): attiva subito il fallback MediaRecorder + Gemini.
            if (!streamReleased) {
              streamReleased = true;
              startMediaRecorderCapture(authorizedStream);
            } else {
              void requestMicrophoneStream().then((res) => {
                if (res.status === 'granted') {
                  startMediaRecorderCapture(res.stream);
                } else {
                  setIsListening(false);
                  setError(res.reason);
                }
              });
            }
            return;
          }

          releaseAuthorizedStream();
          setIsListening(false);
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setError('Permesso microfono negato. Consenti il microfono nel browser o scrivi il comando.');
          } else if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
            setError('Errore dettatura vocale. Puoi riprovare o scrivere direttamente il prompt.');
          }
        };

        recognition.onend = () => {
          releaseAuthorizedStream();
          const base = baseTextBeforeDictationRef.current;
          if (latestTranscript) {
            const nextText = base ? `${base} ${latestTranscript}`.trim() : latestTranscript.trim();
            setPromptText(nextText);
          }
          setInterimText('');
          setIsListening(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
        return;
      } catch {
        setIsListening(false);
        if (!streamReleased) {
          streamReleased = true;
          startMediaRecorderCapture(authorizedStream);
          return;
        }
        releaseAuthorizedStream();
      }
    }

    // 3. Fallback diretto MediaRecorder + trascrizione Gemini Audio
    startMediaRecorderCapture(authorizedStream);
  }, [promptText, startMediaRecorderCapture]);

  useEffect(() => {
    if (!isOpen) {
      stopVoiceCapture(true);
      void releasePrimedMicrophoneStream();
      return;
    }

    cancelledCaptureRef.current = false;
    setError('');
    setResults(null);
    setUndoRecords([]);
    setInterimText('');

    if (autoStartVoice) {
      void startVoiceCapture();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoStartVoice]);

  const displayedPrompt = interimText
    ? baseTextBeforeDictationRef.current
      ? `${baseTextBeforeDictationRef.current} ${interimText}`
      : interimText
    : promptText;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || isSubmitting) return;

    let finalPrompt = displayedPrompt.trim();

    if (isListening) {
      const pendingMediaPromise = mediaTranscribePromiseRef.current;
      stopVoiceCapture(false);
      if (pendingMediaPromise) {
        const transcribed = await pendingMediaPromise;
        finalPrompt = [finalPrompt, transcribed].filter(Boolean).join(' ').trim();
      }
    }

    if (!finalPrompt) {
      setError('Detta a voce o scrivi cosa vuoi inserire prima di inviare.');
      return;
    }

    setPromptText(finalPrompt);
    setError('');
    setIsSubmitting(true);

    try {
      const todayISO = format(new Date(), 'yyyy-MM-dd');
      const actions = await interpretPromptWithCore(finalPrompt, {
        todayISO,
        accounts,
        categories,
        lists,
        pinnedList,
      });

      if (actions.length === 0) {
        setError(
          'Non ho trovato nessuna azione chiara (spesa, entrata, impegno, voce lista o peso). Prova a specificare meglio il comando.'
        );
        return;
      }

      const summary = await executeCoreActions({
        uid: user.uid,
        nickname: profile?.nickname || 'Utente',
        actions,
        lists,
        pinnedList,
        pinnedItems,
        transactions,
        currentWeekEvents,
      });

      setResults(summary.results);
      setUndoRecords(summary.undoRecords);
      setPromptText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante l\'elaborazione.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUndo = async () => {
    if (!user || undoRecords.length === 0 || isUndoing) return;
    setIsUndoing(true);
    try {
      await undoCoreActions(user.uid, undoRecords);
      setResults(null);
      setUndoRecords([]);
    } catch {
      setError('Errore durante l\'annullamento.');
    } finally {
      setIsUndoing(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Inserisci con Core"
      description="Detta a voce o scrivi in linguaggio naturale: controlla il testo e premi Invia."
    >
      <div className="space-y-4 my-1">
        {error && (
          <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs text-danger font-medium leading-relaxed">
            {error}
          </div>
        )}

        {/* Riepilogo dopo invio riuscito */}
        {results ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-success/10 border border-success/25 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-success">
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Operazione completata</span>
              </div>

              <div className="space-y-2">
                {results.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-surface-1 border border-border-subtle"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      {item.moduleLabel}
                    </span>
                    <p className="text-sm font-semibold text-text-main mt-0.5">{item.headline}</p>
                    <p className="text-xs text-text-secondary mt-0.5">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {undoRecords.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={isUndoing}
                  onClick={handleUndo}
                  icon={<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Annulla operazione
                </Button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setResults(null);
                    setUndoRecords([]);
                    setError('');
                  }}
                >
                  Nuovo comando
                </Button>
                <Button type="button" variant="primary" size="sm" onClick={onClose}>
                  Fatto
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Controllo Dettatura Vocale */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-2 border border-border-subtle">
              <div className="flex items-center gap-2 min-w-0">
                {isListening ? (
                  <>
                    <span className="w-2.5 h-2.5 rounded-full bg-danger animate-pulse shrink-0" />
                    <span className="text-xs font-semibold text-text-main truncate">
                      In ascolto… parla ora
                    </span>
                  </>
                ) : isTranscribing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-primary-text animate-spin shrink-0" />
                    <span className="text-xs font-medium text-text-secondary truncate">
                      Trascrizione audio in corso…
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-primary-text shrink-0" />
                    <span className="text-xs text-text-secondary truncate">
                      Usa il microfono o scrivi sotto
                    </span>
                  </>
                )}
              </div>

              <Button
                type="button"
                variant={isListening ? 'danger' : 'secondary'}
                size="sm"
                disabled={isTranscribing || isSubmitting}
                onClick={isListening ? () => stopVoiceCapture(false) : startVoiceCapture}
                icon={
                  isListening ? (
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  )
                }
              >
                {isListening ? 'Stop' : 'Parla'}
              </Button>
            </div>

            {/* Riquadro Prompt Visibile e Modificabile */}
            <div>
              <label htmlFor="core-assistant-prompt" className="block text-xs font-semibold text-text-muted mb-1.5">
                Il tuo prompt
              </label>
              <textarea
                id="core-assistant-prompt"
                rows={3}
                value={displayedPrompt}
                onChange={(e) => {
                  setInterimText('');
                  setPromptText(e.target.value);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder='Es. "Ho speso 18€ da Esselunga" o "Domani pomeriggio dentista alle 16:30"'
                className="w-full bg-surface-2 border border-border-strong rounded-xl px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-muted/60 outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Chiudi
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isSubmitting}
                disabled={isTranscribing || (!displayedPrompt.trim() && !isListening)}
                icon={<Send className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Invia a Core
              </Button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
};
