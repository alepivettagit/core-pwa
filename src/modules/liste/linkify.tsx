import React from 'react';

/**
 * Regex per identificare esclusivamente link web sicuri con protocollo HTTP o HTTPS.
 */
const HTTP_URL_REGEX = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/gi;

/**
 * Trasforma in modo sicuro gli indirizzi web presenti in una stringa di testo in collegamenti cliccabili,
 * senza mai ricorrere a dangerouslySetInnerHTML e prevenendo attacchi XSS.
 * 
 * @param {string} text Testo dell'elemento o della nota
 * @returns {React.ReactNode} Albero di nodi React sicuri
 */
export function linkifyText(text: string): React.ReactNode {
  if (!text) return text;

  // Se non sono presenti occorrenze di protocolli web http o https, restituisci direttamente la stringa
  const lower = text.toLowerCase();
  if (!lower.includes('http://') && !lower.includes('https://')) {
    return text;
  }

  const parts = text.split(HTTP_URL_REGEX);
  if (parts.length <= 1) {
    return text;
  }

  return parts.map((part, index) => {
    if (part.match(HTTP_URL_REGEX)) {
      // Verifica di sicurezza: consenti solo protocolli http:// e https:// (case-insensitive)
      if (/^https?:\/\//i.test(part)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-primary-text hover:underline font-medium break-all"
          >
            {part}
          </a>
        );
      }
    }
    return part;
  });
}
