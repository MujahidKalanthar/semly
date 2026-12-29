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
    <div className="min-h-dvh bg-canvas text-ink lg:flex">
      {/* Desktop Left Navigation Rail (>= 1024px) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border-subtle lg:bg-surface/90 lg:p-4">
        <div className="flex items-center gap-3 px-2 py-2.5">
          <img
            src="/icons/icon-192.png"
            alt="SEMLY"
            className="h-10 w-10 rounded-[14px] object-cover shadow-xs"
          />
          <div className="min-w-0">
            <div className="font-display text-[1.1rem] font-bold tracking-[-0.02em] text-ink">
              SEMLY
            </div>
            <div className="text-[12px] text-muted">Academic Planner</div>
          </div>
        </div>

        <nav className="mt-7 flex-1 space-y-1.5" aria-label="Primary navigation">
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
                  'flex min-h-[46px] w-full cursor-pointer items-center gap-3 rounded-full px-4 text-[14px] font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]',
                  selected
                    ? 'bg-accent text-on-accent shadow-xs'
                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-border-subtle pt-4 text-xs">
          {!isOnline && (
            <Badge tone="warning" className="w-full justify-center py-1.5">
              <WifiOff className="h-3.5 w-3.5" /> Offline Mode
            </Badge>
          )}
          {profile?.isDemoData && (
            <Badge tone="clay" className="w-full justify-center py-1.5">
              Demo Workspace
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-full px-3.5 text-[13px] font-medium text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink"
          >
            <LifeBuoy className="h-4 w-4 shrink-0" />
            <span>Support / Report Issue</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area — safe-area aware top & bottom dock clearance */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-12">
        {/* Android-first Mobile & Tablet Top App Bar (< 1024px) */}
        <header className="sticky top-0 z-30 border-b border-border-subtle/80 bg-surface/92 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
          <div className="flex min-h-[58px] items-center justify-between px-4 py-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/icons/icon-192.png"
                alt="SEMLY"
                className="h-8 w-8 rounded-[10px] object-cover shadow-xs"
              />
              <span className="font-display text-[1.08rem] font-bold tracking-[-0.02em] text-ink">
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
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-subtle/80 text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink active:scale-[0.95]"
              >
                <LifeBuoy className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </header>

        <main
          key={activeTab}
          className="animate-semly-enter mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pt-5 pb-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8"
        >
          {children}
        </main>
      </div>

      {/* Android Floating Pill Dock Bottom Navigation (< 1024px) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <nav
          aria-label="Mobile navigation"
          className="shadow-semly-dock pointer-events-auto mx-auto grid max-w-md grid-cols-5 gap-1 rounded-[28px] border border-border-subtle/90 bg-raised/96 p-1.5 backdrop-blur-lg"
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
                  'relative flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 text-[10.5px] font-semibold tracking-[-0.005em] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.94]',
                  selected
                    ? 'bg-accent text-on-accent shadow-xs'
                    : 'text-ink-secondary hover:bg-subtle/70 hover:text-ink'
                )}
              >
                <Icon className="h-[19px] w-[19px]" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Accessible Live Region Floating Snackbar / Toast */}
      <div
        aria-live="polite"
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-6"
      >
        {toastMessage && (
          <div className="animate-semly-toast shadow-semly-dialog pointer-events-auto flex max-w-md items-center gap-3 rounded-full border border-border-default bg-raised px-4 py-2.5 text-[13px] font-medium text-ink">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-bg text-success">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1">{toastMessage}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
      <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} />
    </div>
  );
}
