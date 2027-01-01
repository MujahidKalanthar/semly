import { useCallback, useEffect, useRef, useState } from 'react';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  SemlyAppUpdate,
  type DownloadProgressEvent,
  type InstalledAppInfo,
} from '@/services/appUpdatePlugin';
import {
  checkForAppUpdate,
  getInstalledAndroidAppInfo,
  isAndroidAppUpdateSupported,
  setDismissedVersionCode,
  type UpdateAvailability,
  type UpdateManifest,
} from '@/services/appUpdateService';

export type UpdateFlowPhase =
  | 'idle'
  | 'downloading'
  | 'verifying'
  | 'permission_required'
  | 'ready_to_install'
  | 'installing'
  | 'error';

export interface UseAppUpdateResult {
  isSupported: boolean;
  isChecking: boolean;
  installedInfo: InstalledAppInfo | null;
  availability: UpdateAvailability | null;
  sheetOpen: boolean;
  updateManifest: UpdateManifest | null;
  isMandatory: boolean;
  phase: UpdateFlowPhase;
  progress: DownloadProgressEvent | null;
  flowError: string | null;
  checkNow: (opts?: { force?: boolean; openSheetIfAvailable?: boolean }) => Promise<UpdateAvailability>;
  startDownload: () => Promise<void>;
  installDownloaded: () => Promise<void>;
  openPermissionSettings: () => Promise<void>;
  dismissOptional: () => void;
}

