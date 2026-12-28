import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  HelpCircle,
  History,
  XCircle,
} from 'lucide-react';
import { ContextualTip } from '@/components/ContextualTip';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  SectionHeader,
  SUBJECT_ACCENT_HEX,
} from '@/components/ui/Primitives';
import {
  buildDailyScheduleAndCheckIn,
  calculateSubjectAttendance,
  findIncompleteCheckInDays,
  type ExpectedSessionItem,
} from '@/domain/attendanceEngine';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { AcademicSubject, AttendanceRecord, AttendanceStatus } from '@/types/semly';
import {
  dateKeyOffsetDays,
  formatDateKey,
  formatMinutes,
  todayDateKey,
} from '@/utils/date';

export function AttendancePage() {
  const {
    profile,
    subjects,
    timetableVersions,
    timetableEntries,
    attendanceRecords,
    calendarEvents,
    recordAttendance,
  } = useSemlyStore();

  const todayKey = todayDateKey();
  const [checkInDateKey, setCheckInDateKey] = useState<number>(todayKey);
  const [awaitingCreditPrompt, setAwaitingCreditPrompt] = useState<Record<string, boolean>>({});
  const [selectedSubject, setSelectedSubject] = useState<AcademicSubject | null>(null);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  const defaultThreshold = profile?.defaultThresholdPercent ?? 75;

  const dailySchedule = buildDailyScheduleAndCheckIn({
    dateKey: checkInDateKey,
    versions: timetableVersions,
    entries: timetableEntries,
    subjects,
    records: attendanceRecords,
    events: calendarEvents,
  });

  const incompleteDays = findIncompleteCheckInDays({
    versions: timetableVersions,
    entries: timetableEntries,
    subjects,
    records: attendanceRecords,
    events: calendarEvents,
    lookbackDays: 7,
    referenceDateKey: todayKey,
  });

  const summaries = subjects.map((s) =>
    calculateSubjectAttendance(s, attendanceRecords, defaultThreshold, timetableEntries)
  );

  const selectedSummary = selectedSubject
    ? calculateSubjectAttendance(selectedSubject, attendanceRecords, defaultThreshold, timetableEntries)
    : null;
  const selectedRecords = selectedSubject
    ? attendanceRecords.filter((r) => r.subjectId === selectedSubject.id)
    : [];

  const saveCheckIn = async (
    item: ExpectedSessionItem,
    status: AttendanceStatus,
    physicallyAttended: boolean,
    attendanceTaken: boolean,
    credited: boolean
  ) => {
    setAwaitingCreditPrompt((prev) => ({ ...prev, [item.sessionId]: false }));
    await recordAttendance({
      sessionId: item.sessionId,
      subjectId: item.subject.id,
      dateKey: checkInDateKey,
      status,
      physicallyAttended,
      attendanceTaken,
      credited,
      weight: item.attendanceWeight,
      attendanceCategory: item.sessionTypeLabel.toUpperCase() === 'LAB' ? 'LAB' : 'THEORY',
    });
  };

  const updateExistingRecordStatus = async (rec: AttendanceRecord, status: AttendanceStatus) => {
    const physicallyAttended =
      status === 'ATTENDED' || status === 'ATTENDANCE_NOT_TAKEN' || status === 'UNCERTAIN';
    const attendanceTaken = status === 'ATTENDED' || status === 'MISSED';
    const credited = status === 'ATTENDED';
    await recordAttendance({
      sessionId: rec.sessionId,
      subjectId: rec.subjectId,
      dateKey: rec.dateKey,
      status,
      physicallyAttended,
      attendanceTaken,
      credited,
      weight: rec.weight,
      notes: rec.notes,
    });
    setEditingRecord(null);
  };

  const yesterdayKey = dateKeyOffsetDays(-1, todayKey);

  return (
    <div className="space-y-8">
      {/* Header & Date Selector */}
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
            Attendance
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Daily check-in and subject-wise eligibility (Target {defaultThreshold}%)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={checkInDateKey === yesterdayKey ? 'primary' : 'outline'}
            aria-pressed={checkInDateKey === yesterdayKey}
            onClick={() => setCheckInDateKey(yesterdayKey)}
          >
            Yesterday
          </Button>
          <Button
            size="sm"
            variant={checkInDateKey === todayKey ? 'primary' : 'outline'}
            aria-pressed={checkInDateKey === todayKey}
            onClick={() => setCheckInDateKey(todayKey)}
          >
            Today
          </Button>
          <input
            type="date"
            aria-label="Pick check-in date"
            value={`${checkInDateKey.toString().slice(0, 4)}-${checkInDateKey.toString().slice(4, 6)}-${checkInDateKey.toString().slice(6, 8)}`}
            onChange={(e) => {
              if (e.target.value) setCheckInDateKey(Number(e.target.value.replaceAll('-', '')));
            }}
            className="min-h-[36px] rounded-[10px] border border-border-control bg-sunken px-2.5 py-1 text-base text-ink sm:text-xs"
          />
        </div>
      </div>

      <ContextualTip
        id="attendance"
        title="How SEMLY tracks attendance"
        body="Check in each day by marking whether you attended and whether institutional attendance was recorded. Physical attendance and institutionally credited attendance are tracked separately."
      />

      {/* Incomplete / Late Check-ins Banner */}
      {incompleteDays.length > 0 && (
        <div className="space-y-2.5 rounded-[14px] border border-warning/30 bg-warning-bg/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-warning">
            <Clock className="h-4 w-4" /> Incomplete Check-Ins (Last 7 Days)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {incompleteDays.map((d) => {
              const selected = checkInDateKey === d.dateKey;
              return (
                <button
                  key={d.dateKey}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCheckInDateKey(d.dateKey)}
                  className={`min-h-[36px] rounded-[8px] border px-3 py-1 text-xs font-medium transition-colors duration-120 ${
                    selected
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-border-default bg-surface text-ink hover:border-border-control'
                  }`}
                >
                  {formatDateKey(d.dateKey)} ({d.completedCount}/{d.totalExpectedCount})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Daily Check-in Flow */}
      <section className="space-y-3">
        <SectionHeader
          title={`Daily Check-In · ${formatDateKey(checkInDateKey)}`}
          subtitle="Step 1: Did you attend? Step 2: Was institutional attendance recorded?"
        />

        {dailySchedule.blockingException ? (
          <Card className="space-y-1.5">
            <Badge tone="clay">{dailySchedule.blockingException.type.replaceAll('_', ' ')}</Badge>
            <div className="font-medium text-ink">{dailySchedule.blockingException.title}</div>
            <p className="text-sm text-muted">
              Regular classes are suspended on this date and will not count as missed.
            </p>
          </Card>
        ) : dailySchedule.items.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-5 w-5" />}
            title="No classes scheduled"
            description="There are no classes on this date in your active timetable."
          />
        ) : (
          <div className="divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface">
            {dailySchedule.items.map((item) => {
              const rec = item.existingRecord;
              const askCredit = awaitingCreditPrompt[item.sessionId] ?? false;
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
                <div key={item.sessionId} className="space-y-3 px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">{item.subject.name}</span>
                        <span className="font-mono-data text-xs text-muted">
                          {item.subject.code}
                        </span>
                        <span className="text-xs text-muted">· {item.sessionTypeLabel}</span>
                        {item.attendanceWeight > 1 && (
                          <Badge tone="accent">{item.attendanceWeight} periods</Badge>
                        )}
                      </div>
                      <div className="font-mono-data mt-0.5 text-xs text-muted tabular-nums-data">
                        {formatMinutes(item.startTimeMinutes)} –{' '}
                        {formatMinutes(item.endTimeMinutes)}
                        {item.room ? ` · ${item.room}` : ''}
                      </div>
                    </div>

                    <Badge tone={statusTone}>
                      {item.isCancelledByException
                        ? 'Cancelled (Exception)'
                        : rec
                          ? rec.status.replaceAll('_', ' ')
                          : 'Pending check-in'}
                    </Badge>
                  </div>

                  {!item.isCancelledByException && (
                    <div>
                      {!askCredit ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-1 text-xs font-medium text-ink-secondary">
                            Did you attend?
                          </span>
                          <Button
                            size="sm"
                            variant={rec?.physicallyAttended ? 'primary' : 'outline'}
                            aria-pressed={Boolean(rec?.physicallyAttended)}
                            onClick={() =>
                              setAwaitingCreditPrompt((prev) => ({
                                ...prev,
                                [item.sessionId]: true,
                              }))
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Yes
                          </Button>
                          <Button
                            size="sm"
                            variant={rec?.status === 'MISSED' ? 'danger' : 'outline'}
                            aria-pressed={rec?.status === 'MISSED'}
                            onClick={() => void saveCheckIn(item, 'MISSED', false, true, false)}
                          >
                            <XCircle className="h-3.5 w-3.5" /> No
                          </Button>
                          <Button
                            size="sm"
                            variant={rec?.status === 'UNCERTAIN' ? 'secondary' : 'outline'}
                            aria-pressed={rec?.status === 'UNCERTAIN'}
                            onClick={() =>
                              void saveCheckIn(item, 'UNCERTAIN', true, false, false)
                            }
                          >
                            <HelpCircle className="h-3.5 w-3.5" /> Not sure
                          </Button>
                          <Button
                            size="sm"
                            variant={rec?.status === 'CANCELLED' ? 'secondary' : 'outline'}
                            aria-pressed={rec?.status === 'CANCELLED'}
                            onClick={() =>
                              void saveCheckIn(item, 'CANCELLED', false, false, false)
                            }
                          >
                            Cancelled
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 rounded-[10px] bg-subtle p-3">
                          <span className="mr-1 text-xs font-medium text-ink">
                            Was institutional attendance recorded?
                          </span>
                          <Button
                            size="sm"
                            onClick={() => void saveCheckIn(item, 'ATTENDED', true, true, true)}
                          >
                            Yes (Credited)
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void saveCheckIn(item, 'ATTENDANCE_NOT_TAKEN', true, false, false)
                            }
                          >
                            No (Not Taken)
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void saveCheckIn(item, 'UNCERTAIN', true, false, false)
                            }
                          >
                            Not sure
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setAwaitingCreditPrompt((prev) => ({
                                ...prev,
                                [item.sessionId]: false,
                              }))
                            }
                          >
                            Back
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Subject-Wise Eligibility */}
      <section className="space-y-3">
        <SectionHeader
          title="Subject-Wise Eligibility"
          subtitle="Theory (lectures/tutorials) and Laboratory classes are calculated independently."
        />

        <ContextualTip
          id="separateLabAttendance"
          title="Theory & Lab tracked separately"
          body="When a subject has both lectures/tutorials and labs, SEMLY tracks each category independently against your 75% target so a lab shortage is never hidden."
        />

        {summaries.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" />}
            title="No subjects configured"
            description="Add subjects in the Academic tab to track attendance."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {summaries.map((s) => {
              const pct = s.percentage !== null ? Number(s.percentage.toFixed(1)) : null;
              const tone =
                s.isExempt
                  ? 'neutral'
                  : s.health === 'SAFE'
                    ? 'success'
                    : s.health === 'AT_RISK'
                      ? 'warning'
                      : s.health === 'CRITICAL'
                        ? 'danger'
                        : 'neutral';
              const accent =
                SUBJECT_ACCENT_HEX[s.subject.colorIndex % SUBJECT_ACCENT_HEX.length];

              return (
                <Card key={s.subject.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className="h-8 w-[3px] shrink-0 rounded-full"
                          style={{ backgroundColor: accent }}
                        />
                        <div className="min-w-0">
                          <span className="font-mono-data text-xs text-muted">
                            {s.subject.code}
                          </span>
                          <h3 className="truncate font-display text-[17px] font-semibold text-ink">
                            {s.subject.name}
                          </h3>
                        </div>
                      </div>
                      <Badge tone={tone} className="font-mono-data shrink-0 tabular-nums-data">
                        {s.isExempt ? 'Exempt' : pct !== null ? `${pct}%` : 'No data'}
                      </Badge>
                    </div>

                    {s.isExempt ? (
                      <p className="rounded-[10px] bg-subtle/70 px-3 py-2 text-xs text-muted">
                        Attendance tracking is disabled for this subject. It remains on your
                        timetable without 75% compliance warnings.
                      </p>
                    ) : s.hasLabComponent && s.lab ? (
                      <div className="space-y-2 rounded-[10px] bg-subtle/70 px-3 py-2.5 text-xs">
                        {[
                          { label: 'Theory', stats: s.theory },
                          { label: 'Laboratory', stats: s.lab },
                        ].map(({ label, stats }) => {
                          const catPct =
                            stats.percentage !== null
                              ? `${stats.percentage.toFixed(1)}%`
                              : 'No data';
                          const catTone =
                            stats.health === 'SAFE'
                              ? 'success'
                              : stats.health === 'AT_RISK'
                                ? 'warning'
                                : stats.health === 'CRITICAL'
                                  ? 'danger'
                                  : 'neutral';
                          return (
                            <div
                              key={label}
                              className="flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-medium text-ink">{label}:</span>{' '}
                                <span className="font-mono-data text-ink-secondary tabular-nums-data">
                                  {stats.creditedUnits}/{stats.conductedUnits}
                                </span>
                                <span className="ml-1.5 text-muted">
                                  (phys {stats.physicallyAttendedUnits})
                                </span>
                              </div>
                              <Badge tone={catTone} className="font-mono-data tabular-nums-data">
                                {catPct}
                                {stats.health === 'CRITICAL'
                                  ? ` · Need ${stats.classesNeededForThreshold}`
                                  : stats.health === 'SAFE'
                                    ? ' · Compliant'
                                    : ''}
                              </Badge>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 rounded-[10px] bg-subtle/70 px-3 py-2 text-xs">
                        <div>
                          <div className="text-muted">Credited</div>
                          <div className="font-mono-data font-semibold text-ink tabular-nums-data">
                            {s.theory.creditedUnits}/{s.theory.conductedUnits}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted">Physical</div>
                          <div className="font-mono-data font-semibold text-ink tabular-nums-data">
                            {s.theory.physicallyAttendedUnits}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted">
                            {s.theory.health === 'CRITICAL' ? 'Needed' : 'Can miss'}
                          </div>
                          <div
                            className={`font-mono-data font-semibold tabular-nums-data ${
                              s.theory.health === 'CRITICAL' ? 'text-danger' : 'text-success'
                            }`}
                          >
                            {s.theory.health === 'CRITICAL'
                              ? s.theory.classesNeededForThreshold
                              : s.theory.classesCanMissSafely}
                          </div>
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-ink-secondary">{s.explanation}</p>
                  </div>

                  <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs">
                    <span className="text-muted">
                      {s.isExempt ? 'Exempt from threshold' : `Target ${s.thresholdPercent}%`}
                      {!s.isExempt && s.uncertainUnits > 0
                        ? ` · ${s.uncertainUnits} uncertain`
                        : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSubject(s.subject)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2 font-medium text-accent-text transition-colors duration-120 hover:bg-accent-subtle"
                    >
                      {!s.isExempt && s.health === 'CRITICAL' && (
                        <AlertCircle className="h-3.5 w-3.5 text-danger" />
                      )}
                      History &amp; Edit <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Subject History & Correction Modal */}
      <Modal
        open={Boolean(selectedSubject)}
        title={selectedSubject ? `${selectedSubject.code} · ${selectedSubject.name}` : ''}
        onClose={() => {
          setSelectedSubject(null);
          setEditingRecord(null);
        }}
      >
        {selectedSubject && selectedSummary && (
          <div className="space-y-4">
            <div className="rounded-[10px] bg-subtle p-3 text-sm text-ink">
              {selectedSummary.explanation}
            </div>

            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              <div className="rounded-[10px] border border-border-subtle p-2.5">
                <div className="font-mono-data text-base font-semibold text-ink tabular-nums-data">
                  {selectedSummary.creditedUnits}
                </div>
                <div className="text-xs text-muted">Credited</div>
              </div>
              <div className="rounded-[10px] border border-border-subtle p-2.5">
                <div className="font-mono-data text-base font-semibold text-ink tabular-nums-data">
                  {selectedSummary.physicallyAttendedUnits}
                </div>
                <div className="text-xs text-muted">Physical</div>
              </div>
              <div className="rounded-[10px] border border-border-subtle p-2.5">
                <div className="font-mono-data text-base font-semibold text-ink tabular-nums-data">
                  {selectedSummary.missedUnits}
                </div>
                <div className="text-xs text-muted">Missed</div>
              </div>
              <div className="rounded-[10px] border border-border-subtle p-2.5">
                <div className="font-mono-data text-base font-semibold text-ink tabular-nums-data">
                  {selectedSummary.notTakenUnits}
                </div>
                <div className="text-xs text-muted">Not Taken</div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.05em] text-muted">
                <History className="h-3.5 w-3.5" /> Attendance History ({selectedRecords.length})
              </h4>

              {selectedRecords.length === 0 ? (
                <p className="text-sm text-muted">No records logged yet.</p>
              ) : (
                <div className="max-h-72 divide-y divide-border-subtle overflow-y-auto rounded-[10px] border border-border-subtle">
                  {selectedRecords.map((rec) => (
                    <div key={rec.id} className="space-y-2 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono-data font-medium text-ink tabular-nums-data">
                            {formatDateKey(rec.dateKey)}
                          </span>
                          {(rec.weight ?? 1) > 1 && (
                            <span className="ml-2 text-muted">({rec.weight} periods)</span>
                          )}
                          {rec.historySummary && (
                            <div className="mt-0.5 text-muted">{rec.historySummary}</div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge
                            tone={
                              rec.credited
                                ? 'success'
                                : rec.status === 'ATTENDANCE_NOT_TAKEN'
                                  ? 'info'
                                  : rec.status === 'MISSED'
                                    ? 'danger'
                                    : rec.status === 'UNCERTAIN'
                                      ? 'warning'
                                      : 'neutral'
                            }
                          >
                            {rec.status.replaceAll('_', ' ')}
                          </Badge>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setEditingRecord(editingRecord?.id === rec.id ? null : rec)
                            }
                          >
                            Edit
                          </Button>
                        </div>
                      </div>

                      {editingRecord?.id === rec.id && (
                        <div className="flex flex-wrap gap-1.5 border-t border-border-subtle pt-2">
                          {(
                            [
                              ['ATTENDED', 'Credited'],
                              ['ATTENDANCE_NOT_TAKEN', 'Not Taken'],
                              ['MISSED', 'Missed'],
                              ['UNCERTAIN', 'Uncertain'],
                              ['CANCELLED', 'Cancelled'],
                            ] as Array<[AttendanceStatus, string]>
                          ).map(([st, label]) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={rec.status === st ? 'primary' : 'outline'}
                              onClick={() => void updateExistingRecordStatus(rec, st)}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
