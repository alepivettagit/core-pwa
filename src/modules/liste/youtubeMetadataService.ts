import { useEffect, useRef, useState } from 'react';
import { YoutubeMeta } from './types';

const YT_CACHE_KEY = 'core_yt_meta_cache_v1';
const MAX_CACHE_ENTRIES = 150;

interface YtPlayerInstance {
  getDuration?: () => number;
  getVideoData?: () => { title?: string; video_id?: string };
  destroy?: () => void;
}

interface YtNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YtPlayerInstance }) => void;
        onError?: () => void;
      };
    }
  ) => YtPlayerInstance;
}

declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const memoryCache = new Map<string, YoutubeMeta>();
const inFlightRequests = new Map<string, Promise<YoutubeMeta>>();
let iframeQueue: Promise<void> = Promise.resolve();
let ytApiLoaderPromise: Promise<YtNamespace | null> | null = null;
let cacheHydrated = false;

function hydrateMemoryCache(): void {
  if (cacheHydrated || typeof window === 'undefined') return;
  cacheHydrated = true;
  try {
    const raw = window.localStorage.getItem(YT_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, YoutubeMeta>;
    Object.entries(parsed).forEach(([id, meta]) => {
      if (meta && meta.videoId) {
        memoryCache.set(id, meta);
      }
    });
  } catch {
    // Ignora eventuali errori di parsing o storage disabilitato
  }
}

function saveToCache(meta: YoutubeMeta): void {
  hydrateMemoryCache();
  const prev = memoryCache.get(meta.videoId);
  const merged = mergeYoutubeMeta(prev, meta);
  memoryCache.set(meta.videoId, merged);

  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(memoryCache.entries()).slice(-MAX_CACHE_ENTRIES);
    const obj: Record<string, YoutubeMeta> = {};
    entries.forEach(([k, v]) => {
      obj[k] = v;
    });
    window.localStorage.setItem(YT_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignora quota localStorage esaurita
  }
}

export function getCachedYoutubeMeta(videoId: string): YoutubeMeta | undefined {
  hydrateMemoryCache();
  return memoryCache.get(videoId);
}

export function mergeYoutubeMeta(
  base?: YoutubeMeta,
  incoming?: YoutubeMeta
): YoutubeMeta {
  const videoId = incoming?.videoId || base?.videoId || '';
  const title = incoming?.title?.trim() || base?.title?.trim() || undefined;
  const durationSeconds =
    incoming?.durationSeconds && incoming.durationSeconds > 0
      ? Math.round(incoming.durationSeconds)
      : base?.durationSeconds && base.durationSeconds > 0
      ? Math.round(base.durationSeconds)
      : undefined;

  return {
    videoId,
    ...(title ? { title } : {}),
    ...(durationSeconds ? { durationSeconds } : {}),
  };
}

async function fetchNoembedTitle(videoId: string): Promise<string | undefined> {
  if (typeof fetch !== 'function') return undefined;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://noembed.com/embed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { title?: unknown };
    return typeof data.title === 'string' && data.title.trim()
      ? data.title.trim()
      : undefined;
  } catch {
    return undefined;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function loadYoutubeIframeApi(): Promise<YtNamespace | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiLoaderPromise) {
    return ytApiLoaderPromise;
  }

  ytApiLoaderPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    const timeoutId = window.setTimeout(() => {
      if (!window.YT?.Player) {
        ytApiLoaderPromise = null;
        resolve(null);
      } else {
        resolve(window.YT);
      }
    }, 4500);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeoutId);
      if (typeof prevCallback === 'function') {
        try {
          prevCallback();
        } catch {
          // Ignora callback preesistenti
        }
      }
      if (!window.YT?.Player) {
        ytApiLoaderPromise = null;
        resolve(null);
      } else {
        resolve(window.YT);
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeoutId);
        ytApiLoaderPromise = null;
        resolve(null);
      };
      document.head.appendChild(script);
    }
  });

  return ytApiLoaderPromise;
}