export function useAppUpdate(): UseAppUpdateResult {
  const isSupported = isAndroidAppUpdateSupported();
  const [isChecking, setIsChecking] = useState(false);
  const [installedInfo, setInstalledInfo] = useState<InstalledAppInfo | null>(null);
  const [availability, setAvailability] = useState<UpdateAvailability | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [phase, setPhase] = useState<UpdateFlowPhase>('idle');
  const [progress, setProgress] = useState<DownloadProgressEvent | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);

  const checkInFlightRef = useRef(false);
  const downloadInFlightRef = useRef(false);
  const downloadedFileNameRef = useRef<string | null>(null);
  const progressListenerRef = useRef<PluginListenerHandle | null>(null);
  const phaseRef = useRef<UpdateFlowPhase>('idle');
  phaseRef.current = phase;

  const checkNow = useCallback(
    async (opts?: { force?: boolean; openSheetIfAvailable?: boolean }): Promise<UpdateAvailability> => {
      if (!isSupported) {
        return { status: 'unsupported', reason: 'web_or_non_android' };
      }
      if (checkInFlightRef.current) {
        return availability ?? { status: 'unsupported', reason: 'web_or_non_android' };
      }

      checkInFlightRef.current = true;
      setIsChecking(true);
      try {
        const result = await checkForAppUpdate({ force: opts?.force });
        setAvailability(result);
        if ('installed' in result && result.installed.versionCode > 0) {
          setInstalledInfo(result.installed);
        }

        if (result.status === 'update_available') {
          const shouldOpen =
            result.mandatory ||
            opts?.openSheetIfAvailable === true ||
            !result.dismissed;
          if (shouldOpen) {
            setSheetOpen(true);
          }
        }
        return result;
      } finally {
        checkInFlightRef.current = false;
        setIsChecking(false);
      }
    },
    [availability, isSupported]
  );

  // Load installed app info and run initial non-blocking check on Android startup
  useEffect(() => {
    if (!isSupported) return;
    let active = true;
    void (async () => {
      const info = await getInstalledAndroidAppInfo();
      if (active && info) {
        setInstalledInfo(info);
      }
      if (active) {
        await checkNow({ force: false });
      }
    })();

    return () => {
      active = false;
    };
    // Run once on mount only; resume listener handles subsequent checks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupported]);

  // Resume check & permission re-check when returning from background / Settings
  useEffect(() => {
    if (!isSupported) return;

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;

      // If waiting for "Install unknown apps" permission, re-check immediately
      if (phaseRef.current === 'permission_required' && downloadedFileNameRef.current) {
        void (async () => {
          try {
            const perm = await SemlyAppUpdate.canInstallPackages();
            if (perm.granted) {
              setPhase('ready_to_install');
              setFlowError(null);
            }
          } catch {
            // Leave current state intact
          }
        })();
        return;
      }

      // Don't interrupt an active download or installer flow
      if (downloadInFlightRef.current || phaseRef.current === 'installing') return;

      void checkNow({ force: false });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [checkNow, isSupported]);

  // Clean up native progress listener on unmount
  useEffect(() => {
    return () => {
      if (progressListenerRef.current) {
        void progressListenerRef.current.remove();
        progressListenerRef.current = null;
      }
    };
  }, []);

  const updateManifest =
    availability?.status === 'update_available' ? availability.manifest : null;
  const isMandatory =
    availability?.status === 'update_available' ? availability.mandatory : false;

  const installDownloaded = useCallback(async () => {
    if (!isSupported || !downloadedFileNameRef.current) return;

    setFlowError(null);
    try {
      const perm = await SemlyAppUpdate.canInstallPackages();
      if (!perm.granted) {
        setPhase('permission_required');
        return;
      }

      setPhase('installing');
      await SemlyAppUpdate.installApk({ fileName: downloadedFileNameRef.current });
      // Keep sheet ready so the user can retry if they cancel Android's installer dialog
      setPhase('ready_to_install');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to launch Android installer.';
      if (message.toLowerCase().includes('unknown apps')) {
        setPhase('permission_required');
      } else {
        setPhase('error');
        setFlowError(message);
      }
    }
  }, [isSupported]);

  const startDownload = useCallback(async () => {
    if (!isSupported || !updateManifest || downloadInFlightRef.current) return;

    downloadInFlightRef.current = true;
    setFlowError(null);
    setProgress({ receivedBytes: 0, totalBytes: 0, percent: 0 });
    setPhase('downloading');

    try {
      if (progressListenerRef.current) {
        await progressListenerRef.current.remove();
        progressListenerRef.current = null;
      }
      progressListenerRef.current = await SemlyAppUpdate.addListener(
        'downloadProgress',
        (event) => {
          setProgress(event);
          if (event.percent >= 100) {
            setPhase('verifying');
          }
        }
      );

      const fileName = `SEMLY-${updateManifest.latestVersion}-${updateManifest.versionCode}.apk`;
      const result = await SemlyAppUpdate.downloadAndVerifyApk({
        url: updateManifest.downloadUrl,
        expectedSha256: updateManifest.sha256,
        fileName,
      });

      downloadedFileNameRef.current = result.fileName;

      const perm = await SemlyAppUpdate.canInstallPackages();
      if (!perm.granted) {
        setPhase('permission_required');
        return;
      }

      setPhase('installing');
      await SemlyAppUpdate.installApk({ fileName: result.fileName });
      setPhase('ready_to_install');
    } catch (err) {
      downloadedFileNameRef.current = null;
      setPhase('error');
      setFlowError(
        err instanceof Error
          ? err.message
          : 'Failed to download and verify the update. Please try again.'
      );
    } finally {
      downloadInFlightRef.current = false;
      if (progressListenerRef.current) {
        await progressListenerRef.current.remove();
        progressListenerRef.current = null;
      }
    }
  }, [isSupported, updateManifest]);

  const openPermissionSettings = useCallback(async () => {
    if (!isSupported) return;
    try {
      await SemlyAppUpdate.openInstallPermissionSettings();
    } catch (err) {
      setFlowError(
        err instanceof Error
          ? err.message
          : 'Could not open Settings. Enable "Install unknown apps" for SEMLY manually.'
      );
    }
  }, [isSupported]);

  const dismissOptional = useCallback(() => {
    if (isMandatory || downloadInFlightRef.current) return;
    if (updateManifest) {
      setDismissedVersionCode(updateManifest.versionCode);
    }
    setSheetOpen(false);
  }, [isMandatory, updateManifest]);

  return {
    isSupported,
    isChecking,
    installedInfo,
    availability,
    sheetOpen,
    updateManifest,
    isMandatory,
    phase,
    progress,
    flowError,
    checkNow,
    startDownload,
    installDownloaded,
    openPermissionSettings,
    dismissOptional,
  };
}
