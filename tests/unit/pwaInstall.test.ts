import { describe, it, expect } from 'vitest';
import {
  detectInstallEnvironment,
  getBrowserLabel,
  getPlatformLabel
} from '../../src/core/lib/pwaInstall';

describe('detectInstallEnvironment', () => {
  it('rileva iPhone Safari come iOS', () => {
    const env = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
    });

    expect(env).toEqual({
      platform: 'ios',
      browser: 'safari',
      isIPad: false,
      isInAppBrowser: false,
    });
    expect(getPlatformLabel(env.platform, env.isIPad)).toBe('iOS');
  });

  it('rileva iPadOS in modalità desktop (Macintosh + touch) come iOS / iPadOS', () => {
    const env = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    });

    expect(env).toEqual({
      platform: 'ios',
      browser: 'safari',
      isIPad: true,
      isInAppBrowser: false,
    });
    expect(getPlatformLabel(env.platform, env.isIPad)).toBe('iPadOS');
  });

  it('rileva macOS Safari senza touch come macOS (non iPadOS)', () => {
    const env = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 0,
    });

    expect(env).toEqual({
      platform: 'macos',
      browser: 'safari',
      isIPad: false,
      isInAppBrowser: false,
    });
    expect(getPlatformLabel(env.platform, env.isIPad)).toBe('macOS');
  });

  it('distingue macOS Chrome da Safari nonostante il token Safari nella UA', () => {
    const env = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      userAgentDataPlatform: 'macOS',
      maxTouchPoints: 0,
    });

    expect(env).toEqual({
      platform: 'macos',
      browser: 'chrome',
      isIPad: false,
      isInAppBrowser: false,
    });
    expect(getBrowserLabel(env.browser)).toBe('Google Chrome');
  });

  it('rileva Android Chrome e Android Samsung Internet correttamente', () => {
    const chromeAndroid = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      userAgentDataPlatform: 'Android',
      maxTouchPoints: 5,
    });
    expect(chromeAndroid.platform).toBe('android');
    expect(chromeAndroid.browser).toBe('chrome');

    const samsungAndroid = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
    });
    expect(samsungAndroid.platform).toBe('android');
    expect(samsungAndroid.browser).toBe('samsung');
    expect(getBrowserLabel(samsungAndroid.browser)).toBe('Samsung Internet');
  });

  it('rileva Windows Edge, Windows Chrome e Windows Firefox', () => {
    const winEdge = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      userAgentDataPlatform: 'Windows',
    });
    expect(winEdge.platform).toBe('windows');
    expect(winEdge.browser).toBe('edge');

    const winFirefox = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
      platform: 'Win32',
    });
    expect(winFirefox.platform).toBe('windows');
    expect(winFirefox.browser).toBe('firefox');
  });

  it('segnala i browser in-app su iOS/Android', () => {
    const instagramIos = detectInstallEnvironment({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 324.0.0.21.106 (iPhone15,2; iOS 17_4)',
      maxTouchPoints: 5,
    });

    expect(instagramIos.platform).toBe('ios');
    expect(instagramIos.isInAppBrowser).toBe(true);
  });
});
