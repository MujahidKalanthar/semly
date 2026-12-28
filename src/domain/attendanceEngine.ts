import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceCategory,
  AttendanceRecord,
  ExceptionType,
  TimetableEntry,
  TimetableVersion,
} from '@/types/semly';
import { dateKeyOffsetDays, dayOfWeekForDateKey, todayDateKey } from '@/utils/date';

export type AttendanceHealth = 'NO_DATA' | 'SAFE' | 'AT_RISK' | 'CRITICAL' | 'EXEMPT';

export interface AttendanceComponentSummary {
  category: AttendanceCategory;
  conductedUnits: number;
  creditedUnits: number;
  physicallyAttendedUnits: number;
  missedUnits: number;
  notTakenUnits: number;
  cancelledUnits: number;
  uncertainUnits: number;
  pendingUnits: number;
  percentage: number | null;
  health: AttendanceHealth;
  classesNeededForThreshold: number;
  classesCanMissSafely: number;
}

export interface SubjectAttendanceSummary {
  subject: AcademicSubject;
  thresholdPercent: number;
  conductedUnits: number;
  creditedUnits: number;
  physicallyAttendedUnits: number;
  missedUnits: number;
  notTakenUnits: number;
  cancelledUnits: number;
  uncertainUnits: number;
  pendingUnits: number;
  percentage: number | null;
  health: AttendanceHealth;
  classesNeededForThreshold: number;
  classesCanMissSafely: number;
  explanation: string;
  isExempt: boolean;
  hasLabComponent: boolean;
  theory: AttendanceComponentSummary;
  lab: AttendanceComponentSummary | null;
}

export function classifyRecordCategory(
  record: AttendanceRecord,
  entryMap: Map<string, TimetableEntry>
): AttendanceCategory {
  if (record.attendanceCategory === 'LAB' || record.attendanceCategory === 'THEORY') {
    return record.attendanceCategory;
  }
  const entry = entryMap.get(record.sessionId);
  if (entry?.sessionType === 'LAB') {
    return 'LAB';
  }
  return 'THEORY';
}

function computeComponentStats(
  category: AttendanceCategory,
  records: AttendanceRecord[],
  thresholdPercent: number,
  isExempt: boolean
): AttendanceComponentSummary {
  let conductedUnits = 0;
  let creditedUnits = 0;
  let physicallyAttendedUnits = 0;
  let missedUnits = 0;
  let notTakenUnits = 0;
  let cancelledUnits = 0;
  let uncertainUnits = 0;
  let pendingUnits = 0;

  for (const record of records) {
    const w = Math.max(1, record.weight ?? 1);
    switch (record.status) {
      case 'ATTENDED':
        conductedUnits += w;
        if (record.credited) creditedUnits += w;
        if (record.physicallyAttended) physicallyAttendedUnits += w;
        break;
      case 'MISSED':
        conductedUnits += w;
        missedUnits += w;
        break;
      case 'ATTENDANCE_NOT_TAKEN':
        notTakenUnits += w;
        if (record.physicallyAttended) physicallyAttendedUnits += w;
        break;
      case 'CANCELLED':
        cancelledUnits += w;
        break;
      case 'UNCERTAIN':
        uncertainUnits += w;
        if (record.physicallyAttended) physicallyAttendedUnits += w;
        break;
      case 'PENDING':
        pendingUnits += w;
        break;
      case 'RESCHEDULED':
        if (record.credited) {
          conductedUnits += w;
          creditedUnits += w;
          if (record.physicallyAttended) physicallyAttendedUnits += w;
        } else if (!record.physicallyAttended && record.attendanceTaken) {
          conductedUnits += w;
          missedUnits += w;
        }
        break;
    }
  }

  const t = thresholdPercent / 100;
  const percentage = conductedUnits === 0 ? null : (creditedUnits * 100) / conductedUnits;

  let classesNeededForThreshold = 0;
  if (!isExempt && conductedUnits > 0 && percentage !== null && percentage < thresholdPercent) {
    if (t >= 1) {
      classesNeededForThreshold = Math.max(0, conductedUnits - creditedUnits);
    } else {
      classesNeededForThreshold = Math.max(
        0,
        Math.ceil((t * conductedUnits - creditedUnits) / (1 - t))
      );
    }
  }

  let classesCanMissSafely = 0;
  if (!isExempt && conductedUnits > 0 && percentage !== null && percentage >= thresholdPercent) {
    classesCanMissSafely = Math.max(0, Math.floor((creditedUnits - t * conductedUnits) / t));
  }

  let health: AttendanceHealth = isExempt ? 'EXEMPT' : 'NO_DATA';
  if (!isExempt && percentage !== null) {
    if (percentage < thresholdPercent) {
      health = 'CRITICAL';
    } else if (percentage < thresholdPercent + 4) {
      health = 'AT_RISK';
    } else {
      health = 'SAFE';
    }
  }

  return {
    category,
    conductedUnits,
    creditedUnits,
    physicallyAttendedUnits,
    missedUnits,
    notTakenUnits,
    cancelledUnits,
    uncertainUnits,
    pendingUnits,
    percentage,
    health,
    classesNeededForThreshold,
    classesCanMissSafely,
  };
}

