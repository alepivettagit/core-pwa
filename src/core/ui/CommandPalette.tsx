import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Calendar, CheckSquare, Wallet, HeartPulse, Dumbbell, Scale, Sparkles, Settings, Home, Utensils } from 'lucide-react';
import { Sheet } from './Sheet';
import { useAuth } from '../context/AuthContext';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Palette comandi da tastiera (Ctrl/Cmd + K) per utenti desktop.
 * Permette di saltare istantaneamente a qualsiasi modulo o eseguire azioni rapide.
 */
export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { aiFeatures, benessereFeatures, enabledModules } = useAuth();
  const hasBenessere = enabledModules.includes('palestra');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
    }
  }, [isOpen]);

  const commands = [
    ...(aiFeatures.coreAssistant
      ? [
          {
            id: 'core-assistant',
            title: 'Inserisci con Core (Voce / IA)',
            icon: <Sparkles className="w-4 h-4 text-primary-text" />,
            action: () =>
              window.dispatchEvent(new CustomEvent('core:open-assistant', { detail: { autoVoice: false } })),
          },
        ]
      : []),
    { id: 'hub', title: 'Oggi / Panoramica Hub', icon: <Home className="w-4 h-4 text-primary-text" />, action: () => navigate('/') },
    ...(enabledModules.includes('liste')
      ? [{ id: 'liste', title: 'Vai alle Liste', icon: <CheckSquare className="w-4 h-4 text-mod-liste" />, action: () => navigate('/liste') }]
      : []),
    ...(enabledModules.includes('impegni')
      ? [{ id: 'impegni', title: 'Vai agli Impegni Settimanali', icon: <Calendar className="w-4 h-4 text-mod-impegni" />, action: () => navigate('/impegni') }]
      : []),
    ...(enabledModules.includes('portafoglio')
      ? [{ id: 'portafoglio', title: 'Vai al Portafoglio', icon: <Wallet className="w-4 h-4 text-mod-portafoglio" />, action: () => navigate('/portafoglio') }]
      : []),
    ...(hasBenessere
      ? [
          { id: 'benessere', title: 'Vai a Benessere', icon: <HeartPulse className="w-4 h-4 text-mod-palestra" />, action: () => navigate('/benessere') },
          ...(benessereFeatures.workouts
            ? [{ id: 'palestra', title: 'Vai alla Palestra (Schede)', icon: <Dumbbell className="w-4 h-4 text-mod-palestra" />, action: () => navigate('/benessere/palestra') }]
            : []),
          ...(benessereFeatures.weight
            ? [{ id: 'peso', title: 'Vai a Peso & Progressi', icon: <Scale className="w-4 h-4 text-mod-palestra" />, action: () => navigate('/benessere/peso') }]
            : []),
          ...(aiFeatures.foodScanner
            ? [
                {
                  id: 'nutrizione',
                  title: 'Vai a Scanner Cibo IA',
                  icon: <Utensils className="w-4 h-4 text-mod-palestra" />,
                  action: () => navigate('/benessere/nutrizione'),
                },
              ]
            : []),
        ]
      : []),
    { id: 'settings', title: 'Impostazioni & Profilo', icon: <Settings className="w-4 h-4 text-text-muted" />, action: () => navigate('/impostazioni') },
  ];

  const filtered = commands.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Comandi Rapidi">
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3.5 text-text-muted" />
          <input
            type="text"
            placeholder="Cerca un modulo o un'azione..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-surface-2 border border-border-strong rounded-xl pl-9 pr-4 py-2.5 text-sm text-text-main placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
          />
        </div>

        <div className="divide-y divide-border-subtle max-h-60 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="text-xs text-text-muted text-center py-4">Nessun comando trovato</p>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                onClick={() => handleSelect(cmd.action)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2 rounded-lg text-left text-sm text-text-main transition-colors group"
              >
                <div className="p-1.5 rounded-md bg-surface-3 group-hover:bg-surface-1 transition-colors">
                  {cmd.icon}
                </div>
                <span>{cmd.title}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </Sheet>
  );
};
