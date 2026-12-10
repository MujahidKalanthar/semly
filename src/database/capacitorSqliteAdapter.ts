import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Directory, Filesystem } from '@capacitor/filesystem';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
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

const DB_NAME = 'semly_native';
const DOCS_DIR = 'semly_documents';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed reading file blob'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Native Android/iOS local-first storage backed by Capacitor SQLite
 * and Capacitor Filesystem (for original uploaded document bytes).
 */
export class CapacitorSqliteStorageAdapter implements SemlyStorageAdapter {
  readonly backendName = 'Capacitor SQLite + Filesystem';
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private db: SQLiteDBConnection | null = null;

  private async getDb(): Promise<SQLiteDBConnection> {
    if (this.db) return this.db;
    const ret = await this.sqlite.checkConnectionsConsistency();
    const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;
    const db =
      ret.result && isConn
        ? await this.sqlite.retrieveConnection(DB_NAME, false)
        : await this.sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
    await db.open();
    await this.createSchema(db);
    this.db = db;
    return db;
  }

  private async createSchema(db: SQLiteDBConnection): Promise<void> {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS kv_records (
        store TEXT NOT NULL,
        id TEXT NOT NULL,
        sort_num INTEGER DEFAULT 0,
        filter_a TEXT DEFAULT '',
        filter_b INTEGER DEFAULT 0,
        payload TEXT NOT NULL,
        PRIMARY KEY (store, id)
      );
      CREATE INDEX IF NOT EXISTS idx_kv_store ON kv_records (store);
      CREATE INDEX IF NOT EXISTS idx_kv_filter ON kv_records (store, filter_a, filter_b);
    `);
  }

  async init(): Promise<void> {
    await this.getDb();
  }

  private async putJson<T>(
    store: string,
    id: string,
    value: T,
    sortNum = 0,
    filterA = '',
    filterB = 0
  ): Promise<void> {
    const db = await this.getDb();
    await db.run(
      `INSERT OR REPLACE INTO kv_records (store, id, sort_num, filter_a, filter_b, payload) VALUES (?, ?, ?, ?, ?, ?)`,
      [store, id, sortNum, filterA, filterB, JSON.stringify(value)]
    );
  }

  private async getJson<T>(store: string, id: string): Promise<T | null> {
    const db = await this.getDb();
    const res = await db.query(`SELECT payload FROM kv_records WHERE store = ? AND id = ?`, [
      store,
      id,
    ]);
    const row = res.values?.[0] as { payload?: string } | undefined;
    return row?.payload ? (JSON.parse(row.payload) as T) : null;
  }

  private async listJson<T>(store: string): Promise<T[]> {
    const db = await this.getDb();
    const res = await db.query(`SELECT payload FROM kv_records WHERE store = ? ORDER BY sort_num ASC`, [
      store,
    ]);
    return (res.values ?? [])
      .map((r) => (r as { payload?: string }).payload)
      .filter((p): p is string => Boolean(p))
      .map((p) => JSON.parse(p) as T);
  }

  private async deleteKey(store: string, id: string): Promise<void> {
    const db = await this.getDb();
    await db.run(`DELETE FROM kv_records WHERE store = ? AND id = ?`, [store, id]);
  }

  async getMeta(key: string): Promise<string | null> {
    const row = await this.getJson<{ key: string; value: string }>('meta', key);
    return row?.value ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.putJson('meta', key, { key, value });
  }

  async getStudentProfile(): Promise<StudentProfile | null> {
    const all = await this.listJson<StudentProfile>('student_profile');
    return all[0] ?? null;
  }

  async saveStudentProfile(profile: StudentProfile): Promise<void> {
    await this.putJson('student_profile', profile.id, profile);
  }

  async getUserPreferences(): Promise<UserPreferences | null> {
    return this.getJson<UserPreferences>('user_preferences', 'default');
  }

  async saveUserPreferences(prefs: UserPreferences): Promise<void> {
    await this.putJson('user_preferences', prefs.id, prefs);
  }

  async listSubjects(): Promise<AcademicSubject[]> {
    const list = await this.listJson<AcademicSubject>('subjects');
    return list.sort((a, b) => a.code.localeCompare(b.code));
  }

  async getSubjectById(id: string): Promise<AcademicSubject | null> {
    return this.getJson<AcademicSubject>('subjects', id);
  }

  async upsertSubject(subject: AcademicSubject): Promise<void> {
    await this.putJson('subjects', subject.id, subject);
  }

  async deleteSubject(id: string): Promise<void> {
    await this.deleteKey('subjects', id);
  }

  async listTimetableVersions(): Promise<TimetableVersion[]> {
    const list = await this.listJson<TimetableVersion>('timetable_versions');
    return list.sort((a, b) => b.versionNumber - a.versionNumber);
  }

  async upsertTimetableVersion(version: TimetableVersion): Promise<void> {
    await this.putJson('timetable_versions', version.id, version, version.versionNumber);
  }

  async listTimetableEntries(versionId?: string): Promise<TimetableEntry[]> {
    const list = await this.listJson<TimetableEntry>('timetable_entries');
    const filtered = versionId ? list.filter((e) => e.timetableVersionId === versionId) : list;
    return filtered.sort((a, b) =>
      a.dayOfWeek !== b.dayOfWeek
        ? a.dayOfWeek - b.dayOfWeek
        : a.startTimeMinutes - b.startTimeMinutes
    );
  }

  async upsertTimetableEntry(entry: TimetableEntry): Promise<void> {
    await this.putJson(
      'timetable_entries',
      entry.id,
      entry,
      entry.dayOfWeek * 1440 + entry.startTimeMinutes,
      entry.timetableVersionId,
      entry.dayOfWeek
    );
  }

  async deleteTimetableEntry(id: string): Promise<void> {
    await this.deleteKey('timetable_entries', id);
  }

  async listAttendanceRecords(filter?: AttendanceQueryFilter): Promise<AttendanceRecord[]> {
    let list = await this.listJson<AttendanceRecord>('attendance_records');
    if (filter?.subjectId) {
      list = list.filter((r) => r.subjectId === filter.subjectId);
    }
    if (filter?.dateKey !== undefined) {
      list = list.filter((r) => r.dateKey === filter.dateKey);
    }
    return list.sort((a, b) =>
      b.dateKey !== a.dateKey ? b.dateKey - a.dateKey : b.updatedAt - a.updatedAt
    );
  }

  async upsertAttendanceRecord(record: AttendanceRecord): Promise<void> {
    await this.putJson(
      'attendance_records',
      record.id,
      record,
      record.dateKey,
      record.subjectId,
      record.dateKey
    );
  }

  async deleteAttendanceRecord(id: string): Promise<void> {
    await this.deleteKey('attendance_records', id);
  }

  async listCalendarEvents(): Promise<AcademicCalendarEvent[]> {
    const list = await this.listJson<AcademicCalendarEvent>('calendar_events');
    return list.sort((a, b) => a.startDateKey - b.startDateKey);
  }

  async upsertCalendarEvent(event: AcademicCalendarEvent): Promise<void> {
    await this.putJson('calendar_events', event.id, event, event.startDateKey);
  }

  async deleteCalendarEvent(id: string): Promise<void> {
    await this.deleteKey('calendar_events', id);
  }

  async listMessMeals(): Promise<MessMeal[]> {
    const list = await this.listJson<MessMeal>('mess_meals');
    return list.sort((a, b) =>
      a.dayOfWeek !== b.dayOfWeek
        ? a.dayOfWeek - b.dayOfWeek
        : a.startTimeMinutes - b.startTimeMinutes
    );
  }

  async upsertMessMeal(meal: MessMeal): Promise<void> {
    await this.putJson(
      'mess_meals',
      meal.id,
      meal,
      meal.dayOfWeek * 1440 + meal.startTimeMinutes
    );
  }

  async deleteMessMeal(id: string): Promise<void> {
    await this.deleteKey('mess_meals', id);
  }

  async listFoodPreferences(): Promise<FoodPreference[]> {
    const list = await this.listJson<FoodPreference>('food_preferences');
    return list.sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async upsertFoodPreference(pref: FoodPreference): Promise<void> {
    await this.putJson('food_preferences', pref.id, pref);
  }

  async deleteFoodPreference(id: string): Promise<void> {
    await this.deleteKey('food_preferences', id);
  }

  async listDocumentMetadata(): Promise<LocalDocumentMetadata[]> {
    const list = await this.listJson<LocalDocumentMetadata>('documents');
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  async saveDocument(meta: LocalDocumentMetadata, blob: Blob): Promise<void> {
    const base64 = await blobToBase64(blob);
    const ext = meta.mimeType.includes('pdf')
      ? 'pdf'
      : meta.mimeType.includes('png')
        ? 'png'
        : 'jpg';
    const path = `${DOCS_DIR}/${meta.id}.${ext}`;
    await Filesystem.writeFile({
      path,
      data: base64,
      directory: Directory.Data,
      recursive: true,
    });
    const storedMeta: LocalDocumentMetadata = {
      ...meta,
      storageBackend: 'capacitor-filesystem',
      localUri: path,
    };
    await this.putJson('documents', meta.id, storedMeta, -meta.createdAt);
  }

  async getDocumentBlob(docId: string): Promise<Blob | null> {
    const meta = await this.getJson<LocalDocumentMetadata>('documents', docId);
    if (!meta?.localUri) return null;
    try {
      const file = await Filesystem.readFile({
        path: meta.localUri,
        directory: Directory.Data,
      });
      if (typeof file.data === 'string') {
        return base64ToBlob(file.data, meta.mimeType);
      }
      return file.data;
    } catch {
      return null;
    }
  }

  async deleteDocument(docId: string): Promise<void> {
    const meta = await this.getJson<LocalDocumentMetadata>('documents', docId);
    if (meta?.localUri) {
      try {
        await Filesystem.deleteFile({ path: meta.localUri, directory: Directory.Data });
      } catch {
        // File may already be missing on disk
      }
    }
    await this.deleteKey('documents', docId);
  }

  async listSyncOperations(): Promise<SyncOperation[]> {
    const list = await this.listJson<SyncOperation>('sync_operations');
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  async enqueueSyncOperation(op: SyncOperation): Promise<void> {
    await this.putJson('sync_operations', op.id, op, -op.createdAt);
  }

  async updateSyncOperationStatus(id: string, status: SyncOperation['status']): Promise<void> {
    const existing = await this.getJson<SyncOperation>('sync_operations', id);
    if (existing) {
      await this.putJson('sync_operations', id, { ...existing, status }, -existing.createdAt);
    }
  }

  async deleteSyncOperation(id: string): Promise<void> {
    await this.deleteKey('sync_operations', id);
  }

  async clearAllData(): Promise<void> {
    const db = await this.getDb();
    const docs = await this.listDocumentMetadata();
    await Promise.all(
      docs.map(async (d) => {
        if (d.localUri) {
          try {
            await Filesystem.deleteFile({ path: d.localUri, directory: Directory.Data });
          } catch {
            // Ignore missing file
          }
        }
      })
    );
    await db.execute(`DELETE FROM kv_records;`);
  }
}
