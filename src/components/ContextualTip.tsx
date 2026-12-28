import { Lightbulb, X } from 'lucide-react';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { ContextualTipId } from '@/utils/academicOptions';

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
      className="flex items-start justify-between gap-3 rounded-[12px] border border-accent/25 bg-accent-subtle/60 px-4 py-3 text-sm text-ink"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" />
        <div className="min-w-0 space-y-0.5">
          <div className="text-[13px] font-semibold text-accent-text">{title}</div>
          <p className="text-xs leading-relaxed text-ink-secondary">{body}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void dismissTip(id)}
        aria-label={`Dismiss tip: ${title}`}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-ink-secondary transition-colors duration-120 hover:bg-surface/70 hover:text-ink"
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  );
}
