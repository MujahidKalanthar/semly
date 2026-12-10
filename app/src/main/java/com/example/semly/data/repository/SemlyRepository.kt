package com.example.semly.data.repository

import android.graphics.Bitmap
import android.net.Uri
import com.example.semly.data.local.db.SemlyDatabase
import com.example.semly.data.local.db.toDomain
import com.example.semly.data.local.db.toEntity
import com.example.semly.data.local.prefs.UserPreferencesStore
import com.example.semly.data.seed.DemoDataSeeder
import com.example.semly.domain.model.AcademicException
import com.example.semly.domain.model.AcademicProfile
import com.example.semly.domain.model.AiMessExtractionResult
import com.example.semly.domain.model.AiTimetableExtractionResult
import com.example.semly.domain.model.AttendanceRecord
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.ClassSession
import com.example.semly.domain.model.DocumentModule
import com.example.semly.domain.model.DocumentReference
import com.example.semly.domain.model.ExtractedMealDraft
import com.example.semly.domain.model.ExtractedSessionDraft
import com.example.semly.domain.model.FoodItem
import com.example.semly.domain.model.FoodPreference
import com.example.semly.domain.model.MealSlot
import com.example.semly.domain.model.NotificationPreference
import com.example.semly.domain.model.Subject
import com.example.semly.domain.model.SyncOperation
import com.example.semly.domain.model.SyncStatus
import com.example.semly.domain.model.ThemeMode
import com.example.semly.domain.model.TimetableVersion
import com.example.semly.domain.model.UserProfile
import com.example.semly.services.ai.AiDocumentProcessor
import com.example.semly.services.storage.DocumentStorageService
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class SemlyRepository(
    private val db: SemlyDatabase,
    private val prefs: UserPreferencesStore,
    private val documentStorage: DocumentStorageService,
    private val aiProcessor: AiDocumentProcessor
) {
    val userProfile: Flow<UserProfile> = prefs.userProfile
    val academicProfile: Flow<AcademicProfile> = prefs.academicProfile
    val notificationPreference: Flow<NotificationPreference> = prefs.notificationPreference
    val themeMode: Flow<ThemeMode> = prefs.themeMode

    val subjects: Flow<List<Subject>> = db.subjectDao().observeAll().map { list -> list.map { it.toDomain() } }
    val timetableVersions: Flow<List<TimetableVersion>> = db.timetableDao().observeVersions().map { list -> list.map { it.toDomain() } }
    val classSessions: Flow<List<ClassSession>> = db.timetableDao().observeAllSessions().map { list -> list.map { it.toDomain() } }
    val attendanceRecords: Flow<List<AttendanceRecord>> = db.attendanceDao().observeAll().map { list -> list.map { it.toDomain() } }
    val academicExceptions: Flow<List<AcademicException>> = db.academicExceptionDao().observeAll().map { list -> list.map { it.toDomain() } }
    val messSlots: Flow<List<MealSlot>> = db.messDao().observeAllSlots().map { list -> list.map { it.toDomain() } }
    val foodPreferences: Flow<List<FoodPreference>> = db.messDao().observeFoodPreferences().map { list -> list.map { it.toDomain() } }
    val documents: Flow<List<DocumentReference>> = db.documentDao().observeAll().map { list -> list.map { it.toDomain() } }
    val syncOperations: Flow<List<SyncOperation>> = db.syncDao().observeAll().map { list -> list.map { it.toDomain() } }

    suspend fun ensureInitialDemoData() {
        val alreadySeeded = prefs.isDemoSeeded.first()
        if (!alreadySeeded) {
            DemoDataSeeder.seedAll(db, prefs, preserveOnboardingStatus = false)
        }
    }

    suspend fun resetDemoData() {
        DemoDataSeeder.seedAll(db, prefs, preserveOnboardingStatus = true)
    }

    suspend fun updateUserProfile(profile: UserProfile) {
        prefs.updateUserProfile(profile)
        enqueueSync("UserProfile", profile.id, "UPSERT")
    }

    suspend fun updateAcademicProfile(profile: AcademicProfile) {
        prefs.updateAcademicProfile(profile)
        enqueueSync("AcademicProfile", "local_academic", "UPSERT")
    }

    suspend fun updateNotificationPreference(pref: NotificationPreference) {
        prefs.updateNotificationPreference(pref)
        enqueueSync("NotificationPreference", "local_notif", "UPSERT")
    }

    suspend fun updateThemeMode(mode: ThemeMode) {
        prefs.updateThemeMode(mode)
    }

    suspend fun upsertSubject(subject: Subject) {
        db.subjectDao().upsert(subject.toEntity())
        enqueueSync("Subject", subject.id, "UPSERT")
    }

    suspend fun deleteSubject(subjectId: String, activeVersionId: String?) {
        db.subjectDao().deleteById(subjectId)
        if (activeVersionId != null) {
            db.timetableDao().deleteSessionsForSubjectInVersion(subjectId, activeVersionId)
        }
        enqueueSync("Subject", subjectId, "DELETE")
    }

    suspend fun upsertSession(session: ClassSession) {
        db.timetableDao().upsertSession(session.toEntity())
        enqueueSync("ClassSession", session.id, "UPSERT")
    }

    suspend fun deleteSession(sessionId: String) {
        db.timetableDao().deleteSessionById(sessionId)
        enqueueSync("ClassSession", sessionId, "DELETE")
    }

    /**
     * Creates a new TimetableVersion effective from [effectiveFromDateKey] while preserving
     * historical AttendanceRecords and prior TimetableVersions untouched.
     */
    suspend fun createTimetableVersionFromCurrent(
        label: String,
        effectiveFromDateKey: Int,
        copyFromVersionId: String?
    ): TimetableVersion {
        val versions = db.timetableDao().observeVersions().first()
        val nextNum = (versions.maxOfOrNull { it.versionNumber } ?: 0) + 1
        val newId = "tt_v$nextNum"
        val newVersion = TimetableVersion(
            id = newId,
            versionNumber = nextNum,
            label = label,
            effectiveFromDateKey = effectiveFromDateKey,
            isActive = true,
            createdAtMillis = System.currentTimeMillis()
        )
        db.timetableDao().deactivateAllVersions()
        db.timetableDao().upsertVersion(newVersion.toEntity())

        if (copyFromVersionId != null) {
            val oldSessions = db.timetableDao().observeAllSessions().first()
                .filter { it.timetableVersionId == copyFromVersionId }
            val cloned = oldSessions.map {
                it.copy(
                    id = "ses_${UUID.randomUUID().toString().take(8)}",
                    timetableVersionId = newId
                )
            }
            db.timetableDao().upsertSessions(cloned)
        }
        enqueueSync("TimetableVersion", newId, "CREATE_VERSION")
        return newVersion
    }

    suspend fun recordAttendance(
        session: ClassSession,
        subject: Subject,
        dateKey: Int,
        status: AttendanceStatus,
        physicallyAttended: Boolean,
        attendanceTaken: Boolean,
        credited: Boolean,
        notes: String = ""
    ) {
        val id = "rec_${dateKey}_${session.id}"
        val existing = db.attendanceDao().observeAll().first().firstOrNull { it.id == id }
        val historyNote = if (existing == null) {
            "Marked ${status.label}"
        } else {
            "${existing.historySummary} -> Updated to ${status.label}"
        }
        val record = AttendanceRecord(
            id = id,
            sessionId = session.id,
            subjectId = subject.id,
            dateKey = dateKey,
            status = status,
            physicallyAttended = physicallyAttended,
            attendanceTaken = attendanceTaken,
            credited = credited,
            notes = notes,
            updatedAtMillis = System.currentTimeMillis(),
            historySummary = historyNote
        )
        db.attendanceDao().upsert(record.toEntity())
        enqueueSync("AttendanceRecord", id, "UPSERT")
    }

    suspend fun addAcademicException(exception: AcademicException) {
        db.academicExceptionDao().upsert(exception.toEntity())
        enqueueSync("AcademicException", exception.id, "UPSERT")
    }

    suspend fun deleteAcademicException(id: String) {
        db.academicExceptionDao().deleteById(id)
        enqueueSync("AcademicException", id, "DELETE")
    }

    suspend fun updateMealSlot(slot: MealSlot) {
        db.messDao().upsertSlot(slot.toEntity())
        enqueueSync("MealSlot", slot.id, "UPSERT")
    }

    suspend fun addDishToMealSlot(slot: MealSlot, dish: FoodItem) {
        val updated = slot.copy(items = slot.items + dish)
        updateMealSlot(updated)
    }

    suspend fun removeDishFromMealSlot(slot: MealSlot, dishName: String) {
        val updated = slot.copy(items = slot.items.filterNot { it.name.equals(dishName, ignoreCase = true) })
        updateMealSlot(updated)
    }

    suspend fun toggleFavouriteFood(dishName: String) {
        val normalized = dishName.trim().lowercase()
        val existing = db.messDao().observeFoodPreferences().first()
            .firstOrNull { it.dishNameNormalized == normalized }
        if (existing != null) {
            db.messDao().deleteFoodPreferenceById(existing.id)
            enqueueSync("FoodPreference", existing.id, "DELETE")
        } else {
            val pref = FoodPreference(
                id = "fp_${UUID.randomUUID().toString().take(8)}",
                dishNameNormalized = normalized,
                displayName = dishName.trim(),
                isFavourite = true,
                notifyOnAppearance = true
            )
            db.messDao().upsertFoodPreference(pref.toEntity())
            enqueueSync("FoodPreference", pref.id, "UPSERT")
        }
    }

    suspend fun setFoodAlertEnabled(pref: FoodPreference, enabled: Boolean) {
        db.messDao().upsertFoodPreference(pref.copy(notifyOnAppearance = enabled).toEntity())
        enqueueSync("FoodPreference", pref.id, "UPDATE")
    }

    suspend fun saveDocumentLocally(uri: Uri, module: DocumentModule): DocumentReference {
        val doc = documentStorage.saveDocumentLocally(uri, module)
        db.documentDao().upsert(doc.toEntity())
        return doc
    }

    suspend fun renderDocumentPreviewBitmap(doc: DocumentReference): Bitmap? {
        return runCatching {
            documentStorage.renderDocumentForAi(doc, maxPages = 1).firstOrNull()
        }.getOrNull()
    }

    suspend fun deleteDocument(doc: DocumentReference) {
        documentStorage.deleteLocalFile(doc)
        db.documentDao().deleteById(doc.id)
    }

    suspend fun analyzeAcademicDocument(
        doc: DocumentReference,
        studentHint: String
    ): AiTimetableExtractionResult {
        val bitmaps = documentStorage.renderDocumentForAi(doc, maxPages = 2)
        if (bitmaps.isEmpty()) error("Could not render pages from uploaded timetable.")
        val result = aiProcessor.extractAcademicTimetable(bitmaps, studentHint)
        db.documentDao().upsert(doc.copy(aiProcessed = true).toEntity())
        return result
    }

    suspend fun confirmExtractedTimetable(
        versionLabel: String,
        effectiveFromDateKey: Int,
        sourceDocumentId: String?,
        drafts: List<ExtractedSessionDraft>,
        defaultThreshold: Int
    ) {
        val existingSubjects = db.subjectDao().observeAll().first().map { it.toDomain() }.toMutableList()
        val versions = db.timetableDao().observeVersions().first()
        val nextNum = (versions.maxOfOrNull { it.versionNumber } ?: 0) + 1
        val newVersionId = "tt_v$nextNum"

        db.timetableDao().deactivateAllVersions()
        db.timetableDao().upsertVersion(
            TimetableVersion(
                id = newVersionId,
                versionNumber = nextNum,
                label = versionLabel,
                effectiveFromDateKey = effectiveFromDateKey,
                isActive = true,
                createdAtMillis = System.currentTimeMillis(),
                sourceDocumentId = sourceDocumentId
            ).toEntity()
        )

        val newSessions = mutableListOf<ClassSession>()
        drafts.forEach { draft ->
            val matchedSubject = existingSubjects.firstOrNull {
                (draft.subjectCode.isNotBlank() && it.code.equals(draft.subjectCode, ignoreCase = true)) ||
                    it.name.equals(draft.subjectName, ignoreCase = true)
            } ?: Subject(
                id = "sub_${UUID.randomUUID().toString().take(8)}",
                code = draft.subjectCode.ifBlank { draft.subjectName.take(5).uppercase() },
                name = draft.subjectName,
                instructor = "Faculty TBA",
                defaultRoom = draft.room.ifBlank { "TBA" },
                targetAttendancePercent = defaultThreshold,
                colorIndex = existingSubjects.size % 6
            ).also { created ->
                existingSubjects.add(created)
                db.subjectDao().upsert(created.toEntity())
            }

            newSessions.add(
                ClassSession(
                    id = "ses_${UUID.randomUUID().toString().take(8)}",
                    timetableVersionId = newVersionId,
                    subjectId = matchedSubject.id,
                    dayOfWeek = draft.dayOfWeek,
                    startTimeMinutes = draft.startTimeMinutes,
                    endTimeMinutes = draft.endTimeMinutes,
                    sessionType = draft.sessionType,
                    room = draft.room.ifBlank { matchedSubject.defaultRoom },
                    sectionTag = draft.sectionTag,
                    labGroupTag = draft.labGroupTag,
                    isElective = draft.isElective,
                    isUncertain = draft.isUncertain
                )
            )
        }
        db.timetableDao().upsertSessions(newSessions.map { it.toEntity() })
        enqueueSync("TimetableVersion", newVersionId, "ACTIVATE_AI_EXTRACTED")
    }

    suspend fun analyzeMessDocument(
        doc: DocumentReference,
        contextHint: String
    ): AiMessExtractionResult {
        val bitmaps = documentStorage.renderDocumentForAi(doc, maxPages = 2)
        if (bitmaps.isEmpty()) error("Could not render pages from uploaded mess menu.")
        val result = aiProcessor.extractMessMenu(bitmaps, contextHint)
        db.documentDao().upsert(doc.copy(aiProcessed = true).toEntity())
        return result
    }

    suspend fun confirmExtractedMessMenu(drafts: List<ExtractedMealDraft>) {
        val slots = drafts.map { draft ->
            MealSlot(
                id = "mess_${draft.dayOfWeek}_${draft.category.name.lowercase()}",
                dayOfWeek = draft.dayOfWeek,
                category = draft.category,
                startTimeMinutes = draft.startTimeMinutes,
                endTimeMinutes = draft.endTimeMinutes,
                items = draft.items
            )
        }
        db.messDao().upsertSlots(slots.map { it.toEntity() })
        enqueueSync("MessTimetable", "weekly_menu", "REPLACE_AI_EXTRACTED")
    }

    suspend fun buildPortableExportJson(): String {
        val user = prefs.userProfile.first()
        val acad = prefs.academicProfile.first()
        val subs = db.subjectDao().observeAll().first()
        val recs = db.attendanceDao().observeAll().first()
        val exs = db.academicExceptionDao().observeAll().first()
        val mess = db.messDao().observeAllSlots().first()

        return JSONObject().apply {
            put("app", "SEMLY")
            put("exportedAtMillis", System.currentTimeMillis())
            put("student", JSONObject().apply {
                put("name", user.name)
                put("institution", acad.institution)
                put("department", acad.department)
                put("semester", acad.currentSemester)
                put("section", acad.section)
                put("defaultThreshold", acad.defaultThresholdPercent)
            })
            put("subjectsCount", subs.size)
            put("attendanceRecordsCount", recs.size)
            put("exceptionsCount", exs.size)
            put("messMealsCount", mess.size)
            put("subjects", JSONArray().apply {
                subs.forEach { s ->
                    put(JSONObject().apply {
                        put("code", s.code)
                        put("name", s.name)
                        put("threshold", s.targetAttendancePercent)
                    })
                }
            })
        }.toString(2)
    }

    private suspend fun enqueueSync(entityType: String, entityId: String, action: String) {
        db.syncDao().upsert(
            SyncOperation(
                id = "sync_${UUID.randomUUID().toString().take(8)}",
                entityType = entityType,
                entityId = entityId,
                action = action,
                payloadJson = "{\"entityId\":\"$entityId\"}",
                status = SyncStatus.PENDING,
                createdAtMillis = System.currentTimeMillis()
            ).toEntity()
        )
    }
}
