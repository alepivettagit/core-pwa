import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  consumePrimedMicrophoneStream,
  primeMicrophoneStream,
  queryMicrophonePermissionState,
  releasePrimedMicrophoneStream,
  requestMicrophoneStream,
} from '../../src/core/lib/voicePermission';

describe('voicePermission', () => {
  const originalMediaDevices = navigator.mediaDevices;
  const originalPermissions = navigator.permissions;

  afterEach(async () => {
    await releasePrimedMicrophoneStream();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: originalPermissions,
    });
    vi.restoreAllMocks();
  });

  it('restituisce prompt su iOS Safari quando navigator.permissions.query lancia eccezione', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: {
        query: vi.fn().mockRejectedValue(new TypeError('Not supported')),
      },
    });

    await expect(queryMicrophonePermissionState()).resolves.toBe('prompt');
  });

  it('richiede lo stream microfono e restituisce granted quando autorizzato', async () => {
    const fakeStream = { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(fakeStream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const result = await requestMicrophoneStream();
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(result).toEqual({ status: 'granted', stream: fakeStream });
  });

  it('restituisce denied con messaggio chiaro su NotAllowedError', async () => {
    const err = new Error('Permission denied');
    err.name = 'NotAllowedError';
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(err) },
    });

    const result = await requestMicrophoneStream();
    expect(result.status).toBe('denied');
  });

  it('pre-richiede e consuma lo stream una sola volta preservando la user gesture', async () => {
    const fakeStream = { getTracks: () => [{ stop: vi.fn() }] } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(fakeStream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    primeMicrophoneStream();
    const first = await consumePrimedMicrophoneStream();
    const second = await consumePrimedMicrophoneStream();

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(first).toEqual({ status: 'granted', stream: fakeStream });
    expect(second).toBeNull();
  });
});
