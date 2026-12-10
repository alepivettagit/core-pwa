/**
 * Pattern unificato per riconoscere qualsiasi link YouTube valido (standard, m., music., youtu.be, shorts, live)
 * catturando l'ID di 11 caratteri e consumando eventuali query string (?si=..., &t=...).
 */
const YOUTUBE_URL_SOURCE =
  '(?:https?:\\/\\/)?(?:www\\.|m\\.|music\\.)?(?:youtube\\.com\\/(?:watch\\?(?:[^\\s]*?&)?v=|shorts\\/|live\\/)|youtu\\.be\\/)([a-zA-Z0-9_-]{11})(?:[^\\s]*)?';

const YOUTUBE_REGEX = new RegExp(YOUTUBE_URL_SOURCE, 'i');
const YOUTUBE_GLOBAL_REGEX = new RegExp(YOUTUBE_URL_SOURCE, 'gi');

/**
 * Estrae l'ID video YouTube da un testo o URL se presente.
 *
 * @param {string} text Testo contenente un link o URL diretto
 * @returns {string | null} L'ID video di 11 caratteri o null se non trovato
 */
export function extractYoutubeVideoId(text: string): string | null {
  if (!text) return null;
  const match = text.match(YOUTUBE_REGEX);
  return match ? match[1] : null;
}

/**
 * Restituisce l'URL completo da aprire quando si preme sulla thumbnail del video.
 * Preserva eventuali query string dell'URL originale (es. timestamp &t=...) normalizzando il protocollo.
 */
export function extractYoutubeUrl(text: string, fallbackVideoId?: string | null): string | null {
  if (text) {
    const match = text.match(YOUTUBE_REGEX);
    if (match) {
      const rawUrl = match[0];
      return /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    }
  }
  return fallbackVideoId ? `https://www.youtube.com/watch?v=${fallbackVideoId}` : null;
}

/**
 * Rimuove completamente i link YouTube da un testo, preservando solo eventuale testo extra scritto dall'utente.
 */
export function stripYoutubeUrls(text: string): string {
  if (!text) return '';
  return text.replace(YOUTUBE_GLOBAL_REGEX, '').replace(/\s+/g, ' ').trim();
}

/**
 * Restituisce l'URL diretto della miniatura YouTube in formato 16:9 ad alta risoluzione.
 * Questo endpoint è pubblico e viene cachato dal Service Worker con strategia CacheFirst.
 *
 * @param {string} videoId ID video di 11 caratteri
 * @returns {string} URL immagine miniatura
 */
export function getYoutubeThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Formatta la durata in secondi in formato leggibile M:SS oppure H:MM:SS.
 */
export function formatVideoDuration(seconds?: number | null): string | null {
  if (seconds === undefined || seconds === null || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}
