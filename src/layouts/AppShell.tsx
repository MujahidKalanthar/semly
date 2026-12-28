import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Home,
  LifeBuoy,
  User,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import { SupportModal } from '@/components/SupportModal';
import { Badge } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { SemlyNavTab } from '@/types/semly';
import { cn } from '@/utils/cn';

const NAV_ITEMS: Array<{
  id: SemlyNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'academic', label: 'Academic', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance', icon: CheckSquare },
  { id: 'mess', label: 'Mess', icon: Utensils },
  { id: 'profile', label: 'Profile', icon: User },
];

export function AppShell({
  activeTab,
  onSelectTab,
  children,
}: {
  activeTab: SemlyNavTab;
  onSelectTab: (tab: SemlyNavTab) => void;
  children: React.ReactNode;
}) {
  const { isOnline, profile, toastMessage, dismissToast } = useSemlyStore();
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(dismissToast, 4500);
    return () => clearTimeout(t);
  }, [toastMessage, dismissToast]);

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      {/* Desktop Left Navigation Rail (>= 1024px / 64rem) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border-subtle lg:bg-subtle lg:p-4">
        <div className="flex items-center gap-3 px-2 py-2.5">
          <img
            src="/icons/icon-192.png"
            alt="SEMLY"
            className="h-8 w-8 rounded-[8px] object-cover"
          />
          <div className="min-w-0">
            <div className="font-display text-base font-semibold tracking-tight text-ink">
              SEMLY
            </div>
            <div className="text-xs text-muted">Academic Planner</div>
          </div>
        </div>

        <nav className="mt-6 flex-1 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={selected ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={cn(
                  'flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors duration-120 ease-out',
                  selected
                    ? 'bg-accent-subtle text-accent-text'
                    : 'text-ink-secondary hover:bg-surface/60 hover:text-ink'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border-subtle pt-4 text-xs">
          {!isOnline && (
            <Badge tone="warning" className="w-full justify-center py-1">
              <WifiOff className="h-3.5 w-3.5" /> Offline Mode
            </Badge>
          )}
          {profile?.isDemoData && (
            <Badge tone="clay" className="w-full justify-center py-1">
              Demo Workspace
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-[10px] px-3 text-xs font-medium text-ink-secondary transition-colors duration-120 hover:bg-surface/60 hover:text-ink"
          >
            <LifeBuoy className="h-4 w-4 shrink-0" />
            <span>Support / Report Issue</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area (min-w-0 prevents flex overflow/clipping) */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-10">
        {/* Mobile & Tablet Top Bar (< 1024px) */}
        <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between border-b border-border-subtle bg-surface px-4 py-2.5 lg:hidden">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="SEMLY"
              className="h-7 w-7 rounded-[6px] object-cover"
            />
            <span className="font-display text-base font-semibold tracking-tight text-ink">
              SEMLY
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!isOnline && (
              <Badge tone="warning">
                <WifiOff className="h-3 w-3" /> Offline
              </Badge>
            )}
            {profile?.isDemoData && <Badge tone="clay">Demo</Badge>}
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              aria-label="Support and report an issue"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-ink-secondary hover:bg-subtle hover:text-ink"
            >
              <LifeBuoy className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile & Tablet Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid min-h-[64px] grid-cols-5 gap-1 border-t border-border-subtle bg-surface px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const selected = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={cn(
                'flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-[10px] py-2 text-[11px] font-medium transition-colors duration-120 ease-out',
                selected ? 'text-accent-text bg-accent-subtle/60' : 'text-ink-secondary'
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Accessible Live Region Toast */}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
        {toastMessage && (
          <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-[12px] border border-border-default bg-raised px-4 py-3 text-sm font-medium text-ink shadow-md">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            <span className="min-w-0 flex-1">{toastMessage}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="rounded-[6px] p-1 text-muted hover:bg-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} />
    </div>
  );
}
