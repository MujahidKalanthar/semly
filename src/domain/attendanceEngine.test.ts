import { describe, expect, it } from 'vitest';
import {
  activeVersionForDate,
  buildDailyScheduleAndCheckIn,
  calculateSubjectAttendance,
  findIncompleteCheckInDays,
} from './attendanceEngine';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceRecord,
  TimetableEntry,
  TimetableVersion,
} from '@/types/semly';

const dspSubject: AcademicSubject = {
  id: 'sub_dsp',
  code: 'EC301',
  name: 'Digital Signal Processing',
  instructor: 'Dr. Menon',
  defaultRoom: 'LH-204',
  targetAttendancePercent: 75,
  colorIndex: 0,
  updatedAt: 1,
};

describe('Deterministic Attendance Engine', () => {
  it('separates physical vs credited attendance and excludes not-taken & cancelled', () => {
    const records: AttendanceRecord[] = [
      {
        id: '1',
        sessionId: 's1',
        subjectId: 'sub_dsp',
        dateKey: 20261201,
        status: 'ATTENDED',
        physicallyAttended: true,
        attendanceTaken: true,
        credited: true,
        updatedAt: 1,
      },
      {
        id: '2',
        sessionId: 's2',
        subjectId: 'sub_dsp',
        dateKey: 20261202,
        status: 'ATTENDANCE_NOT_TAKEN',
        physicallyAttended: true,
        attendanceTaken: false,
        credited: false,
        updatedAt: 1,
      },
      {
        id: '3',
        sessionId: 's3',
        subjectId: 'sub_dsp',
        dateKey: 20261203,
        status: 'MISSED',
        physicallyAttended: false,
        attendanceTaken: true,
        credited: false,
        updatedAt: 1,
      },
      {
        id: '4',
        sessionId: 's4',
        subjectId: 'sub_dsp',
        dateKey: 20261204,
        status: 'CANCELLED',
        physicallyAttended: false,
        attendanceTaken: false,
        credited: false,
        updatedAt: 1,
      },
      {
        id: '5',
        sessionId: 's5',
        subjectId: 'sub_dsp',
        dateKey: 20261205,
        status: 'UNCERTAIN',
        physicallyAttended: true,
        attendanceTaken: false,
        credited: false,
        updatedAt: 1,
      },
    ];

    const summary = calculateSubjectAttendance(dspSubject, records);
    expect(summary.conductedUnits).toBe(2); // 1 attended + 1 missed
    expect(summary.creditedUnits).toBe(1);
    expect(summary.physicallyAttendedUnits).toBe(3); // attended + not_taken + uncertain
    expect(summary.notTakenUnits).toBe(1);
    expect(summary.cancelledUnits).toBe(1);
    expect(summary.uncertainUnits).toBe(1);
    expect(summary.percentage).toBeCloseTo(50.0);
    expect(summary.health).toBe('CRITICAL');
    expect(summary.classesNeededForThreshold).toBe(2); // (1+2)/(2+2) = 75%
  });

  it('supports multi-period lab weights consistently', () => {
    const records: AttendanceRecord[] = [
      {
        id: '1',
        sessionId: 'lab1',
        subjectId: 'sub_dsp',
        dateKey: 20261201,
        status: 'ATTENDED',
        physicallyAttended: true,
        attendanceTaken: true,
        credited: true,
        weight: 2,
        updatedAt: 1,
      },
      {
        id: '2',
        sessionId: 'lec1',
        subjectId: 'sub_dsp',
        dateKey: 20261202,
        status: 'ATTENDED',
        physicallyAttended: true,
        attendanceTaken: true,
        credited: true,
        weight: 1,
        updatedAt: 1,
      },
      {
        id: '3',
        sessionId: 'lec2',
        subjectId: 'sub_dsp',
        dateKey: 20261203,
        status: 'ATTENDED',
        physicallyAttended: true,
        attendanceTaken: true,
        credited: true,
        weight: 1,
        updatedAt: 1,
      },
    ];

    const summary = calculateSubjectAttendance(dspSubject, records);
    expect(summary.conductedUnits).toBe(4);
    expect(summary.creditedUnits).toBe(4);
    expect(summary.percentage).toBeCloseTo(100);
    expect(summary.classesCanMissSafely).toBe(1); // 4 / 5 = 80% >= 75%, 4 / 6 = 66.7%
  });

  it('applies holidays, cancellations, and special classes in daily schedule and detects incomplete days', () => {
    const versions: TimetableVersion[] = [
      {
        id: 'tt_v1',
        versionNumber: 1,
        label: 'Sem 5',
        effectiveFromDateKey: 20261201,
        isActive: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    // 2026-12-07 is Monday (1)
    const entries: TimetableEntry[] = [
      {
        id: 'ses_mon',
        timetableVersionId: 'tt_v1',
        subjectId: 'sub_dsp',
        dayOfWeek: 1,
        startTimeMinutes: 540,
        endTimeMinutes: 600,
        sessionType: 'LECTURE',
        room: 'LH-204',
        attendanceWeight: 1,
        updatedAt: 1,
      },
    ];
    const events: AcademicCalendarEvent[] = [
      {
        id: 'ev_hol',
        title: 'College Holiday',
        type: 'COLLEGE_HOLIDAY',
        startDateKey: 20261207,
        endDateKey: 20261207,
        updatedAt: 1,
      },
      {
        id: 'ev_sp',
        title: 'Special Revision',
        type: 'SPECIAL_CLASS',
        startDateKey: 20261208,
        endDateKey: 20261208,
        subjectId: 'sub_dsp',
        startTimeMinutes: 990,
        endTimeMinutes: 1050,
        room: 'LH-204',
        attendanceWeight: 1,
        updatedAt: 1,
      },
    ];

    const holidaySched = buildDailyScheduleAndCheckIn({
      dateKey: 20261207,
      versions,
      entries,
      subjects: [dspSubject],
      records: [],
      events,
    });
    expect(holidaySched.blockingException?.title).toBe('College Holiday');
    expect(holidaySched.items).toHaveLength(0);

    const specialSched = buildDailyScheduleAndCheckIn({
      dateKey: 20261208,
      versions,
      entries,
      subjects: [dspSubject],
      records: [],
      events,
    });
    expect(specialSched.items).toHaveLength(1);
    expect(specialSched.items[0]?.source).toBe('EXCEPTION');

    const incomplete = findIncompleteCheckInDays({
      versions,
      entries,
      subjects: [dspSubject],
      records: [],
      events,
      lookbackDays: 1,
      referenceDateKey: 20261208,
    });
    // 20261208 has the special class unlogged; 20261207 was a holiday so excluded
    expect(incomplete.map((d) => d.dateKey)).toEqual([20261208]);
  });

  it('keeps existing timetable active until a future-dated version reaches its effective date', () => {
    const versions: TimetableVersion[] = [
      {
        id: 'tt_v1',
        versionNumber: 1,
        label: 'Dec Timetable',
        effectiveFromDateKey: 20261201,
        isActive: true,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'tt_v2',
        versionNumber: 2,
        label: 'Jan Timetable',
        effectiveFromDateKey: 20270101,
        isActive: false,
        createdAt: 2,
        updatedAt: 2,
      },
    ];

    expect(activeVersionForDate(versions, 20261231)?.id).toBe('tt_v1');
    expect(activeVersionForDate(versions, 20270101)?.id).toBe('tt_v2');
  });

  it('tracks theory and laboratory attendance independently and respects attendance exemption', () => {
    const entries: TimetableEntry[] = [
      {
        id: 'lec_1',
        timetableVersionId: 'tt_v1',
        subjectId: 'sub_dsp',
        dayOfWeek: 1,
        startTimeMinutes: 540,
        endTimeMinutes: 600,
        sessionType: 'LECTURE',
        room: 'LH-204',
        attendanceWeight: 1,
        updatedAt: 1,
      },
      {
        id: 'lab_1',
        timetableVersionId: 'tt_v1',
        subjectId: 'sub_dsp',
        dayOfWeek: 2,
        startTimeMinutes: 840,
        endTimeMinutes: 960,
        sessionType: 'LAB',
        room: 'Lab-2',
        attendanceWeight: 1,
        updatedAt: 1,
      },
    ];
    const records: AttendanceRecord[] = [
      // Theory: 18/20 = 90%
      {
        id: 't1',
        sessionId: 'lec_1',
        subjectId: 'sub_dsp',
        dateKey: 20261201,
        status: 'ATTENDED',
        physicallyAttended: true,
        attendanceTaken: true,
        credited: true,
        weight: 18,
        updatedAt: 1,
      },
      {
        id: 't2',
        sessionId: 'lec_1',
        subjectId: 'sub_dsp',
        dateKey: 20261202,
        status: 'MISSED',
        physicallyAttended: false,
        attendanceTaken: true,
        credited: false,
        weight: 2,
        updatedAt: 1,
      },
      // Lab: 3/5 = 60%
      {
        id: 'l1',
        sessionId: 'lab_1',
        subjectId: 'sub_dsp',
        dateKey: 20261203,
        status: 'ATTENDED',
        physicallyAttended: true,
        attendanceTaken: true,
        credited: true,
        weight: 3,
        updatedAt: 1,
      },
      {
        id: 'l2',
        sessionId: 'lab_1',
        subjectId: 'sub_dsp',
        dateKey: 20261204,
        status: 'MISSED',
        physicallyAttended: false,
        attendanceTaken: true,
        credited: false,
        weight: 2,
        updatedAt: 1,
      },
    ];

    const summary = calculateSubjectAttendance(dspSubject, records, 75, entries);
    expect(summary.hasLabComponent).toBe(true);
    expect(summary.theory.percentage).toBeCloseTo(90);
    expect(summary.theory.health).toBe('SAFE');
    expect(summary.lab?.percentage).toBeCloseTo(60);
    expect(summary.lab?.health).toBe('CRITICAL');
    // Overall subject health reflects the lab shortage
    expect(summary.health).toBe('CRITICAL');

    const exemptSummary = calculateSubjectAttendance(
      { ...dspSubject, attendanceExempt: true },
      records,
      75,
      entries
    );
    expect(exemptSummary.isExempt).toBe(true);
    expect(exemptSummary.health).toBe('EXEMPT');
  });
});
