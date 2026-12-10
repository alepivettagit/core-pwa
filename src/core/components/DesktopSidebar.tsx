import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  CheckSquare,
  Calendar,
  Wallet,
  HeartPulse,
  Settings
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getBrandAssets } from '../lib/brandAssets';
import { ModuleId } from '../types';

/**
 * Sidebar Desktop fissa e compatta:
 * - Esclusivamente a icone centrate (w-16 sm:w-18)
 * - Adatta il logo ufficiale (/logo.png vs /logo-light.png) allo stile scelto
 * - Indicatore di stato attivo ad alto contrasto con colore del modulo
 * - Accesso alle impostazioni nel footer
 */
export const DesktopSidebar: React.FC = () => {
  const { enabledModules } = useAuth();
  const { resolvedTheme } = useTheme();
  const { logoSrc } = getBrandAssets(resolvedTheme);

  const navItems = [
    { id: 'hub', label: 'Oggi / Hub', path: '/', icon: <Home className="w-5 h-5 shrink-0" />, color: 'var(--primary-text)' },
    { id: 'liste', label: 'Liste Condivise', path: '/liste', icon: <CheckSquare className="w-5 h-5 shrink-0" />, color: 'var(--mod-liste)' },
    { id: 'impegni', label: 'Agenda Settimanale', path: '/impegni', icon: <Calendar className="w-5 h-5 shrink-0" />, color: 'var(--mod-impegni)' },
    { id: 'portafoglio', label: 'Portafoglio', path: '/portafoglio', icon: <Wallet className="w-5 h-5 shrink-0" />, color: 'var(--mod-portafoglio)' },
    { id: 'palestra', label: 'Benessere', path: '/benessere', icon: <HeartPulse className="w-5 h-5 shrink-0" />, color: 'var(--mod-palestra)' },
  ];

  const visibleItems = navItems.filter(
    (item) => item.id === 'hub' || enabledModules.includes(item.id as ModuleId)
  );

  return (
    <aside
      className="hidden sm:flex shrink-0 bg-nav-bg backdrop-blur-md border-l border-border-subtle pr-[env(safe-area-inset-right,0px)] select-none z-30"
      aria-label="Navigazione principale"
    >
      <div className="w-16 flex flex-col items-center h-full pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
        {/* Testata: Logo Ufficiale Core */}
      <div className="h-14 w-full flex items-center justify-center border-b border-border-subtle">
        <NavLink
          to="/"
          aria-label="Core Home"
          className="group w-10 h-10 rounded-full overflow-hidden ring-1 ring-border-subtle shadow-subtle flex items-center justify-center transition-colors hover:ring-primary/50 pressable"
        >
          <img
            src={logoSrc}
            alt="Logo Core"
            className="w-full h-full object-cover scale-[1.32] group-hover:scale-[1.38] transition-transform duration-200"
          />
        </NavLink>
      </div>

      {/* Navigazione Moduli */}
      <nav className="flex-1 w-full py-3 px-2 space-y-1.5 overflow-y-auto flex flex-col items-center">
        {visibleItems.map((item) => (
          <NavLink
            key={item.id}
            to={item.path}
            aria-label={item.label}
            className={({ isActive }) =>
              `relative w-11 h-11 flex items-center justify-center rounded-xl transition-colors pressable ${
                isActive
                  ? 'bg-surface-2 text-text-main shadow-subtle border border-border-strong'
                  : 'text-text-muted hover:text-text-main hover:bg-surface-2/60 border border-transparent'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  style={{ color: isActive ? item.color : 'inherit' }}
                  className="transition-colors flex items-center justify-center"
                >
                  {item.icon}
                </div>
                {/* Micro barra verticale attiva sul bordo destro */}
                {isActive && (
                  <span
                    className="absolute right-0 top-2 bottom-2 w-1 rounded-l-full"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer Sidebar: Impostazioni */}
      <div className="p-2 w-full border-t border-border-subtle flex flex-col items-center gap-1.5">
        <NavLink
          to="/impostazioni"
          aria-label="Impostazioni"
          className={({ isActive }) =>
            `w-10 h-10 flex items-center justify-center rounded-xl transition-colors pressable ${
              isActive
                ? 'bg-surface-2 text-text-main border border-border-strong'
                : 'text-text-muted hover:text-text-main hover:bg-surface-2'
            }`
          }
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </NavLink>
      </div>
      </div>
    </aside>
  );
};
