import { useState } from 'react';
import { HelpCircle, Lightbulb, X } from 'lucide-react';
import { Button, Modal } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { ContextualTipId } from '@/utils/academicOptions';

/**
 * Lightweight, context-aware guidance component.
 * - While un-dismissed, renders a compact single-line pill that takes minimal
 *   vertical space instead of a static bulky card. Tapping it opens the full
 *   explanation in a clean Material bottom sheet / dialog.
 * - Once dismissed, collapses into a subtle on-demand "?" info button so users
 *   can always reopen the guidance without permanently cluttering the screen.
 * Preserves existing dismissedTips persistence and all original tip copy.
 */
export function ContextualTip({
  id,
  title,
  body,
}: {
  id: ContextualTipId;
  title: string;
  body: string;
}) {
  const { dismissedTips, dismissTip } = useSemlyStore();
  const [sheetOpen, setSheetOpen] = useState(false);
  const isDismissed = dismissedTips.includes(id);

  if (isDismissed) {
    return (
      <>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={`View help: ${title}`}
            className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:border-border-default hover:text-ink"
          >
            <HelpCircle className="h-3.5 w-3.5 text-accent-text" />
            <span>Help</span>
          </button>
        </div>

        <Modal open={sheetOpen} title={title} onClose={() => setSheetOpen(false)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-accent-subtle text-accent-text">
                <Lightbulb className="h-5 w-5" />
              </span>
              <p className="text-[14px] leading-relaxed text-ink-secondary">{body}</p>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setSheetOpen(false)}>
                Got it
              </Button>
            </div>
          </div>
        </Modal>
      </>
    );
  }

  return (
    <>
      <aside
        aria-label={title}
        className="animate-semly-enter inline-flex w-full items-center justify-between gap-2 rounded-full border border-accent/20 bg-tint-accent/90 py-1.5 pl-2.5 pr-1.5 text-ink"
      >
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-accent-text shadow-xs">
            <Lightbulb className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-[12.5px] font-semibold text-accent-text">
            {title}
          </span>
          <span className="hidden shrink-0 text-[11.5px] font-medium text-muted sm:inline">
            · Tap to learn more
          </span>
        </button>

        <button
          type="button"
          onClick={() => void dismissTip(id)}
          aria-label={`Dismiss tip: ${title}`}
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors duration-120 hover:bg-surface/80 hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </aside>

      <Modal open={sheetOpen} title={title} onClose={() => setSheetOpen(false)}>
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-accent-subtle text-accent-text">
              <Lightbulb className="h-5 w-5" />
            </span>
            <p className="text-[14px] leading-relaxed text-ink-secondary">{body}</p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSheetOpen(false);
                void dismissTip(id);
              }}
            >
              Dismiss tip
            </Button>
            <Button size="sm" onClick={() => setSheetOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