export interface ExpectedSessionItem {
  sessionId: string;
  subject: AcademicSubject;
  startTimeMinutes: number;
  endTimeMinutes: number;
  room: string;
  sessionTypeLabel: string;
  attendanceWeight: number;
  source: 'TIMETABLE' | 'EXCEPTION';
  isCancelledByException: boolean;
  exceptionEvent: AcademicCalendarEvent | null;
  existingRecord: AttendanceRecord | null;
}

export interface DailyScheduleResult {
  dateKey: number;
  blockingException: AcademicCalendarEvent | null;
  items: ExpectedSessionItem[];
}

export interface IncompleteCheckInDay {
  dateKey: number;
  totalExpectedCount: number;
  completedCount: number;
  uncertainCount: number;
  pendingCount: number;
}

const DAY_BLOCKING_TYPES = new Set<ExceptionType>([
  'COLLEGE_HOLIDAY',
  'NATIONAL_HOLIDAY',
  'DEPARTMENT_HOLIDAY',
  'MID_SEM_EXAM',
  'END_SEM_EXAM',
]);

export function isDayBlockingException(type: ExceptionType): boolean {
  return DAY_BLOCKING_TYPES.has(type);
}

/**
 * Pure deterministic subject-wise attendance calculation engine.
 * Tracks Theory (lectures/tutorials/electives) and Laboratory sessions independently.
 * Never delegates attendance or eligibility math to an LLM.
 */
