import type { SemlyStorageAdapter } from '@/database/storage';
import type { ExtractedMealDraft, ExtractedSessionDraft } from '@/services/aiValidation';
import { isNativePlatform } from '@/services/platform';
import { todayDateKey } from '@/utils/date';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceRecord,
  AttendanceStatus,
  DocumentModule,
  FoodItem,
  FoodPreference,
  LocalDocumentMetadata,
  MessMeal,
  StudentProfile,
  SyncOperation,
  TimetableEntry,
  TimetableVersion,
  UserPreferences,
} from '@/types/semly';

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

export interface BasicSubjectAttendanceStats {
  subject: AcademicSubject;
  conductedCount: number;
  creditedCount: number;
  physicallyAttendedCount: number;
  missedCount: number;
  notTakenCount: number;
  cancelledCount: number;
  percentage: number | null; // null when 0 conducted classes
}

/**
 * Pure helper for Phase 1 basic attendance display.
 * Full deterministic eligibility, recovery/margin math, and daily check-in
 * workflow will be completed in Phase 4.
 */
export function computeBasicSubjectStats(
  subject: AcademicSubject,
  records: AttendanceRecord[]
): BasicSubjectAttendanceStats {
  const subRecords = records.filter((r) => r.subjectId === subject.id);
  let conducted = 0;
  let credited = 0;
  let physicallyAttended = 0;
  let missed = 0;
  let notTaken = 0;
  let cancelled = 0;

  for (const r of subRecords) {
    if (r.physicallyAttended) physicallyAttended++;
    switch (r.status) {
      case 'ATTENDED':
        conducted++;
        if (r.credited) credited++;
        break;
      case 'MISSED':
        conducted++;
        missed++;
        break;
      case 'ATTENDANCE_NOT_TAKEN':
        notTaken++;
        break;
      case 'CANCELLED':
        cancelled++;
        break;
      case 'RESCHEDULED':
        if (r.credited) {
          conducted++;
          credited++;
        } else if (!r.physicallyAttended && r.attendanceTaken) {
          conducted++;
          missed++;
        }
        break;
      default:
        break;
    }
  }

  return {
    subject,
    conductedCount: conducted,
    creditedCount: credited,
    physicallyAttendedCount: physicallyAttended,
    missedCount: missed,
    notTakenCount: notTaken,
    cancelledCount: cancelled,
    percentage: conducted > 0 ? (credited * 100) / conducted : null,
  };
}

export class SemlyService {
  constructor(private readonly storage: SemlyStorageAdapter) {}

  private async enqueueSync(
    entityType: string,
    entityId: string,
    action: 'UPSERT' | 'DELETE',
    payload: unknown
  ): Promise<void> {
    const op: SyncOperation = {
      id: makeId('sync'),
      entityType,
      entityId,
      action,
      payloadJson: JSON.stringify(payload),
      status: 'PENDING',
      createdAt: Date.now(),
    };
    await this.storage.enqueueSyncOperation(op);
  }

  async updateProfile(profile: StudentProfile): Promise<StudentProfile> {
    const updated = { ...profile, updatedAt: Date.now() };
    await this.storage.saveStudentProfile(updated);
    await this.enqueueSync('StudentProfile', updated.id, 'UPSERT', updated);
    return updated;
  }

  async updatePreferences(prefs: UserPreferences): Promise<UserPreferences> {
    const updated = { ...prefs, updatedAt: Date.now() };
    await this.storage.saveUserPreferences(updated);
    await this.enqueueSync('UserPreferences', updated.id, 'UPSERT', updated);
    return updated;
  }

  async saveSubject(
    input: Omit<AcademicSubject, 'id' | 'updatedAt'> & { id?: string }
  ): Promise<AcademicSubject> {
    const subject: AcademicSubject = {
      ...input,
      id: input.id ?? makeId('sub'),
      updatedAt: Date.now(),
    };
    await this.storage.upsertSubject(subject);
    await this.enqueueSync('AcademicSubject', subject.id, 'UPSERT', subject);
    return subject;
  }

  async deleteSubject(subjectId: string): Promise<void> {
    await this.storage.deleteSubject(subjectId);
    const entries = await this.storage.listTimetableEntries();
    await Promise.all(
      entries
        .filter((e) => e.subjectId === subjectId)
        .map((e) => this.storage.deleteTimetableEntry(e.id))
    );
    await this.enqueueSync('AcademicSubject', subjectId, 'DELETE', { id: subjectId });
  }

