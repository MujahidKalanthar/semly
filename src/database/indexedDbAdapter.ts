import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AppMeta,
  AttendanceRecord,
  FoodPreference,
  LocalDocumentMetadata,
  MessMeal,
  StudentProfile,
  SyncOperation,
  TimetableEntry,
  TimetableVersion,
  UserPreferences,
} from '@/types/semly';
import type { AttendanceQueryFilter, SemlyStorageAdapter } from './storage';

const DB_NAME = 'semly_local_db';
const DB_VERSION = 1;

interface StoredDocumentBlob {
  id: string;
  mimeType: string;
  data: ArrayBuffer;
  savedAt: number;
}

interface SemlyIDBSchema extends DBSchema {
  meta: { key: string; value: AppMeta };
  student_profile: { key: string; value: StudentProfile };
  user_preferences: { key: string; value: UserPreferences };
  subjects: { key: string; value: AcademicSubject };
  timetable_versions: { key: string; value: TimetableVersion };
  timetable_entries: {
    key: string;
    value: TimetableEntry;
    indexes: { 'by-version': string; 'by-subject': string; 'by-day': number };
  };
  attendance_records: {
    key: string;
    value: AttendanceRecord;
    indexes: { 'by-subject': string; 'by-date': number };
  };
  calendar_events: { key: string; value: AcademicCalendarEvent };
  mess_meals: {
    key: string;
    value: MessMeal;
    indexes: { 'by-day': number };
  };
  food_preferences: { key: string; value: FoodPreference };
  documents: { key: string; value: LocalDocumentMetadata };
  document_blobs: { key: string; value: StoredDocumentBlob };
  sync_operations: { key: string; value: SyncOperation };
}

export class IndexedDbStorageAdapter implements SemlyStorageAdapter {
  readonly backendName = 'IndexedDB (Web / PWA)';
  private dbPromise: Promise<IDBPDatabase<SemlyIDBSchema>> | null = null;
  private readonly dbName: string;

  constructor(dbName = DB_NAME) {
    this.dbName = dbName;
  }