export function calculateSubjectAttendance(
  subject: AcademicSubject,
  records: AttendanceRecord[],
  fallbackThreshold = 75,
  entries: TimetableEntry[] = []
): SubjectAttendanceSummary {
  const isExempt = Boolean(subject.attendanceExempt);
  const subjectRecords = records.filter((r) => r.subjectId === subject.id);
  const entryMap = new Map(entries.map((e) => [e.id, e]));

  const thresholdPercent = Math.min(
    100,
    Math.max(1, subject.targetAttendancePercent || fallbackThreshold)
  );

  const theoryRecords: AttendanceRecord[] = [];
  const labRecords: AttendanceRecord[] = [];
  for (const r of subjectRecords) {
    if (classifyRecordCategory(r, entryMap) === 'LAB') {
      labRecords.push(r);
    } else {
      theoryRecords.push(r);
    }
  }

  const hasLabEntry = entries.some(
    (e) => e.subjectId === subject.id && e.sessionType === 'LAB'
  );
  const hasLabComponent = hasLabEntry || labRecords.length > 0;

  const theory = computeComponentStats('THEORY', theoryRecords, thresholdPercent, isExempt);
  const lab = hasLabComponent
    ? computeComponentStats('LAB', labRecords, thresholdPercent, isExempt)
    : null;
  const combined = computeComponentStats('THEORY', subjectRecords, thresholdPercent, isExempt);

  let health: AttendanceHealth = combined.health;
  if (isExempt) {
    health = 'EXEMPT';
  } else if (theory.health === 'CRITICAL' || lab?.health === 'CRITICAL') {
    health = 'CRITICAL';
  } else if (theory.health === 'AT_RISK' || lab?.health === 'AT_RISK') {
    health = 'AT_RISK';
  } else if (theory.health === 'SAFE' || lab?.health === 'SAFE') {
    health = 'SAFE';
  } else {
    health = 'NO_DATA';
  }

  let explanation = 'No conducted classes recorded yet.';
  if (isExempt) {
    explanation =
      'Attendance tracking is exempt for this subject. It is excluded from compliance warnings.';
  } else if (lab && (theory.percentage !== null || lab.percentage !== null)) {
    const parts: string[] = [];
    if (theory.percentage !== null) {
      parts.push(
        `Theory: ${theory.creditedUnits}/${theory.conductedUnits} (${theory.percentage.toFixed(1)}%)`
      );
    }
    if (lab.percentage !== null) {
      parts.push(`Lab: ${lab.creditedUnits}/${lab.conductedUnits} (${lab.percentage.toFixed(1)}%)`);
    }
    explanation = `${parts.join(' · ')}. Theory and lab are tracked independently against ${thresholdPercent}%.`;
  } else if (theory.percentage !== null) {
    const pctStr = theory.percentage.toFixed(1);
    if (theory.health === 'CRITICAL') {
      explanation = `${theory.creditedUnits}/${theory.conductedUnits} credited (${pctStr}%). Attend the next ${theory.classesNeededForThreshold} consecutive unit(s) to reach ${thresholdPercent}%.`;
    } else {
      explanation = `${theory.creditedUnits}/${theory.conductedUnits} credited (${pctStr}%). You can safely miss ${theory.classesCanMissSafely} more unit(s) above ${thresholdPercent}%.`;
    }
  }

  return {
    subject,
    thresholdPercent,
    conductedUnits: combined.conductedUnits,
    creditedUnits: combined.creditedUnits,
    physicallyAttendedUnits: combined.physicallyAttendedUnits,
    missedUnits: combined.missedUnits,
    notTakenUnits: combined.notTakenUnits,
    cancelledUnits: combined.cancelledUnits,
    uncertainUnits: combined.uncertainUnits,
    pendingUnits: combined.pendingUnits,
    percentage: combined.percentage,
    health,
    classesNeededForThreshold: combined.classesNeededForThreshold,
    classesCanMissSafely: combined.classesCanMissSafely,
    explanation,
    isExempt,
    hasLabComponent,
    theory,
    lab,
  };
}

export function activeVersionForDate(
  versions: TimetableVersion[],
  dateKey: number
): TimetableVersion | null {
  if (versions.length === 0) return null;
  const eligible = versions
    .filter((v) => v.effectiveFromDateKey <= dateKey)
    .sort((a, b) =>
      b.effectiveFromDateKey !== a.effectiveFromDateKey
        ? b.effectiveFromDateKey - a.effectiveFromDateKey
        : b.versionNumber - a.versionNumber
    );
  return eligible[0] ?? versions.find((v) => v.isActive) ?? versions[0] ?? null;
}

