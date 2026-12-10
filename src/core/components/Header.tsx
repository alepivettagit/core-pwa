import React from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Settings, Search, ChevronRight, Calendar } from 'lucide-react';

interface HeaderProps {
  onOpenCommandPalette?: () => void;
}

/**
 * Intestazione principale dell'applicazione con Breadcrumb e ricerca:
 * - Breadcrumb dinamica per orientamento istantaneo
 * - Tasto Command Palette integrato con badge ⌘K
 * - Accesso rapido alle impostazioni utente
 */
export const Header: React.FC<HeaderProps> = ({ onOpenCommandPalette }) => {
  const location = useLocation();
  const navigate = useNavigate();

  // Informazioni sul percorso corrente con accenti Muted Satin
  const getRouteInfo = (): {
    title: string;
    color: string;
    parentTitle?: string;
    parentPath?: string;
  } => {
    const path = location.pathname;
    if (path.startsWith('/liste')) return { title: 'Liste Condivise', color: 'var(--mod-liste)' };
    if (path.startsWith('/impegni')) return { title: 'Agenda Settimanale', color: 'var(--mod-impegni)' };
    if (path.startsWith('/portafoglio')) return { title: 'Portafoglio', color: 'var(--mod-portafoglio)' };
    if (path.startsWith('/benessere/palestra')) {
      return {
        title: 'Palestra',
        parentTitle: 'Benessere',
        parentPath: '/benessere',
        color: 'var(--mod-palestra)',
      };
    }
    if (path.startsWith('/benessere/peso')) {
      return {
        title: 'Peso & Progressi',
        parentTitle: 'Benessere',
        parentPath: '/benessere',
        color: 'var(--mod-palestra)',
      };
    }
    if (path.startsWith('/benessere/nutrizione')) {
      return {
        title: 'Scanner Cibo IA',
        parentTitle: 'Benessere',
        parentPath: '/benessere',
        color: 'var(--mod-palestra)',
      };
    }
    if (path.startsWith('/benessere')) return { title: 'Benessere', color: 'var(--mod-palestra)' };
    if (path.startsWith('/impostazioni')) return { title: 'Impostazioni', color: 'var(--primary)' };
    return { title: 'Oggi / Hub', color: 'var(--primary)' };
  };

  const routeInfo = getRouteInfo();
  const isHome = location.pathname === '/';

  // Nella Home la barra superiore è nascosta: il saluto integra il pulsante impostazioni
  if (isHome) {
    return null;
  }

  return (
    <header className="sticky top-0 z-30 w-full bg-bg/75 backdrop-blur-xl border-b border-border-subtle safe-top safe-main-x gpu-layer transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 min-h-[52px] flex items-center justify-between gap-3">
        {/* Breadcrumb contestuale */}
        <nav aria-label="Percorso di navigazione" className="flex items-center gap-1.5 min-w-0">
          <Link
            to="/"
            className="text-xs sm:text-sm font-medium text-text-muted hover:text-text-main transition-colors shrink-0"
          >
            Core
          </Link>
          {!isHome && (
            <>
              {routeInfo.parentTitle && routeInfo.parentPath && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                  <Link
                    to={routeInfo.parentPath}
                    className="text-xs sm:text-sm font-medium text-text-muted hover:text-text-main transition-colors shrink-0"
                  >
                    {routeInfo.parentTitle}
                  </Link>
                </>
              )}
              <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: routeInfo.color }}
                  aria-hidden="true"
                />
                <h1 className="text-xs sm:text-sm font-semibold text-text-main truncate">
                  {routeInfo.title}
                </h1>
              </div>
            </>
          )}
        </nav>

        {/* Azioni testata (Contestuali per modulo & Impostazioni) */}
        <div className="flex items-center gap-2 shrink-0">
          {!isHome && (() => {
            const path = location.pathname;

            // Sezione Impegni: Icona Calendario per aprire il calendario interattivo
            if (path.startsWith('/impegni')) {
              return (
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent('impegni:open-calendar'))}
                  aria-label="Scegli data dal calendario"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-muted hover:text-text-main hover:bg-surface-2 border border-border-subtle transition-colors pressable"
                >
                  <Calendar className="w-3.5 h-3.5 text-mod-impegni" aria-hidden="true" />
                  <span className="hidden md:inline font-medium">Calendario…</span>
                </button>
              );
            }

            // Sezione Liste: Icona Cerca per filtrare le liste esistenti per nome o codice
            if (path.startsWith('/liste')) {
              return (
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent('liste:toggle-search'))}
                  aria-label="Cerca nelle liste per nome o codice"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-muted hover:text-text-main hover:bg-surface-2 border border-border-subtle transition-colors pressable"
                >
                  <Search className="w-3.5 h-3.5 text-mod-liste" aria-hidden="true" />
                  <span className="hidden md:inline font-medium">Cerca liste…</span>
                </button>
              );
            }

            // Sezione Portafoglio: Icona Cerca per filtrare movimenti per nome o categoria
            if (path.startsWith('/portafoglio')) {
              return (
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent('portafoglio:toggle-search'))}
                  aria-label="Cerca movimenti per titolo o categoria"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-muted hover:text-text-main hover:bg-surface-2 border border-border-subtle transition-colors pressable"
                >
                  <Search className="w-3.5 h-3.5 text-mod-portafoglio" aria-hidden="true" />
                  <span className="hidden md:inline font-medium">Cerca spese…</span>
                </button>
              );
            }

            // Negli altri percorsi: Command Palette standard
            return onOpenCommandPalette ? (
              <button
                onClick={onOpenCommandPalette}
                aria-label="Cerca o esegui comando (Ctrl+K)"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-muted hover:text-text-main hover:bg-surface-2 border border-border-subtle transition-colors pressable"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Cerca…</span>
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-surface-3 rounded border border-border-subtle text-text-muted">
                  ⌘K
                </kbd>
              </button>
            ) : null;
          })()}

          {!location.pathname.startsWith('/impostazioni') && (
            <button
              onClick={() => navigate('/impostazioni')}
              aria-label="Apri impostazioni"
              className="p-2 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-2 transition-colors pressable"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
