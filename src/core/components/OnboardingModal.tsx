import React, { useState } from 'react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import {
  CheckSquare,
  Calendar,
  Wallet,
  HeartPulse,
  Sparkles,
  Mic,
  Utensils,
  ScanLine,
  Dumbbell,
  Scale,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AiFeatureId,
  AiFeaturesConfig,
  BenessereFeatureId,
  BenessereFeaturesConfig,
  DEFAULT_AI_FEATURES,
  DEFAULT_BENESSERE_FEATURES,
  ModuleId,
} from '../types';

interface OnboardingModalProps {
  isOpen: boolean;
}

/**
 * Modale di Onboarding al primo avvio.
 * Consente all'utente di selezionare quali macro-aree della propria vita intende gestire.
 * Richiede la persistenza dello storage tramite navigator.storage.persist().
 */
export const OnboardingModal: React.FC<OnboardingModalProps> = ({ isOpen }) => {
  const { updateModules, updateAiFeaturesConfig, updateBenessereFeaturesConfig } = useAuth();

  // Di default proponiamo tutti e 4 i moduli e tutte le funzionalità IA selezionate
  const [selectedModules, setSelectedModules] = useState<ModuleId[]>([
    'liste',
    'impegni',
    'portafoglio',
    'palestra',
  ]);
  const [selectedAiFeatures, setSelectedAiFeatures] = useState<AiFeaturesConfig>(() => ({
    ...DEFAULT_AI_FEATURES,
  }));
  const [selectedBenessere, setSelectedBenessere] = useState<BenessereFeaturesConfig>(() => ({
    ...DEFAULT_BENESSERE_FEATURES,
  }));
  const [loading, setLoading] = useState(false);

  const modulesConfig: {
    id: ModuleId;
    title: string;
    description: string;
    icon: React.ReactNode;
    color: string;
  }[] = [
    {
      id: 'liste',
      title: 'Liste Condivise',
      description: 'Checklist e liste collaborative in tempo reale per spesa, viaggi e to-do.',
      icon: <CheckSquare className="w-5 h-5 text-mod-liste" />,
      color: 'var(--mod-liste)',
    },
    {
      id: 'impegni',
      title: 'Agenda Settimanale',
      description: 'Pianificazione visiva su 3 fasce orarie (Mattina, Pome, Sera).',
      icon: <Calendar className="w-5 h-5 text-mod-impegni" />,
      color: 'var(--mod-impegni)',
    },
    {
      id: 'portafoglio',
      title: 'Portafoglio (Money Manager)',
      description: 'Gestione multi-conto, monitoraggio entrate/uscite e grafici delle spese.',
      icon: <Wallet className="w-5 h-5 text-mod-portafoglio" />,
      color: 'var(--mod-portafoglio)',
    },
    {
      id: 'palestra',
      title: 'Benessere (Palestra & Salute)',
      description: 'Hub benessere con schede palestra, carichi personali e nuove funzionalità in arrivo.',
      icon: <HeartPulse className="w-5 h-5 text-mod-palestra" />,
      color: 'var(--mod-palestra)',
    },
  ];

  const toggleModule = (id: ModuleId) => {
    setSelectedModules((prev) => {
      if (prev.includes(id)) {
        // Non permettiamo di deselezionarli tutti (almeno uno deve rimanere)
        if (prev.length === 1) return prev;
        return prev.filter((m) => m !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const aiFeaturesConfig: {
    id: AiFeatureId;
    title: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'coreAssistant',
      title: 'Inserisci con Core',
      description: 'Inserimento vocale o testuale rapido dalla Home e Ctrl+K.',
      icon: <Mic className="w-4 h-4 text-primary-text" />,
    },
    {
      id: 'foodScanner',
      title: 'Scanner Cibo IA',
      description: 'Stima kcal, macro e punteggio salute da foto in Benessere.',
      icon: <Utensils className="w-4 h-4 text-mod-palestra" />,
    },
    {
      id: 'receiptScanner',
      title: 'Scansione Scontrini IA',
      description: 'Compilazione automatica spese da scontrini o screen in Portafoglio.',
      icon: <ScanLine className="w-4 h-4 text-mod-portafoglio" />,
    },
  ];

  const toggleAiFeature = (id: AiFeatureId) => {
    setSelectedAiFeatures((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const toggleBenessereFeature = (id: BenessereFeatureId) => {
    setSelectedBenessere((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      // Richiedi la persistenza dello storage al browser per evitare pulizie cache
      if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
        await navigator.storage.persist();
      }

      await updateAiFeaturesConfig(selectedAiFeatures);
      await updateBenessereFeaturesConfig(selectedBenessere);
      await updateModules(selectedModules);
    } catch (err) {
      console.error('Errore durante il salvataggio delle preferenze di onboarding:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={() => {}} // Non chiudibile cliccando fuori prima di aver scelto
      title="Personalizza il tuo Core"
      description="Scegli quali ambiti della tua vita vuoi gestire. Potrai modificarli in qualsiasi momento nelle Impostazioni."
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 my-2">
        <div className="space-y-2.5">
          {modulesConfig.map((mod) => {
            const isSelected = selectedModules.includes(mod.id);
            return (
              <div
                key={mod.id}
                onClick={() => toggleModule(mod.id)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition-colors flex items-start gap-3.5 select-none pressable ${
                  isSelected
                    ? 'bg-surface-2 border-border-strong shadow-subtle'
                    : 'bg-surface-1/40 border-border-subtle opacity-60 hover:opacity-100'
                }`}
              >
                <div
                  className="p-2.5 rounded-xl bg-surface-3 shrink-0 mt-0.5"
                  style={{
                    backgroundColor: isSelected ? `color-mix(in srgb, ${mod.color} 15%, transparent)` : undefined,
                  }}
                >
                  {mod.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-text-main">{mod.title}</h4>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}} // Gestito dal click sulla card
                      className="w-4 h-4 rounded accent-primary border-border-strong focus:ring-0 cursor-pointer"
                    />
                  </div>
                  <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                    {mod.description}
                  </p>
                  {mod.id === 'palestra' && isSelected && (
                    <div
                      className="flex flex-wrap gap-2 mt-2.5 pt-2 border-t border-border-subtle/70"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {(
                        [
                          { id: 'workouts' as BenessereFeatureId, label: 'Zona Palestra', icon: <Dumbbell className="w-3.5 h-3.5 text-mod-palestra" /> },
                          { id: 'weight' as BenessereFeatureId, label: 'Zona Peso', icon: <Scale className="w-3.5 h-3.5 text-mod-palestra" /> },
                        ]
                      ).map((sub) => {
                        const subActive = selectedBenessere[sub.id];
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => toggleBenessereFeature(sub.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors pressable ${
                              subActive
                                ? 'bg-mod-palestra/15 border-mod-palestra/40 text-text-main'
                                : 'bg-surface-1/60 border-border-subtle text-text-muted opacity-65'
                            }`}
                          >
                            {sub.icon}
                            <span>{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sezione Funzionalità IA */}
        <div className="pt-2 border-t border-border-subtle space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary">
            <Sparkles className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
            <span>Funzionalità IA</span>
          </div>

          {aiFeaturesConfig.map((feat) => {
            const isSelected = selectedAiFeatures[feat.id];
            return (
              <div
                key={feat.id}
                onClick={() => toggleAiFeature(feat.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggleAiFeature(feat.id)}
                className={`p-3 rounded-2xl border cursor-pointer transition-colors flex items-start gap-3 select-none pressable ${
                  isSelected
                    ? 'bg-surface-2 border-border-strong shadow-subtle'
                    : 'bg-surface-1/40 border-border-subtle opacity-60 hover:opacity-100'
                }`}
              >
                <div className="p-2 rounded-xl bg-surface-3 shrink-0 mt-0.5">{feat.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-text-main">{feat.title}</h4>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="w-4 h-4 rounded accent-primary border-border-strong focus:ring-0 cursor-pointer"
                    />
                  </div>
                  <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2">
          <Button
            onClick={handleConfirm}
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full"
            icon={<Sparkles className="w-4 h-4" />}
          >
            Conferma e Inizia ad Usare Core
          </Button>
        </div>
      </div>
    </Sheet>
  );
};
