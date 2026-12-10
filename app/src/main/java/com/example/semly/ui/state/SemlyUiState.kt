package com.example.semly.ui.state

import android.graphics.Bitmap
import com.example.semly.domain.model.AcademicException
import com.example.semly.domain.model.AcademicProfile
import com.example.semly.domain.model.AiClarificationQuestion
import com.example.semly.domain.model.AiMessExtractionResult
import com.example.semly.domain.model.AiTimetableExtractionResult
import com.example.semly.domain.model.AttendanceRecord
import com.example.semly.domain.model.ClassSession
import com.example.semly.domain.model.DailyCheckInItem
import com.example.semly.domain.model.DocumentReference
import com.example.semly.domain.model.ExtractedSessionDraft
import com.example.semly.domain.model.FoodPreference
import com.example.semly.domain.model.MealSlot
import com.example.semly.domain.model.NotificationPreference
import com.example.semly.domain.model.Subject
import com.example.semly.domain.model.SubjectAttendanceSummary
import com.example.semly.domain.model.SyncOperation
import com.example.semly.domain.model.ThemeMode
import com.example.semly.domain.model.TimetableVersion
import com.example.semly.domain.model.UserProfile
import com.example.semly.services.sync.CloudSyncState

sealed interface AcademicAiUiState {
    data object Idle : AcademicAiUiState
    data class DocumentReady(val doc: DocumentReference, val previewBitmap: Bitmap?) : AcademicAiUiState
    data class Extracting(val doc: DocumentReference) : AcademicAiUiState
    data class NeedsClarification(
        val doc: DocumentReference,
        val result: AiTimetableExtractionResult,
        val answers: Map<String, String>
    ) : AcademicAiUiState
    data class ReadyToConfirm(
        val doc: DocumentReference,
        val summary: String,
        val filteredDrafts: List<ExtractedSessionDraft>,
        val ambiguities: List<String>
    ) : AcademicAiUiState
    data class Error(val doc: DocumentReference?, val message: String) : AcademicAiUiState
}

sealed interface MessAiUiState {
    data object Idle : MessAiUiState
    data class DocumentReady(val doc: DocumentReference, val previewBitmap: Bitmap?) : MessAiUiState
    data class Extracting(val doc: DocumentReference) : MessAiUiState
    data class ReadyToConfirm(
        val doc: DocumentReference,
        val result: AiMessExtractionResult
    ) : MessAiUiState
    data class Error(val doc: DocumentReference?, val message: String) : MessAiUiState
}

data class SemlyUiState(
    val isReady: Boolean = false,
    val userProfile: UserProfile = UserProfile(),
    val academicProfile: AcademicProfile = AcademicProfile(),
    val notificationPreference: NotificationPreference = NotificationPreference(),
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val subjects: List<Subject> = emptyList(),
    val timetableVersions: List<TimetableVersion> = emptyList(),
    val activeVersion: TimetableVersion? = null,
    val sessions: List<ClassSession> = emptyList(),
    val attendanceRecords: List<AttendanceRecord> = emptyList(),
    val academicExceptions: List<AcademicException> = emptyList(),
    val subjectSummaries: List<SubjectAttendanceSummary> = emptyList(),
    val todayDateKey: Int = 0,
    val todayCheckInItems: List<DailyCheckInItem> = emptyList(),
    val todayBlockingException: AcademicException? = null,
    val messSlots: List<MealSlot> = emptyList(),
    val foodPreferences: List<FoodPreference> = emptyList(),
    val documents: List<DocumentReference> = emptyList(),
    val syncOperations: List<SyncOperation> = emptyList(),
    val syncState: CloudSyncState = CloudSyncState(),
    val academicAiState: AcademicAiUiState = AcademicAiUiState.Idle,
    val messAiState: MessAiUiState = MessAiUiState.Idle,
    val systemNotificationsEnabled: Boolean = false,
    val snackbarMessage: String? = null
)
