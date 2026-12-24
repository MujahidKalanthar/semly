import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { IndexedDbStorageAdapter } from '@/database/indexedDbAdapter';
import { seedDemoDataIfNeeded } from '@/database/seed';
import {
  buildDailyScheduleAndCheckIn,
  calculateSubjectAttendance,
} from '@/domain/attendanceEngine';
import { findUpcomingFavouriteMatches } from '@/domain/messMatcher';
import { SemlyService } from '@/services/semlyService';

describe('SEMLY End-to-End Student Journeys (Local-First)', () => {
  it('validates Journeys 1-6 across persistence, attendance, calendar exceptions, mess, and offline queue', async () => {
    const dbName = `semly_e2e_${Date.now()}`;
    const adapter = new IndexedDbStorageAdapter(dbName);
    await adapter.init();
    await seedDemoDataIfNeeded(adapter);
    const service = new SemlyService(adapter);

    // Journey 1: New student completes profile & adds a subject + class
    const existingProfile = await adapter.getStudentProfile();
    expect(existingProfile).not.toBeNull();
    await service.updateProfile({
      ...existingProfile!,
      name: 'Riya Sharma',
      onboardingCompleted: true,
      isDemoData: false,
    });

    const sub = await service.saveSubject({
      code: 'CS401',
      name: 'Distributed Systems',
      instructor: 'Dr. Iyer',
      defaultRoom: 'CS-102',
      targetAttendancePercent: 75,
      colorIndex: 0,
    });

    const versions = await adapter.listTimetableVersions();
    const activeVersion = versions.find((v) => v.isActive)!;
    // 2026-12-07 is Monday (dayOfWeek = 1)
    const entry = await service.saveTimetableEntry({
      timetableVersionId: activeVersion.id,
      subjectId: sub.id,
      dayOfWeek: 1,
      startTimeMinutes: 600,
      endTimeMinutes: 660,
      sessionType: 'LECTURE',
      room: 'CS-102',
      attendanceWeight: 1,
    });

    // Journey 2: Daily academic check-in & subject attendance calculation
    await service.recordAttendance({
      sessionId: entry.id,
      subjectId: sub.id,
      dateKey: 20261207,
      status: 'ATTENDED',
      physicallyAttended: true,
      attendanceTaken: true,
      credited: true,
      weight: 1,
    });

    const records = await adapter.listAttendanceRecords({ subjectId: sub.id });
    const summary = calculateSubjectAttendance(sub, records, 75);
    expect(summary.conductedUnits).toBe(1);
    expect(summary.creditedUnits).toBe(1);
    expect(summary.percentage).toBe(100);

    // Journey 3: Academic calendar holiday & special class affect schedule
    await service.saveCalendarEvent({
      title: 'Winter Convocation',
      type: 'COLLEGE_HOLIDAY',
      startDateKey: 20261214,
      endDateKey: 20261214,
    });
    const holidaySched = buildDailyScheduleAndCheckIn({
      dateKey: 20261214,
      versions: await adapter.listTimetableVersions(),
      entries: await adapter.listTimetableEntries(),
      subjects: await adapter.listSubjects(),
      records: await adapter.listAttendanceRecords(),
      events: await adapter.listCalendarEvents(),
    });
    expect(holidaySched.blockingException?.title).toBe('Winter Convocation');
    expect(holidaySched.items).toHaveLength(0);

    // Journey 4: Mess menu & favourite dish matching
    await service.toggleFavouriteDish('Samosa');
    const favMatches = findUpcomingFavouriteMatches(
      await adapter.listMessMeals(),
      await adapter.listFoodPreferences(),
      0,
      20261207 // Monday has Samosa for Snacks in DemoDataSeeder
    );
    expect(favMatches.some((m) => m.dishName === 'Samosa')).toBe(true);

    // Journey 5 & 6: Re-open storage (simulated restart) and verify offline sync queue retained
    const reopened = new IndexedDbStorageAdapter(dbName);
    await reopened.init();
    const persistedProfile = await reopened.getStudentProfile();
    expect(persistedProfile?.name).toBe('Riya Sharma');
    const pendingOps = await reopened.listSyncOperations();
    expect(pendingOps.filter((op) => op.status === 'PENDING').length).toBeGreaterThanOrEqual(4);
  });
});
