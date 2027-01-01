import { useEffect, useId, useRef } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import type { DownloadProgressEvent, InstalledAppInfo } from '@/services/appUpdatePlugin';
import type { UpdateManifest } from '@/services/appUpdateService';
import type { UpdateFlowPhase } from '@/hooks/useAppUpdate';

interface UpdateBottomSheetProps {
  open: boolean;
  installed: InstalledAppInfo | null;
  manifest: UpdateManifest | null;
  mandatory: boolean;
  phase: UpdateFlowPhase;
  progress: DownloadProgressEvent | null;
  error: string | null;
  onDownload: () => void;
  onInstall: () => void;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export function UpdateBottomSheet({
  open,
  installed,
  manifest,
  mandatory,
  phase,
  progress,
  error,
  onDownload,
  onInstall,
  onOpenSettings,
  onDismiss,
}: UpdateBottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const isBusy = phase === 'downloading' || phase === 'verifying' || phase === 'installing';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && manifest) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, manifest]);

  if (!open || !manifest) return null;

  const currentVersionLabel = installed
    ? `v${installed.versionName} (${installed.versionCode})`
    : 'Current';
  const newVersionLabel = `v${manifest.latestVersion} (${manifest.versionCode})`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!mandatory && !isBusy) {
          onDismiss();
        }
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !mandatory && !isBusy) {
          onDismiss();
        }
      }}
      className="animate-semly-sheet sm:animate-semly-dialog shadow-semly-sheet sm:shadow-semly-dialog fixed inset-0 z-50 m-auto max-h-[92dvh] w-full max-w-[28rem] overscroll-contain rounded-t-[28px] border border-border-subtle bg-raised p-0 text-ink sm:rounded-[28px] max-sm:mb-0 max-sm:mt-auto"
    >
      <div className="flex max-h-[92dvh] flex-col">
        {/* Android bottom-sheet grab handle */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border-default" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2 sm:px-6 sm:pt-5">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="SEMLY"
              className="shadow-semly-card h-11 w-11 shrink-0 rounded-[14px] object-cover"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-[13px] font-semibold tracking-wide text-muted uppercase">
                  SEMLY
                </span>
                {mandatory && <Badge tone="danger">Required</Badge>}
              </div>
              <h2
                id={titleId}
                className="font-display text-[18px] leading-snug font-semibold tracking-[-0.015em] text-ink"
              >
                A new version of SEMLY is available.
              </h2>
            </div>
          </div>

          {!mandatory && !isBusy && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close update dialog"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-6">
          {mandatory ? (
            <div className="flex items-start gap-2.5 rounded-[16px] border border-danger/25 bg-danger-bg px-3.5 py-3 text-[13px] leading-relaxed text-danger">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                This version of SEMLY is no longer supported. Update now to keep using your
                timetable and attendance workspace.
              </p>
            </div>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-ink-secondary">
              Install the latest SEMLY release for improvements and fixes. Your timetable,
              attendance records, and saved data will be preserved.
            </p>
          )}

          {/* Version comparison strip */}
          <div className="grid grid-cols-2 gap-2.5 rounded-[18px] border border-border-subtle bg-subtle/60 p-3">
            <div className="rounded-[12px] bg-surface px-3 py-2">
              <div className="text-[11px] font-medium text-muted">Installed</div>
              <div className="font-mono-data mt-0.5 text-[13px] font-semibold text-ink-secondary">
                {currentVersionLabel}
              </div>
            </div>
            <div className="rounded-[12px] border border-accent/25 bg-tint-accent px-3 py-2">
              <div className="text-[11px] font-medium text-accent-text">Available</div>
              <div className="font-mono-data mt-0.5 text-[13px] font-semibold text-ink">
                {newVersionLabel}
              </div>
            </div>
          </div>

          {/* Release notes */}
          {manifest.releaseNotes.length > 0 && (
            <div className="space-y-2 rounded-[18px] border border-border-subtle bg-surface p-3.5">
              <div className="font-display text-[12px] font-semibold tracking-wide text-muted uppercase">
                What&apos;s new
              </div>
              <ul className="space-y-1.5 text-[13px] leading-snug text-ink-secondary">
                {manifest.releaseNotes.map((note, idx) => (
                  <li key={`${idx}-${note}`} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Progress / Verification / Permission / Error status panels */}
          {phase === 'downloading' && (
            <div className="space-y-2 rounded-[16px] border border-border-subtle bg-subtle/50 p-3.5">
              <div className="flex items-center justify-between text-[13px] font-medium text-ink">
                <span>Downloading update...</span>
                <span className="font-mono-data text-accent-text">
                  {progress && progress.percent >= 0 ? `${progress.percent}%` : '...'}
                </span>
              </div>
              <ProgressBar percent={progress && progress.percent >= 0 ? progress.percent : 25} height={6} />
              {progress && progress.receivedBytes > 0 && (
                <div className="font-mono-data text-[11.5px] text-muted">
                  {formatBytes(progress.receivedBytes)}
                  {progress.totalBytes > 0 ? ` / ${formatBytes(progress.totalBytes)}` : ''}
                </div>
              )}
            </div>
          )}

          {phase === 'verifying' && (
            <div className="flex items-center gap-2.5 rounded-[16px] border border-border-subtle bg-subtle/50 px-3.5 py-3 text-[13px] font-medium text-ink">
              <ShieldCheck className="h-4 w-4 shrink-0 text-accent-text" />
              <span>Verifying APK integrity (SHA-256)...</span>
            </div>
          )}

          {phase === 'installing' && (
            <div className="flex items-center gap-2.5 rounded-[16px] border border-success/25 bg-success-bg px-3.5 py-3 text-[13px] font-medium text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Opening Android installer...</span>
            </div>
          )}

          {phase === 'permission_required' && (
            <div className="space-y-2 rounded-[16px] border border-warning/30 bg-warning-bg px-3.5 py-3 text-[13px] leading-relaxed text-warning">
              <div className="flex items-center gap-2 font-semibold">
                <Settings className="h-4 w-4 shrink-0" />
                Permission needed to install updates
              </div>
              <p>
                Android requires permission for SEMLY to install APK updates from outside a store.
                Open Settings, enable &ldquo;Allow from this source&rdquo;, then return to SEMLY.
              </p>
            </div>
          )}

          {phase === 'ready_to_install' && (
            <div className="flex items-center gap-2.5 rounded-[16px] border border-success/25 bg-success-bg px-3.5 py-3 text-[13px] text-success">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Update downloaded and verified. Tap below to install.</span>
            </div>
          )}

          {phase === 'error' && error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[16px] border border-danger/25 bg-danger-bg px-3.5 py-3 text-[13px] leading-relaxed text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2.5 pt-1">
            {phase === 'permission_required' ? (
              <>
                <Button onClick={onOpenSettings} className="w-full">
                  <Settings className="h-4 w-4" />
                  Open Settings
                </Button>
                <Button variant="outline" onClick={onInstall} className="w-full">
                  I&apos;ve Allowed It — Install Update
                </Button>
              </>
            ) : phase === 'ready_to_install' ? (
              <Button onClick={onInstall} className="w-full">
                <Download className="h-4 w-4" />
                Install Update
              </Button>
            ) : phase === 'error' ? (
              <Button onClick={onDownload} className="w-full">
                <RefreshCw className="h-4 w-4" />
                Retry Download
              </Button>
            ) : (
              <Button onClick={onDownload} disabled={isBusy} className="w-full">
                {isBusy ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    {phase === 'verifying'
                      ? 'Verifying...'
                      : phase === 'installing'
                        ? 'Opening Installer...'
                        : 'Downloading...'}
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    Download Update
                  </>
                )}
              </Button>
            )}

            {!mandatory && !isBusy && (
              <Button variant="ghost" onClick={onDismiss} className="w-full">
                Later
              </Button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