function probeViaIframePlayer(videoId: string): Promise<Partial<YoutubeMeta>> {
  const runProbe = async (): Promise<Partial<YoutubeMeta>> => {
    const YT = await loadYoutubeIframeApi();
    if (!YT?.Player || typeof document === 'undefined' || !document.body) {
      return {};
    }

    return new Promise<Partial<YoutubeMeta>>((resolve) => {
      const wrapper = document.createElement('div');
      wrapper.setAttribute('aria-hidden', 'true');
      wrapper.style.cssText =
        'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;';
      const playerNode = document.createElement('div');
      wrapper.appendChild(playerNode);
      document.body.appendChild(wrapper);

      let player: YtPlayerInstance | null = null;
      let pollId: number | null = null;
      let settled = false;

      const cleanup = () => {
        if (pollId !== null) {
          window.clearInterval(pollId);
          pollId = null;
        }
        window.clearTimeout(maxTimeoutId);
        try {
          player?.destroy?.();
        } catch {
          // Ignora errori cleanup iframe
        }
        wrapper.remove();
      };

      const finish = (result: Partial<YoutubeMeta>) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(result);
      };

      const readPlayerInfo = (target: YtPlayerInstance): Partial<YoutubeMeta> => {
        const rawDuration = target.getDuration?.() ?? 0;
        const rawTitle = target.getVideoData?.()?.title;
        return {
          ...(rawDuration > 0 ? { durationSeconds: Math.round(rawDuration) } : {}),
          ...(rawTitle && rawTitle.trim() ? { title: rawTitle.trim() } : {}),
        };
      };

      const maxTimeoutId = window.setTimeout(() => {
        finish(player ? readPlayerInfo(player) : {});
      }, 4500);

      try {
        player = new YT.Player(playerNode, {
          height: '1',
          width: '1',
          videoId,
          playerVars: { autoplay: 0, controls: 0, rel: 0 },
          events: {
            onReady: (event) => {
              const info = readPlayerInfo(event.target);
              if (info.durationSeconds && info.durationSeconds > 0) {
                finish(info);
                return;
              }
              let attempts = 0;
              pollId = window.setInterval(() => {
                attempts += 1;
                const polled = readPlayerInfo(event.target);
                if ((polled.durationSeconds && polled.durationSeconds > 0) || attempts >= 10) {
                  finish(polled);
                }
              }, 250);
            },
            onError: () => {
              finish({});
            },
          },
        });
      } catch {
        finish({});
      }
    });
  };

  // Serializza i probe iframe per non sovraccaricare il browser con più iframe nascosti simultanei
  const resultPromise = iframeQueue.then(runProbe, runProbe);
  iframeQueue = resultPromise.then(
    () => undefined,
    () => undefined
  );
  return resultPromise;
}

/**
 * Recupera titolo e durata di un video YouTube combinando cache locale, noembed.com e IFrame API.
 */
export async function fetchYoutubeMetadata(videoId: string): Promise<YoutubeMeta> {
  const cached = getCachedYoutubeMeta(videoId);
  if (cached?.title && cached?.durationSeconds) {
    return cached;
  }

  const existing = inFlightRequests.get(videoId);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    const [noembedTitle, iframeInfo] = await Promise.all([
      cached?.title ? Promise.resolve(cached.title) : fetchNoembedTitle(videoId),
      cached?.durationSeconds
        ? Promise.resolve<Partial<YoutubeMeta>>({ durationSeconds: cached.durationSeconds })
        : probeViaIframePlayer(videoId),
    ]);

    const resolved = mergeYoutubeMeta(cached, {
      videoId,
      title: noembedTitle || iframeInfo.title,
      durationSeconds: iframeInfo.durationSeconds,
    });

    if (resolved.title || resolved.durationSeconds) {
      saveToCache(resolved);
    }
    return resolved;
  })().finally(() => {
    inFlightRequests.delete(videoId);
  });

  inFlightRequests.set(videoId, task);
  return task;
}

/**
 * Hook React che risolve e memorizza titolo e durata di un video YouTube per una voce lista.
 */
export function useYoutubeMetadata(
  videoId: string | null,
  initialMeta?: YoutubeMeta,
  onPersist?: (meta: YoutubeMeta) => void
): { meta: YoutubeMeta | null; isLoadingMeta: boolean } {
  const cached = videoId ? getCachedYoutubeMeta(videoId) : undefined;
  const seed = videoId ? mergeYoutubeMeta(cached, initialMeta) : null;

  const [meta, setMeta] = useState<YoutubeMeta | null>(seed);
  const [isLoadingMeta, setIsLoadingMeta] = useState<boolean>(
    Boolean(videoId && !seed?.title)
  );
  const onPersistRef = useRef(onPersist);
  onPersistRef.current = onPersist;

  useEffect(() => {
    if (!videoId) {
      setMeta(null);
      setIsLoadingMeta(false);
      return;
    }

    const currentCached = getCachedYoutubeMeta(videoId);
    const mergedInitial = mergeYoutubeMeta(currentCached, initialMeta);
    setMeta(mergedInitial);

    // Se initialMeta aveva già titolo e durata, salva in cache locale e fermati
    if (initialMeta?.title && initialMeta?.durationSeconds) {
      saveToCache(initialMeta);
      setIsLoadingMeta(false);
      return;
    }

    // Se la cache locale ha già titolo e durata, aggiorna UI e fai backfill su Firestore se mancante
    if (mergedInitial.title && mergedInitial.durationSeconds) {
      setIsLoadingMeta(false);
      const missingOnItem =
        !initialMeta ||
        initialMeta.videoId !== videoId ||
        !initialMeta.title ||
        !initialMeta.durationSeconds;
      if (missingOnItem) {
        onPersistRef.current?.(mergedInitial);
      }
      return;
    }

    let cancelled = false;
    setIsLoadingMeta(!mergedInitial.title);

    fetchYoutubeMetadata(videoId).then((fetched) => {
      if (cancelled) return;
      const combined = mergeYoutubeMeta(mergedInitial, fetched);
      setMeta(combined);
      setIsLoadingMeta(false);

      const gainedInfo =
        Boolean(combined.title && combined.title !== initialMeta?.title) ||
        Boolean(combined.durationSeconds && combined.durationSeconds !== initialMeta?.durationSeconds);

      if (gainedInfo) {
        onPersistRef.current?.(combined);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [videoId, initialMeta?.videoId, initialMeta?.title, initialMeta?.durationSeconds]);

  return { meta, isLoadingMeta };
}
