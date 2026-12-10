package com.example.semly.ui

import android.net.Uri
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.semly.data.repository.SemlyRepository
import com.example.semly.domain.engine.AttendanceCalculator
import com.example.semly.domain.model.AcademicException
import com.example.semly.domain.model.AcademicProfile
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.ClassSession
import com.example.semly.domain.model.DocumentModule
import com.example.semly.domain.model.DocumentReference
import com.example.semly.domain.model.ExceptionType
import com.example.semly.domain.model.ExtractedMealDraft
import com.example.semly.domain.model.ExtractedSessionDraft
import com.example.semly.domain.model.FoodItem
import com.example.semly.domain.model.FoodPreference
import com.example.semly.domain.model.MealSlot
import com.example.semly.domain.model.NotificationPreference
import com.example.semly.domain.model.SessionType
import com.example.semly.domain.model.Subject
import com.example.semly.domain.model.ThemeMode
import com.example.semly.domain.model.UserProfile
import com.example.semly.services.notifications.NotificationScheduler
import com.example.semly.services.sync.CloudSyncService
import com.example.semly.ui.state.AcademicAiUiState
import com.example.semly.ui.state.MessAiUiState
import com.example.semly.ui.state.SemlyUiState
import com.example.semly.utils.DateUtils
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID

private const val TAG = "SemlyViewModel"

