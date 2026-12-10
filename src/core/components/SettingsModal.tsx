import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  CheckSquare,
  Calendar,
  Wallet,
  HeartPulse,
  Sun,
  Moon,
  Laptop,
  Download,
  LogOut,
  Check,
  Sparkles,
  Mic,
  Utensils,
  ScanLine,
  Dumbbell,
  Scale,
  LayoutGrid,
  ArrowRight,
  Cpu,
  Palette
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../ui/Button';
import { PwaInstallButton } from './PwaInstallButton';
import { useToast } from '../ui/Toast';
import { AiFeatureId, BenessereFeatureId, ModuleId, ThemePreference } from '../types';

export const SettingsModal: React.FC = () => {
  const {
    user,
    profile,
    aiFeatures,
    benessereFeatures,
    updateName,
    updateModules,
    updateAiFeaturesConfig,
    updateBenessereFeaturesConfig,
    logout,
  } = useAuth();
  const { themePref, setThemePref } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [nickname, setNickname] = useState(profile?.nickname || '');
  const [isSavingName, setIsSavingName] = useState(false);

  useEffect(() => {
    if (profile?.nickname !== undefined) {
      setNickname(profile.nickname);
    }
  }, [profile?.nickname]);

  const modulesList: { id: ModuleId; title: string; icon: React.ReactNode; color: string }[] = [
    { id: 'liste', title: 'Liste Condivise', icon: <CheckSquare className="w-4 h-4 text-mod-liste" />, color: 'var(--mod-liste)' },
    { id: 'impegni', title: 'Agenda Settimanale', icon: <Calendar className="w-4 h-4 text-mod-impegni" />, color: 'var(--mod-impegni)' },
    { id: 'portafoglio', title: 'Portafoglio', icon: <Wallet className="w-4 h-4 text-mod-portafoglio" />, color: 'var(--mod-portafoglio)' },
    { id: 'palestra', title: 'Benessere', icon: <HeartPulse className="w-4 h-4 text-mod-palestra" />, color: 'var(--mod-palestra)' },
  ];

  const handleSaveNickname = async () => {
    if (!nickname.trim()) return;
    setIsSavingName(true);
    try {
      await updateName(nickname.trim());
    } catch {
      showToast({ message: 'Errore durante l\'aggiornamento del nickname.', type: 'danger' });
    } finally {
      setIsSavingName(false);
    }
  };

  const handleToggleModule = async (id: ModuleId) => {
    const current = profile?.enabledModules || [];
    let updated: ModuleId[];

    if (current.includes(id)) {
      if (current.length === 1) {
        showToast({ message: 'Devi mantenere attivo almeno un modulo.', type: 'danger' });
        return;
      }
      updated = current.filter((m) => m !== id);
    } else {
      updated = [...current, id];
    }

    try {
      await updateModules(updated);
    } catch {
      showToast({ message: 'Errore salvataggio moduli.', type: 'danger' });
    }
  };

  const aiFeaturesList: {
    id: AiFeatureId;
    title: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'coreAssistant',
      title: 'Inserisci con Core',
      icon: <Mic className="w-4 h-4 text-primary-text" />,
    },
    {
      id: 'foodScanner',
      title: 'Scanner Cibo IA',
      icon: <Utensils className="w-4 h-4 text-mod-palestra" />,
    },
    {
      id: 'receiptScanner',
      title: 'Scansione Scontrini IA',
      icon: <ScanLine className="w-4 h-4 text-mod-portafoglio" />,
    },
  ];

  const handleToggleAiFeature = async (id: AiFeatureId) => {
    const next = {
      ...aiFeatures,
      [id]: !aiFeatures[id],
    };

    try {
      await updateAiFeaturesConfig(next);
    } catch {
      showToast({ message: 'Errore salvataggio funzionalità IA.', type: 'danger' });
    }
  };

  const benessereSubList: {
    id: BenessereFeatureId;
    title: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'workouts',
      title: 'Zona Palestra',
      icon: <Dumbbell className="w-4 h-4 text-mod-palestra" />,
    },
    {
      id: 'weight',
      title: 'Zona Peso & Progressi',
      icon: <Scale className="w-4 h-4 text-mod-palestra" />,
    },
  ];

  const handleToggleBenessereFeature = async (id: BenessereFeatureId) => {
    const next = {
      ...benessereFeatures,
      [id]: !benessereFeatures[id],
    };

    try {
      await updateBenessereFeaturesConfig(next);
    } catch {
      showToast({ message: 'Errore salvataggio sezioni Benessere.', type: 'danger' });
    }
  };

  const handleExportData = () => {
    const dataToExport = {
      profile,
      exportDate: new Date().toISOString(),
      appName: 'Core',
    };

    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `core_export_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
        <h2 className="text-xl font-bold tracking-tight text-text-main">Impostazioni & Profilo</h2>
      </div>

      {/* Modalità Costruttore Home */}
      <section className="bg-surface-1 border border-primary/35 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-subtle">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary-text flex items-center justify-center border border-primary/25 shrink-0">
            <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-text-main">Modalità Costruttore</h3>
            <p className="text-xs text-text-secondary mt-0.5 leading-snug">
              Personalizza la Home scegliendo quali card mostrare, le dimensioni e la loro posizione.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => navigate('/?builder=1')}
          icon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
          className="shrink-0 self-start sm:self-center"
        >
          Avvia Costruttore
        </Button>
      </section>

      {/* Scelta Tema dell'Interfaccia in evidenza */}
      <section className="bg-surface-1 border border-border-strong rounded-2xl p-5 space-y-3 shadow-subtle">
        <div className="flex items-center gap-2 text-sm font-bold text-text-main">
          <Palette className="w-4 h-4 text-primary-text" />
          <span>Tema dell'Interfaccia</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
          {[
            {
              id: 'dark' as ThemePreference,
              label: 'Scuro',
              icon: <Moon className="w-4 h-4 text-[#C88EA7]" />,
              swatches: ['#0F0E0C', '#E8C55A', '#5BB5A8'],
            },
            {
              id: 'light' as ThemePreference,
              label: 'Chiaro',
              icon: <Sun className="w-4 h-4 text-[#B45309]" />,
              swatches: ['#FAF7F0', '#F0CC5C', '#0F766E'],
            },
            {
              id: 'system' as ThemePreference,
              label: 'Sistema',
              icon: <Laptop className="w-4 h-4 text-primary-text" />,
              swatches: ['#0F0E0C', '#FAF7F0', '#E8C55A'],
            },
            {
              id: 'yellow' as ThemePreference,
              label: 'Giallo',
              icon: <Sun className="w-4 h-4 text-[#D97706]" />,
              swatches: ['#FEF3C7', '#D97706', '#EA580C'],
            },
            {
              id: 'futuristic' as ThemePreference,
              label: 'Futuristico',
              icon: <Cpu className="w-4 h-4 text-[#00D4FF]" />,
              swatches: ['#040711', '#00D4FF', '#60A5FA'],
            },
            {
              id: 'multicolor' as ThemePreference,
              label: 'Multicolor',
              icon: <Sparkles className="w-4 h-4 text-[#EC4899]" />,
              swatches: ['#EC4899', '#06B6D4', '#F97316'],
            },
          ].map((t) => {
            const isSelected = themePref === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setThemePref(t.id)}
                className={`flex flex-col items-center justify-center gap-2 py-3 px-2.5 rounded-xl border transition-colors pressable ${
                  isSelected
                    ? 'bg-primary/15 border-primary text-primary-text font-bold shadow-subtle ring-1 ring-primary/30'
                    : 'bg-surface-2 border-border-subtle text-text-muted hover:text-text-main hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {t.icon}
                  <span className="text-xs font-semibold">{t.label}</span>
                </div>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {t.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Profilo Utente */}
      <section className="bg-surface-1 border border-border-strong rounded-2xl p-5 space-y-4 shadow-subtle">
        <h3 className="text-sm font-bold text-text-main flex items-center gap-2">
          <User className="w-4 h-4 text-primary-text" />
          <span>Informazioni Account</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-text-muted mb-1">Email</label>
            <input
              type="text"
              disabled
              value={user?.email || ''}
              className="w-full bg-surface-2 border border-border-subtle rounded-xl px-3 py-2 text-sm text-text-muted cursor-not-allowed opacity-80"
            />
          </div>

          <div>
            <label htmlFor="settings-nickname" className="block text-xs font-semibold text-text-muted mb-1">Nickname</label>
            <div className="flex gap-2">
              <input
                id="settings-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full bg-surface-2 border border-border-subtle rounded-xl px-3 py-2 text-sm text-text-main outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
              />
              <Button
                variant="secondary"
                size="sm"
                loading={isSavingName}
                onClick={handleSaveNickname}
              >
                Salva
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Gestione Moduli Attivi */}
      <section className="bg-surface-1 border border-border-strong rounded-2xl p-5 space-y-3 shadow-subtle">
        <h3 className="text-sm font-bold text-text-main">Moduli Abilitati</h3>
        <p className="text-xs text-text-muted">
          Seleziona quali moduli mostrare nella barra di navigazione e nei widget dell'Hub.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {modulesList.map((mod) => {
            const isEnabled = profile?.enabledModules?.includes(mod.id);
            return (
              <div
                key={mod.id}
                onClick={() => handleToggleModule(mod.id)}
                className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors pressable ${
                  isEnabled
                    ? 'bg-surface-2 border-border-strong shadow-subtle'
                    : 'bg-surface-1/40 border-border-subtle opacity-60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-surface-3">{mod.icon}</div>
                  <span className="text-sm font-semibold text-text-main">{mod.title}</span>
                </div>
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                    isEnabled
                      ? 'bg-primary border-primary text-on-primary'
                      : 'border-border-strong bg-surface-2'
                  }`}
                >
                  {isEnabled && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sotto-sezioni Benessere (visibili quando Benessere è attivo) */}
        {profile?.enabledModules?.includes('palestra') && (
          <div className="pt-3 mt-1 border-t border-border-subtle space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              Sezioni Benessere
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {benessereSubList.map((sub) => {
                const isEnabled = benessereFeatures[sub.id];
                return (
                  <div
                    key={sub.id}
                    onClick={() => handleToggleBenessereFeature(sub.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) =>
                      (e.key === 'Enter' || e.key === ' ') && handleToggleBenessereFeature(sub.id)
                    }
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors pressable ${
                      isEnabled
                        ? 'bg-surface-2 border-border-strong shadow-subtle'
                        : 'bg-surface-1/40 border-border-subtle opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-surface-3">{sub.icon}</div>
                      <span className="text-sm font-semibold text-text-main">{sub.title}</span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        isEnabled
                          ? 'bg-primary border-primary text-on-primary'
                          : 'border-border-strong bg-surface-2'
                      }`}
                    >
                      {isEnabled && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Gestione Funzionalità IA */}
      <section className="bg-surface-1 border border-border-strong rounded-2xl p-5 space-y-3 shadow-subtle">
        <div className="flex items-center gap-2 text-sm font-bold text-text-main">
          <Sparkles className="w-4 h-4 text-primary-text" />
          <h3>Funzionalità IA</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {aiFeaturesList.map((feat) => {
            const isEnabled = aiFeatures[feat.id];
            return (
              <div
                key={feat.id}
                onClick={() => handleToggleAiFeature(feat.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleToggleAiFeature(feat.id)}
                className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors pressable ${
                  isEnabled
                    ? 'bg-surface-2 border-border-strong shadow-subtle'
                    : 'bg-surface-1/40 border-border-subtle opacity-60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-surface-3">{feat.icon}</div>
                  <span className="text-sm font-semibold text-text-main">{feat.title}</span>
                </div>
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                    isEnabled
                      ? 'bg-primary border-primary text-on-primary'
                      : 'border-border-strong bg-surface-2'
                  }`}
                >
                  {isEnabled && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PWA & Dati */}
      <section className="bg-surface-1 border border-border-strong rounded-2xl p-5 space-y-4 shadow-subtle">
        <h3 className="text-sm font-bold text-text-main">Applicazione e Portabilità Dati</h3>

        <div className="flex flex-col sm:flex-row gap-3">
          <PwaInstallButton variant="secondary" size="md" className="flex-1" />
          <Button
            variant="secondary"
            size="md"
            onClick={handleExportData}
            icon={<Download className="w-4 h-4" />}
            className="flex-1"
          >
            Esporta Dati (JSON)
          </Button>
        </div>
      </section>

      {/* Logout e Chiusura Sessione */}
      <div className="flex justify-between items-center pt-2">
        <Button
          variant="outline"
          size="md"
          onClick={handleLogout}
          icon={<LogOut className="w-4 h-4" />}
        >
          Disconnetti Account
        </Button>
      </div>
    </div>
  );
};
