import { describe, expect, it, vi } from 'vitest';
import {
  checkForAppUpdate,
  evaluateUpdateStatus,
  UPDATE_CACHE_KEY,
  UPDATE_CHECK_INTERVAL_MS,
  UPDATE_DISMISSED_KEY,
  validateUpdateManifest,
} from '@/services/appUpdateService';

const VALID_SHA256 = 'a'.repeat(64);

const VALID_MANIFEST = {
  latestVersion: '1.1.0',
  versionCode: 2,
  minimumSupportedVersionCode: 1,
  downloadUrl: 'https://github.com/MujahidKalanthar/semly/releases/download/v1.1.0/SEMLY.apk',
  sha256: VALID_SHA256,
  releaseNotes: ['Improved attendance experience', 'Fixed timetable display issues'],
  mandatory: false,
};

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

const INSTALLED_V1 = {
  versionCode: 1,
  versionName: '1.0',
  packageName: 'com.semly.app',
};

describe('validateUpdateManifest', () => {
  it('accepts a valid manifest and normalizes sha256 to lowercase', () => {
    const res = validateUpdateManifest({ ...VALID_MANIFEST, sha256: VALID_SHA256.toUpperCase() });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.manifest.sha256).toBe(VALID_SHA256);
      expect(res.manifest.versionCode).toBe(2);
    }
  });

  it('rejects non-HTTPS downloadUrl', () => {
    const res = validateUpdateManifest({
      ...VALID_MANIFEST,
      downloadUrl: 'http://example.com/SEMLY.apk',
    });
    expect(res.ok).toBe(false);
  });

  it('rejects missing or malformed sha256 checksum', () => {
    expect(validateUpdateManifest({ ...VALID_MANIFEST, sha256: 'not-a-hash' }).ok).toBe(false);
    const { sha256: _omit, ...withoutHash } = VALID_MANIFEST;
    expect(validateUpdateManifest(withoutHash).ok).toBe(false);
  });

  it('rejects minimumSupportedVersionCode greater than versionCode', () => {
    const res = validateUpdateManifest({
      ...VALID_MANIFEST,
      versionCode: 2,
      minimumSupportedVersionCode: 5,
    });
    expect(res.ok).toBe(false);
  });
});

describe('evaluateUpdateStatus', () => {
  it('reports up_to_date when installed versionCode equals latest', () => {
    const status = evaluateUpdateStatus(
      { ...INSTALLED_V1, versionCode: 2, versionName: '1.1.0' },
      VALID_MANIFEST,
      1000,
      null
    );
    expect(status.status).toBe('up_to_date');
  });

  it('reports optional update_available and honors dismissal', () => {
    const status = evaluateUpdateStatus(INSTALLED_V1, VALID_MANIFEST, 1000, 2);
    expect(status.status).toBe('update_available');
    if (status.status === 'update_available') {
      expect(status.mandatory).toBe(false);
      expect(status.dismissed).toBe(true);
    }
  });

  it('marks update mandatory when installed < minimumSupportedVersionCode even if dismissed', () => {
    const status = evaluateUpdateStatus(
      INSTALLED_V1,
      { ...VALID_MANIFEST, versionCode: 3, minimumSupportedVersionCode: 2, mandatory: false },
      1000,
      3
    );
    expect(status.status).toBe('update_available');
    if (status.status === 'update_available') {
      expect(status.mandatory).toBe(true);
      expect(status.dismissed).toBe(false);
    }
  });
});

describe('checkForAppUpdate', () => {
  it('returns unsupported on web / PWA builds without fetching', async () => {
    const fetchMock = vi.fn();
    const res = await checkForAppUpdate({
      isSupported: () => false,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(res.status).toBe('unsupported');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns offline when offline and no cache exists', async () => {
    const res = await checkForAppUpdate({
      isSupported: () => true,
      isOnline: () => false,
      storage: createMemoryStorage(),
      getInstalledAppInfo: async () => INSTALLED_V1,
    });
    expect(res.status).toBe('offline');
  });

  it('handles HTTP errors safely without throwing', async () => {
    const res = await checkForAppUpdate({
      isSupported: () => true,
      isOnline: () => true,
      storage: createMemoryStorage(),
      getInstalledAppInfo: async () => INSTALLED_V1,
      fetchImpl: (async () => ({ ok: false, status: 503 })) as unknown as typeof fetch,
    });
    expect(res.status).toBe('error');
    if (res.status === 'error') {
      expect(res.message).toContain('503');
    }
  });

  it('handles malformed JSON safely', async () => {
    const res = await checkForAppUpdate({
      isSupported: () => true,
      isOnline: () => true,
      storage: createMemoryStorage(),
      getInstalledAppInfo: async () => INSTALLED_V1,
      fetchImpl: (async () => ({
        ok: true,
        json: async () => {
          throw new SyntaxError('Unexpected token');
        },
      })) as unknown as typeof fetch,
    });
    expect(res.status).toBe('error');
    if (res.status === 'error') {
      expect(res.message).toContain('invalid JSON');
    }
  });

  it('uses cached manifest within cooldown interval and bypasses when forced', async () => {
    const storage = createMemoryStorage();
    let currentTime = 10_000;
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => VALID_MANIFEST,
    }));

    const first = await checkForAppUpdate({
      isSupported: () => true,
      isOnline: () => true,
      storage,
      now: () => currentTime,
      getInstalledAppInfo: async () => INSTALLED_V1,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(first.status).toBe('update_available');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(storage.getItem(UPDATE_CACHE_KEY)).not.toBeNull();

    // Resume 10 minutes later -> served from cache, no extra HTTP request
    currentTime += 10 * 60 * 1000;
    const second = await checkForAppUpdate({
      isSupported: () => true,
      isOnline: () => true,
      storage,
      now: () => currentTime,
      getInstalledAppInfo: async () => INSTALLED_V1,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(second.status).toBe('update_available');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Force refresh -> hits network again
    const third = await checkForAppUpdate({
      force: true,
      isSupported: () => true,
      isOnline: () => true,
      storage,
      now: () => currentTime,
      getInstalledAppInfo: async () => INSTALLED_V1,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(third.status).toBe('update_available');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // After cooldown expires -> refreshes automatically
    currentTime += UPDATE_CHECK_INTERVAL_MS + 1;
    storage.setItem(UPDATE_DISMISSED_KEY, '2');
    const fourth = await checkForAppUpdate({
      isSupported: () => true,
      isOnline: () => true,
      storage,
      now: () => currentTime,
      getInstalledAppInfo: async () => INSTALLED_V1,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(fourth.status).toBe('update_available');
    if (fourth.status === 'update_available') {
      expect(fourth.dismissed).toBe(true);
    }
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
