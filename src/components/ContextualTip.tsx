import { Lightbulb, X } from 'lucide-react';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { ContextualTipId } from '@/utils/academicOptions';

/**
 * Lightweight, dismissible contextual guidance card.
 * Preserves existing dismissedTips persistence while presenting tips
 * as modern floating/dismissible cards instead of static inline banners.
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
  if (dismissedTips.includes(id)) return null;

  return (
    <aside
      aria-label={title}
      className="animate-semly-enter shadow-semly-card flex items-start justify-between gap-3 rounded-[20px] border border-accent/20 bg-tint-sage/75 p-3.5 text-sm text-ink"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface text-accent-text shadow-xs">
          <Lightbulb className="h-4 w-4" />
        </span>
        <div className="min-w-0 space-y-0.5 pt-0.5">
          <div className="text-[13px] font-semibold tracking-[-0.01em] text-accent-text">
            {title}
          </div>
          <p className="text-[12px] leading-relaxed text-ink-secondary">{body}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void dismissTip(id)}
        aria-label={`Dismiss tip: ${title}`}
        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors duration-120 hover:bg-surface/80 hover:text-ink"
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  );
}
