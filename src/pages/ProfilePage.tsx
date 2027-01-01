import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  HardDrive,
  Lightbulb,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Save,
  Star,
  Sun,
} from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import { useAppUpdateContext } from '@/components/AppUpdateProvider';
import { ContextualTip } from '@/components/ContextualTip';
import {
  Badge,
  Button,
  Card,
  InputField,
  SectionHeader,
  SelectField,
  SettingsGroup,
  ToggleSwitch,
} from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { buildMorningDigestContent } from '@/services/notificationService';
import type { NotificationMode, ThemeMode } from '@/types/semly';
import { getAcademicYearOptions, SEMESTER_OPTIONS } from '@/utils/academicOptions';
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
    subjects,
    timetableVersions,
    timetableEntries,
    attendanceRecords,
    messMeals,
    calendarEvents,
    updateProfile,
    updatePreferences,
    setThemeMode,
    requestNotifications,
    sendTestAlert,
    signOut,
    syncNow,
    resolveConflict,
    exportAllJson,
    resetTips,
  } = useSemlyStore();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const academicYearOptions = useMemo(() => getAcademicYearOptions(), []);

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
  const initials = (profile?.name || 'S')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const updater = useAppUpdateContext();
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);

  const handleCheckUpdates = async () => {
    if (!updater) return;
    setUpdateMessage(null);
    const result = await updater.checkNow({ force: true, openSheetIfAvailable: true });
    if (result.status === 'up_to_date') {
      setUpdateMessage(`You're on the latest version (v${result.installed.versionName}).`);
    } else if (result.status === 'offline') {
      setUpdateMessage('You are offline. Connect to the internet to check for updates.');
    } else if (result.status === 'error') {
      setUpdateMessage(result.message);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Trackizer-inspired Centered Profile Header */}
      <header className="flex flex-col items-center justify-center py-2 text-center">
        <div className="shadow-semly-card flex h-20 w-20 items-center justify-center rounded-full border-2 border-accent/25 bg-accent-subtle font-display text-2xl font-bold text-accent-text">
          {initials || 'S'}
        </div>
        <h1 className="mt-3.5 font-display text-[1.5rem] font-bold tracking-[-0.02em] text-ink">
          {profile?.name || 'Student Profile'}
        </h1>
        <p className="mt-0.5 break-all text-[13px] text-muted">
          {authUser?.email || profile?.email || 'Local-first offline workspace'}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
          {authUser ? (
            <>
              <Badge tone="success">
                <Cloud className="h-3 w-3" /> Signed In
              </Badge>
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
            <>
              {!supabaseConfigured ? (
                <Badge tone="neutral">Offline Only</Badge>
              ) : (
                <Badge tone="clay">
                  <CloudOff className="h-3 w-3" /> Not Synced
                </Badge>
              )}
              <Button size="sm" onClick={() => setAuthModalOpen(true)}>
                <LogIn className="h-3.5 w-3.5" /> Sign In / Create Account
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Appearance Group */}
      <SettingsGroup title="Appearance">
        <div className="space-y-3 p-4">
          <div className="text-[13px] text-muted">
            System follows your device appearance; Light and Dark override it.
          </div>
          <div
            role="group"
            aria-label="Theme mode"
            className="grid grid-cols-3 gap-2"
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
                  className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[16px] border px-2 py-2 text-[12px] font-semibold transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] sm:flex-row sm:gap-2 sm:text-[13px] ${
                    active
                      ? 'border-accent bg-accent text-on-accent shadow-xs'
                      : 'border-border-subtle bg-subtle/60 text-ink-secondary hover:border-border-default hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </SettingsGroup>

      {/* Student & Academic Details */}
      <SettingsGroup title="Academic Details">
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5 p-4 sm:p-5">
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
            <SelectField
              label="Academic Year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
            >
              <option value="">Select academic year</option>
              {academicYear && !academicYearOptions.includes(academicYear) && (
                <option value={academicYear}>{academicYear}</option>
              )}
              {academicYearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Current Semester"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
            >
              <option value="">Select semester</option>
              {semester && !(SEMESTER_OPTIONS as readonly string[]).includes(semester) && (
                <option value={semester}>{semester}</option>
              )}
              {SEMESTER_OPTIONS.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </SelectField>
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
      </SettingsGroup>

      {/* Notification Preferences */}
      <SettingsGroup title="Notifications & Reminders">
        <div className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <SectionHeader
              title="Reminders"
              subtitle="Academic check-in and mess meal alerts"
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

          <ContextualTip
            id="notifications"
            title="About Reminders"
            body="Enable notifications once to receive check-in, meal, and favourite-dish reminders. You can turn individual alerts on or off anytime."
          />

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
            <p className="rounded-[14px] bg-subtle px-3.5 py-2.5 text-[12px] text-ink-secondary">
              {notificationStatusNote}
            </p>
          )}

          <ContextualTip
            id="notificationModes"
            title="Choose how you want to be reminded"
            body="Pick Morning Daily Digest for one quiet summary of today's classes and meals, or Individual Reminders to get notified before each event."
          />

          <div
            role="group"
            aria-label="Notification mode"
            className="grid gap-3 sm:grid-cols-2"
          >
            {(
              [
                [
                  'MORNING_DIGEST',
                  'Morning Daily Digest',
                  'One quiet summary in the morning with today’s classes, rooms, and mess menu.',
                ],
                [
                  'INDIVIDUAL_REMINDERS',
                  'Individual Reminders',
                  'Separate reminders before each class and meal at your chosen lead time.',
                ],
              ] as Array<[NotificationMode, string, string]>
            ).map(([mode, title, desc]) => {
              const active = (preferences.notificationMode ?? 'MORNING_DIGEST') === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void updatePreferences({ ...preferences, notificationMode: mode })}
                  className={`cursor-pointer rounded-[18px] border p-4 text-left transition-colors duration-150 ${
                    active
                      ? 'border-accent bg-tint-accent text-ink'
                      : 'border-border-subtle bg-subtle/40 text-ink-secondary hover:border-border-default'
                  }`}
                >
                  <div className="font-display text-[15px] font-semibold text-ink">{title}</div>
                  <p className="mt-1 text-[12px] leading-snug text-muted">{desc}</p>
                </button>
              );
            })}
          </div>

          {(preferences.notificationMode ?? 'MORNING_DIGEST') === 'MORNING_DIGEST' ? (
            <div className="space-y-3 rounded-[16px] border border-border-subtle bg-subtle/40 p-3.5">
              <InputField
                label="Morning Digest Time"
                type="time"
                value={`${(preferences.morningDigestHour ?? 7).toString().padStart(2, '0')}:${(preferences.morningDigestMinute ?? 30).toString().padStart(2, '0')}`}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':').map(Number);
                  void updatePreferences({
                    ...preferences,
                    morningDigestHour: Number.isFinite(h) ? h : 7,
                    morningDigestMinute: Number.isFinite(m) ? m : 30,
                  });
                }}
              />
              {(() => {
                const preview = buildMorningDigestContent({
                  subjects,
                  timetableVersions,
                  timetableEntries,
                  attendanceRecords,
                  messMeals,
                  calendarEvents,
                });
                return (
                  <div className="rounded-[14px] border border-border-subtle bg-surface p-3 text-[12px]">
                    <div className="font-semibold text-ink">{preview.title}</div>
                    <p className="mt-1 whitespace-pre-line text-ink-secondary">{preview.body}</p>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-3 rounded-[16px] border border-border-subtle bg-subtle/40 p-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField
                  label="Class Reminder Lead Time"
                  value={preferences.classLeadMinutes ?? 10}
                  onChange={(e) =>
                    void updatePreferences({
                      ...preferences,
                      classLeadMinutes: Number(e.target.value),
                    })
                  }
                >
                  <option value={5}>5 minutes before</option>
                  <option value={10}>10 minutes before</option>
                  <option value={15}>15 minutes before</option>
                  <option value={30}>30 minutes before</option>
                </SelectField>
                <SelectField
                  label="Meal Reminder Lead Time"
                  value={preferences.mealLeadMinutes}
                  onChange={(e) =>
                    void updatePreferences({
                      ...preferences,
                      mealLeadMinutes: Number(e.target.value),
                    })
                  }
                >
                  <option value={5}>5 minutes before</option>
                  <option value={10}>10 minutes before</option>
                  <option value={15}>15 minutes before</option>
                  <option value={30}>30 minutes before</option>
                </SelectField>
              </div>
              <div className="divide-y divide-border-subtle">
                <ToggleSwitch
                  label="Upcoming Class Reminders"
                  description="Notify before each non-cancelled class"
                  checked={preferences.upcomingClassReminderEnabled}
                  onChange={(v) =>
                    void updatePreferences({ ...preferences, upcomingClassReminderEnabled: v })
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
              </div>
            </div>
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
          </div>

          <div className="divide-y divide-border-subtle">
            <ToggleSwitch
              label="Silent Notifications (Quiet Mode)"
              description="Deliver SEMLY reminders quietly without sound by default"
              checked={preferences.notificationsSilent ?? true}
              onChange={(v) => void updatePreferences({ ...preferences, notificationsSilent: v })}
            />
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
              label="Favourite Dish Alerts"
              checked={preferences.favouriteDishAlertEnabled}
              onChange={(v) =>
                void updatePreferences({ ...preferences, favouriteDishAlertEnabled: v })
              }
            />
          </div>
        </div>
      </SettingsGroup>

      {/* Data, Local Storage & Sync Status */}
      <SettingsGroup title="Data & Synchronisation">
        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="rounded-[18px] border border-border-subtle bg-subtle/50 p-4">
              <div className="flex items-center gap-2 text-[12px] font-medium text-muted">
                <HardDrive className="h-4 w-4 text-accent-text" /> Local Storage Engine
              </div>
              <div className="mt-1.5 font-display text-[15px] font-semibold text-ink">
                {storageBackend}
              </div>
              {storageDiagnostics && (
                <div className="mt-1 text-[12px] text-ink-secondary">
                  Persistent:{' '}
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

            <div className="rounded-[18px] border border-border-subtle bg-subtle/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[12px] font-medium text-muted">
                  {authUser ? (
                    <Cloud className="h-4 w-4 text-accent-text" />
                  ) : (
                    <CloudOff className="h-4 w-4 text-clay" />
                  )}
                  Cloud Sync
                </span>
                {!supabaseConfigured ? (
                  <Badge tone="neutral">Offline</Badge>
                ) : authUser ? (
                  <Badge tone={syncError ? 'danger' : pendingSyncCount > 0 ? 'warning' : 'success'}>
                    {isSyncing
                      ? 'Syncing...'
                      : syncError
                        ? 'Error'
                        : pendingSyncCount > 0
                          ? `${pendingSyncCount} Pending`
                          : 'Synced'}
                  </Badge>
                ) : (
                  <Badge tone="neutral">Signed Out</Badge>
                )}
              </div>
              <div className="mt-1.5 break-all font-display text-[14px] font-semibold text-ink">
                {authUser
                  ? authUser.email
                  : supabaseConfigured
                    ? 'Sign in for multi-device sync'
                    : 'Supabase Not Configured'}
              </div>
              <div className="font-mono-data mt-1 text-[11px] text-muted tabular-nums-data">
                {pendingSyncCount} pending change(s)
                {lastSyncAt ? ` · Last synced ${new Date(lastSyncAt).toLocaleTimeString()}` : ''}
                {!isOnline ? ' · Offline' : ''}
              </div>
              {syncError && (
                <div
                  role="alert"
                  className="mt-2 rounded-[12px] border border-danger/25 bg-danger-bg px-3 py-2 text-[12px] text-danger"
                >
                  {syncError}
                </div>
              )}
            </div>
          </div>

          {syncConflicts.length > 0 && (
            <div className="space-y-3 rounded-[18px] border border-warning/30 bg-tint-amber/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-warning">
                <AlertTriangle className="h-4 w-4" />
                {syncConflicts.length} Sync Conflict(s) Need Resolution
              </div>
              {syncConflicts.map((c) => (
                <Card
                  key={c.id}
                  className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="text-[12px]">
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
                </Card>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <Button size="sm" variant="outline" onClick={() => void handleExport()}>
              <Download className="h-4 w-4" /> Export Local JSON
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void resetTips()}>
              <Lightbulb className="h-4 w-4" /> Show Tips Again
            </Button>
          </div>
        </div>
      </SettingsGroup>

      {/* Open Source / GitHub Star Row */}
      <SettingsGroup title="About SEMLY">
        {updater?.isSupported && (
          <div className="border-b border-border-subtle">
            <button
              type="button"
              disabled={updater.isChecking}
              onClick={() => void handleCheckUpdates()}
              className="flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-subtle/60 disabled:opacity-60"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-accent-subtle text-accent-text">
                  <RefreshCw className={`h-5 w-5 ${updater.isChecking ? 'animate-spin' : ''}`} />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[14.5px] font-semibold text-ink">
                    Check for Updates
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted">
                    {updater.installedInfo
                      ? `Installed: v${updater.installedInfo.versionName} (${updater.installedInfo.versionCode})`
                      : 'Check for the latest Android APK release'}
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-[12px] font-semibold text-accent-text">
                {updater.isChecking ? 'Checking...' : 'Check'}
              </span>
            </button>
            {updateMessage && (
              <div className="px-4 pb-3 text-[12px] text-ink-secondary">{updateMessage}</div>
            )}
          </div>
        )}
        <a
          href="https://github.com/MujahidKalanthar/semly"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-subtle/60"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-subtle text-ink">
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-display text-[14.5px] font-semibold text-ink">
                <span>Star SEMLY on GitHub</span>
                <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              </div>
              <div className="mt-0.5 text-[12px] text-muted">
                Enjoying SEMLY? Give us a star on GitHub!
              </div>
            </div>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-muted" />
        </a>
      </SettingsGroup>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
