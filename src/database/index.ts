import { isNativePlatform } from '@/services/platform';
import { IndexedDbStorageAdapter } from './indexedDbAdapter';
import type { SemlyStorageAdapter } from './storage';

let adapterInstance: SemlyStorageAdapter | null = null;

/**
 * Returns the platform-appropriate local-first storage adapter:
 * - Native Android/iOS: Capacitor SQLite + Capacitor Filesystem
 * - Web / PWA: IndexedDB (with separate document_blobs store)
 */
export async function getStorageAdapter(): Promise<SemlyStorageAdapter> {
  if (adapterInstance) return adapterInstance;

  if (isNativePlatform()) {
    const { CapacitorSqliteStorageAdapter } = await import('./capacitorSqliteAdapter');
    adapterInstance = new CapacitorSqliteStorageAdapter();
  } else {
    adapterInstance = new IndexedDbStorageAdapter();
  }

  await adapterInstance.init();
  return adapterInstance;
}
