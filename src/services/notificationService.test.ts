import { describe, expect, it } from 'vitest';
import { buildMorningDigestContent } from './notificationService';
import type { AcademicSubject, TimetableEntry, TimetableVersion } from '@/types/semly';

describe('Morning Daily Digest Builder', () => {
  it('builds a summary from actual saved timetable and respects holiday exceptions', () => {
    const sub: AcademicSubject = {
      id: 's1',
      code: 'MA101',
      name: 'Mathematics',
      instructor: 'Dr. Rao',
      defaultRoom: 'Room 204',
      targetAttendancePercent: 75,
      colorIndex: 0,
      updatedAt: 1,
    };
    const versions: TimetableVersion[] = [
      {
        id: 'v1',
        versionNumber: 1,
        label: 'Sem 1',
        effectiveFromDateKey: 20261201,
        isActive: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    // 2026-12-07 is Monday
    const entries: TimetableEntry[] = [
      {
        id: 'e1',
        timetableVersionId: 'v1',
        subjectId: 's1',
        dayOfWeek: 1,
        startTimeMinutes: 540,
        endTimeMinutes: 600,
        sessionType: 'LECTURE',
        room: 'Room 204',
        updatedAt: 1,
      },
    ];

    const normal = buildMorningDigestContent({
      dateKey: 20261207,
      subjects: [sub],
      timetableVersions: versions,
      timetableEntries: entries,
      attendanceRecords: [],
      messMeals: [],
      calendarEvents: [],
    });
    expect(normal.body).toContain('Mathematics');
    expect(normal.body).toContain('Room 204');

    const holiday = buildMorningDigestContent({
      dateKey: 20261207,
      subjects: [sub],
      timetableVersions: versions,
      timetableEntries: entries,
      attendanceRecords: [],
      messMeals: [],
      calendarEvents: [
        {
          id: 'h1',
          title: 'Campus Holiday',
          type: 'COLLEGE_HOLIDAY',
          startDateKey: 20261207,
          endDateKey: 20261207,
          updatedAt: 1,
        },
      ],
    });
    expect(holiday.body).toContain('Campus Holiday');
    expect(holiday.body).not.toContain('Mathematics');
  });
});
