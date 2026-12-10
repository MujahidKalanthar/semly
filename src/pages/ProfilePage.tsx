import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Sun,
} from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import {
  Badge,
  Button,
  Card,
  InputField,
  Modal,
  SectionHeader,
  ToggleSwitch,
} from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { ThemeMode } from '@/types/semly';
import { formatBytes } from '@/utils/date';

export function ProfilePage() {
  const {
    profile,
    preferences,
    isOnline,
    supabaseConfigured,
    authUser,
    isSyncing,
    lastSyncAt,
    syncError,
    syncConflicts,
    storageBackend,
    storageDiagnostics,
    notificationPermission,
    notificationStatusNote,
    syncOperations,
    updateProfile,
    updatePreferences,
    setThemeMode,
    requestNotifications,
    sendTestAlert,
    signOut,
    syncNow,
    resolveConflict,
    exportAllJson,
    resetDemoDataset,
  } = useSemlyStore();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [name, setName] = useState(profile?.name ?? '');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [institution, setInstitution] = useState(profile?.institution ?? '');
  const [department, setDepartment] = useState(profile?.department ?? '');
  const [academicYear, setAcademicYear] = useState(profile?.academicYear ?? '');
  const [semester, setSemester] = useState(profile?.currentSemester ?? '');
  const [section, setSection] = useState(profile?.section ?? '');
  const [threshold, setThreshold] = useState(profile?.defaultThresholdPercent ?? 75);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await updateProfile({
      ...profile,
      name: name.trim(),
      email: email.trim(),
      institution: institution.trim(),
      department: department.trim(),
      academicYear: academicYear.trim(),
      currentSemester: semester.trim(),
      section: section.trim(),
      defaultThresholdPercent: threshold,
      isDemoData: false,
    });
  };

  const handleExport = async () => {
    const json = await exportAllJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `semly-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingSyncCount = syncOperations.filter((op) => op.status === 'PENDING').length;

  return (
    <div className="space-y-8">
      <header className="border-b border-border-subtle pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Academic details, theme, reminders, and local-first cloud synchronisation
        </p>
      </header>

      {/* Student & Academic Profile */}
      <Card>
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
          <SectionHeader
            title="Student & Academic Configuration"
            subtitle={profile?.isDemoData ? 'Currently using demo workspace' : 'Saved locally'}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
            <InputField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <InputField
              label="Institution"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
            />
            <InputField
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <InputField
              label="Academic Year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
            />
            <InputField
              label="Semester"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
            />
            <InputField
              label="Section / Lab Group"
              value={section}
              onChange={(e) => setSection(e.target.value)}
            />
            <InputField
              label="Default Attendance Threshold (%)"
              type="number"
              min={50}
              max={100}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end border-t border-border-subtle pt-4">
            <Button type="submit" size="sm">
              <Save className="h-4 w-4" /> Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Theme Settings */}
      <Card className="space-y-4">
        <SectionHeader
          title="Appearance"
          subtitle="System follows your device appearance; Light and Dark override it."
        />
        <div
          role="group"
          aria-label="Theme mode"
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {(
            [
              ['system', 'System', Monitor],
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
            ] as Array<[ThemeMode, string, typeof Sun]>
          ).map(([mode, label, Icon]) => {
            const active = preferences.themeMode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() => void setThemeMode(mode)}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-sm font-medium transition-colors duration-120 ${
                  active
                    ? 'border-accent bg-accent-subtle text-accent-text'
                    : 'border-border-default bg-surface text-ink-secondary hover:border-border-control hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Notification Preferences */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <SectionHeader
            title="Notification Preferences"
            subtitle="Configure academic check-in and mess meal reminders"
          />
          <Badge
            tone={
              notificationPermission === 'granted'
                ? 'success'
                : notificationPermission === 'denied'
                  ? 'danger'
                  : 'neutral'
            }
          >
            <Bell className="h-3 w-3" /> {notificationPermission}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notificationPermission !== 'granted' && (
            <Button size="sm" onClick={() => void requestNotifications()}>
              <Bell className="h-3.5 w-3.5" /> Enable Notifications
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => void sendTestAlert()}>
            Send Test Notification
          </Button>
        </div>

        {notificationStatusNote && (
          <p className="rounded-[10px] bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
            {notificationStatusNote}
          </p>
        )}

        <div className="grid gap-4 pt-1 sm:grid-cols-2">
          <InputField
            label="Daily Check-in Reminder Time"
            type="time"
            value={`${preferences.dailyCheckInHour.toString().padStart(2, '0')}:${preferences.dailyCheckInMinute.toString().padStart(2, '0')}`}
            onChange={(e) => {
              const [h, m] = e.target.value.split(':').map(Number);
              void updatePreferences({
                ...preferences,
                dailyCheckInHour: Number.isFinite(h) ? h : 19,
                dailyCheckInMinute: Number.isFinite(m) ? m : 30,
              });
            }}
          />
          <InputField
            label="Meal Reminder Lead Time (minutes before)"
            type="number"
            min={5}
            max={120}
            step={5}
            value={preferences.mealLeadMinutes}
            onChange={(e) =>
              void updatePreferences({
                ...preferences,
                mealLeadMinutes: Math.max(5, Number(e.target.value) || 30),
              })
            }
          />
        </div>

        <div className="divide-y divide-border-subtle">
          <ToggleSwitch
            label="Daily Attendance Check-in Reminder"
            description="Evening prompt to confirm today's classes"
            checked={preferences.dailyCheckInEnabled}
            onChange={(v) => void updatePreferences({ ...preferences, dailyCheckInEnabled: v })}
          />
          <ToggleSwitch
            label="Incomplete Check-in Follow-up"
            description="Remind 2 hours later if classes are still pending"
            checked={preferences.incompleteCheckInReminderEnabled}
            onChange={(v) =>
              void updatePreferences({ ...preferences, incompleteCheckInReminderEnabled: v })
            }
          />
          <ToggleSwitch
            label="Breakfast Reminder"
            checked={preferences.breakfastReminderEnabled}
            onChange={(v) =>
              void updatePreferences({ ...preferences, breakfastReminderEnabled: v })
            }
          />
          <ToggleSwitch
            label="Lunch Reminder"
            checked={preferences.lunchReminderEnabled}
            onChange={(v) => void updatePreferences({ ...preferences, lunchReminderEnabled: v })}
          />
          <ToggleSwitch
            label="Snacks Reminder"
            checked={preferences.snacksReminderEnabled}
            onChange={(v) => void updatePreferences({ ...preferences, snacksReminderEnabled: v })}
          />
          <ToggleSwitch
            label="Dinner Reminder"
            checked={preferences.dinnerReminderEnabled}
            onChange={(v) => void updatePreferences({ ...preferences, dinnerReminderEnabled: v })}
          />
          <ToggleSwitch
            label="Favourite Dish Alerts"
            checked={preferences.favouriteDishAlertEnabled}
            onChange={(v) =>
              void updatePreferences({ ...preferences, favouriteDishAlertEnabled: v })
            }
          />
        </div>
      </Card>

      {/* Data, Local Storage & Sync Status */}
      <Card className="space-y-5">
        <SectionHeader
          title="Data & Synchronisation"
          subtitle="Local-first persistence active on this device"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[10px] border border-border-subtle bg-subtle/50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted">
              <HardDrive className="h-4 w-4 text-accent-text" /> Local Storage Engine
            </div>
            <div className="mt-1.5 font-medium text-ink">{storageBackend}</div>
            {storageDiagnostics && (
              <div className="mt-1 text-xs text-ink-secondary">
                Persistent storage:{' '}
                {storageDiagnostics.persisted === true
                  ? 'Granted'
                  : storageDiagnostics.persisted === false
                    ? 'Best-effort'
                    : 'Unsupported'}
                {storageDiagnostics.usageBytes !== null &&
                  ` · Using ${formatBytes(storageDiagnostics.usageBytes)}`}
              </div>
            )}
          </div>

          <div className="rounded-[10px] border border-border-subtle bg-subtle/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-medium text-muted">
                {authUser ? (
                  <Cloud className="h-4 w-4 text-accent-text" />
                ) : (
                  <CloudOff className="h-4 w-4 text-clay" />
                )}
                Account &amp; Cloud Sync
              </span>
              {!supabaseConfigured ? (
                <Badge tone="neutral">Not Configured</Badge>
              ) : authUser ? (
                <Badge tone={syncError ? 'danger' : pendingSyncCount > 0 ? 'warning' : 'success'}>
                  {isSyncing
                    ? 'Syncing...'
                    : syncError
                      ? 'Sync Error'
                      : pendingSyncCount > 0
                        ? `${pendingSyncCount} Pending`
                        : 'Synced'}
                </Badge>
              ) : (
                <Badge tone="neutral">Signed Out</Badge>
              )}
            </div>

            <div className="mt-1.5 break-all font-medium text-ink">
              {authUser
                ? authUser.email
                : supabaseConfigured
                  ? 'Sign in for multi-device sync'
                  : 'Supabase Not Configured'}
            </div>
            <div className="font-mono-data mt-1 text-xs text-muted tabular-nums-data">
              {pendingSyncCount} pending local change(s)
              {lastSyncAt ? ` · Last synced ${new Date(lastSyncAt).toLocaleTimeString()}` : ''}
              {!isOnline ? ' · Offline' : ''}
            </div>

            {syncError && (
              <div
                role="alert"
                className="mt-2 rounded-[8px] border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
              >
                {syncError}
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {authUser ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isSyncing || !isOnline}
                    onClick={() => void syncNow()}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    Sync Now
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void signOut()}>
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => setAuthModalOpen(true)}>
                  <LogIn className="h-3.5 w-3.5" /> Sign In / Register
                </Button>
              )}
            </div>
          </div>
        </div>

        {syncConflicts.length > 0 && (
          <div className="space-y-3 rounded-[10px] border border-warning/30 bg-warning-bg/40 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-warning">
              <AlertTriangle className="h-4 w-4" />
              {syncConflicts.length} Sync Conflict(s) Need Resolution
            </div>
            {syncConflicts.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-[10px] border border-border-subtle bg-surface p-3.5 sm:flex-row sm:items-center"
              >
                <div className="text-xs">
                  <div className="font-semibold text-ink">{c.label}</div>
                  <div className="mt-0.5 text-ink-secondary">
                    Local: <span className="font-medium text-ink">{c.localSummary}</span> · Cloud:{' '}
                    <span className="font-medium text-ink">{c.cloudSummary}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void resolveConflict(c, 'local')}>
                    Keep Local
                  </Button>
                  <Button size="sm" onClick={() => void resolveConflict(c, 'cloud')}>
                    Use Cloud
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <Button size="sm" variant="outline" onClick={() => void handleExport()}>
            <Download className="h-4 w-4" /> Export Local JSON
          </Button>
          <Button size="sm" variant="danger" onClick={() => setResetConfirmOpen(true)}>
            <RotateCcw className="h-4 w-4" /> Reset Demo Data
          </Button>
        </div>
      </Card>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      {/* Explicit Confirmation Modal for Destructive Demo Reset */}
      <Modal
        open={resetConfirmOpen}
        title="Reset Workspace to Demo Data?"
        onClose={() => setResetConfirmOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">
            This will replace your local subjects, timetable, attendance records, mess menu, and
            saved documents on this device with the sample demo dataset.
          </p>
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button variant="outline" onClick={() => setResetConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="dangerSolid"
              onClick={() => {
                setResetConfirmOpen(false);
                void resetDemoDataset();
              }}
            >
              Reset Demo Data
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
