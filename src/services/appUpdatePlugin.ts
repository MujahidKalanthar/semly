import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface InstalledAppInfo {
  versionCode: number;
  versionName: string;
  packageName: string;
}

export interface DownloadProgressEvent {
  receivedBytes: number;
  totalBytes: number;
  percent: number; // 0-100, or -1 if Content-Length is unavailable
}

export interface DownloadApkResult {
  fileName: string;
  sha256: string;
  sizeBytes: number;
}

export interface SemlyAppUpdatePlugin {
  getAppInfo(): Promise<InstalledAppInfo>;
  canInstallPackages(): Promise<{ granted: boolean }>;
  openInstallPermissionSettings(): Promise<{ opened: boolean }>;
  downloadAndVerifyApk(options: {
    url: string;
    expectedSha256: string;
    fileName?: string;
  }): Promise<DownloadApkResult>;
  installApk(options: { fileName?: string }): Promise<{ launched: boolean }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

/**
 * Native Capacitor bridge registered in `android/.../MainActivity.java`.
 * Only invoked on native Android builds — web/PWA callers must guard with
 * `isAndroidAppUpdateSupported()`.
 */
export const SemlyAppUpdate = registerPlugin<SemlyAppUpdatePlugin>('SemlyAppUpdate');
