import { describe, it, expect } from 'vitest';
import { linkifyText } from '../../src/modules/liste/linkify';
import React from 'react';

describe('linkify utility', () => {
  it('lascia inalterato il testo privo di link', () => {
    const result = linkifyText('Testo normale senza indirizzi');
    expect(result).toBe('Testo normale senza indirizzi');
  });

  it('riconosce e converte gli URL http e https in elementi a sicuri', () => {
    const text = 'Visita https://antigravity.dev per approfondire';
    const result = linkifyText(text) as React.ReactElement[];

    expect(Array.isArray(result)).toBe(true);
    // Uno degli elementi deve essere un tag <a> con target="_blank"
    const linkElement = result.find((item) => React.isValidElement(item) && item.type === 'a');
    expect(linkElement).toBeDefined();
    expect(linkElement?.props.href).toBe('https://antigravity.dev');
    expect(linkElement?.props.target).toBe('_blank');
    expect(linkElement?.props.rel).toBe('noopener noreferrer');
  });

  it('riconosce gli URL con schema maiuscolo HTTPS://', () => {
    const text = 'Apri HTTPS://example.com/test';
    const result = linkifyText(text) as React.ReactElement[];
    const linkElement = result.find((item) => React.isValidElement(item) && item.type === 'a');
    expect(linkElement).toBeDefined();
    expect(linkElement?.props.href).toBe('HTTPS://example.com/test');
  });

  it('ignora protocolli non sicuri come javascript:', () => {
    const text = 'Non cliccare javascript:alert(1)';
    const result = linkifyText(text);

    // Non deve contenere nessun tag <a> con href javascript:
    if (Array.isArray(result)) {
      const malicious = result.find(
        (item) => React.isValidElement<{ href?: string }>(item) && item.props.href?.startsWith('javascript:')
      );
      expect(malicious).toBeUndefined();
    } else {
      expect(typeof result).toBe('string');
    }
  });
});
