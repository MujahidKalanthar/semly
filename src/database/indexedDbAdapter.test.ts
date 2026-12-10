import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { IndexedDbStorageAdapter } from './indexedDbAdapter';
import { resetToDemoData, seedDemoDataIfNeeded } from './seed';
import { SemlyService } from '@/services/semlyService';
import { ensureAccountIsolation } from '@/services/syncService';

describe('IndexedDbStorageAdapter & Demo Seeder', () => {
  it('seeds demo data once without duplicating on subsequent runs', async () => {
    const adapter = new IndexedDbStorageAdapter(`semly_test_${Date.now()}_1`);
    await adapter.init();

    const first = await seedDemoDataIfNeeded(adapter);
    expect(first).toBe(true);

    const subjectsAfterFirst = await adapter.listSubjects();
    expect(subjectsAfterFirst.length).toBe(5);

    const second = await seedDemoDataIfNeeded(adapter);
    expect(second).toBe(false);

    const subjectsAfterSecond = await adapter.listSubjects();
    expect(subjectsAfterSecond.length).toBe(5);
  });

  it('performs CRUD and queries attendance by subject and dateKey', async () => {
    const adapter = new IndexedDbStorageAdapter(`semly_test_${Date.now()}_2`);
    await adapter.init();
    const service = new SemlyService(adapter);

    const sub = await service.saveSubject({
      code: 'CS101',
      name: 'Algorithms',
      instructor: 'Prof. Rao',
      defaultRoom: 'LH-1',
      targetAttendancePercent: 75,
      colorIndex: 0,
    });

    await service.recordAttendance({
      sessionId: 'ses_1',
      subjectId: sub.id,
      dateKey: 20261205,
      status: 'ATTENDED',
      physicallyAttended: true,
      attendanceTaken: true,
      credited: true,
    });

    const bySubject = await adapter.listAttendanceRecords({ subjectId: sub.id });
    expect(bySubject).toHaveLength(1);
    expect(bySubject[0]?.status).toBe('ATTENDED');

    const byDate = await adapter.listAttendanceRecords({ dateKey: 20261205 });
    expect(byDate).toHaveLength(1);

    await service.deleteSubject(sub.id);
    const remaining = await adapter.listSubjects();
    expect(remaining).toHaveLength(0);
  });

  it('stores document metadata separately from document bytes and supports reset', async () => {
    const adapter = new IndexedDbStorageAdapter(`semly_test_${Date.now()}_3`);
    await adapter.init();
    const service = new SemlyService(adapter);

    const file = new File(['hello-timetable'], 'timetable.txt', { type: 'text/plain' });
    const meta = await service.saveLocalDocument(file, 'ACADEMIC');

    const docs = await adapter.listDocumentMetadata();
    expect(docs).toHaveLength(1);
    expect(docs[0]?.displayName).toBe('timetable.txt');

    const blob = await adapter.getDocumentBlob(meta.id);
    expect(blob).not.toBeNull();
    expect(blob?.size).toBe(file.size);

    await resetToDemoData(adapter, false);
    expect(await adapter.listDocumentMetadata()).toHaveLength(0);
    expect((await adapter.listSubjects()).length).toBe(5);
  });

  it('isolates local data when switching to a different cloud user and tracks sync status', async () => {
    const adapter = new IndexedDbStorageAdapter(`semly_test_${Date.now()}_4`);
    await adapter.init();
    const service = new SemlyService(adapter);

    await service.saveSubject({
      code: 'EC301',
      name: 'DSP',
      instructor: 'Dr. Menon',
      defaultRoom: 'LH-204',
      targetAttendancePercent: 75,
      colorIndex: 0,
    });

    const ops = await adapter.listSyncOperations();
    expect(ops).toHaveLength(1);
    expect(ops[0]?.status).toBe('PENDING');

    await adapter.updateSyncOperationStatus(ops[0]!.id, 'SYNCED');
    const updatedOps = await adapter.listSyncOperations();
    expect(updatedOps[0]?.status).toBe('SYNCED');

    const sameUser = await ensureAccountIsolation(adapter, 'user_a');
    expect(sameUser.switchedAccount).toBe(false);
    expect(await adapter.listSubjects()).toHaveLength(1);

    const diffUser = await ensureAccountIsolation(adapter, 'user_b');
    expect(diffUser.switchedAccount).toBe(true);
    expect(await adapter.listSubjects()).toHaveLength(0);
  });
});