  async saveTimetableEntry(
    input: Omit<TimetableEntry, 'id' | 'updatedAt'> & { id?: string }
  ): Promise<TimetableEntry> {
    const entry: TimetableEntry = {
      ...input,
      id: input.id ?? makeId('ses'),
      updatedAt: Date.now(),
    };
    await this.storage.upsertTimetableEntry(entry);
    await this.enqueueSync('TimetableEntry', entry.id, 'UPSERT', entry);
    return entry;
  }

  async deleteTimetableEntry(entryId: string): Promise<void> {
    const entries = await this.storage.listTimetableEntries();
    const entry = entries.find((candidate) => candidate.id === entryId);
    const versions = await this.storage.listTimetableVersions();
    const current = versions.find((version) => version.isActive);
    if (!entry || !current || entry.timetableVersionId !== current.id) {
      throw new Error('The selected class is no longer in the active timetable. Refresh and try again.');
    }
    await this.createTimetableVersion(`${current.label} (class removed)`, todayDateKey(), current.id, entryId);
  }

  async createTimetableVersion(
    label: string,
    effectiveFromDateKey: number,
    copyFromVersionId?: string,
    excludeEntryId?: string
  ): Promise<TimetableVersion> {
    const versions = await this.storage.listTimetableVersions();
    const nextNum = versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
    const now = Date.now();
    const isFutureVersion = effectiveFromDateKey > todayDateKey();

    if (!isFutureVersion) {
      await Promise.all(
        versions
          .filter((v) => v.isActive)
          .map((v) => this.storage.upsertTimetableVersion({ ...v, isActive: false, updatedAt: now }))
      );
    }

    const newVersion: TimetableVersion = {
      id: `tt_v${nextNum}`,
      versionNumber: nextNum,
      label: label.trim() || `Timetable v${nextNum}`,
      effectiveFromDateKey,
      isActive: !isFutureVersion,
      sourceDocumentId: null,
      createdAt: now,
      updatedAt: now,
    };
    await this.storage.upsertTimetableVersion(newVersion);
    await this.enqueueSync('TimetableVersion', newVersion.id, 'UPSERT', newVersion);

    if (copyFromVersionId) {
      const oldEntries = await this.storage.listTimetableEntries(copyFromVersionId);
      await Promise.all(
        oldEntries.filter((e) => e.id !== excludeEntryId).map((e) =>
          this.saveTimetableEntry({
            ...e,
            id: makeId('ses'),
            timetableVersionId: newVersion.id,
          })
        )
      );
    }

    return newVersion;
  }

  async reviseTimetableEntry(
    entryId: string,
    effectiveFromDateKey: number,
    changes: Omit<TimetableEntry, 'id' | 'updatedAt' | 'timetableVersionId'>
  ): Promise<void> {
    const entries = await this.storage.listTimetableEntries();
    const entry = entries.find((candidate) => candidate.id === entryId);
    const versions = await this.storage.listTimetableVersions();
    const current = versions.find((version) => version.isActive);
    if (!entry || !current || entry.timetableVersionId !== current.id) throw new Error('The selected class is no longer in the active timetable. Refresh and try again.');
    const revised = await this.createTimetableVersion(`${current.label} (revised)`, effectiveFromDateKey, current.id, entryId);
    await this.saveTimetableEntry({ ...entry, ...changes, id: undefined, timetableVersionId: revised.id });
  }

  async recordAttendance(params: {
    sessionId: string;
    subjectId: string;
    dateKey: number;
    status: AttendanceStatus;
    physicallyAttended: boolean;
    attendanceTaken: boolean;
    credited: boolean;
    weight?: number;
    attendanceCategory?: AttendanceRecord['attendanceCategory'];
    notes?: string;
  }): Promise<AttendanceRecord> {
    const id = `rec_${params.dateKey}_${params.sessionId}`;
    const existing = (await this.storage.listAttendanceRecords({ dateKey: params.dateKey })).find(
      (r) => r.id === id
    );
    const now = Date.now();
    const prevTrail = existing?.auditTrail ?? [];
    const nextTrail = [
      ...prevTrail,
      {
        timestamp: now,
        status: params.status,
        physicallyAttended: params.physicallyAttended,
        credited: params.credited,
        note: params.notes,
      },
    ];
    const historySummary = existing
      ? `${existing.historySummary || existing.status} -> ${params.status}`
      : `Marked ${params.status}`;

    const record: AttendanceRecord = {
      id,
      sessionId: params.sessionId,
      subjectId: params.subjectId,
      dateKey: params.dateKey,
      status: params.status,
      physicallyAttended: params.physicallyAttended,
      attendanceTaken: params.attendanceTaken,
      credited: params.credited,
      weight: Math.max(1, params.weight ?? existing?.weight ?? 1),
      attendanceCategory: params.attendanceCategory ?? existing?.attendanceCategory,
      notes: params.notes ?? '',
      historySummary,
      auditTrail: nextTrail,
      updatedAt: now,
    };
    await this.storage.upsertAttendanceRecord(record);
    await this.enqueueSync('AttendanceRecord', record.id, 'UPSERT', record);
    return record;
  }

