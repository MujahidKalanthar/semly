import { Fragment, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  Heart,
  MapPin,
  Plus,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { ContextualTip } from '@/components/ContextualTip';
import {
  Badge,
  Button,
  CircularProgressRing,
  EmptyState,
  ProgressBar,
  SectionHeader,
  SUBJECT_ACCENT_HEX,
} from '@/components/ui/Primitives';
import {
  buildDailyScheduleAndCheckIn,
  calculateSubjectAttendance,
} from '@/domain/attendanceEngine';
import { findUpcomingFavouriteMatches } from '@/domain/messMatcher';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { SemlyNavTab } from '@/types/semly';
import {
  currentMinutesOfDay,
  formatDateKey,
  formatMinutes,
  getGreeting,
  todayDateKey,
  todayDayOfWeek,
} from '@/utils/date';

function formatDuration(mins: number): string {
  const safe = Math.max(0, Math.round(mins));
  if (safe < 60) return `${safe} min`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function HomePage({ onNavigate }: { onNavigate: (tab: SemlyNavTab) => void }) {
  const {
    profile,
    subjects,
    timetableVersions,
    activeVersion,
    timetableEntries,
    attendanceRecords,
    calendarEvents,
    messMeals,
    foodPreferences,
  } = useSemlyStore();

  // Lightweight 60s tick so "What's happening now?" stays accurate without heavy polling
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  void nowTick;
  const todayKey = todayDateKey();
  const todayDow = todayDayOfWeek();
  const nowMinutes = currentMinutesOfDay();
  const defaultThreshold = profile?.defaultThresholdPercent ?? 75;

  const todaySchedule = buildDailyScheduleAndCheckIn({
    dateKey: todayKey,
    versions: timetableVersions,
    entries: timetableEntries,
    subjects,
    records: attendanceRecords,
    events: calendarEvents,
  });

  const activeTodayClasses = todaySchedule.items
    .filter((i) => !i.isCancelledByException)
    .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);

  const currentClass =
    activeTodayClasses.find(
      (c) => nowMinutes >= c.startTimeMinutes && nowMinutes < c.endTimeMinutes
    ) ?? null;

  const nextClass = currentClass
    ? activeTodayClasses.find((c) => c.startTimeMinutes >= currentClass.endTimeMinutes) ?? null
    : activeTodayClasses.find((c) => c.startTimeMinutes > nowMinutes) ?? null;

  const checkedInCount = activeTodayClasses.filter(
    (i) => i.existingRecord && i.existingRecord.status !== 'PENDING'
  ).length;
  const checkInPercent =
    activeTodayClasses.length > 0
      ? Math.round((checkedInCount / activeTodayClasses.length) * 100)
      : 100;

  // Determine live state for "What's happening now?"
  type NowState = 'HOLIDAY' | 'ONGOING' | 'FREE_NEXT' | 'DONE_TODAY' | 'NO_CLASSES';
  const nowState: NowState = todaySchedule.blockingException
    ? 'HOLIDAY'
    : currentClass
      ? 'ONGOING'
      : nextClass
        ? 'FREE_NEXT'
        : activeTodayClasses.length > 0
          ? 'DONE_TODAY'
          : 'NO_CLASSES';

  const ongoingProgressPct = currentClass
    ? Math.max(
        0,
        Math.min(
          100,
          ((nowMinutes - currentClass.startTimeMinutes) /
            Math.max(1, currentClass.endTimeMinutes - currentClass.startTimeMinutes)) *
            100
        )
      )
    : 0;

  const subjectSummaries = subjects.map((sub) =>
    calculateSubjectAttendance(sub, attendanceRecords, defaultThreshold, timetableEntries)
  );
  const attentionSubjects = subjectSummaries.filter(
    (s) => !s.isExempt && (s.health === 'CRITICAL' || s.health === 'AT_RISK')
  );
  const trackedSummaries = subjectSummaries.filter((s) => !s.isExempt && s.percentage !== null);
  const overallAvg =
    trackedSummaries.length > 0
      ? trackedSummaries.reduce((sum, s) => sum + (s.percentage ?? 0), 0) / trackedSummaries.length
      : null;

  const upcomingExceptions = calendarEvents
    .filter((e) => e.endDateKey >= todayKey)
    .slice(0, 4);

  const todayMeals = messMeals
    .filter((m) => m.dayOfWeek === todayDow)
    .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);
  const nextMeal = todayMeals.find((m) => m.endTimeMinutes > nowMinutes) ?? todayMeals[0] ?? null;

  const upcomingFavs = findUpcomingFavouriteMatches(messMeals, foodPreferences, 1, todayKey);
  const firstName = profile?.name?.split(' ')[0] || 'Student';
  const initials = (profile?.name || 'S')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Greeting Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Open profile"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-subtle font-display text-base font-bold text-accent-text shadow-xs transition-transform active:scale-[0.95]"
          >
            {initials || 'S'}
          </button>
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-muted">
              {getGreeting()} · {formatDateKey(todayKey)}
            </p>
            <h1 className="truncate font-display text-[1.4rem] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[1.7rem]">
              {firstName}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('academic')}
          className="hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3.5 py-2 text-[12px] font-semibold text-ink-secondary shadow-xs transition-colors hover:bg-subtle hover:text-ink sm:inline-flex"
        >
          <Calendar className="h-3.5 w-3.5 text-accent-text" />
          {[profile?.currentSemester, profile?.section].filter(Boolean).join(' · ') || 'Timetable'}
        </button>
      </header>

      {/* Prominent "What's happening now?" Hero Section */}
      <section
        aria-label="What's happening now"
        className="animate-semly-enter shadow-semly-hero relative overflow-hidden rounded-[28px] bg-accent p-5 text-on-accent sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-14 left-12 h-32 w-32 rounded-full bg-black/8"
        />

        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-on-accent/15 px-3 py-1 text-[11px] font-semibold tracking-wide">
              <span
                className={`h-2 w-2 rounded-full ${
                  nowState === 'ONGOING'
                    ? 'animate-pulse bg-white'
                    : 'bg-on-accent/80'
                }`}
                aria-hidden="true"
              />
              What&apos;s happening now?
            </span>

            {nowState === 'ONGOING' && currentClass && (
              <span className="font-mono-data rounded-full bg-on-accent/20 px-2.5 py-0.5 text-[11px] font-bold">
                NOW · {formatDuration(currentClass.endTimeMinutes - nowMinutes)} left
              </span>
            )}
            {nowState === 'FREE_NEXT' && nextClass && (
              <span className="font-mono-data rounded-full bg-on-accent/20 px-2.5 py-0.5 text-[11px] font-bold">
                Next in {formatDuration(nextClass.startTimeMinutes - nowMinutes)}
              </span>
            )}
            {nowState === 'DONE_TODAY' && (
              <span className="font-mono-data rounded-full bg-on-accent/20 px-2.5 py-0.5 text-[11px] font-bold">
                {checkedInCount}/{activeTodayClasses.length} logged
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1.5">
              {nowState === 'HOLIDAY' && todaySchedule.blockingException && (
                <>
                  <div className="text-[12px] font-semibold uppercase tracking-[0.04em] opacity-85">
                    {todaySchedule.blockingException.type.replaceAll('_', ' ')}
                  </div>
                  <h2 className="font-display text-[1.3rem] font-bold leading-snug tracking-[-0.02em] sm:text-[1.5rem]">
                    {todaySchedule.blockingException.title}
                  </h2>
                  <p className="text-[13px] opacity-90">
                    {todaySchedule.blockingException.note ||
                      'Regular classes are suspended today.'}
                  </p>
                </>
              )}

              {nowState === 'ONGOING' && currentClass && (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold opacity-90">
                    <span>Currently in class</span>
                    <span>·</span>
                    <span className="font-mono-data">{currentClass.subject.code}</span>
                    <span>·</span>
                    <span>{currentClass.sessionTypeLabel}</span>
                  </div>
                  <h2 className="font-display text-[1.3rem] font-bold leading-snug tracking-[-0.02em] sm:text-[1.5rem]">
                    {currentClass.subject.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] opacity-90">
                    <span className="font-mono-data inline-flex items-center gap-1 tabular-nums-data">
                      <Clock className="h-3.5 w-3.5" />
                      {formatMinutes(currentClass.startTimeMinutes)} –{' '}
                      {formatMinutes(currentClass.endTimeMinutes)}
                    </span>
                    {currentClass.room && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {currentClass.room}
                      </span>
                    )}
                  </div>
                  <div className="pt-1.5">
                    <ProgressBar
                      percent={ongoingProgressPct}
                      color="var(--color-text-on-accent)"
                      trackColor="rgba(255,255,255,0.25)"
                      height={5}
                    />
                  </div>
                  {nextClass && (
                    <p className="pt-0.5 text-[12px] opacity-85">
                      Up next: <strong className="font-semibold">{nextClass.subject.name}</strong> at{' '}
                      {formatMinutes(nextClass.startTimeMinutes)}
                      {nextClass.room ? ` · ${nextClass.room}` : ''}
                    </p>
                  )}
                </>
              )}

              {nowState === 'FREE_NEXT' && nextClass && (
                <>
                  <div className="text-[12px] font-semibold opacity-90">
                    You&apos;re free right now
                  </div>
                  <h2 className="font-display text-[1.28rem] font-bold leading-snug tracking-[-0.02em] sm:text-[1.45rem]">
                    Next: {nextClass.subject.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] opacity-90">
                    <span className="font-mono-data inline-flex items-center gap-1 tabular-nums-data">
                      <Clock className="h-3.5 w-3.5" />
                      Starts at {formatMinutes(nextClass.startTimeMinutes)}
                    </span>
                    {nextClass.room && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {nextClass.room}
                      </span>
                    )}
                    <span>· {nextClass.sessionTypeLabel}</span>
                  </div>
                </>
              )}

              {nowState === 'DONE_TODAY' && (
                <>
                  <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold opacity-90">
                    <Sparkles className="h-3.5 w-3.5" /> All wrapped up
                  </div>
                  <h2 className="font-display text-[1.3rem] font-bold leading-snug tracking-[-0.02em] sm:text-[1.5rem]">
                    You&apos;re done for today!
                  </h2>
                  <p className="text-[13px] opacity-90">
                    No more academic classes scheduled. Take a moment to finish your attendance
                    check-in.
                  </p>
                </>
              )}

              {nowState === 'NO_CLASSES' && (
                <>
                  <div className="text-[12px] font-semibold opacity-90">Open day</div>
                  <h2 className="font-display text-[1.3rem] font-bold leading-snug tracking-[-0.02em] sm:text-[1.5rem]">
                    No classes scheduled today
                  </h2>
                  <p className="text-[13px] opacity-90">
                    Check your timetable for upcoming days or view today&apos;s mess menu.
                  </p>
                </>
              )}
            </div>

            <div className="hidden shrink-0 sm:block">
              <CircularProgressRing
                percent={activeTodayClasses.length > 0 ? checkInPercent : overallAvg ?? 0}
                size={80}
                strokeWidth={7}
                color="var(--color-text-on-accent)"
                trackColor="rgba(255,255,255,0.22)"
                label={
                  activeTodayClasses.length > 0
                    ? `${checkInPercent}%`
                    : overallAvg !== null
                      ? `${Math.round(overallAvg)}%`
                      : '—'
                }
                labelClassName="text-[14px] font-bold text-on-accent"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-on-accent px-4 py-2 text-[13px] font-bold text-accent shadow-xs transition-transform duration-150 active:scale-[0.96]"
            >
              Daily Check-in
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('academic')}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-full bg-on-accent/15 px-3.5 py-2 text-[13px] font-semibold text-on-accent transition-colors hover:bg-on-accent/25"
            >
              Full Timetable
            </button>
          </div>
        </div>
      </section>

      <ContextualTip
        id="dashboard"
        title="Your daily student hub"
        body="What's happening now updates automatically with your active timetable and calendar exceptions. Use Daily Check-in each evening to keep your attendance accurate."
      />

      {/* Quick Glance Tinted Cards Strip */}
      <section className="animate-semly-enter-delay-1 space-y-3">
        <SectionHeader title="At a Glance" />
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {/* Overall Attendance Card */}
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="shadow-semly-card flex w-[76vw] max-w-[280px] shrink-0 cursor-pointer flex-col justify-between gap-4 rounded-[22px] border border-border-subtle/80 bg-tint-accent p-4 text-left transition-transform duration-150 active:scale-[0.98] sm:w-auto sm:max-w-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-accent-text">
                  Attendance
                </div>
                <div className="mt-1 font-display text-[1.05rem] font-bold leading-snug text-ink">
                  {overallAvg !== null ? `${overallAvg.toFixed(1)}% Average` : 'No logs yet'}
                </div>
                <div className="mt-0.5 text-[12px] text-ink-secondary">
                  {attentionSubjects.length > 0
                    ? `${attentionSubjects.length} subject${attentionSubjects.length === 1 ? '' : 's'} below target`
                    : `Target ${defaultThreshold}% compliant`}
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface text-accent-text shadow-xs">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <ProgressBar
              percent={overallAvg ?? 0}
              color={
                attentionSubjects.some((s) => s.health === 'CRITICAL')
                  ? 'var(--color-danger-text)'
                  : attentionSubjects.length > 0
                    ? 'var(--color-warning-text)'
                    : 'var(--color-accent-solid)'
              }
              trackColor="var(--color-surface)"
              height={6}
            />
          </button>

          {/* Next Meal Card */}
          <button
            type="button"
            onClick={() => onNavigate('mess')}
            className="shadow-semly-card flex w-[76vw] max-w-[280px] shrink-0 cursor-pointer flex-col justify-between gap-4 rounded-[22px] border border-border-subtle/80 bg-tint-clay p-4 text-left transition-transform duration-150 active:scale-[0.98] sm:w-auto sm:max-w-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-clay">
                  {nextMeal ? `Next Meal · ${formatMinutes(nextMeal.startTimeMinutes)}` : 'Hostel Mess'}
                </div>
                <div className="mt-1 font-display text-[1.05rem] font-bold capitalize leading-snug text-ink">
                  {nextMeal ? nextMeal.category.toLowerCase() : 'No menu loaded'}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[12px] text-ink-secondary">
                  {nextMeal
                    ? nextMeal.items.map((i) => i.name).join(', ') || 'No dishes listed'
                    : 'Tap to upload or view weekly meals'}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface text-clay shadow-xs">
                <Utensils className="h-4 w-4" />
              </span>
            </div>
            {upcomingFavs.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {upcomingFavs.slice(0, 2).map((fav) => (
                  <Badge key={`${fav.dateKey}-${fav.category}-${fav.dishName}`} tone="accent">
                    <Heart className="h-3 w-3 fill-current" />
                    {fav.dishName}
                  </Badge>
                ))}
              </div>
            ) : (
              <ProgressBar
                percent={todayMeals.length > 0 ? 100 : 0}
                color="var(--color-accent-secondary-text)"
                trackColor="var(--color-surface)"
                height={6}
              />
            )}
          </button>

          {/* Timetable / Version Card */}
          <button
            type="button"
            onClick={() => onNavigate('academic')}
            className="shadow-semly-card hidden w-[76vw] max-w-[280px] shrink-0 cursor-pointer flex-col justify-between gap-4 rounded-[22px] border border-border-subtle/80 bg-tint-sky p-4 text-left transition-transform duration-150 active:scale-[0.98] sm:w-auto sm:max-w-none lg:flex"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-info">
                  Timetable
                </div>
                <div className="mt-1 truncate font-display text-[1.05rem] font-bold leading-snug text-ink">
                  {activeVersion ? activeVersion.label : 'No active timetable'}
                </div>
                <div className="mt-0.5 text-[12px] text-ink-secondary">
                  {subjects.length} subjects · {activeTodayClasses.length} classes today
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface text-info shadow-xs">
                <Calendar className="h-4 w-4" />
              </span>
            </div>
            <ProgressBar
              percent={activeTodayClasses.length > 0 ? checkInPercent : 0}
              color="var(--color-info-text)"
              trackColor="var(--color-surface)"
              height={6}
            />
          </button>
        </div>
      </section>

      {/* Attention Subjects with Circular Progress Rings */}
      {attentionSubjects.length > 0 && (
        <section className="animate-semly-enter-delay-1 space-y-3">
          <SectionHeader
            title="Needs Attention"
            count={attentionSubjects.length}
            action={
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-accent-text hover:bg-accent-subtle"
              >
                See all <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="space-y-2.5">
            {attentionSubjects.slice(0, 3).map((s) => {
              const isCritical = s.health === 'CRITICAL';
              const ringColor = isCritical
                ? 'var(--color-danger-text)'
                : 'var(--color-warning-text)';
              return (
                <button
                  key={s.subject.id}
                  type="button"
                  onClick={() => onNavigate('attendance')}
                  className="shadow-semly-card flex w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] border border-border-subtle/80 bg-surface p-3.5 text-left transition-[transform,box-shadow] duration-150 hover:shadow-md active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${
                        isCritical ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-warning'
                      }`}
                    >
                      <AlertTriangle className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-[15px] font-semibold text-ink">
                        {s.subject.name}
                      </div>
                      <div className="mt-0.5 text-[12px] text-muted">
                        <span className="font-mono-data">{s.subject.code}</span> ·{' '}
                        {isCritical
                          ? `Need ${s.classesNeededForThreshold} more to reach ${defaultThreshold}%`
                          : `Can safely miss ${s.classesCanMissSafely}`}
                      </div>
                    </div>
                  </div>
                  <CircularProgressRing
                    percent={s.percentage ?? 0}
                    size={50}
                    strokeWidth={4.5}
                    color={ringColor}
                    trackColor="var(--color-subtle)"
                    label={`${Math.round(s.percentage ?? 0)}%`}
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Today's Schedule (Reference-inspired left time column + NOW badge + Break divider) */}
      <section className="animate-semly-enter-delay-2 space-y-3">
        <SectionHeader
          title="Today's Schedule"
          count={todaySchedule.blockingException ? 0 : todaySchedule.items.length}
          subtitle={
            activeVersion ? `${activeVersion.label} (v${activeVersion.versionNumber})` : undefined
          }
          action={
            <Button size="sm" variant="secondary" onClick={() => onNavigate('academic')}>
              <Plus className="h-4 w-4" /> Edit
            </Button>
          }
        />

        {todaySchedule.blockingException ? (
          <div className="shadow-semly-card rounded-[22px] border border-border-subtle/80 bg-tint-clay p-4">
            <Badge tone="clay">{todaySchedule.blockingException.type.replaceAll('_', ' ')}</Badge>
            <p className="mt-2 font-display text-[16px] font-semibold text-ink">
              {todaySchedule.blockingException.title}
            </p>
            <p className="mt-1 text-[13px] text-ink-secondary">
              {todaySchedule.blockingException.note ||
                'Scheduled academic exception blocks regular classes today.'}
            </p>
          </div>
        ) : todaySchedule.items.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-6 w-6" />}
            title="No classes today"
            description="No classes are scheduled for today in your active timetable."
          />
        ) : (
          <div className="space-y-2.5">
            {todaySchedule.items.map((item, idx) => {
              const prevItem = idx > 0 ? todaySchedule.items[idx - 1] : null;
              const gapMinutes =
                prevItem && !prevItem.isCancelledByException && !item.isCancelledByException
                  ? item.startTimeMinutes - prevItem.endTimeMinutes
                  : 0;
              const isNow =
                !item.isCancelledByException &&
                nowMinutes >= item.startTimeMinutes &&
                nowMinutes < item.endTimeMinutes;
              const accent =
                SUBJECT_ACCENT_HEX[item.subject.colorIndex % SUBJECT_ACCENT_HEX.length];
              const rec = item.existingRecord;
              const statusTone = item.isCancelledByException
                ? 'neutral'
                : rec?.credited
                  ? 'success'
                  : rec?.status === 'ATTENDANCE_NOT_TAKEN'
                    ? 'info'
                    : rec?.status === 'MISSED'
                      ? 'danger'
                      : rec?.status === 'UNCERTAIN'
                        ? 'warning'
                        : 'neutral';

              return (
                <Fragment key={item.sessionId}>
                  {gapMinutes >= 30 && (
                    <div className="flex items-center gap-3 px-2 py-1">
                      <span className="font-mono-data w-[68px] shrink-0 text-right text-[10.5px] font-medium text-muted">
                        Break
                      </span>
                      <div className="h-px flex-1 bg-border-subtle" />
                      <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 text-[10.5px] font-semibold text-muted">
                        <Coffee className="h-3 w-3" />
                        {formatDuration(gapMinutes)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-stretch gap-3">
                    {/* Left Time Column */}
                    <div className="font-mono-data flex w-[68px] shrink-0 flex-col items-end justify-center pr-0.5 text-right text-[11px] tabular-nums-data">
                      <span className={isNow ? 'font-bold text-accent-text' : 'font-semibold text-ink-secondary'}>
                        {formatMinutes(item.startTimeMinutes)}
                      </span>
                      <span className="text-[10.5px] text-muted">
                        {formatMinutes(item.endTimeMinutes)}
                      </span>
                    </div>

                    {/* Class Card */}
                    <div
                      className={`shadow-semly-card flex min-w-0 flex-1 items-center justify-between gap-2.5 rounded-[20px] border p-3.5 transition-colors ${
                        isNow
                          ? 'border-accent/50 bg-tint-accent'
                          : 'border-border-subtle/80 bg-surface'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div
                          className="h-10 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: accent }}
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted">
                            <span className="font-mono-data">{item.subject.code}</span>
                            <span>·</span>
                            <span>{item.sessionTypeLabel}</span>
                          </div>
                          <div className="truncate font-display text-[15px] font-semibold text-ink">
                            {item.subject.name}
                          </div>
                          {item.room && (
                            <div className="inline-flex items-center gap-1 text-[11.5px] text-ink-secondary">
                              <MapPin className="h-3 w-3 text-muted" />
                              {item.room}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        {isNow && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-on-accent">
                            NOW
                          </span>
                        )}
                        <Badge tone={statusTone}>
                          {item.isCancelledByException
                            ? 'Cancelled'
                            : rec
                              ? rec.status.replaceAll('_', ' ')
                              : 'Pending'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </Fragment>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Academic Calendar */}
      {upcomingExceptions.length > 0 && (
        <section className="space-y-3">
          <SectionHeader title="Upcoming Calendar" count={upcomingExceptions.length} />
          <div className="space-y-2.5">
            {upcomingExceptions.map((evt) => (
              <div key={evt.id} className="flex items-stretch gap-3">
                <div className="flex w-[68px] shrink-0 flex-col items-center justify-start pt-3 text-center">
                  <span className="font-mono-data text-[11px] font-semibold text-ink-secondary tabular-nums-data">
                    {formatDateKey(evt.startDateKey).split(',')[0]}
                  </span>
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                  <span className="mt-1 w-px flex-1 bg-border-default" aria-hidden="true" />
                </div>
                <div className="shadow-semly-card min-w-0 flex-1 space-y-1 rounded-[20px] border border-border-subtle/80 bg-surface p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="clay">{evt.type.replaceAll('_', ' ')}</Badge>
                  </div>
                  <div className="font-display text-[15px] font-semibold text-ink">
                    {evt.title}
                  </div>
                  <div className="font-mono-data text-[11.5px] text-muted tabular-nums-data">
                    {formatDateKey(evt.startDateKey)}
                    {evt.endDateKey !== evt.startDateKey
                      ? ` – ${formatDateKey(evt.endDateKey)}`
                      : ''}
                  </div>
                  {evt.note && <p className="text-[12px] text-ink-secondary">{evt.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
