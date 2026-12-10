import React, { createContext, useContext, useEffect, useState } from 'react';
import { ResolvedTheme, ThemePreference } from '../types';
import { useAuth } from './AuthContext';
import { getBrandAssets, resolveThemePreference } from '../lib/brandAssets';

interface ThemeContextValue {
  themePref: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setThemePref: (theme: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const THEME_STORAGE_KEY = 'core_theme_preference_v1';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, updateTheme } = useAuth();
  const [themePref, setThemePrefState] = useState<ThemePreference>(() => {
    return (localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference) || 'dark';
  });

  // Se l'utente è autenticato ed ha una preferenza nel profilo, diamo priorità al profilo
  useEffect(() => {
    if (profile?.themePref) {
      setThemePrefState(profile.themePref);
      localStorage.setItem(THEME_STORAGE_KEY, profile.themePref);
    }
  }, [profile?.themePref]);

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => {
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return resolveThemePreference(themePref, prefersDark);
  });

  useEffect(() => {
    const applyTheme = () => {
      const active = resolveThemePreference(
        themePref,
        window.matchMedia('(prefers-color-scheme: dark)').matches
      );
      const assets = getBrandAssets(active);

      setResolvedTheme(active);
      document.documentElement.setAttribute('data-theme', active);

      // Sincronizza la barra del browser dello smartphone (theme-color)
      const metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', assets.themeColor);
      }

      // Sincronizza dinamicamente la favicon con lo stile scelto (Scuro / Chiaro)
      const faviconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (faviconLink) {
        faviconLink.href = assets.logoSrc;
      }
    };

    applyTheme();

    // Ascolta i cambi di tema a livello di sistema operativo se la preferenza è 'system'
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (themePref === 'system') {
        applyTheme();
      }
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    return () => mediaQuery.removeEventListener('change', handleMediaChange);
  }, [themePref]);

  const setThemePref = async (newPref: ThemePreference) => {
    setThemePrefState(newPref);
    localStorage.setItem(THEME_STORAGE_KEY, newPref);
    if (updateTheme) {
      await updateTheme(newPref);
    }
  };

  return (
    <ThemeContext.Provider value={{ themePref, resolvedTheme, setThemePref }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme deve essere utilizzato all\'interno di un ThemeProvider');
  }
  return context;
};