  async saveCalendarEvent(
    input: Omit<AcademicCalendarEvent, 'id' | 'updatedAt'> & { id?: string }
  ): Promise<AcademicCalendarEvent> {
    const event: AcademicCalendarEvent = {
      ...input,
      id: input.id ?? makeId('evt'),
      updatedAt: Date.now(),
    };
    await this.storage.upsertCalendarEvent(event);
    await this.enqueueSync('AcademicCalendarEvent', event.id, 'UPSERT', event);
    return event;
  }

  async deleteCalendarEvent(eventId: string): Promise<void> {
    await this.storage.deleteCalendarEvent(eventId);
    await this.enqueueSync('AcademicCalendarEvent', eventId, 'DELETE', { id: eventId });
  }

  async updateMessMeal(meal: MessMeal): Promise<MessMeal> {
    const updated: MessMeal = { ...meal, updatedAt: Date.now() };
    await this.storage.upsertMessMeal(updated);
    await this.enqueueSync('MessMeal', updated.id, 'UPSERT', updated);
    return updated;
  }

  async addDishToMessMeal(meal: MessMeal, dish: FoodItem): Promise<MessMeal> {
    return this.updateMessMeal({
      ...meal,
      items: [...meal.items, dish],
    });
  }

  async removeDishFromMessMeal(meal: MessMeal, dishName: string): Promise<MessMeal> {
    return this.updateMessMeal({
      ...meal,
      items: meal.items.filter((i) => i.name.toLowerCase() !== dishName.toLowerCase()),
    });
  }

  async setFoodAlertEnabled(pref: FoodPreference, enabled: boolean): Promise<void> {
    const updated = { ...pref, notifyOnAppearance: enabled, updatedAt: Date.now() };
    await this.storage.upsertFoodPreference(updated);
    await this.enqueueSync('FoodPreference', updated.id, 'UPSERT', updated);
  }

  async toggleFavouriteDish(dishName: string): Promise<void> {
    const normalized = dishName.trim().toLowerCase();
    const existing = (await this.storage.listFoodPreferences()).find(
      (f) => f.dishNameNormalized === normalized
    );
    if (existing) {
      await this.storage.deleteFoodPreference(existing.id);
      await this.enqueueSync('FoodPreference', existing.id, 'DELETE', { id: existing.id });
    } else {
      const pref: FoodPreference = {
        id: makeId('fp'),
        dishNameNormalized: normalized,
        displayName: dishName.trim(),
        isFavourite: true,
        notifyOnAppearance: true,
        updatedAt: Date.now(),
      };
      await this.storage.upsertFoodPreference(pref);
      await this.enqueueSync('FoodPreference', pref.id, 'UPSERT', pref);
    }
  }

  async saveLocalDocument(file: File, module: DocumentModule): Promise<LocalDocumentMetadata> {
    const now = Date.now();
    const meta: LocalDocumentMetadata = {
      id: makeId('doc'),
      module,
      displayName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      storageBackend: isNativePlatform() ? 'capacitor-filesystem' : 'indexeddb',
      aiProcessed: false,
      createdAt: now,
      updatedAt: now,
    };
    await this.storage.saveDocument(meta, file);
    return meta;
  }

  async deleteLocalDocument(docId: string): Promise<void> {
    await this.storage.deleteDocument(docId);
  }

