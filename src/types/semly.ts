export type ThemeMode = 'system' | 'light' | 'dark';

export type SessionType = 'LECTURE' | 'LAB' | 'TUTORIAL' | 'ELECTIVE';

export type AttendanceStatus =
  | 'ATTENDED'
  | 'MISSED'
  | 'ATTENDANCE_NOT_TAKEN'
  | 'UNCERTAIN'
  | 'PENDING'
  | 'CANCELLED'
  | 'RESCHEDULED';

export type ExceptionType =
  | 'COLLEGE_HOLIDAY'
  | 'NATIONAL_HOLIDAY'
  | 'DEPARTMENT_HOLIDAY'
  | 'MID_SEM_EXAM'
  | 'END_SEM_EXAM'
  | 'CLASS_CANCELLED'
  | 'RESCHEDULED_LECTURE'
  | 'SPECIAL_CLASS';

export type MealCategory = 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';

export type DocumentModule = 'ACADEMIC' | 'MESS';

export type SyncStatus = 'PENDING' | 'SYNCED' | 'CONFLICT';

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  institution: string;
  department: string;
  academicYear: string;
  currentSemester: string;
  section: string;
  defaultThresholdPercent: number;
  onboardingCompleted: boolean;
  isDemoData: boolean;
  updatedAt: number;
}

export type NotificationMode = 'MORNING_DIGEST' | 'INDIVIDUAL_REMINDERS';

export interface UserPreferences {
  id: string; // 'default'
  themeMode: ThemeMode;
  notificationMode?: NotificationMode;
  morningDigestHour?: number;
  morningDigestMinute?: number;
  classLeadMinutes?: number;
  notificationsSilent?: boolean;
  dailyCheckInEnabled: boolean;
  dailyCheckInHour: number;
  dailyCheckInMinute: number;
  incompleteCheckInReminderEnabled: boolean;
  upcomingClassReminderEnabled: boolean;
  breakfastReminderEnabled: boolean;
  lunchReminderEnabled: boolean;
  snacksReminderEnabled: boolean;
  dinnerReminderEnabled: boolean;
  favouriteDishAlertEnabled: boolean;
  mealLeadMinutes: number;
  updatedAt: number;
}

export interface AcademicSubject {
  id: string;
  code: string;
  name: string;
  instructor: string;
  defaultRoom: string;
  targetAttendancePercent: number;
  attendanceExempt?: boolean;
  colorIndex: number;
  updatedAt: number;
}

export interface TimetableVersion {
  id: string;
  versionNumber: number;
  label: string;
  effectiveFromDateKey: number; // YYYYMMDD
  isActive: boolean;
  sourceDocumentId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface TimetableEntry {
  id: string;
  timetableVersionId: string;
  subjectId: string;
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
  startTimeMinutes: number;
  endTimeMinutes: number;
  sessionType: SessionType;
  room: string;
  instructorOverride?: string;
  electiveTag?: string;
  sectionTag?: string;
  labGroupTag?: string;
  isElective?: boolean;
  isUncertain?: boolean;
  recurrenceNote?: string;
  attendanceWeight?: number; // e.g., 1 for lecture, 2 for 2-period lab
  updatedAt: number;
}

export interface AttendanceAuditEntry {
  timestamp: number;
  status: AttendanceStatus;
  physicallyAttended: boolean;
  credited: boolean;
  note?: string;
}

export type AttendanceCategory = 'THEORY' | 'LAB';

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  subjectId: string;
  dateKey: number; // YYYYMMDD
  status: AttendanceStatus;
  physicallyAttended: boolean;
  attendanceTaken: boolean;
  credited: boolean;
  weight?: number; // Attendance periods/units for this session (default 1)
  attendanceCategory?: AttendanceCategory;
  notes?: string;
  historySummary?: string;
  auditTrail?: AttendanceAuditEntry[];
  updatedAt: number;
}

export interface AcademicCalendarEvent {
  id: string;
  title: string;
  type: ExceptionType;
  startDateKey: number; // YYYYMMDD
  endDateKey: number; // YYYYMMDD
  subjectId?: string | null;
  startTimeMinutes?: number | null;
  endTimeMinutes?: number | null;
  room?: string;
  attendanceWeight?: number;
  note?: string;
  updatedAt: number;
}

export interface FoodItem {
  name: string;
  isSpecial: boolean;
  isVeg: boolean;
}

export interface MessMeal {
  id: string;
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
  category: MealCategory;
  startTimeMinutes: number;
  endTimeMinutes: number;
  items: FoodItem[];
  updatedAt: number;
}

export interface FoodPreference {
  id: string;
  dishNameNormalized: string;
  displayName: string;
  isFavourite: boolean;
  notifyOnAppearance: boolean;
  updatedAt: number;
}

export interface LocalDocumentMetadata {
  id: string;
  module: DocumentModule;
  displayName: string;
  mimeType: string;
  sizeBytes: number;
  storageBackend: 'indexeddb' | 'capacitor-filesystem';
  localUri?: string; // Native filesystem path when on Capacitor
  aiProcessed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SyncOperation {
  id: string;
  entityType: string;
  entityId: string;
  action: 'UPSERT' | 'DELETE';
  payloadJson: string;
  status: SyncStatus;
  createdAt: number;
}

export interface SyncConflict {
  id: string;
  entityType:
    | 'StudentProfile'
    | 'UserPreferences'
    | 'AcademicSubject'
    | 'TimetableVersion'
    | 'TimetableEntry'
    | 'AttendanceRecord'
    | 'AcademicCalendarEvent'
    | 'MessMeal'
    | 'FoodPreference';
  entityId: string;
  label: string;
  localUpdatedAt: number;
  cloudUpdatedAt: number;
  localSummary: string;
  cloudSummary: string;
  localData: unknown;
  cloudData: unknown;
}

export interface SyncRunResult {
  pushedCount: number;
  pulledCount: number;
  conflicts: SyncConflict[];
  lastSyncedAt: number;
  error?: string;
}

export interface AppMeta {
  key: string;
  value: string;
}

export type SemlyNavTab = 'home' | 'academic' | 'attendance' | 'mess' | 'profile';
