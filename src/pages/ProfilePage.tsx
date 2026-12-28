import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  Lightbulb,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Save,
  Sun,
} from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import { ContextualTip } from '@/components/ContextualTip';
import {
  Badge,
  Button,
  Card,
  InputField,
  SectionHeader,
  SelectField,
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

  return (
    <div className="space-y-8">
      <header className="border-b border-border-subtle pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Account, academic details, theme, reminders, and local-first cloud synchronisation
        </p>
      </header>

      {/* Prominent Account Status Card (Immediately visible above the fold) */}
      <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {authUser ? (
              <Cloud className="h-4 w-4 text-accent-text" />
            ) : (
              <CloudOff className="h-4 w-4 text-clay" />
            )}
            <span className="font-display text-base font-semibold text-ink">
              {authUser ? 'Signed In' : 'Sign In / Create Account'}
            </span>
            {!supabaseConfigured ? (
              <Badge tone="neutral">Offline Only</Badge>
            ) : authUser ? (
              <Badge tone="success">Active</Badge>
            ) : (
              <Badge tone="neutral">Signed Out</Badge>
            )}
          </div>
          <p className="break-all text-sm text-ink-secondary">
            {authUser
              ? authUser.email
              : 'Sign in to back up your schedule, sync across devices, and use AI timetable extraction.'}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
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
              <LogIn className="h-3.5 w-3.5" /> Sign In / Create Account
            </Button>
          )}
        </div>
      </Card>

      {/* Student & Academic Profile */}
      <Card>
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
          <SectionHeader
            title="Student & Academic Configuration"
            subtitle="Saved locally on this device and synced when signed in"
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
          <p className="rounded-[10px] bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
            {notificationStatusNote}
          </p>
        )}

        <ContextualTip
          id="notificationModes"
          title="Choose how you want to be reminded"
          body="Pick Morning Daily Digest for one quiet summary of today's classes and meals, or Individual Reminders to get notified before each event. Notifications are silent by default."
        />

        {/* Mode Selector: Morning Digest vs Individual Reminders */}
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
                className={`rounded-[12px] border p-3.5 text-left transition-colors duration-120 ${
                  active
                    ? 'border-accent bg-accent-subtle text-ink'
                    : 'border-border-default bg-surface text-ink-secondary hover:border-border-control'
                }`}
              >
                <div className="text-sm font-semibold text-ink">{title}</div>
                <p className="mt-1 text-xs text-muted">{desc}</p>
              </button>
            );
          })}
        </div>

        {(preferences.notificationMode ?? 'MORNING_DIGEST') === 'MORNING_DIGEST' ? (
          <div className="space-y-3 rounded-[10px] border border-border-subtle bg-subtle/40 p-3.5">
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
                <div className="rounded-[8px] border border-border-subtle bg-surface p-3 text-xs">
                  <div className="font-semibold text-ink">{preview.title}</div>
                  <p className="mt-1 whitespace-pre-line text-ink-secondary">{preview.body}</p>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="space-y-3 rounded-[10px] border border-border-subtle bg-subtle/40 p-3.5">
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
          <Button size="sm" variant="ghost" onClick={() => void resetTips()}>
            <Lightbulb className="h-4 w-4" /> Show Tips Again
          </Button>
        </div>
      </Card>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