class SemlyViewModel(
    private val repository: SemlyRepository,
    private val notificationScheduler: NotificationScheduler,
    private val cloudSyncService: CloudSyncService
) : ViewModel() {

    private val academicAiState = MutableStateFlow<AcademicAiUiState>(AcademicAiUiState.Idle)
    private val messAiState = MutableStateFlow<MessAiUiState>(MessAiUiState.Idle)
    private val snackbarMessage = MutableStateFlow<String?>(null)
    private val selectedCheckInDateKey = MutableStateFlow(DateUtils.todayDateKey())
    private val notifEnabledState = MutableStateFlow(notificationScheduler.areSystemNotificationsEnabled())
    private val isSeededReady = MutableStateFlow(false)

    init {
        viewModelScope.launch {
            repository.ensureInitialDemoData()
            notificationScheduler.ensureChannels()
            isSeededReady.value = true
        }
    }

    private data class CoreStreamBundle(
        val user: UserProfile,
        val academic: AcademicProfile,
        val notif: NotificationPreference,
        val theme: ThemeMode,
        val subjects: List<Subject>,
        val versions: List<com.example.semly.domain.model.TimetableVersion>,
        val sessions: List<ClassSession>,
        val records: List<AttendanceRecordPair>,
        val exceptions: List<AcademicException>
    )

    private data class AttendanceRecordPair(
        val records: List<com.example.semly.domain.model.AttendanceRecord>
    )

    private val academicFlow = combine(
        repository.userProfile,
        repository.academicProfile,
        repository.notificationPreference,
        repository.themeMode,
        repository.subjects
    ) { user, academic, notif, theme, subjects ->
        Tuple5(user, academic, notif, theme, subjects)
    }

    private val scheduleFlow = combine(
        repository.timetableVersions,
        repository.classSessions,
        repository.attendanceRecords,
        repository.academicExceptions
    ) { versions, sessions, records, exceptions ->
        Tuple4(versions, sessions, records, exceptions)
    }

    private val messAndDocsFlow = combine(
        repository.messSlots,
        repository.foodPreferences,
        repository.documents,
        repository.syncOperations
    ) { mess, favs, docs, syncOps ->
        Tuple4(mess, favs, docs, syncOps)
    }

    private val metaFlow = combine(
        academicAiState,
        messAiState,
        snackbarMessage,
        notifEnabledState,
        isSeededReady
    ) { acadAi, messAi, msg, notifOk, ready ->
        Tuple5(acadAi, messAi, msg, notifOk, ready)
    }

    val uiState: StateFlow<SemlyUiState> = combine(
        academicFlow,
        scheduleFlow,
        messAndDocsFlow,
        metaFlow,
        selectedCheckInDateKey
    ) { acad, sched, messDocs, meta, checkInDate ->
        val todayKey = DateUtils.todayDateKey()
        val versions = sched.first
        val activeVersion = AttendanceCalculator.activeVersionForDate(versions, todayKey)
        val activeSessions = if (activeVersion != null) {
            sched.second.filter { it.timetableVersionId == activeVersion.id }
        } else {
            emptyList()
        }
        val summaries = acad.fifth.map { subject ->
            AttendanceCalculator.calculateSubjectSummary(subject, sched.third)
        }
        val todayBlocking = AttendanceCalculator.dayBlockingException(sched.fourth, todayKey)
        val todayItems = AttendanceCalculator.buildDailyCheckInItems(
            dateKey = todayKey,
            versions = versions,
            sessions = sched.second,
            subjects = acad.fifth,
            records = sched.third,
            exceptions = sched.fourth
        )
        val syncState = cloudSyncService.getSyncState(messDocs.fourth)

        SemlyUiState(
            isReady = meta.fifth,
            userProfile = acad.first,
            academicProfile = acad.second,
            notificationPreference = acad.third,
            themeMode = acad.fourth,
            subjects = acad.fifth,
            timetableVersions = versions,
            activeVersion = activeVersion,
            sessions = activeSessions,
            attendanceRecords = sched.third,
            academicExceptions = sched.fourth,
            subjectSummaries = summaries,
            todayDateKey = checkInDate,
            todayCheckInItems = todayItems,
            todayBlockingException = todayBlocking,
            messSlots = messDocs.first,
            foodPreferences = messDocs.second,
            documents = messDocs.third,
            syncOperations = messDocs.fourth,
            syncState = syncState,
            academicAiState = meta.first,
            messAiState = meta.second,
            systemNotificationsEnabled = meta.fourth,
            snackbarMessage = meta.third
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = SemlyUiState()
    )

    fun refreshNotificationPermissionStatus() {
        notifEnabledState.value = notificationScheduler.areSystemNotificationsEnabled()
    }

    fun consumeSnackbar() {
        snackbarMessage.value = null
    }

    fun showMessage(msg: String) {
        snackbarMessage.value = msg
    }

    fun completeOnboarding(
        userProfile: UserProfile,
        academicProfile: AcademicProfile,
        notificationPref: NotificationPreference
    ) {
        viewModelScope.launch {
            repository.updateUserProfile(userProfile.copy(onboardingCompleted = true))
            repository.updateAcademicProfile(academicProfile)
            repository.updateNotificationPreference(notificationPref)
            notificationScheduler.scheduleFromPreferences(notificationPref)
            snackbarMessage.value = "Welcome to SEMLY, ${userProfile.name.ifBlank { "Student" }}!"
        }
    }

    fun skipOnboarding() {
        viewModelScope.launch {
            val current = uiState.value.userProfile
            repository.updateUserProfile(current.copy(onboardingCompleted = true))
        }
    }

    fun updateProfile(user: UserProfile, academic: AcademicProfile) {
        viewModelScope.launch {
            repository.updateUserProfile(user)
            repository.updateAcademicProfile(academic)
            snackbarMessage.value = "Profile updated locally."
        }
    }

    fun updateThemeMode(mode: ThemeMode) {
        viewModelScope.launch {
            repository.updateThemeMode(mode)
        }
    }

    fun updateNotificationPreferences(pref: NotificationPreference) {
        viewModelScope.launch {
            repository.updateNotificationPreference(pref)
            val status = notificationScheduler.scheduleFromPreferences(pref)
            refreshNotificationPermissionStatus()
            snackbarMessage.value = status
        }
    }

    fun sendTestNotification(isMess: Boolean) {
        refreshNotificationPermissionStatus()
        if (!notifEnabledState.value) {
            snackbarMessage.value = "Please grant notification permission first."
            return
        }
        if (isMess) {
            notificationScheduler.sendImmediatePreviewNotification(
                title = "Mess Alert · Favourite Dish Today",
                body = "Chicken Biryani & Gulab Jamun are on today's mess menu!",
                isMess = true
            )
        } else {
            notificationScheduler.sendImmediatePreviewNotification(
                title = "SEMLY Daily Attendance Check-in",
                body = "Tap to log today's classes in under 20 seconds.",
                isMess = false
            )
        }
        snackbarMessage.value = "Preview notification sent."
    }

    // --- Subjects & Manual Timetable ---

    fun saveSubject(
        existingId: String?,
        code: String,
        name: String,
        instructor: String,
        defaultRoom: String,
        thresholdPercent: Int
    ) {
        viewModelScope.launch {
            val id = existingId ?: "sub_${UUID.randomUUID().toString().take(8)}"
            val subject = Subject(
                id = id,
                code = code.trim().uppercase(),
                name = name.trim(),
                instructor = instructor.trim().ifBlank { "Faculty TBA" },
                defaultRoom = defaultRoom.trim().ifBlank { "TBA" },
                targetAttendancePercent = thresholdPercent.coerceIn(50, 95),
                colorIndex = uiState.value.subjects.size % 6
            )
            repository.upsertSubject(subject)
            snackbarMessage.value = "Saved ${subject.name}."
        }
    }

    fun deleteSubject(subjectId: String) {
        viewModelScope.launch {
            repository.deleteSubject(subjectId, uiState.value.activeVersion?.id)
            snackbarMessage.value = "Subject removed from active timetable."
        }
    }

    fun saveClassSession(
        existingId: String?,
        subjectId: String,
        dayOfWeek: Int,
        startTimeMinutes: Int,
        endTimeMinutes: Int,
        sessionType: SessionType,
        room: String,
        sectionTag: String,
        labGroupTag: String,
        effectiveFromTodayAsNewVersion: Boolean
    ) {
        viewModelScope.launch {
            var versionId = uiState.value.activeVersion?.id
            if (effectiveFromTodayAsNewVersion || versionId == null) {
                val newVersion = repository.createTimetableVersionFromCurrent(
                    label = "Updated Schedule (${DateUtils.formatShortDateKey(DateUtils.todayDateKey())})",
                    effectiveFromDateKey = DateUtils.todayDateKey(),
                    copyFromVersionId = versionId
                )
                versionId = newVersion.id
            }

            val session = ClassSession(
                id = existingId ?: "ses_${UUID.randomUUID().toString().take(8)}",
                timetableVersionId = versionId,
                subjectId = subjectId,
                dayOfWeek = dayOfWeek.coerceIn(1, 7),
                startTimeMinutes = startTimeMinutes.coerceIn(0, 1430),
                endTimeMinutes = endTimeMinutes.coerceAtLeast(startTimeMinutes + 15),
                sessionType = sessionType,
                room = room.trim().ifBlank { "TBA" },
                sectionTag = sectionTag.trim(),
                labGroupTag = labGroupTag.trim(),
                isElective = sessionType == SessionType.ELECTIVE
            )
            repository.upsertSession(session)
            snackbarMessage.value = if (effectiveFromTodayAsNewVersion) {
                "New timetable version activated from today (past records preserved)."
            } else {
                "Class slot saved."
            }
        }
    }

    fun deleteSession(sessionId: String) {
        viewModelScope.launch {
            repository.deleteSession(sessionId)
            snackbarMessage.value = "Class slot removed."
        }
    }

    // --- Attendance & Daily Check-in ---

    fun getCheckInItemsForDate(dateKey: Int): Pair<AcademicException?, List<com.example.semly.domain.model.DailyCheckInItem>> {
        val state = uiState.value
        val blocking = AttendanceCalculator.dayBlockingException(state.academicExceptions, dateKey)
        val items = AttendanceCalculator.buildDailyCheckInItems(
            dateKey = dateKey,
            versions = state.timetableVersions,
            sessions = state.sessions,
            subjects = state.subjects,
            records = state.attendanceRecords,
            exceptions = state.academicExceptions
        )
        return blocking to items
    }

    fun markAttendance(
        session: ClassSession,
        subject: Subject,
        dateKey: Int,
        status: AttendanceStatus,
        physicallyAttended: Boolean,
        attendanceTaken: Boolean,
        credited: Boolean,
        notes: String = ""
    ) {
        viewModelScope.launch {
            repository.recordAttendance(
                session = session,
                subject = subject,
                dateKey = dateKey,
                status = status,
                physicallyAttended = physicallyAttended,
                attendanceTaken = attendanceTaken,
                credited = credited,
                notes = notes
            )
        }
    }

    // --- Academic Calendar Exceptions ---

    fun addException(
        title: String,
        type: ExceptionType,
        startDateKey: Int,
        endDateKey: Int,
        subjectId: String?,
        note: String
    ) {
        viewModelScope.launch {
            val ex = AcademicException(
                id = "ex_${UUID.randomUUID().toString().take(8)}",
                title = title.trim(),
                type = type,
                startDateKey = minOf(startDateKey, endDateKey),
                endDateKey = maxOf(startDateKey, endDateKey),
                subjectId = subjectId,
                note = note.trim()
            )
            repository.addAcademicException(ex)
            snackbarMessage.value = "Academic exception added."
        }
    }

    fun deleteException(id: String) {
        viewModelScope.launch {
            repository.deleteAcademicException(id)
            snackbarMessage.value = "Exception removed."
        }
    }

    // --- Mess Management ---

    fun addDish(slot: MealSlot, dishName: String, isSpecial: Boolean, isVeg: Boolean) {
        if (dishName.isBlank()) return
        viewModelScope.launch {
            repository.addDishToMealSlot(
                slot,
                FoodItem(name = dishName.trim(), isSpecial = isSpecial, isVeg = isVeg)
            )
            snackbarMessage.value = "Added $dishName to ${slot.category.label}."
        }
    }

    fun removeDish(slot: MealSlot, dishName: String) {
        viewModelScope.launch {
            repository.removeDishFromMealSlot(slot, dishName)
        }
    }

    fun updateMealTimings(slot: MealSlot, startMinutes: Int, endMinutes: Int) {
        viewModelScope.launch {
            repository.updateMealSlot(
                slot.copy(
                    startTimeMinutes = startMinutes.coerceIn(0, 1420),
                    endTimeMinutes = endMinutes.coerceAtLeast(startMinutes + 15)
                )
            )
            snackbarMessage.value = "Updated ${slot.category.label} timings."
        }
    }

    fun toggleFavouriteDish(dishName: String) {
        viewModelScope.launch {
            repository.toggleFavouriteFood(dishName)
        }
    }

    fun setFoodAlertEnabled(pref: FoodPreference, enabled: Boolean) {
        viewModelScope.launch {
            repository.setFoodAlertEnabled(pref, enabled)
        }
    }

    // --- Local Document Upload & Gemini AI Extraction ---

    fun onDocumentSelected(uri: Uri, module: DocumentModule) {
        viewModelScope.launch {
            try {
                val doc = repository.saveDocumentLocally(uri, module)
                val preview = repository.renderDocumentPreviewBitmap(doc)
                if (module == DocumentModule.ACADEMIC) {
                    academicAiState.value = AcademicAiUiState.DocumentReady(doc, preview)
                } else {
                    messAiState.value = MessAiUiState.DocumentReady(doc, preview)
                }
                snackbarMessage.value = "Saved ${doc.displayName} locally on device."
            } catch (e: Exception) {
                Log.e(TAG, "Failed saving document locally", e)
                snackbarMessage.value = e.localizedMessage ?: "Failed to read selected file."
            }
        }
    }

    fun extractAcademicWithGemini(doc: DocumentReference) {
        viewModelScope.launch {
            academicAiState.value = AcademicAiUiState.Extracting(doc)
            try {
                val prof = uiState.value.academicProfile
                val hint = "${prof.institution}, ${prof.department}, ${prof.currentSemester}, Section: ${prof.section}"
                val result = repository.analyzeAcademicDocument(doc, hint)

                if (result.clarificationQuestions.isNotEmpty()) {
                    academicAiState.value = AcademicAiUiState.NeedsClarification(
                        doc = doc,
                        result = result,
                        answers = emptyMap()
                    )
                } else {
                    academicAiState.value = AcademicAiUiState.ReadyToConfirm(
                        doc = doc,
                        summary = result.rawSummary,
                        filteredDrafts = result.sessionDrafts,
                        ambiguities = result.ambiguities
                    )
                }
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Gemini academic extraction timed out", e)
                academicAiState.value = AcademicAiUiState.Error(
                    doc,
                    "AI extraction timed out. Please try a clearer image or edit manually."
                )
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Gemini academic extraction failed", e)
                academicAiState.value = AcademicAiUiState.Error(
                    doc,
                    e.localizedMessage ?: "AI extraction failed. Check network and App Check."
                )
            }
        }
    }

    fun answerClarificationQuestion(questionId: String, option: String) {
        val current = academicAiState.value as? AcademicAiUiState.NeedsClarification ?: return
        academicAiState.value = current.copy(
            answers = current.answers + (questionId to option)
        )
    }

    fun applyClarificationsAndReview() {
        val current = academicAiState.value as? AcademicAiUiState.NeedsClarification ?: return
        val selectedValues = current.answers.values.map { it.trim().lowercase() }
        val filtered = current.result.sessionDrafts.filter { draft ->
            val sectionMatch = draft.sectionTag.isBlank() ||
                current.result.detectedSections.isEmpty() ||
                selectedValues.any { ans ->
                    draft.sectionTag.lowercase().contains(ans) || ans.contains(draft.sectionTag.lowercase())
                }
            val labMatch = draft.labGroupTag.isBlank() ||
                current.result.detectedLabGroups.isEmpty() ||
                selectedValues.any { ans ->
                    draft.labGroupTag.lowercase().contains(ans) || ans.contains(draft.labGroupTag.lowercase())
                }
            sectionMatch && labMatch
        }.ifEmpty { current.result.sessionDrafts }

        academicAiState.value = AcademicAiUiState.ReadyToConfirm(
            doc = current.doc,
            summary = current.result.rawSummary,
            filteredDrafts = filtered,
            ambiguities = current.result.ambiguities
        )
    }

    fun confirmAcademicExtraction(versionLabel: String, effectiveFromDateKey: Int) {
        val current = academicAiState.value as? AcademicAiUiState.ReadyToConfirm ?: return
        viewModelScope.launch {
            repository.confirmExtractedTimetable(
                versionLabel = versionLabel.ifBlank { "AI Extracted Timetable" },
                effectiveFromDateKey = effectiveFromDateKey,
                sourceDocumentId = current.doc.id,
                drafts = current.filteredDrafts,
                defaultThreshold = uiState.value.academicProfile.defaultThresholdPercent
            )
            academicAiState.value = AcademicAiUiState.Idle
            snackbarMessage.value = "Timetable activated! Previous attendance records preserved."
        }
    }

    fun resetAcademicAiFlow() {
        academicAiState.value = AcademicAiUiState.Idle
    }

    fun extractMessWithGemini(doc: DocumentReference) {
        viewModelScope.launch {
            messAiState.value = MessAiUiState.Extracting(doc)
            try {
                val result = repository.analyzeMessDocument(
                    doc = doc,
                    contextHint = uiState.value.academicProfile.institution
                )
                messAiState.value = MessAiUiState.ReadyToConfirm(doc, result)
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Gemini mess extraction timed out", e)
                messAiState.value = MessAiUiState.Error(
                    doc,
                    "AI mess extraction timed out. Please try again."
                )
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Gemini mess extraction failed", e)
                messAiState.value = MessAiUiState.Error(
                    doc,
                    e.localizedMessage ?: "AI extraction failed."
                )
            }
        }
    }

    fun confirmMessExtraction(drafts: List<ExtractedMealDraft>) {
        viewModelScope.launch {
            repository.confirmExtractedMessMenu(drafts)
            messAiState.value = MessAiUiState.Idle
            snackbarMessage.value = "Weekly mess menu updated from extracted schedule."
        }
    }

    fun resetMessAiFlow() {
        messAiState.value = MessAiUiState.Idle
    }

    fun deleteDocument(doc: DocumentReference) {
        viewModelScope.launch {
            repository.deleteDocument(doc)
            snackbarMessage.value = "Removed local document ${doc.displayName}."
        }
    }

    fun attemptCloudSync() {
        viewModelScope.launch {
            val res = cloudSyncService.attemptSync(uiState.value.syncOperations)
            snackbarMessage.value = res.exceptionOrNull()?.message ?: res.getOrNull()
        }
    }

    suspend fun generateExportJson(): String = repository.buildPortableExportJson()

    fun resetDemoData() {
        viewModelScope.launch {
            repository.resetDemoData()
            academicAiState.value = AcademicAiUiState.Idle
            messAiState.value = MessAiUiState.Idle
            snackbarMessage.value = "Demonstration dataset restored."
        }
    }

    private data class Tuple4<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)
    private data class Tuple5<A, B, C, D, E>(val first: A, val second: B, val third: C, val fourth: D, val fifth: E)

    companion object {
        fun provideFactory(
            repository: SemlyRepository,
            notificationScheduler: NotificationScheduler,
            cloudSyncService: CloudSyncService
        ): ViewModelProvider.Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                return SemlyViewModel(repository, notificationScheduler, cloudSyncService) as T
            }
        }
    }
}
