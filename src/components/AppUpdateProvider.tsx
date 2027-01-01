import { createContext, useContext, type ReactNode } from 'react';
import { UpdateBottomSheet } from '@/components/UpdateBottomSheet';
import { useAppUpdate, type UseAppUpdateResult } from '@/hooks/useAppUpdate';

const AppUpdateContext = createContext<UseAppUpdateResult | null>(null);

export function AppUpdateProvider({ children }: { children: ReactNode }) {
  const updater = useAppUpdate();

  return (
    <AppUpdateContext.Provider value={updater}>
      {children}
      <UpdateBottomSheet
        open={updater.sheetOpen}
        installed={updater.installedInfo}
        manifest={updater.updateManifest}
        mandatory={updater.isMandatory}
        phase={updater.phase}
        progress={updater.progress}
        error={updater.flowError}
        onDownload={() => void updater.startDownload()}
        onInstall={() => void updater.installDownloaded()}
        onOpenSettings={() => void updater.openPermissionSettings()}
        onDismiss={updater.dismissOptional}
      />
    </AppUpdateContext.Provider>
  );
}

export function useAppUpdateContext(): UseAppUpdateResult | null {
  return useContext(AppUpdateContext);
}
