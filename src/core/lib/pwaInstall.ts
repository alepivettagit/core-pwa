export type InstallPlatform = 'ios' | 'macos' | 'android' | 'windows' | 'other';

export type InstallBrowser =
  | 'safari'
  | 'edge'
  | 'samsung'
  | 'chrome'
  | 'firefox'
  | 'other';

export interface InstallEnvironment {
  platform: InstallPlatform;
  browser: InstallBrowser;
  isIPad: boolean;
  isInAppBrowser: boolean;
}

export interface DetectInstallInput {
  userAgent?: string;
  platform?: string;
  userAgentDataPlatform?: string;
  maxTouchPoints?: number;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Rileva sistema operativo e browser correnti gestendo iPadOS desktop-mode,
 * User-Agent Client Hints e la corretta precedenza tra browser basati su Chromium.
 */
export function detectInstallEnvironment(input?: DetectInstallInput): InstallEnvironment {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const navWithClientHints = nav as (Navigator & {
    userAgentData?: { platform?: string };
  }) | undefined;

  const ua = (input?.userAgent ?? nav?.userAgent ?? '').toLowerCase();
  const plat = (input?.platform ?? nav?.platform ?? '').toLowerCase();
  const uaDataPlatform = (
    input?.userAgentDataPlatform ??
    navWithClientHints?.userAgentData?.platform ??
    ''
  ).toLowerCase();
  const maxTouchPoints = input?.maxTouchPoints ?? nav?.maxTouchPoints ?? 0;

  const isIPad =
    ua.includes('ipad') ||
    ((ua.includes('macintosh') || plat.includes('mac')) && maxTouchPoints > 1);

  let platform: InstallPlatform = 'other';
  if (uaDataPlatform === 'ios' || /iphone|ipad|ipod/.test(ua) || isIPad) {
    platform = 'ios';
  } else if (uaDataPlatform === 'android' || ua.includes('android')) {
    platform = 'android';
  } else if (uaDataPlatform === 'windows' || ua.includes('windows') || plat.startsWith('win')) {
    platform = 'windows';
  } else if (
    uaDataPlatform === 'macos' ||
    ua.includes('macintosh') ||
    ua.includes('mac os x') ||
    plat.includes('mac')
  ) {
    platform = 'macos';
  }

  const isInAppBrowser =
    /fban|fbav|instagram|tiktok|bytedancewebview|musical_ly|line\/|micromessenger|snapchat|linkedinapp|\bwv\b/.test(
      ua
    );

  let browser: InstallBrowser = 'other';
  if (/edg\/|edga\/|edgios\//.test(ua)) {
    browser = 'edge';
  } else if (/samsungbrowser\//.test(ua)) {
    browser = 'samsung';
  } else if (/firefox\/|fxios\//.test(ua)) {
    browser = 'firefox';
  } else if (/chrome\/|crios\//.test(ua) && !/opr\/|opera/.test(ua)) {
    browser = 'chrome';
  } else if (
    /safari\//.test(ua) &&
    !/chrome\/|crios\/|edg\/|edga\/|edgios\/|firefox\/|fxios\/|samsungbrowser\/|opr\/|opera/.test(
      ua
    )
  ) {
    browser = 'safari';
  }

  return {
    platform,
    browser,
    isIPad,
    isInAppBrowser,
  };
}

export function getPlatformLabel(platform: InstallPlatform, isIPad = false): string {
  switch (platform) {
    case 'ios':
      return isIPad ? 'iPadOS' : 'iOS';
    case 'macos':
      return 'macOS';
    case 'android':
      return 'Android';
    case 'windows':
      return 'Windows';
    case 'other':
      return 'Altro sistema';
  }
}

export function getBrowserLabel(browser: InstallBrowser): string {
  switch (browser) {
    case 'safari':
      return 'Safari';
    case 'edge':
      return 'Microsoft Edge';
    case 'samsung':
      return 'Samsung Internet';
    case 'chrome':
      return 'Google Chrome';
    case 'firefox':
      return 'Firefox';
    case 'other':
      return 'Browser';
  }
}

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

// Store globale per catturare beforeinstallprompt anche prima del mount di Impostazioni
let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let listenersInitialized = false;
const promptListeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

function notifyPromptListeners() {
  promptListeners.forEach((listener) => listener(deferredInstallPrompt));
}

export function initPwaInstallListener(): void {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    notifyPromptListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    notifyPromptListeners();
  });
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredInstallPrompt;
}

export function clearDeferredInstallPrompt(): void {
  deferredInstallPrompt = null;
  notifyPromptListeners();
}

export function subscribeDeferredInstallPrompt(
  listener: (prompt: BeforeInstallPromptEvent | null) => void
): () => void {
  initPwaInstallListener();
  promptListeners.add(listener);
  listener(deferredInstallPrompt);
  return () => {
    promptListeners.delete(listener);
  };
}