  private getDb(): Promise<IDBPDatabase<SemlyIDBSchema>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<SemlyIDBSchema>(this.dbName, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains('student_profile')) {
            db.createObjectStore('student_profile', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('user_preferences')) {
            db.createObjectStore('user_preferences', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('subjects')) {
            db.createObjectStore('subjects', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('timetable_versions')) {
            db.createObjectStore('timetable_versions', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('timetable_entries')) {
            const store = db.createObjectStore('timetable_entries', { keyPath: 'id' });
            store.createIndex('by-version', 'timetableVersionId');
            store.createIndex('by-subject', 'subjectId');
            store.createIndex('by-day', 'dayOfWeek');
          }
          if (!db.objectStoreNames.contains('attendance_records')) {
            const store = db.createObjectStore('attendance_records', { keyPath: 'id' });
            store.createIndex('by-subject', 'subjectId');
            store.createIndex('by-date', 'dateKey');
          }
          if (!db.objectStoreNames.contains('calendar_events')) {
            db.createObjectStore('calendar_events', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('mess_meals')) {
            const store = db.createObjectStore('mess_meals', { keyPath: 'id' });
            store.createIndex('by-day', 'dayOfWeek');
          }
          if (!db.objectStoreNames.contains('food_preferences')) {
            db.createObjectStore('food_preferences', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('documents')) {
            db.createObjectStore('documents', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('document_blobs')) {
            db.createObjectStore('document_blobs', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('sync_operations')) {
            db.createObjectStore('sync_operations', { keyPath: 'id' });
          }
        },
      });
    }
    return this.dbPromise;
  }

  async init(): Promise<void> {
    await this.getDb();
  }

  async getMeta(key: string): Promise<string | null> {
    const db = await this.getDb();
    const row = await db.get('meta', key);
    return row?.value ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    const db = await this.getDb();
    await db.put('meta', { key, value });
  }

  async getStudentProfile(): Promise<StudentProfile | null> {
    const db = await this.getDb();
    const all = await db.getAll('student_profile');
    return all[0] ?? null;
  }

  async saveStudentProfile(profile: StudentProfile): Promise<void> {
    const db = await this.getDb();
    await db.put('student_profile', profile);
  }

  async getUserPreferences(): Promise<UserPreferences | null> {
    const db = await this.getDb();
    return (await db.get('user_preferences', 'default')) ?? null;
  }

  async saveUserPreferences(prefs: UserPreferences): Promise<void> {
    const db = await this.getDb();
    await db.put('user_preferences', prefs);
  }

  async listSubjects(): Promise<AcademicSubject[]> {
    const db = await this.getDb();
    const rows = await db.getAll('subjects');
    return rows.sort((a, b) => a.code.localeCompare(b.code));
  }

  async getSubjectById(id: string): Promise<AcademicSubject | null> {
    const db = await this.getDb();
    return (await db.get('subjects', id)) ?? null;
  }

  async upsertSubject(subject: AcademicSubject): Promise<void> {
    const db = await this.getDb();
    await db.put('subjects', subject);
  }

  async deleteSubject(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('subjects', id);
  }

  async listTimetableVersions(): Promise<TimetableVersion[]> {
    const db = await this.getDb();
    const rows = await db.getAll('timetable_versions');
    return rows.sort((a, b) => b.versionNumber - a.versionNumber);
  }

  async upsertTimetableVersion(version: TimetableVersion): Promise<void> {
    const db = await this.getDb();
    await db.put('timetable_versions', version);
  }

  async listTimetableEntries(versionId?: string): Promise<TimetableEntry[]> {
    const db = await this.getDb();
    const rows = versionId
      ? await db.getAllFromIndex('timetable_entries', 'by-version', versionId)
      : await db.getAll('timetable_entries');
    return rows.sort((a, b) =>
      a.dayOfWeek !== b.dayOfWeek
        ? a.dayOfWeek - b.dayOfWeek
        : a.startTimeMinutes - b.startTimeMinutes
    );
  }

  async upsertTimetableEntry(entry: TimetableEntry): Promise<void> {
    const db = await this.getDb();
    await db.put('timetable_entries', entry);
  }

  async deleteTimetableEntry(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('timetable_entries', id);
  }

  async listAttendanceRecords(filter?: AttendanceQueryFilter): Promise<AttendanceRecord[]> {
    const db = await this.getDb();
    let rows: AttendanceRecord[];
    if (filter?.subjectId) {
      rows = await db.getAllFromIndex('attendance_records', 'by-subject', filter.subjectId);
    } else if (filter?.dateKey !== undefined) {
      rows = await db.getAllFromIndex('attendance_records', 'by-date', filter.dateKey);
    } else {
      rows = await db.getAll('attendance_records');
    }

    if (filter?.subjectId && filter?.dateKey !== undefined) {
      rows = rows.filter((r) => r.dateKey === filter.dateKey);
    }

    return rows.sort((a, b) =>
      b.dateKey !== a.dateKey ? b.dateKey - a.dateKey : b.updatedAt - a.updatedAt
    );
  }

  async upsertAttendanceRecord(record: AttendanceRecord): Promise<void> {
    const db = await this.getDb();
    await db.put('attendance_records', record);
  }

  async deleteAttendanceRecord(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('attendance_records', id);
  }

  async listCalendarEvents(): Promise<AcademicCalendarEvent[]> {
    const db = await this.getDb();
    const rows = await db.getAll('calendar_events');
    return rows.sort((a, b) => a.startDateKey - b.startDateKey);
  }

  async upsertCalendarEvent(event: AcademicCalendarEvent): Promise<void> {
    const db = await this.getDb();
    await db.put('calendar_events', event);
  }

  async deleteCalendarEvent(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('calendar_events', id);
  }

  async listMessMeals(): Promise<MessMeal[]> {
    const db = await this.getDb();
    const rows = await db.getAll('mess_meals');
    return rows.sort((a, b) =>
      a.dayOfWeek !== b.dayOfWeek
        ? a.dayOfWeek - b.dayOfWeek
        : a.startTimeMinutes - b.startTimeMinutes
    );
  }

  async upsertMessMeal(meal: MessMeal): Promise<void> {
    const db = await this.getDb();
    await db.put('mess_meals', meal);
  }

  async deleteMessMeal(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('mess_meals', id);
  }

  async listFoodPreferences(): Promise<FoodPreference[]> {
    const db = await this.getDb();
    const rows = await db.getAll('food_preferences');
    return rows.sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async upsertFoodPreference(pref: FoodPreference): Promise<void> {
    const db = await this.getDb();
    await db.put('food_preferences', pref);
  }

  async deleteFoodPreference(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('food_preferences', id);
  }

  async listDocumentMetadata(): Promise<LocalDocumentMetadata[]> {
    const db = await this.getDb();
    const rows = await db.getAll('documents');
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  }

  async saveDocument(meta: LocalDocumentMetadata, blob: Blob): Promise<void> {
    const db = await this.getDb();
    const buffer = await blob.arrayBuffer();
    const tx = db.transaction(['documents', 'document_blobs'], 'readwrite');
    await Promise.all([
      tx.objectStore('documents').put(meta),
      tx.objectStore('document_blobs').put({
        id: meta.id,
        mimeType: meta.mimeType,
        data: buffer,
        savedAt: Date.now(),
      }),
      tx.done,
    ]);
  }

  async getDocumentBlob(docId: string): Promise<Blob | null> {
    const db = await this.getDb();
    const row = await db.get('document_blobs', docId);
    if (!row) return null;
    return new Blob([row.data], { type: row.mimeType });
  }

  async deleteDocument(docId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['documents', 'document_blobs'], 'readwrite');
    await Promise.all([
      tx.objectStore('documents').delete(docId),
      tx.objectStore('document_blobs').delete(docId),
      tx.done,
    ]);
  }

  async listSyncOperations(): Promise<SyncOperation[]> {
    const db = await this.getDb();
    const rows = await db.getAll('sync_operations');
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  }

  async enqueueSyncOperation(op: SyncOperation): Promise<void> {
    const db = await this.getDb();
    await db.put('sync_operations', op);
  }

  async updateSyncOperationStatus(id: string, status: SyncOperation['status']): Promise<void> {
    const db = await this.getDb();
    const existing = await db.get('sync_operations', id);
    if (existing) {
      await db.put('sync_operations', { ...existing, status });
    }
  }

  async deleteSyncOperation(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('sync_operations', id);
  }

  async clearAllData(): Promise<void> {
    const db = await this.getDb();
    const storeNames = [
      'meta',
      'student_profile',
      'user_preferences',
      'subjects',
      'timetable_versions',
      'timetable_entries',
      'attendance_records',
      'calendar_events',
      'mess_meals',
      'food_preferences',
      'documents',
      'document_blobs',
      'sync_operations',
    ] as const;
    const tx = db.transaction(storeNames, 'readwrite');
    await Promise.all([...storeNames.map((name) => tx.objectStore(name).clear()), tx.done]);
  }
}
