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

export interface AttendanceQueryFilter {
  subjectId?: string;
  dateKey?: number;
}

export interface SemlyStorageAdapter {
  readonly backendName: string;
  init(): Promise<void>;

  // Key-value app metadata (e.g., demo_seeded)
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;

  // Profile & Preferences
  getStudentProfile(): Promise<StudentProfile | null>;
  saveStudentProfile(profile: StudentProfile): Promise<void>;
  getUserPreferences(): Promise<UserPreferences | null>;
  saveUserPreferences(prefs: UserPreferences): Promise<void>;

  // Subjects
  listSubjects(): Promise<AcademicSubject[]>;
  getSubjectById(id: string): Promise<AcademicSubject | null>;
  upsertSubject(subject: AcademicSubject): Promise<void>;
  deleteSubject(id: string): Promise<void>;

  // Timetable Versions & Entries
  listTimetableVersions(): Promise<TimetableVersion[]>;
  upsertTimetableVersion(version: TimetableVersion): Promise<void>;
  listTimetableEntries(versionId?: string): Promise<TimetableEntry[]>;
  upsertTimetableEntry(entry: TimetableEntry): Promise<void>;
  deleteTimetableEntry(id: string): Promise<void>;

  // Attendance Records
  listAttendanceRecords(filter?: AttendanceQueryFilter): Promise<AttendanceRecord[]>;
  upsertAttendanceRecord(record: AttendanceRecord): Promise<void>;
  deleteAttendanceRecord(id: string): Promise<void>;

  // Academic Calendar Events
  listCalendarEvents(): Promise<AcademicCalendarEvent[]>;
  upsertCalendarEvent(event: AcademicCalendarEvent): Promise<void>;
  deleteCalendarEvent(id: string): Promise<void>;

  // Mess Meals & Favourite Dishes
  listMessMeals(): Promise<MessMeal[]>;
  upsertMessMeal(meal: MessMeal): Promise<void>;
  deleteMessMeal(id: string): Promise<void>;
  listFoodPreferences(): Promise<FoodPreference[]>;
  upsertFoodPreference(pref: FoodPreference): Promise<void>;
  deleteFoodPreference(id: string): Promise<void>;

  // Local Documents (metadata separated from bytes)
  listDocumentMetadata(): Promise<LocalDocumentMetadata[]>;
  saveDocument(meta: LocalDocumentMetadata, blob: Blob): Promise<void>;
  getDocumentBlob(docId: string): Promise<Blob | null>;
  deleteDocument(docId: string): Promise<void>;

  // Offline Sync Queue (for Phase 2 Supabase sync)
  listSyncOperations(): Promise<SyncOperation[]>;
  enqueueSyncOperation(op: SyncOperation): Promise<void>;
  updateSyncOperationStatus(id: string, status: SyncOperation['status']): Promise<void>;
  deleteSyncOperation(id: string): Promise<void>;

  // Full local wipe (used for Demo Data Reset)
  clearAllData(): Promise<void>;
}
