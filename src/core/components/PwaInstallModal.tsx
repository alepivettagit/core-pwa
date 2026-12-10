import React from 'react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import {
  Share,
  PlusSquare,
  Download,
  MoreVertical,
  Compass,
  Info,
  Smartphone,
  Laptop
} from 'lucide-react';
import {
  InstallEnvironment,
  getPlatformLabel,
  getBrowserLabel
} from '../lib/pwaInstall';

interface PwaInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  environment: InstallEnvironment;
  hasNativePrompt?: boolean;
  onTriggerNativePrompt?: () => void;
}

interface InstallStep {
  icon: React.ReactNode;
  accentClass: string;
  title: string;
  description: React.ReactNode;
}

function getModalContent(env: InstallEnvironment): {
  title: string;
  description: string;
  steps: InstallStep[];
  note: React.ReactNode;
} {
  const { platform, browser, isIPad, isInAppBrowser } = env;

  if (platform === 'ios') {
    const shareLocation =
      browser === 'chrome' || isIPad
        ? 'in alto a destra nella barra del browser'
        : 'nella barra degli strumenti in basso di Safari';

    const steps: InstallStep[] = [
      {
        icon: <Share className="w-5 h-5" />,
        accentClass: 'bg-primary/15 text-primary-text',
        title: '1. Tocca il tasto Condividi',
        description: (
          <>
            Tocca l&apos;icona di condivisione (il quadrato con la freccia verso l&apos;alto) {shareLocation}.
          </>
        ),
      },
      {
        icon: <PlusSquare className="w-5 h-5" />,
        accentClass: 'bg-success/20 text-success',
        title: '2. Aggiungi alla schermata Home',
        description: (
          <>
            Scorri le opzioni verso il basso e seleziona <strong>&quot;Aggiungi alla schermata Home&quot;</strong>, quindi conferma con <strong>&quot;Aggiungi&quot;</strong>.
          </>
        ),
      },
    ];

    const note = isInAppBrowser ? (
      <>
        Stai usando un browser integrato in un&apos;altra app: apri prima questa pagina in <strong>Safari</strong> per vedere l&apos;opzione di installazione.
      </>
    ) : browser !== 'safari' ? (
      <>
        Su {isIPad ? 'iPadOS' : 'iOS'} l&apos;installazione migliore si ottiene aprendo Core in <strong>Safari</strong> (garantisce anche la persistenza dei dati offline).
      </>
    ) : (
      <>
        <strong>Nota per {isIPad ? 'iPadOS' : 'iOS'}</strong>: l&apos;installazione PWA impedisce a Safari di svuotare i dati offline dopo periodi di inattività.
      </>
    );

    return {
      title: `Installa Core su ${isIPad ? 'iPad' : 'iPhone'}`,
      description: 'Segui questi passaggi per aggiungere Core alla schermata Home:',
      steps,
      note,
    };
  }

  if (platform === 'macos') {
    if (browser === 'safari') {
      return {
        title: 'Installa Core su Mac (Safari)',
        description: 'Puoi aggiungere Core direttamente al Dock di macOS come app autonoma:',
        steps: [
          {
            icon: <Share className="w-5 h-5" />,
            accentClass: 'bg-primary/15 text-primary-text',
            title: '1. Scegli "Aggiungi al Dock"',
            description: (
              <>
                Dalla barra dei menu in alto seleziona <strong>File → Aggiungi al Dock...</strong>, oppure clicca l&apos;icona <strong>Condividi</strong> nella barra di Safari e scegli <strong>Aggiungi al Dock</strong>.
              </>
            ),
          },
          {
            icon: <PlusSquare className="w-5 h-5" />,
            accentClass: 'bg-success/20 text-success',
            title: '2. Conferma con "Aggiungi"',
            description: (
              <>
                Core verrà salvata nel Dock e nel Launchpad e si aprirà in una finestra dedicata senza barra del browser.
              </>
            ),
          },
        ],
        note: (
          <>
            Richiede macOS Sonoma o successivo su Safari. Se non vedi la voce, usa Google Chrome o Microsoft Edge.
          </>
        ),
      };
    }

    if (browser === 'firefox') {
      return {
        title: 'Installa Core su Mac',
        description: 'Firefox su macOS non supporta nativamente l\'installazione delle web app.',
        steps: [
          {
            icon: <Compass className="w-5 h-5" />,
            accentClass: 'bg-primary/15 text-primary-text',
            title: '1. Apri il sito in Safari o Chrome',
            description: (
              <>
                Copia l&apos;indirizzo della pagina e aprilo con <strong>Safari</strong>, <strong>Google Chrome</strong> o <strong>Microsoft Edge</strong>.
              </>
            ),
          },
          {
            icon: <Laptop className="w-5 h-5" />,
            accentClass: 'bg-success/20 text-success',
            title: '2. Aggiungi al Dock o alle App',
            description: (
              <>
                In Safari usa <strong>File → Aggiungi al Dock</strong>; in Chrome/Edge clicca l&apos;icona di installazione a destra della barra degli indirizzi.
              </>
            ),
          },
        ],
        note: <>Una volta installata, potrai avviare Core direttamente da Dock, Spotlight o Launchpad.</>,
      };
    }

    return {
      title: `Installa Core su Mac (${getBrowserLabel(browser)})`,
      description: 'Puoi installare Core come applicazione macOS dal tuo browser:',
      steps: [
        {
          icon: <Download className="w-5 h-5" />,
          accentClass: 'bg-primary/15 text-primary-text',
          title: '1. Icona Installa nella barra indirizzi',
          description: (
            <>
              Guarda sul lato destro della barra degli indirizzi e clicca l&apos;icona <strong>Installa Core</strong> (schermo con freccia ↓).
            </>
          ),
        },
        {
          icon: <MoreVertical className="w-5 h-5" />,
          accentClass: 'bg-success/20 text-success',
          title: '2. Oppure dal menu del browser',
          description:
            browser === 'edge' ? (
              <>
                Apri il menu <strong>…</strong> in alto a destra → <strong>App</strong> → <strong>Installa questo sito come app</strong>.
              </>
            ) : (
              <>
                Apri il menu <strong>⋮</strong> in alto a destra → <strong>Salva e condividi / Trasmetti, salva e condividi</strong> → <strong>Installa pagina come app</strong>.
              </>
            ),
        },
      ],
      note: (
        <>
          Se hai già installato l&apos;app in passato o hai chiuso il banner, usa il menu indicato qui sopra o apri Core dall&apos;icona già salvata in Applicazioni.
        </>
      ),
    };
  }

  if (platform === 'android') {
    if (browser === 'firefox') {
      return {
        title: 'Installa Core su Android (Firefox)',
        description: 'Aggiungi Core alla schermata Home direttamente da Firefox:',
        steps: [
          {
            icon: <MoreVertical className="w-5 h-5" />,
            accentClass: 'bg-primary/15 text-primary-text',
            title: '1. Tocca il menu ⋮',
            description: (
              <>
                Apri il menu con i tre puntini nella barra di Firefox (in basso o in alto a destra).
              </>
            ),
          },
          {
            icon: <PlusSquare className="w-5 h-5" />,
            accentClass: 'bg-success/20 text-success',
            title: '2. Seleziona "Installa"',
            description: (
              <>
                Tocca <strong>&quot;Installa&quot;</strong> (oppure <strong>&quot;Aggiungi alla schermata Home&quot;</strong>) e conferma.
              </>
            ),
          },
        ],
        note: <>Core funzionerà a schermo intero come un&apos;app Android dedicata.</>,
      };
    }

    return {
      title: `Installa Core su Android (${getBrowserLabel(browser)})`,
      description: 'Segui questi due passaggi per installare Core sul tuo telefono Android:',
      steps: [
        {
          icon: <MoreVertical className="w-5 h-5" />,
          accentClass: 'bg-primary/15 text-primary-text',
          title: '1. Apri il menu del browser',
          description:
            browser === 'samsung' ? (
              <>
                Tocca il pulsante menu <strong>≡</strong> nella barra in basso di Samsung Internet (oppure l&apos;icona ↓ nella barra indirizzi).
              </>
            ) : (
              <>
                Tocca il pulsante con i tre puntini <strong>⋮</strong> in alto a destra nella barra di {getBrowserLabel(browser)}.
              </>
            ),
        },
        {
          icon: <Download className="w-5 h-5" />,
          accentClass: 'bg-success/20 text-success',
          title: '2. Tocca "Installa app"',
          description: (
            <>
              Seleziona <strong>&quot;Installa app&quot;</strong> oppure <strong>&quot;Aggiungi a schermata Home&quot;</strong> e conferma su <strong>Installa</strong>.
            </>
          ),
        },
      ],
      note: isInAppBrowser ? (
        <>
          Se hai aperto Core da un browser interno (es. WhatsApp o Instagram), tocca <strong>⋮ → Apri in Chrome</strong> prima di installare.
        </>
      ) : (
        <>Se vedi invece &quot;Apri in app&quot;, significa che Core è già installata sul dispositivo.</>
      ),
    };
  }

  if (platform === 'windows') {
    if (browser === 'firefox') {
      return {
        title: 'Installa Core su Windows',
        description: 'Firefox Desktop non supporta nativamente l\'installazione diretta delle web app.',
        steps: [
          {
            icon: <Compass className="w-5 h-5" />,
            accentClass: 'bg-primary/15 text-primary-text',
            title: '1. Apri Core in Edge o Chrome',
            description: (
              <>
                Copia questo link e aprilo con <strong>Microsoft Edge</strong> (già presente su Windows) o <strong>Google Chrome</strong>.
              </>
            ),
          },
          {
            icon: <Download className="w-5 h-5" />,
            accentClass: 'bg-success/20 text-success',
            title: '2. Installa dal lato destro della barra URL',
            description: (
              <>
                Clicca l&apos;icona di installazione nella barra degli indirizzi oppure dal menu in alto a destra scegli <strong>App → Installa questo sito come app</strong>.
              </>
            ),
          },
        ],
        note: <>Dopo l&apos;installazione potrai fissare Core alla barra delle applicazioni e al menu Start di Windows.</>,
      };
    }

    return {
      title: `Installa Core su Windows (${getBrowserLabel(browser)})`,
      description: 'Installa Core come applicazione desktop Windows in pochi secondi:',
      steps: [
        {
          icon: <Download className="w-5 h-5" />,
          accentClass: 'bg-primary/15 text-primary-text',
          title: '1. Icona nella barra degli indirizzi',
          description:
            browser === 'edge' ? (
              <>
                Clicca l&apos;icona <strong>App disponibile (+)</strong> sul lato destro della barra degli indirizzi di Microsoft Edge.
              </>
            ) : (
              <>
                Clicca l&apos;icona <strong>Installa</strong> (monitor con freccia ↓) sul lato destro della barra degli indirizzi di Chrome.
              </>
            ),
        },
        {
          icon: <MoreVertical className="w-5 h-5" />,
          accentClass: 'bg-success/20 text-success',
          title: '2. Oppure dal menu in alto a destra',
          description:
            browser === 'edge' ? (
              <>
                Clicca <strong>…</strong> → <strong>App</strong> → <strong>Installa questo sito come app</strong>.
              </>
            ) : (
              <>
                Clicca <strong>⋮</strong> → <strong>Salva e condividi</strong> → <strong>Installa pagina come app</strong>.
              </>
            ),
        },
      ],
      note: (
        <>
          Potrai aggiungere Core alla barra delle applicazioni o al menu Start di Windows e aprirla in una finestra autonoma.
        </>
      ),
    };
  }

  return {
    title: 'Installa Core come App',
    description: 'Puoi aggiungere Core come applicazione dal menu del tuo browser:',
    steps: [
      {
        icon: <Download className="w-5 h-5" />,
        accentClass: 'bg-primary/15 text-primary-text',
        title: '1. Cerca l\'icona Installa',
        description: (
          <>
            Controlla il lato destro della barra degli indirizzi (o il menu <strong>⋮</strong>) alla voce <strong>Installa app</strong> / <strong>Aggiungi a schermata Home</strong>.
          </>
        ),
      },
    ],
    note: <>Consigliamo Chrome, Edge o Safari aggiornati per l&apos;installazione completa con supporto offline.</>,
  };
}

