import type { SupabaseClient } from '@supabase/supabase-js';
import type { SemlyStorageAdapter } from '@/database/storage';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceRecord,
  FoodItem,
  FoodPreference,
  MessMeal,
  StudentProfile,
  SyncConflict,
  SyncRunResult,
  TimetableEntry,
  TimetableVersion,
  UserPreferences,
} from '@/types/semly';

const META_ACTIVE_CLOUD_USER = 'semly_active_cloud_user_id';
const META_LAST_SYNC_AT = 'semly_last_sync_at';
const META_SYNC_CONFLICTS = 'semly_sync_conflicts_v1';

export async function getStoredConflicts(storage: SemlyStorageAdapter): Promise<SyncConflict[]> {
  const raw = await storage.getMeta(META_SYNC_CONFLICTS);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as SyncConflict[];
  } catch {
    return [];
  }
}

async function saveStoredConflicts(
  storage: SemlyStorageAdapter,
  conflicts: SyncConflict[]
): Promise<void> {
  await storage.setMeta(META_SYNC_CONFLICTS, JSON.stringify(conflicts));
}

export async function getLastSyncAt(storage: SemlyStorageAdapter): Promise<number | null> {
  const raw = await storage.getMeta(META_LAST_SYNC_AT);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export async function getActiveCloudUserId(storage: SemlyStorageAdapter): Promise<string | null> {
  return storage.getMeta(META_ACTIVE_CLOUD_USER);
}

/**
 * Ensures local data isolation when switching between different authenticated students.
 * Never deletes local data on logout; only clears if a DIFFERENT user logs in.
 */
export async function ensureAccountIsolation(
  storage: SemlyStorageAdapter,
  newUserId: string
): Promise<{ switchedAccount: boolean }> {
  const prevUserId = await storage.getMeta(META_ACTIVE_CLOUD_USER);
  if (prevUserId && prevUserId !== newUserId) {
    await storage.clearAllData();
    await storage.setMeta(META_ACTIVE_CLOUD_USER, newUserId);
    return { switchedAccount: true };
  }
  if (!prevUserId) {
    await storage.setMeta(META_ACTIVE_CLOUD_USER, newUserId);
  }
  return { switchedAccount: false };
}

function mapProfileToRow(userId: string, p: StudentProfile) {
  return {
    user_id: userId,
    name: p.name,
    email: p.email,
    institution: p.institution,
    department: p.department,
    academic_year: p.academicYear,
    current_semester: p.currentSemester,
    section: p.section,
    default_threshold_percent: p.defaultThresholdPercent,
    onboarding_completed: p.onboardingCompleted,
    updated_at_ms: p.updatedAt,
  };
}

function mapRowToProfile(row: Record<string, unknown>, existingId = 'local_student'): StudentProfile {
  return {
    id: existingId,
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    institution: String(row.institution ?? ''),
    department: String(row.department ?? ''),
    academicYear: String(row.academic_year ?? ''),
    currentSemester: String(row.current_semester ?? ''),
    section: String(row.section ?? ''),
    defaultThresholdPercent: Number(row.default_threshold_percent ?? 75),
    onboardingCompleted: Boolean(row.onboarding_completed ?? true),
    isDemoData: false,
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapPrefsToRow(userId: string, p: UserPreferences) {
  return {
    user_id: userId,
    theme_mode: p.themeMode,
    notification_mode: p.notificationMode ?? 'MORNING_DIGEST',
    morning_digest_hour: p.morningDigestHour ?? 7,
    morning_digest_minute: p.morningDigestMinute ?? 30,
    class_lead_minutes: p.classLeadMinutes ?? 10,
    notifications_silent: p.notificationsSilent ?? true,
    daily_checkin_enabled: p.dailyCheckInEnabled,
    daily_checkin_hour: p.dailyCheckInHour,
    daily_checkin_minute: p.dailyCheckInMinute,
    incomplete_checkin_reminder_enabled: p.incompleteCheckInReminderEnabled,
    upcoming_class_reminder_enabled: p.upcomingClassReminderEnabled,
    breakfast_reminder_enabled: p.breakfastReminderEnabled,
    lunch_reminder_enabled: p.lunchReminderEnabled,
    snacks_reminder_enabled: p.snacksReminderEnabled,
    dinner_reminder_enabled: p.dinnerReminderEnabled,
    favourite_dish_alert_enabled: p.favouriteDishAlertEnabled,
    meal_lead_minutes: p.mealLeadMinutes,
    updated_at_ms: p.updatedAt,
  };
}

function mapRowToPrefs(row: Record<string, unknown>): UserPreferences {
  return {
    id: 'default',
    themeMode: (row.theme_mode as UserPreferences['themeMode']) ?? 'system',
    notificationMode:
      (row.notification_mode as UserPreferences['notificationMode']) ?? 'MORNING_DIGEST',
    morningDigestHour: Number(row.morning_digest_hour ?? 7),
    morningDigestMinute: Number(row.morning_digest_minute ?? 30),
    classLeadMinutes: Number(row.class_lead_minutes ?? 10),
    notificationsSilent: Boolean(row.notifications_silent ?? true),
    dailyCheckInEnabled: Boolean(row.daily_checkin_enabled ?? true),
    dailyCheckInHour: Number(row.daily_checkin_hour ?? 19),
    dailyCheckInMinute: Number(row.daily_checkin_minute ?? 30),
    incompleteCheckInReminderEnabled: Boolean(row.incomplete_checkin_reminder_enabled ?? true),
    upcomingClassReminderEnabled: Boolean(row.upcoming_class_reminder_enabled ?? false),
    breakfastReminderEnabled: Boolean(row.breakfast_reminder_enabled ?? true),
    lunchReminderEnabled: Boolean(row.lunch_reminder_enabled ?? true),
    snacksReminderEnabled: Boolean(row.snacks_reminder_enabled ?? false),
    dinnerReminderEnabled: Boolean(row.dinner_reminder_enabled ?? true),
    favouriteDishAlertEnabled: Boolean(row.favourite_dish_alert_enabled ?? true),
    mealLeadMinutes: Number(row.meal_lead_minutes ?? 30),
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapSubjectToRow(userId: string, s: AcademicSubject) {
  return {
    user_id: userId,
    id: s.id,
    code: s.code,
    name: s.name,
    instructor: s.instructor,
    default_room: s.defaultRoom,
    target_attendance_percent: s.targetAttendancePercent,
    attendance_exempt: Boolean(s.attendanceExempt),
    color_index: s.colorIndex,
    updated_at_ms: s.updatedAt,
  };
}

function mapRowToSubject(row: Record<string, unknown>): AcademicSubject {
  return {
    id: String(row.id),
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    instructor: String(row.instructor ?? ''),
    defaultRoom: String(row.default_room ?? ''),
    targetAttendancePercent: Number(row.target_attendance_percent ?? 75),
    attendanceExempt: Boolean(row.attendance_exempt ?? false),
    colorIndex: Number(row.color_index ?? 0),
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapVersionToRow(userId: string, v: TimetableVersion) {
  return {
    user_id: userId,
    id: v.id,
    version_number: v.versionNumber,
    label: v.label,
    effective_from_date_key: v.effectiveFromDateKey,
    is_active: v.isActive,
    source_document_id: v.sourceDocumentId ?? null,
    created_at_ms: v.createdAt,
    updated_at_ms: v.updatedAt,
  };
}

function mapRowToVersion(row: Record<string, unknown>): TimetableVersion {
  return {
    id: String(row.id),
    versionNumber: Number(row.version_number ?? 1),
    label: String(row.label ?? ''),
    effectiveFromDateKey: Number(row.effective_from_date_key ?? 20260101),
    isActive: Boolean(row.is_active ?? true),
    sourceDocumentId: (row.source_document_id as string | null) ?? null,
    createdAt: Number(row.created_at_ms ?? Date.now()),
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapEntryToRow(userId: string, e: TimetableEntry) {
  return {
    user_id: userId,
    id: e.id,
    timetable_version_id: e.timetableVersionId,
    subject_id: e.subjectId,
    day_of_week: e.dayOfWeek,
    start_time_minutes: e.startTimeMinutes,
    end_time_minutes: e.endTimeMinutes,
    session_type: e.sessionType,
    room: e.room,
    instructor_override: e.instructorOverride ?? '',
    elective_tag: e.electiveTag ?? '',
    section_tag: e.sectionTag ?? '',
    lab_group_tag: e.labGroupTag ?? '',
    is_elective: Boolean(e.isElective),
    is_uncertain: Boolean(e.isUncertain),
    recurrence_note: e.recurrenceNote ?? 'Weekly',
    attendance_weight: Math.max(1, e.attendanceWeight ?? 1),
    updated_at_ms: e.updatedAt,
  };
}

function mapRowToEntry(row: Record<string, unknown>): TimetableEntry {
  return {
    id: String(row.id),
    timetableVersionId: String(row.timetable_version_id),
    subjectId: String(row.subject_id),
    dayOfWeek: Number(row.day_of_week),
    startTimeMinutes: Number(row.start_time_minutes),
    endTimeMinutes: Number(row.end_time_minutes),
    sessionType: row.session_type as TimetableEntry['sessionType'],
    room: String(row.room ?? ''),
    instructorOverride: String(row.instructor_override ?? ''),
    electiveTag: String(row.elective_tag ?? ''),
    sectionTag: String(row.section_tag ?? ''),
    labGroupTag: String(row.lab_group_tag ?? ''),
    isElective: Boolean(row.is_elective),
    isUncertain: Boolean(row.is_uncertain),
    recurrenceNote: String(row.recurrence_note ?? 'Weekly'),
    attendanceWeight: Number(row.attendance_weight ?? 1),
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapAttendanceToRow(userId: string, r: AttendanceRecord) {
  return {
    user_id: userId,
    id: r.id,
    session_id: r.sessionId,
    subject_id: r.subjectId,
    date_key: r.dateKey,
    status: r.status,
    physically_attended: r.physicallyAttended,
    attendance_taken: r.attendanceTaken,
    credited: r.credited,
    weight: Math.max(1, r.weight ?? 1),
    attendance_category: r.attendanceCategory ?? null,
    notes: r.notes ?? '',
    history_summary: r.historySummary ?? '',
    audit_trail: r.auditTrail ?? [],
    updated_at_ms: r.updatedAt,
  };
}

function mapRowToAttendance(row: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    subjectId: String(row.subject_id),
    dateKey: Number(row.date_key),
    status: row.status as AttendanceRecord['status'],
    physicallyAttended: Boolean(row.physically_attended),
    attendanceTaken: Boolean(row.attendance_taken),
    credited: Boolean(row.credited),
    weight: Number(row.weight ?? 1),
    attendanceCategory:
      row.attendance_category === 'LAB' || row.attendance_category === 'THEORY'
        ? row.attendance_category
        : undefined,
    notes: String(row.notes ?? ''),
    historySummary: String(row.history_summary ?? ''),
    auditTrail: Array.isArray(row.audit_trail)
      ? (row.audit_trail as AttendanceRecord['auditTrail'])
      : undefined,
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapEventToRow(userId: string, ev: AcademicCalendarEvent) {
  return {
    user_id: userId,
    id: ev.id,
    title: ev.title,
    type: ev.type,
    start_date_key: ev.startDateKey,
    end_date_key: ev.endDateKey,
    subject_id: ev.subjectId ?? null,
    start_time_minutes: ev.startTimeMinutes ?? null,
    end_time_minutes: ev.endTimeMinutes ?? null,
    room: ev.room ?? '',
    attendance_weight: Math.max(1, ev.attendanceWeight ?? 1),
    note: ev.note ?? '',
    updated_at_ms: ev.updatedAt,
  };
}

function mapRowToEvent(row: Record<string, unknown>): AcademicCalendarEvent {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    type: row.type as AcademicCalendarEvent['type'],
    startDateKey: Number(row.start_date_key),
    endDateKey: Number(row.end_date_key),
    subjectId: (row.subject_id as string | null) ?? null,
    startTimeMinutes:
      typeof row.start_time_minutes === 'number' ? row.start_time_minutes : null,
    endTimeMinutes: typeof row.end_time_minutes === 'number' ? row.end_time_minutes : null,
    room: String(row.room ?? ''),
    attendanceWeight: Number(row.attendance_weight ?? 1),
    note: String(row.note ?? ''),
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapMealToRow(userId: string, m: MessMeal) {
  return {
    user_id: userId,
    id: m.id,
    day_of_week: m.dayOfWeek,
    category: m.category,
    start_time_minutes: m.startTimeMinutes,
    end_time_minutes: m.endTimeMinutes,
    items: m.items,
    updated_at_ms: m.updatedAt,
  };
}

function mapRowToMeal(row: Record<string, unknown>): MessMeal {
  return {
    id: String(row.id),
    dayOfWeek: Number(row.day_of_week),
    category: row.category as MessMeal['category'],
    startTimeMinutes: Number(row.start_time_minutes),
    endTimeMinutes: Number(row.end_time_minutes),
    items: (row.items as FoodItem[]) ?? [],
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

function mapFoodPrefToRow(userId: string, f: FoodPreference) {
  return {
    user_id: userId,
    id: f.id,
    dish_name_normalized: f.dishNameNormalized,
    display_name: f.displayName,
    is_favourite: f.isFavourite,
    notify_on_appearance: f.notifyOnAppearance,
    updated_at_ms: f.updatedAt,
  };
}

function mapRowToFoodPref(row: Record<string, unknown>): FoodPreference {
  return {
    id: String(row.id),
    dishNameNormalized: String(row.dish_name_normalized),
    displayName: String(row.display_name),
    isFavourite: Boolean(row.is_favourite),
    notifyOnAppearance: Boolean(row.notify_on_appearance),
    updatedAt: Number(row.updated_at_ms ?? Date.now()),
  };
}

async function pushEntityToCloud(
  supabase: SupabaseClient,
  userId: string,
  entityType: string,
  entityId: string,
  action: 'UPSERT' | 'DELETE',
  payload: unknown
): Promise<void> {
  const tableMap: Record<string, string> = {
    StudentProfile: 'profiles',
    UserPreferences: 'user_preferences',
    AcademicSubject: 'subjects',
    TimetableVersion: 'timetable_versions',
    TimetableEntry: 'timetable_entries',
    AttendanceRecord: 'attendance_records',
    AcademicCalendarEvent: 'academic_calendar_events',
    MessMeal: 'mess_meals',
    FoodPreference: 'food_preferences',
  };

  const table = tableMap[entityType];
  if (!table) return;

  if (action === 'DELETE') {
    const { error } = await supabase.from(table).delete().match({ user_id: userId, id: entityId });
    if (error) throw new Error(error.message);
    return;
  }

  let row: Record<string, unknown>;
  let onConflict = 'user_id,id';

  switch (entityType) {
    case 'StudentProfile':
      row = mapProfileToRow(userId, payload as StudentProfile);
      onConflict = 'user_id';
      break;
    case 'UserPreferences':
      row = mapPrefsToRow(userId, payload as UserPreferences);
      onConflict = 'user_id';
      break;
    case 'AcademicSubject':
      row = mapSubjectToRow(userId, payload as AcademicSubject);
      break;
    case 'TimetableVersion':
      row = mapVersionToRow(userId, payload as TimetableVersion);
      break;
    case 'TimetableEntry':
      row = mapEntryToRow(userId, payload as TimetableEntry);
      break;
    case 'AttendanceRecord':
      row = mapAttendanceToRow(userId, payload as AttendanceRecord);
      break;
    case 'AcademicCalendarEvent':
      row = mapEventToRow(userId, payload as AcademicCalendarEvent);
      break;
    case 'MessMeal':
      row = mapMealToRow(userId, payload as MessMeal);
      break;
    case 'FoodPreference':
      row = mapFoodPrefToRow(userId, payload as FoodPreference);
      break;
    default:
      return;
  }

  const { error } = await supabase.from(table).upsert(row, { onConflict });
  if (error) throw new Error(error.message);
}

/**
 * Runs bidirectional local-first synchronization:
 * 1. Account isolation check
 * 2. Initial demo-data vs cloud-data reconciliation
 * 3. Outgoing queue push (idempotent)
 * 4. Incoming cloud pull with explicit conflict detection (never silently overwrites pending local changes)
 */
export async function runCloudSync(
  supabase: SupabaseClient,
  storage: SemlyStorageAdapter,
  userId: string
): Promise<SyncRunResult> {
  await ensureAccountIsolation(storage, userId);

  const localProfile = await storage.getStudentProfile();
  const pendingOps = (await storage.listSyncOperations())
    .filter((op) => op.status === 'PENDING')
    .sort((a, b) => a.createdAt - b.createdAt);

  // Check if cloud already has a profile for this user
  const { data: cloudProfileRow, error: profErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (profErr) {
    return {
      pushedCount: 0,
      pulledCount: 0,
      conflicts: await getStoredConflicts(storage),
      lastSyncedAt: (await getLastSyncAt(storage)) ?? 0,
      error: profErr.message,
    };
  }

  // Case A: First cloud sync for a brand-new user who already edited/created non-demo local data
  if (!cloudProfileRow && localProfile && !localProfile.isDemoData && pendingOps.length === 0) {
    await seedCloudFromLocal(supabase, storage, userId);
  }

  // Case B: User has only untouched demo data locally, and cloud has real data -> replace demo with cloud
  const isUntouchedDemo = Boolean(localProfile?.isDemoData) && pendingOps.length === 0;
  if (isUntouchedDemo && cloudProfileRow) {
    await storage.clearAllData();
    await storage.setMeta(META_ACTIVE_CLOUD_USER, userId);
  }

  // 1. Push outgoing pending operations
  let pushedCount = 0;
  for (const op of pendingOps) {
    try {
      const payload = JSON.parse(op.payloadJson);
      await pushEntityToCloud(supabase, userId, op.entityType, op.entityId, op.action, payload);
      await storage.updateSyncOperationStatus(op.id, 'SYNCED');
      pushedCount++;
    } catch (err) {
      return {
        pushedCount,
        pulledCount: 0,
        conflicts: await getStoredConflicts(storage),
        lastSyncedAt: (await getLastSyncAt(storage)) ?? 0,
        error: err instanceof Error ? err.message : 'Failed pushing local changes.',
      };
    }
  }

  // Re-check pending ops (any still pending or conflict)
  const remainingPending = new Set(
    (await storage.listSyncOperations())
      .filter((o) => o.status === 'PENDING')
      .map((o) => `${o.entityType}:${o.entityId}`)
  );

  // 2. Pull cloud data and detect conflicts
  const conflicts: SyncConflict[] = [];
  let pulledCount = 0;

  const [
    { data: cPrefs },
    { data: cSubjects },
    { data: cVersions },
    { data: cEntries },
    { data: cAttendance },
    { data: cEvents },
    { data: cMeals },
    { data: cFoodPrefs },
  ] = await Promise.all([
    supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('subjects').select('*').eq('user_id', userId),
    supabase.from('timetable_versions').select('*').eq('user_id', userId),
    supabase.from('timetable_entries').select('*').eq('user_id', userId),
    supabase.from('attendance_records').select('*').eq('user_id', userId),
    supabase.from('academic_calendar_events').select('*').eq('user_id', userId),
    supabase.from('mess_meals').select('*').eq('user_id', userId),
    supabase.from('food_preferences').select('*').eq('user_id', userId),
  ]);

  if (cloudProfileRow) {
    const cloudProf = mapRowToProfile(cloudProfileRow as Record<string, unknown>);
    const curProf = await storage.getStudentProfile();
    if (!curProf || (!remainingPending.has(`StudentProfile:${curProf.id}`) && cloudProf.updatedAt > curProf.updatedAt)) {
      await storage.saveStudentProfile(cloudProf);
      pulledCount++;
    }
  }

  if (cPrefs) {
    const cloudPref = mapRowToPrefs(cPrefs as Record<string, unknown>);
    const curPref = await storage.getUserPreferences();
    if (!curPref || (!remainingPending.has('UserPreferences:default') && cloudPref.updatedAt > curPref.updatedAt)) {
      await storage.saveUserPreferences(cloudPref);
      pulledCount++;
    }
  }

  const localSubjects = new Map((await storage.listSubjects()).map((s) => [s.id, s]));
  for (const row of cSubjects ?? []) {
    const cloud = mapRowToSubject(row as Record<string, unknown>);
    const local = localSubjects.get(cloud.id);
    if (!local) {
      await storage.upsertSubject(cloud);
      pulledCount++;
    } else if (cloud.updatedAt > local.updatedAt) {
      if (remainingPending.has(`AcademicSubject:${cloud.id}`)) {
        conflicts.push({
          id: `conf_sub_${cloud.id}`,
          entityType: 'AcademicSubject',
          entityId: cloud.id,
          label: `Subject ${cloud.code}`,
          localUpdatedAt: local.updatedAt,
          cloudUpdatedAt: cloud.updatedAt,
          localSummary: `${local.name} (${local.targetAttendancePercent}%)`,
          cloudSummary: `${cloud.name} (${cloud.targetAttendancePercent}%)`,
          localData: local,
          cloudData: cloud,
        });
      } else {
        await storage.upsertSubject(cloud);
        pulledCount++;
      }
    }
  }

  const localVersions = new Map((await storage.listTimetableVersions()).map((v) => [v.id, v]));
  for (const row of cVersions ?? []) {
    const cloud = mapRowToVersion(row as Record<string, unknown>);
    const local = localVersions.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await storage.upsertTimetableVersion(cloud);
      pulledCount++;
    }
  }

  const localEntries = new Map((await storage.listTimetableEntries()).map((e) => [e.id, e]));
  for (const row of cEntries ?? []) {
    const cloud = mapRowToEntry(row as Record<string, unknown>);
    const local = localEntries.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await storage.upsertTimetableEntry(cloud);
      pulledCount++;
    }
  }

  const localAtt = new Map((await storage.listAttendanceRecords()).map((r) => [r.id, r]));
  for (const row of cAttendance ?? []) {
    const cloud = mapRowToAttendance(row as Record<string, unknown>);
    const local = localAtt.get(cloud.id);
    if (!local) {
      await storage.upsertAttendanceRecord(cloud);
      pulledCount++;
    } else if (cloud.updatedAt > local.updatedAt && cloud.status !== local.status) {
      if (remainingPending.has(`AttendanceRecord:${cloud.id}`)) {
        conflicts.push({
          id: `conf_att_${cloud.id}`,
          entityType: 'AttendanceRecord',
          entityId: cloud.id,
          label: `Attendance ${cloud.dateKey}`,
          localUpdatedAt: local.updatedAt,
          cloudUpdatedAt: cloud.updatedAt,
          localSummary: local.status,
          cloudSummary: cloud.status,
          localData: local,
          cloudData: cloud,
        });
      } else {
        await storage.upsertAttendanceRecord(cloud);
        pulledCount++;
      }
    } else if (cloud.updatedAt > local.updatedAt) {
      await storage.upsertAttendanceRecord(cloud);
      pulledCount++;
    }
  }

  const localEvents = new Map((await storage.listCalendarEvents()).map((e) => [e.id, e]));
  for (const row of cEvents ?? []) {
    const cloud = mapRowToEvent(row as Record<string, unknown>);
    const local = localEvents.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await storage.upsertCalendarEvent(cloud);
      pulledCount++;
    }
  }

  const localMeals = new Map((await storage.listMessMeals()).map((m) => [m.id, m]));
  for (const row of cMeals ?? []) {
    const cloud = mapRowToMeal(row as Record<string, unknown>);
    const local = localMeals.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await storage.upsertMessMeal(cloud);
      pulledCount++;
    }
  }

  const localFoodPrefs = new Map((await storage.listFoodPreferences()).map((f) => [f.id, f]));
  for (const row of cFoodPrefs ?? []) {
    const cloud = mapRowToFoodPref(row as Record<string, unknown>);
    const local = localFoodPrefs.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await storage.upsertFoodPreference(cloud);
      pulledCount++;
    }
  }

  const now = Date.now();
  await saveStoredConflicts(storage, conflicts);
  await storage.setMeta(META_LAST_SYNC_AT, String(now));

  return {
    pushedCount,
    pulledCount,
    conflicts,
    lastSyncedAt: now,
  };
}

async function seedCloudFromLocal(
  supabase: SupabaseClient,
  storage: SemlyStorageAdapter,
  userId: string
): Promise<void> {
  const [profile, prefs, subjects, versions, entries, attendance, events, meals, foodPrefs] =
    await Promise.all([
      storage.getStudentProfile(),
      storage.getUserPreferences(),
      storage.listSubjects(),
      storage.listTimetableVersions(),
      storage.listTimetableEntries(),
      storage.listAttendanceRecords(),
      storage.listCalendarEvents(),
      storage.listMessMeals(),
      storage.listFoodPreferences(),
    ]);

  if (profile) {
    await pushEntityToCloud(supabase, userId, 'StudentProfile', profile.id, 'UPSERT', profile);
  }
  if (prefs) {
    await pushEntityToCloud(supabase, userId, 'UserPreferences', prefs.id, 'UPSERT', prefs);
  }
  for (const s of subjects) {
    await pushEntityToCloud(supabase, userId, 'AcademicSubject', s.id, 'UPSERT', s);
  }
  for (const v of versions) {
    await pushEntityToCloud(supabase, userId, 'TimetableVersion', v.id, 'UPSERT', v);
  }
  for (const e of entries) {
    await pushEntityToCloud(supabase, userId, 'TimetableEntry', e.id, 'UPSERT', e);
  }
  for (const a of attendance) {
    await pushEntityToCloud(supabase, userId, 'AttendanceRecord', a.id, 'UPSERT', a);
  }
  for (const ev of events) {
    await pushEntityToCloud(supabase, userId, 'AcademicCalendarEvent', ev.id, 'UPSERT', ev);
  }
  for (const m of meals) {
    await pushEntityToCloud(supabase, userId, 'MessMeal', m.id, 'UPSERT', m);
  }
  for (const f of foodPrefs) {
    await pushEntityToCloud(supabase, userId, 'FoodPreference', f.id, 'UPSERT', f);
  }
}

export async function resolveSyncConflict(
  supabase: SupabaseClient,
  storage: SemlyStorageAdapter,
  userId: string,
  conflict: SyncConflict,
  choice: 'local' | 'cloud'
): Promise<void> {
  if (choice === 'local') {
    await pushEntityToCloud(
      supabase,
      userId,
      conflict.entityType,
      conflict.entityId,
      'UPSERT',
      conflict.localData
    );
  } else {
    switch (conflict.entityType) {
      case 'AcademicSubject':
        await storage.upsertSubject(conflict.cloudData as AcademicSubject);
        break;
      case 'AttendanceRecord':
        await storage.upsertAttendanceRecord(conflict.cloudData as AttendanceRecord);
        break;
      default:
        break;
    }
  }

  const remaining = (await getStoredConflicts(storage)).filter((c) => c.id !== conflict.id);
  await saveStoredConflicts(storage, remaining);

  const ops = await storage.listSyncOperations();
  await Promise.all(
    ops
      .filter((o) => o.entityType === conflict.entityType && o.entityId === conflict.entityId)
      .map((o) => storage.updateSyncOperationStatus(o.id, 'SYNCED'))
  );
}
