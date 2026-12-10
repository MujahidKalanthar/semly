import { Capacitor } from '@capacitor/core';

export type PlatformKind = 'web' | 'android' | 'ios';

export function getPlatformKind(): PlatformKind {
  const p = Capacitor.getPlatform();
  if (p === 'android') return 'android';
  if (p === 'ios') return 'ios';
  return 'web';
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export interface WebStorageDiagnostics {
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
}

/**
 * Requests persistent browser storage for IndexedDB so the browser
 * does not evict local timetable/mess documents under storage pressure.
 */
export async function requestPersistentWebStorage(): Promise<WebStorageDiagnostics> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { persisted: null, usageBytes: null, quotaBytes: null };
  }

  let persisted: boolean | null = null;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
    if (!persisted && typeof navigator.storage.persist === 'function') {
      persisted = await navigator.storage.persist();
    }
  } catch {
    persisted = null;
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? null;
      quotaBytes = est.quota ?? null;
    }
  } catch {
    // Ignore estimate failures in restricted contexts
  }

  return { persisted, usageBytes, quotaBytes };
}
