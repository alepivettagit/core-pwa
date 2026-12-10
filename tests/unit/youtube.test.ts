import { describe, it, expect } from 'vitest';
import {
  extractYoutubeVideoId,
  extractYoutubeUrl,
  stripYoutubeUrls,
  getYoutubeThumbnailUrl,
  formatVideoDuration,
} from '../../src/modules/liste/youtube';

describe('youtube utility', () => {
  it('estrae correttamente l\'ID da url youtube standard e mobile', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeVideoId('https://m.youtube.com/watch?v=dHWAKnEaXBA&feature=share')).toBe('dHWAKnEaXBA');
  });

  it('estrae l\'ID da link brevi youtu.be con query params', () => {
    const url = 'https://youtu.be/dQw4w9WgXcQ?si=abc123&t=45';
    expect(extractYoutubeVideoId(url)).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeUrl(url)).toBe(url);
  });

  it('estrae l\'ID da YouTube Shorts', () => {
    const url = 'https://www.youtube.com/shorts/dQw4w9WgXcQ';
    expect(extractYoutubeVideoId(url)).toBe('dQw4w9WgXcQ');
  });

  it('estrae l\'ID quando immerso in una nota o frase', () => {
    const text = 'Guarda questa ricetta fantastica: https://youtu.be/dQw4w9WgXcQ provala!';
    expect(extractYoutubeVideoId(text)).toBe('dQw4w9WgXcQ');
  });

  it('restituisce null per testi privi di link YouTube', () => {
    expect(extractYoutubeVideoId('Comprare 1kg di pane')).toBeNull();
    expect(extractYoutubeVideoId('https://google.com')).toBeNull();
  });

  it('rimuove completamente i link YouTube lasciando eventuale testo residuo pulito', () => {
    expect(stripYoutubeUrls('https://www.youtube.com/watch?v=dHWAKnEaXBA')).toBe('');
    expect(stripYoutubeUrls('https://youtu.be/dHWAKnEaXBA?si=xyz')).toBe('');
    expect(stripYoutubeUrls('Ricetta pasta https://youtu.be/dQw4w9WgXcQ molto buona')).toBe('Ricetta pasta molto buona');
  });

  it('genera il link corretto alla miniatura 16:9', () => {
    const thumb = getYoutubeThumbnailUrl('dQw4w9WgXcQ');
    expect(thumb).toBe('https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });

  it('formatta correttamente la durata in minuti:secondi o ore:minuti:secondi', () => {
    expect(formatVideoDuration(undefined)).toBeNull();
    expect(formatVideoDuration(0)).toBeNull();
    expect(formatVideoDuration(65)).toBe('1:05');
    expect(formatVideoDuration(728)).toBe('12:08');
    expect(formatVideoDuration(3665)).toBe('1:01:05');
  });
});
