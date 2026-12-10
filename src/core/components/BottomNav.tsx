import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, CheckSquare, Calendar, Wallet, HeartPulse } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ModuleId } from '../types';

interface NavItemConfig {
  id: 'hub' | ModuleId;
  label: string;
  path: string;
  icon: React.ReactNode;
  accentColor: string;
}

/**
 * Barra di navigazione inferiore per smartphone:
 * - Altezza fissa di 56px + safe-area-inset-bottom
 * - Target tattile minimo di 44px
 * - Indicatore attivo a pillola con colore del modulo
 */
export const BottomNav: React.FC = () => {
  const { enabledModules } = useAuth();

  const allItems: NavItemConfig[] = [
    {
      id: 'hub',
      label: 'Oggi',
      path: '/',
      icon: <Home className="w-5 h-5" aria-hidden="true" />,
      accentColor: 'var(--primary-text)',
    },
    {
      id: 'liste',
      label: 'Liste',
      path: '/liste',
      icon: <CheckSquare className="w-5 h-5" aria-hidden="true" />,
      accentColor: 'var(--mod-liste)',
    },
    {
      id: 'impegni',
      label: 'Impegni',
      path: '/impegni',
      icon: <Calendar className="w-5 h-5" aria-hidden="true" />,
      accentColor: 'var(--mod-impegni)',
    },
    {
      id: 'portafoglio',
      label: 'Portafoglio',
      path: '/portafoglio',
      icon: <Wallet className="w-5 h-5" aria-hidden="true" />,
      accentColor: 'var(--mod-portafoglio)',
    },
    {
      id: 'palestra',
      label: 'Benessere',
      path: '/benessere',
      icon: <HeartPulse className="w-5 h-5" aria-hidden="true" />,
      accentColor: 'var(--mod-palestra)',
    },
  ];

  const visibleItems = allItems.filter(
    (item) => item.id === 'hub' || enabledModules.includes(item.id as ModuleId)
  );

  return (
    <nav
      className="sm:hidden shrink-0 w-full z-40 bg-nav-bg backdrop-blur-md border-t border-border-subtle safe-bottom-nav safe-x gpu-layer select-none"
      aria-label="Navigazione mobile"
    >
      <div className="h-11 pt-0.5 flex items-center justify-around px-2">
        {visibleItems.map((item) => (
          <NavLink
            key={item.id}
            to={item.path}
            className={({ isActive }) =>
              `flex-1 min-w-0 flex flex-col items-center justify-center min-h-[44px] py-1 px-1.5 rounded-xl transition-colors pressable ${
                isActive ? 'text-text-main font-semibold' : 'text-text-muted hover:text-text-main font-normal'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className="relative p-0.5 rounded-lg transition-transform duration-120"
                  style={{
                    color: isActive ? item.accentColor : 'inherit',
                  }}
                >
                  {item.icon}
                  {/* Pillola indicatore attivo superiore */}
                  {isActive && (
                    <span
                      className="absolute -top-1 left-1/2 -translate-x-1/2 w-4 h-1 rounded-full"
                      style={{ backgroundColor: item.accentColor }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="text-[10px] tracking-tight mt-0.5 leading-none truncate max-w-full">
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