  async confirmExtractedTimetable(params: {
    versionLabel: string;
    effectiveFromDateKey: number;
    sourceDocumentId: string;
    drafts: ExtractedSessionDraft[];
    defaultThreshold: number;
  }): Promise<TimetableVersion> {
    const now = Date.now();
    const existingSubjects = await this.storage.listSubjects();
    const subjectPool = [...existingSubjects];

    const newVersion = await this.createTimetableVersion(
      params.versionLabel,
      params.effectiveFromDateKey
    );
    const updatedVersion: TimetableVersion = {
      ...newVersion,
      sourceDocumentId: params.sourceDocumentId,
      updatedAt: now,
    };
    await this.storage.upsertTimetableVersion(updatedVersion);
    await this.enqueueSync('TimetableVersion', updatedVersion.id, 'UPSERT', updatedVersion);

    for (const draft of params.drafts) {
      let matched = subjectPool.find(
        (s) =>
          (draft.subjectCode.trim() &&
            s.code.toLowerCase() === draft.subjectCode.trim().toLowerCase()) ||
          s.name.toLowerCase() === draft.subjectName.trim().toLowerCase()
      );

      if (!matched) {
        matched = await this.saveSubject({
          code:
            draft.subjectCode.trim().toUpperCase() ||
            draft.subjectName.trim().slice(0, 6).toUpperCase(),
          name: draft.subjectName.trim(),
          instructor: draft.instructor.trim() || 'TBA',
          defaultRoom: draft.room.trim() || 'TBA',
          targetAttendancePercent: params.defaultThreshold,
          colorIndex: subjectPool.length % 6,
        });
        subjectPool.push(matched);
      }

      await this.saveTimetableEntry({
        timetableVersionId: updatedVersion.id,
        subjectId: matched.id,
        dayOfWeek: draft.dayOfWeek,
        startTimeMinutes: draft.startTimeMinutes,
        endTimeMinutes: draft.endTimeMinutes,
        sessionType: draft.sessionType,
        room: draft.room.trim() || matched.defaultRoom,
        instructorOverride: draft.instructor.trim(),
        electiveTag: draft.electiveTag.trim(),
        sectionTag: draft.sectionTag,
        labGroupTag: draft.labGroupTag,
        isElective: draft.isElective,
        isUncertain: draft.isUncertain,
        recurrenceNote: draft.notes || 'Weekly',
      });
    }

    const docs = await this.storage.listDocumentMetadata();
    const doc = docs.find((d) => d.id === params.sourceDocumentId);
    if (doc) {
      const blob = await this.storage.getDocumentBlob(doc.id);
      if (blob) {
        await this.storage.saveDocument({ ...doc, aiProcessed: true, updatedAt: now }, blob);
      }
    }

    return updatedVersion;
  }

  async confirmExtractedMessMenu(params: {
    sourceDocumentId: string;
    drafts: ExtractedMealDraft[];
  }): Promise<void> {
    const now = Date.now();
    const retainedIds = new Set(params.drafts.map((draft) => `mess_${draft.dayOfWeek}_${draft.category.toLowerCase()}`));
    const existingMeals = await this.storage.listMessMeals();
    for (const oldMeal of existingMeals) {
      if (!retainedIds.has(oldMeal.id)) {
        await this.storage.deleteMessMeal(oldMeal.id);
        await this.enqueueSync('MessMeal', oldMeal.id, 'DELETE', { id: oldMeal.id });
      }
    }
    for (const draft of params.drafts) {
      const meal: MessMeal = {
        id: `mess_${draft.dayOfWeek}_${draft.category.toLowerCase()}`,
        dayOfWeek: draft.dayOfWeek,
        category: draft.category,
        startTimeMinutes: draft.startTimeMinutes,
        endTimeMinutes: draft.endTimeMinutes,
        items: draft.items,
        updatedAt: now,
      };
      await this.storage.upsertMessMeal(meal);
      await this.enqueueSync('MessMeal', meal.id, 'UPSERT', meal);
    }

    const docs = await this.storage.listDocumentMetadata();
    const doc = docs.find((d) => d.id === params.sourceDocumentId);
    if (doc) {
      const blob = await this.storage.getDocumentBlob(doc.id);
      if (blob) {
        await this.storage.saveDocument({ ...doc, aiProcessed: true, updatedAt: now }, blob);
      }
    }
  }

  async exportAllLocalDataJson(): Promise<string> {
    const [
      profile,
      preferences,
      subjects,
      versions,
      entries,
      attendance,
      calendarEvents,
      messMeals,
      foodPreferences,
      documents,
    ] = await Promise.all([
      this.storage.getStudentProfile(),
      this.storage.getUserPreferences(),
      this.storage.listSubjects(),
      this.storage.listTimetableVersions(),
      this.storage.listTimetableEntries(),
      this.storage.listAttendanceRecords(),
      this.storage.listCalendarEvents(),
      this.storage.listMessMeals(),
      this.storage.listFoodPreferences(),
      this.storage.listDocumentMetadata(),
    ]);

    return JSON.stringify(
      {
        app: 'SEMLY',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        profile,
        preferences,
        subjects,
        timetableVersions: versions,
        timetableEntries: entries,
        attendanceRecords: attendance,
        calendarEvents,
        messMeals,
        foodPreferences,
        documents,
      },
      null,
      2
    );
  }
}
