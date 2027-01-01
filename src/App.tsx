import { useState } from 'react';
import { AppShell } from '@/layouts/AppShell';
import { SemlyProvider, useSemlyStore } from '@/hooks/useSemlyStore';
import { AcademicPage } from '@/pages/AcademicPage';
import { AttendancePage } from '@/pages/AttendancePage';
import { HomePage } from '@/pages/HomePage';
import { MessPage } from '@/pages/MessPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { ProfilePage } from '@/pages/ProfilePage';
import type { SemlyNavTab } from '@/types/semly';
import { PasswordRecovery } from '@/components/PasswordRecovery';
import { AppUpdateProvider } from '@/components/AppUpdateProvider';

function SemlyRouter() {
  const { isReady, error, profile } = useSemlyStore();
  const [activeTab, setActiveTab] = useState<SemlyNavTab>('home');

  if (!isReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas px-4 text-ink">
        <img
          src="/icons/icon-192.png"
          alt="SEMLY"
          className="shadow-semly-card h-14 w-14 rounded-[18px] object-cover"
        />
        <div className="flex items-center gap-2.5 text-sm font-medium text-muted">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-border-default border-t-accent" />
          Loading your SEMLY workspace...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
        <div
          role="alert"
          className="shadow-semly-card max-w-md rounded-[24px] border border-danger/30 bg-surface p-6"
        >
          <h1 className="font-display text-lg font-semibold text-danger">
            Local Storage Error
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">{error}</p>
          <p className="mt-3 text-xs text-muted">
            Check browser storage permissions or reload the page to retry.
          </p>
        </div>
      </div>
    );
  }

  if (!profile?.onboardingCompleted) {
    return <OnboardingPage />;
  }

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'home' && <HomePage onNavigate={setActiveTab} />}
      {activeTab === 'academic' && <AcademicPage />}
      {activeTab === 'attendance' && <AttendancePage />}
      {activeTab === 'mess' && <MessPage />}
      {activeTab === 'profile' && <ProfilePage />}
    </AppShell>
  );
}

export function App() {
  return (
    <SemlyProvider>
      <AppUpdateProvider>
        <PasswordRecovery />
        <SemlyRouter />
      </AppUpdateProvider>
    </SemlyProvider>
  );
}

export default App;
