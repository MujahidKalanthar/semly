import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Heart,
  MapPin,
  Plus,
} from 'lucide-react';
import { ContextualTip } from '@/components/ContextualTip';
import {
  Badge,
  Button,
  Card,
  EmptyState,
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
  dayName,
  formatDateKey,
  formatMinutes,
  getGreeting,
  todayDateKey,
  todayDayOfWeek,
} from '@/utils/date';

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

  const activeTodayClasses = todaySchedule.items.filter((i) => !i.isCancelledByException);
  const nextClass = activeTodayClasses.find((c) => c.endTimeMinutes > nowMinutes) ?? null;
  const checkedInCount = activeTodayClasses.filter(
    (i) => i.existingRecord && i.existingRecord.status !== 'PENDING'
  ).length;

  const subjectSummaries = subjects.map((sub) =>
    calculateSubjectAttendance(sub, attendanceRecords, defaultThreshold, timetableEntries)
  );
  const attentionSubjects = subjectSummaries.filter(
    (s) => !s.isExempt && (s.health === 'CRITICAL' || s.health === 'AT_RISK')
  );

  const upcomingExceptions = calendarEvents
    .filter((e) => e.endDateKey >= todayKey)
    .slice(0, 4);

  const todayMeals = messMeals
    .filter((m) => m.dayOfWeek === todayDow)
    .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);
  const nextMeal = todayMeals.find((m) => m.endTimeMinutes > nowMinutes) ?? todayMeals[0] ?? null;

  const upcomingFavs = findUpcomingFavouriteMatches(messMeals, foodPreferences, 1, todayKey);
  const firstName = profile?.name?.split(' ')[0] || 'Student';

  return (
    <div className="space-y-8">
      {/* Editorial Greeting & Primary Daily Action */}
      <header className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-6 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.05em] text-clay">
            {formatDateKey(todayKey)}
          </p>
          <h1 className="mt-1 font-display text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[2rem] sm:leading-[1.1]">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {[profile?.academicYear, profile?.currentSemester, profile?.department, profile?.section]
              .filter(Boolean)
              .join(' · ') || 'Your daily academic and mess planner'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => onNavigate('attendance')}>
            <CheckCircle2 className="h-4 w-4" /> Daily Check-in
          </Button>
          <Button
            variant="outline"
            className="px-3"
            onClick={() => onNavigate('academic')}
          >
            Timetable
          </Button>
          <Button
            variant="outline"
            className="px-3"
            onClick={() => onNavigate('mess')}
          >
            Mess
          </Button>
        </div>
      </header>

      <ContextualTip
        id="dashboard"
        title="Welcome to your daily overview"
        body="See today's classes, attendance status, upcoming calendar events, and mess menu in one place. Use Daily Check-in each evening to stay on top of attendance."
      />

      {/* Dominant Today Summary + Secondary Signals */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Dominant Today Focus */}
        <Card className="flex flex-col justify-between lg:col-span-7">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
                Up Next
              </span>
              <span className="font-mono-data text-xs text-muted tabular-nums-data">
                Check-in {checkedInCount}/{activeTodayClasses.length} logged
              </span>
            </div>

            {todaySchedule.blockingException ? (
              <div className="space-y-2">
                <Badge tone="clay">
                  {todaySchedule.blockingException.type.replaceAll('_', ' ')}
                </Badge>
                <div className="font-display text-xl font-semibold text-ink">
                  {todaySchedule.blockingException.title}
                </div>
                <p className="text-sm text-ink-secondary">
                  {todaySchedule.blockingException.note ||
                    'Regular classes are suspended today.'}
                </p>
              </div>
            ) : nextClass ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-data text-xs font-medium text-muted">
                    {nextClass.subject.code}
                  </span>
                  <Badge tone="neutral">{nextClass.sessionTypeLabel}</Badge>
                </div>
                <div className="font-display text-xl font-semibold text-ink">
                  {nextClass.subject.name}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm text-ink-secondary">
                  <span className="font-mono-data tabular-nums-data">
                    {formatMinutes(nextClass.startTimeMinutes)} –{' '}
                    {formatMinutes(nextClass.endTimeMinutes)}
                  </span>
                  {nextClass.room && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-muted" /> {nextClass.room}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="font-display text-lg font-semibold text-ink">
                  No more classes today
                </div>
                <p className="text-sm text-muted">
                  Review today&apos;s attendance check-in or inspect tomorrow&apos;s timetable.
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={() => onNavigate('academic')}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline"
            >
              View full schedule <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink hover:underline"
            >
              Log today&apos;s attendance <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </Card>

        {/* Secondary Signals: Attendance & Mess */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          {/* Attendance Signal */}
          <div className="rounded-[14px] border border-border-subtle bg-subtle/60 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
                Attendance Signal
              </span>
              <Badge
                tone={
                  attentionSubjects.some((s) => s.health === 'CRITICAL')
                    ? 'danger'
                    : attentionSubjects.length > 0
                      ? 'warning'
                      : 'success'
                }
              >
                Target {defaultThreshold}%
              </Badge>
            </div>

            {attendanceRecords.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No attendance records logged yet. Start with Daily Check-in once you add your classes.
              </p>
            ) : attentionSubjects.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {attentionSubjects.slice(0, 3).map((s) => (
                  <li
                    key={s.subject.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 shrink-0 ${
                          s.health === 'CRITICAL' ? 'text-danger' : 'text-warning'
                        }`}
                      />
                      <span className="truncate">{s.subject.code} · {s.subject.name}</span>
                    </span>
                    <span className="font-mono-data shrink-0 text-xs text-ink-secondary tabular-nums-data">
                      {s.percentage?.toFixed(0)}%{' '}
                      {s.health === 'CRITICAL'
                        ? `(need ${s.classesNeededForThreshold})`
                        : `(miss ${s.classesCanMissSafely})`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm font-medium text-success">
                All subjects are currently above your {defaultThreshold}% target.
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="mt-3 inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-accent-text hover:underline"
            >
              Subject breakdown <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mess Signal */}
          <div className="rounded-[14px] border border-border-subtle bg-subtle/60 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
                Next Meal
              </span>
              {nextMeal && (
                <span className="font-mono-data text-xs text-muted tabular-nums-data">
                  {formatMinutes(nextMeal.startTimeMinutes)}
                </span>
              )}
            </div>

            {nextMeal ? (
              <div className="mt-2">
                <div className="font-display text-base font-semibold capitalize text-ink">
                  {nextMeal.category.toLowerCase()}
                </div>
                <p className="mt-1 text-sm text-ink-secondary">
                  {nextMeal.items.map((i) => i.name).join(', ') || 'No dishes listed'}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">No meals loaded for today.</p>
            )}

            {upcomingFavs.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {upcomingFavs.slice(0, 3).map((fav) => (
                  <Badge
                    key={`${fav.dateKey}-${fav.category}-${fav.dishName}`}
                    tone="accent"
                  >
                    <Heart className="h-3 w-3 fill-current" />
                    {fav.dishName} ({fav.dateKey === todayKey ? 'Today' : dayName(fav.dayOfWeek, true)})
                  </Badge>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('mess')}
              className="mt-3 inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-accent-text hover:underline"
            >
              Today&apos;s mess menu <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Today's Schedule (Clean list with hairline separators instead of repeated cards) */}
      <section className="space-y-3">
        <SectionHeader
          title="Today's Schedule"
          subtitle={
            activeVersion ? `${activeVersion.label} (v${activeVersion.versionNumber})` : undefined
          }
          action={
            <Button size="sm" variant="ghost" onClick={() => onNavigate('academic')}>
              <Plus className="h-4 w-4" /> Edit
            </Button>
          }
        />

        {todaySchedule.blockingException ? (
          <div className="rounded-[14px] border border-border-subtle bg-surface p-4">
            <p className="text-sm font-medium text-ink">{todaySchedule.blockingException.title}</p>
            <p className="mt-1 text-sm text-muted">
              {todaySchedule.blockingException.note ||
                'Scheduled academic exception blocks regular classes today.'}
            </p>
          </div>
        ) : todaySchedule.items.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-5 w-5" />}
            title="No classes today"
            description="No classes are scheduled for today in your active timetable."
          />
        ) : (
          <div className="divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface">
            {todaySchedule.items.map((item) => {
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
                <div
                  key={item.sessionId}
                  className="flex flex-col justify-between gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className="h-9 w-[3px] shrink-0 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    <div className="font-mono-data w-24 shrink-0 text-xs text-ink-secondary tabular-nums-data">
                      {formatMinutes(item.startTimeMinutes)}
                      <div className="text-muted">{formatMinutes(item.endTimeMinutes)}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{item.subject.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className="font-mono-data">{item.subject.code}</span>
                        <span>·</span>
                        <span>{item.sessionTypeLabel}</span>
                        {item.room && (
                          <>
                            <span>·</span>
                            <span>{item.room}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="self-start sm:self-center">
                    <Badge tone={statusTone}>
                      {item.isCancelledByException
                        ? 'Cancelled'
                        : rec
                          ? rec.status.replaceAll('_', ' ')
                          : 'Pending check-in'}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Compact Upcoming Calendar Exceptions */}
      {upcomingExceptions.length > 0 && (
        <section className="space-y-3">
          <SectionHeader title="Upcoming Academic Calendar" />
          <div className="divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface">
            {upcomingExceptions.map((evt) => (
              <div
                key={evt.id}
                className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="clay">{evt.type.replaceAll('_', ' ')}</Badge>
                    <span className="font-medium text-ink">{evt.title}</span>
                  </div>
                  {evt.note && <p className="text-xs text-muted">{evt.note}</p>}
                </div>
                <span className="font-mono-data shrink-0 text-xs text-ink-secondary tabular-nums-data">
                  {formatDateKey(evt.startDateKey)}
                  {evt.endDateKey !== evt.startDateKey ? ` – ${formatDateKey(evt.endDateKey)}` : ''}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