/**
 * Guida contestuale di installazione PWA:
 * Mostra titolo, passaggi e note tarati sul sistema operativo e browser rilevati.
 */
export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  isOpen,
  onClose,
  environment,
  hasNativePrompt = false,
  onTriggerNativePrompt,
}) => {
  const { title, description, steps, note } = getModalContent(environment);
  const detectedLabel = `${getPlatformLabel(environment.platform, environment.isIPad)} • ${getBrowserLabel(environment.browser)}`;

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={title} description={description}>
      <div className="space-y-4 my-2">
        {/* Badge ambiente rilevato */}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-2 border border-border-subtle text-[11px] font-medium text-text-secondary">
          {environment.platform === 'ios' || environment.platform === 'android' ? (
            <Smartphone className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
          ) : (
            <Laptop className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
          )}
          <span>Dispositivo rilevato: {detectedLabel}</span>
        </div>

        {/* Eventuale pulsante diretto se il prompt nativo diventa disponibile */}
        {hasNativePrompt && onTriggerNativePrompt && environment.platform !== 'ios' && (
          <Button
            variant="primary"
            size="md"
            onClick={onTriggerNativePrompt}
            icon={<Download className="w-4 h-4" />}
            className="w-full"
          >
            Avvia installazione rapida
          </Button>
        )}

        {/* Passaggi tarati sul dispositivo */}
        <div className="space-y-3">
          {steps.map((step, index) => (
            <div
              key={index}
              className="flex items-start gap-3.5 p-3.5 rounded-xl bg-surface-2 border border-border-subtle"
            >
              <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${step.accentClass}`} aria-hidden="true">
                {step.icon}
              </div>
              <div>
                <h4 className="text-sm font-bold text-text-main">{step.title}</h4>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Nota contestuale */}
        <div className="flex items-start gap-2 p-3 rounded-lg bg-surface-3/50 text-[11px] text-text-muted leading-relaxed">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-text-secondary" aria-hidden="true" />
          <span>{note}</span>
        </div>
      </div>
    </Sheet>
  );
};
