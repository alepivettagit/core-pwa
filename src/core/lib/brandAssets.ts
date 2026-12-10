import { ResolvedTheme, ThemePreference } from '../types';

export interface BrandAssets {
  logoSrc: string;
  splashVideoSrc: string;
  splashBgColor: string;
  themeColor: string;
}

/**
 * Risolve una preferenza tema ('dark' | 'light' | 'yellow' | 'futuristic' | 'multicolor' | 'system')
 * nel tema effettivo applicabile al DOM.
 */
export function resolveThemePreference(
  themePref: ThemePreference,
  prefersDark: boolean
): ResolvedTheme {
  if (themePref === 'system') {
    return prefersDark ? 'dark' : 'light';
  }
  return themePref;
}

/**
 * Restituisce logo, animazione video iniziale e colori coordinati al tema risolto.
 */
export function getBrandAssets(theme: ResolvedTheme): BrandAssets {
  switch (theme) {
    case 'light':
      return {
        logoSrc: '/logo-light.png',
        splashVideoSrc: '/intro-logo-light.mp4',
        splashBgColor: '#F5F1E5',
        themeColor: '#FAF7F0',
      };
    case 'yellow':
      return {
        logoSrc: '/logo-light.png',
        splashVideoSrc: '/intro-logo-light.mp4',
        splashBgColor: '#FEF3C7',
        themeColor: '#FEF3C7',
      };
    case 'futuristic':
      return {
        logoSrc: '/logo.png',
        splashVideoSrc: '/intro-logo.mp4',
        splashBgColor: '#040711',
        themeColor: '#040711',
      };
    case 'multicolor':
      return {
        logoSrc: '/logo-light.png',
        splashVideoSrc: '/intro-logo-light.mp4',
        splashBgColor: '#F5F3FF',
        themeColor: '#F5F3FF',
      };
    case 'dark':
    default:
      return {
        logoSrc: '/logo.png',
        splashVideoSrc: '/intro-logo.mp4',
        splashBgColor: '#0B0A08',
        themeColor: '#0F0E0C',
      };
  }
}
