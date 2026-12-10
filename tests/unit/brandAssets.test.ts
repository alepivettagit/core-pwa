import { describe, expect, it } from 'vitest';
import { getBrandAssets, resolveThemePreference } from '../../src/core/lib/brandAssets';

describe('resolveThemePreference', () => {
  it('mantiene esplicitamente i temi fissi indipendentemente dal sistema', () => {
    expect(resolveThemePreference('dark', false)).toBe('dark');
    expect(resolveThemePreference('dark', true)).toBe('dark');
    expect(resolveThemePreference('light', true)).toBe('light');
    expect(resolveThemePreference('light', false)).toBe('light');
    expect(resolveThemePreference('yellow', true)).toBe('yellow');
    expect(resolveThemePreference('futuristic', false)).toBe('futuristic');
    expect(resolveThemePreference('multicolor', true)).toBe('multicolor');
  });

  it('risolve system in base alla preferenza del sistema operativo', () => {
    expect(resolveThemePreference('system', true)).toBe('dark');
    expect(resolveThemePreference('system', false)).toBe('light');
  });
});

describe('getBrandAssets', () => {
  it('restituisce gli asset scuri per il tema dark', () => {
    expect(getBrandAssets('dark')).toEqual({
      logoSrc: '/logo.png',
      splashVideoSrc: '/intro-logo.mp4',
      splashBgColor: '#0B0A08',
      themeColor: '#0F0E0C',
    });
  });

  it('restituisce gli asset chiari per il tema light', () => {
    expect(getBrandAssets('light')).toEqual({
      logoSrc: '/logo-light.png',
      splashVideoSrc: '/intro-logo-light.mp4',
      splashBgColor: '#F5F1E5',
      themeColor: '#FAF7F0',
    });
  });

  it('restituisce gli asset coordinati per i temi yellow, futuristic e multicolor', () => {
    expect(getBrandAssets('yellow').themeColor).toBe('#FEF3C7');
    expect(getBrandAssets('futuristic').themeColor).toBe('#040711');
    expect(getBrandAssets('futuristic').logoSrc).toBe('/logo.png');
    expect(getBrandAssets('multicolor').themeColor).toBe('#F5F3FF');
    expect(getBrandAssets('multicolor').logoSrc).toBe('/logo-light.png');
  });
});