export function buildDailyScheduleAndCheckIn(params: {
  dateKey: number;
  versions: TimetableVersion[];
  entries: TimetableEntry[];
  subjects: AcademicSubject[];
  records: AttendanceRecord[];
  events: AcademicCalendarEvent[];
}): DailyScheduleResult {
  const { dateKey, versions, entries, subjects, records, events } = params;
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const dayEvents = events.filter((e) => dateKey >= e.startDateKey && dateKey <= e.endDateKey);
  const blockingException = dayEvents.find((e) => isDayBlockingException(e.type)) ?? null;

  const items: ExpectedSessionItem[] = [];

  if (!blockingException) {
    const version = activeVersionForDate(versions, dateKey);
    if (version) {
      const dow = dayOfWeekForDateKey(dateKey);
      const dayEntries = entries
        .filter((e) => e.timetableVersionId === version.id && e.dayOfWeek === dow)
        .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);

      for (const entry of dayEntries) {
        const subject = subjectMap.get(entry.subjectId);
        if (!subject) continue;

        const cancelEx =
          dayEvents.find(
            (e) =>
              e.type === 'CLASS_CANCELLED' &&
              (!e.subjectId || e.subjectId === subject.id)
          ) ?? null;

        const existingRecord =
          records.find((r) => r.sessionId === entry.id && r.dateKey === dateKey) ?? null;

        items.push({
          sessionId: entry.id,
          subject,
          startTimeMinutes: entry.startTimeMinutes,
          endTimeMinutes: entry.endTimeMinutes,
          room: entry.room || subject.defaultRoom,
          sessionTypeLabel: entry.sessionType,
          attendanceWeight: Math.max(1, entry.attendanceWeight ?? 1),
          source: 'TIMETABLE',
          isCancelledByException: Boolean(cancelEx),
          exceptionEvent: cancelEx,
          existingRecord,
        });
      }
    }
  }

  // Add special classes & rescheduled lectures scheduled for this dateKey
  const extraEvents = dayEvents.filter(
    (e) => e.type === 'SPECIAL_CLASS' || e.type === 'RESCHEDULED_LECTURE'
  );
  for (const ev of extraEvents) {
    const subject = ev.subjectId ? subjectMap.get(ev.subjectId) : undefined;
    if (!subject) continue;
    const sessionId = `exc_${ev.id}`;
    const existingRecord =
      records.find((r) => r.sessionId === sessionId && r.dateKey === dateKey) ?? null;

    items.push({
      sessionId,
      subject,
      startTimeMinutes: ev.startTimeMinutes ?? 16 * 60 + 30,
      endTimeMinutes: ev.endTimeMinutes ?? 17 * 60 + 30,
      room: ev.room || subject.defaultRoom,
      sessionTypeLabel: ev.type === 'SPECIAL_CLASS' ? 'Special Class' : 'Rescheduled',
      attendanceWeight: Math.max(1, ev.attendanceWeight ?? 1),
      source: 'EXCEPTION',
      isCancelledByException: false,
      exceptionEvent: ev,
      existingRecord,
    });
  }

  items.sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);

  return {
    dateKey,
    blockingException,
    items,
  };
}

export function findIncompleteCheckInDays(params: {
  versions: TimetableVersion[];
  entries: TimetableEntry[];
  subjects: AcademicSubject[];
  records: AttendanceRecord[];
  events: AcademicCalendarEvent[];
  lookbackDays?: number;
  referenceDateKey?: number;
}): IncompleteCheckInDay[] {
  const lookback = params.lookbackDays ?? 7;
  const refKey = params.referenceDateKey ?? todayDateKey();
  const results: IncompleteCheckInDay[] = [];

  for (let offset = 0; offset >= -lookback; offset--) {
    const dateKey = dateKeyOffsetDays(offset, refKey);
    const sched = buildDailyScheduleAndCheckIn({
      dateKey,
      versions: params.versions,
      entries: params.entries,
      subjects: params.subjects,
      records: params.records,
      events: params.events,
    });

    const activeItems = sched.items.filter(
      (i) => !i.isCancelledByException && !i.subject.attendanceExempt
    );
    if (activeItems.length === 0) continue;

    let completedCount = 0;
    let uncertainCount = 0;
    let pendingCount = 0;

    for (const item of activeItems) {
      const st = item.existingRecord?.status;
      if (!st || st === 'PENDING') {
        pendingCount++;
      } else if (st === 'UNCERTAIN') {
        uncertainCount++;
      } else {
        completedCount++;
      }
    }

    if (pendingCount > 0 || uncertainCount > 0) {
      results.push({
        dateKey,
        totalExpectedCount: activeItems.length,
        completedCount,
        uncertainCount,
        pendingCount,
      });
    }
  }

  return results;
}
