package com.example.semly.domain.model

enum class ThemeMode {
    SYSTEM, LIGHT, DARK
}

enum class SessionType(val label: String) {
    LECTURE("Lecture"),
    LAB("Laboratory"),
    TUTORIAL("Tutorial"),
    ELECTIVE("Elective")
}

enum class AttendanceStatus(val label: String) {
    ATTENDED("Attended"),
    MISSED("Missed"),
    ATTENDANCE_NOT_TAKEN("Attendance Not Taken"),
    UNCERTAIN("Uncertain"),
    PENDING("Pending Check-in"),
    CANCELLED("Cancelled"),
    RESCHEDULED("Rescheduled")
}

enum class AttendanceHealth {
    SAFE, AT_RISK, CRITICAL
}

enum class ExceptionType(val label: String, val blocksRegularClasses: Boolean) {
    COLLEGE_HOLIDAY("College Holiday", true),
    NATIONAL_HOLIDAY("National Holiday", true),
    MID_SEM_EXAM("Mid-Sem Exam", true),
    END_SEM_EXAM("End-Sem Exam", true),
    DEPARTMENT_HOLIDAY("Department Holiday", true),
    CLASS_CANCELLED("Class Cancelled", false),
    RESCHEDULED_LECTURE("Rescheduled Lecture", false),
    SPECIAL_CLASS("Special Class", false)
}

enum class MealCategory(
    val label: String,
    val defaultStartMinutes: Int,
    val defaultEndMinutes: Int
) {
    BREAKFAST("Breakfast", 7 * 60 + 30, 9 * 60 + 30),
    LUNCH("Lunch", 12 * 60 + 30, 14 * 60 + 30),
    SNACKS("Snacks", 16 * 60 + 45, 17 * 60 + 45),
    DINNER("Dinner", 19 * 60 + 30, 21 * 60 + 30)
}

enum class DocumentModule(val label: String) {
    ACADEMIC("Academic Timetable"),
    MESS("Mess Menu")
}

enum class SyncStatus(val label: String) {
    PENDING("Pending Sync"),
    SYNCED("Synced"),
    LOCAL_ONLY("Local Only")
}

data class UserProfile(
    val id: String = "local_student",
    val name: String = "",
    val email: String = "",
    val onboardingCompleted: Boolean = false
)

data class AcademicProfile(
    val institution: String = "",
    val department: String = "",
    val academicYear: String = "",
    val currentSemester: String = "",
    val section: String = "",
    val defaultThresholdPercent: Int = 75
)

data class NotificationPreference(
    val dailyCheckInEnabled: Boolean = true,
    val dailyCheckInHour: Int = 19,
    val dailyCheckInMinute: Int = 30,
    val incompleteCheckInReminderEnabled: Boolean = true,
    val upcomingClassReminderEnabled: Boolean = false,
    val breakfastReminderEnabled: Boolean = true,
    val lunchReminderEnabled: Boolean = true,
    val snacksReminderEnabled: Boolean = false,
    val dinnerReminderEnabled: Boolean = true,
    val favouriteDishAlertEnabled: Boolean = true,
    val mealLeadMinutes: Int = 30
)

data class Subject(
    val id: String,
    val code: String,
    val name: String,
    val instructor: String,
    val defaultRoom: String,
    val targetAttendancePercent: Int = 75,
    val colorIndex: Int = 0
)

data class TimetableVersion(
    val id: String,
    val versionNumber: Int,
    val label: String,
    val effectiveFromDateKey: Int,
    val isActive: Boolean,
    val createdAtMillis: Long,
    val sourceDocumentId: String? = null
)

data class ClassSession(
    val id: String,
    val timetableVersionId: String,
    val subjectId: String,
    val dayOfWeek: Int, // 1=Mon..7=Sun
    val startTimeMinutes: Int,
    val endTimeMinutes: Int,
    val sessionType: SessionType,
    val room: String,
    val sectionTag: String = "",
    val labGroupTag: String = "",
    val isElective: Boolean = false,
    val isUncertain: Boolean = false,
    val recurrenceNote: String = "Weekly"
)

data class AttendanceRecord(
    val id: String,
    val sessionId: String,
    val subjectId: String,
    val dateKey: Int,
    val status: AttendanceStatus,
    val physicallyAttended: Boolean,
    val attendanceTaken: Boolean,
    val credited: Boolean,
    val notes: String = "",
    val updatedAtMillis: Long = System.currentTimeMillis(),
    val historySummary: String = ""
)

data class AcademicException(
    val id: String,
    val title: String,
    val type: ExceptionType,
    val startDateKey: Int,
    val endDateKey: Int,
    val subjectId: String? = null,
    val note: String = ""
)

data class FoodItem(
    val name: String,
    val isSpecial: Boolean = false,
    val isVeg: Boolean = true
)

data class MealSlot(
    val id: String,
    val dayOfWeek: Int, // 1=Mon..7=Sun
    val category: MealCategory,
    val startTimeMinutes: Int,
    val endTimeMinutes: Int,
    val items: List<FoodItem>
)

data class FoodPreference(
    val id: String,
    val dishNameNormalized: String,
    val displayName: String,
    val isFavourite: Boolean = true,
    val notifyOnAppearance: Boolean = true
)

data class DocumentReference(
    val id: String,
    val module: DocumentModule,
    val displayName: String,
    val mimeType: String,
    val localFilePath: String,
    val sizeBytes: Long,
    val createdAtMillis: Long,
    val aiProcessed: Boolean = false
)

data class SyncOperation(
    val id: String,
    val entityType: String,
    val entityId: String,
    val action: String,
    val payloadJson: String,
    val status: SyncStatus = SyncStatus.PENDING,
    val createdAtMillis: Long = System.currentTimeMillis()
)

data class SubjectAttendanceSummary(
    val subject: Subject,
    val conductedCount: Int,
    val creditedCount: Int,
    val missedCount: Int,
    val notTakenCount: Int,
    val cancelledCount: Int,
    val pendingCount: Int,
    val percentage: Double,
    val health: AttendanceHealth,
    val classesNeededForThreshold: Int,
    val classesCanMissSafely: Int
)

data class DailyCheckInItem(
    val session: ClassSession,
    val subject: Subject,
    val existingRecord: AttendanceRecord?,
    val dayException: AcademicException?
)

data class AiClarificationQuestion(
    val id: String,
    val prompt: String,
    val category: String, // e.g., "SECTION", "LAB_GROUP", "ELECTIVE", "MINOR"
    val options: List<String>,
    val selectedOption: String? = null
)

data class ExtractedSessionDraft(
    val subjectCode: String,
    val subjectName: String,
    val dayOfWeek: Int,
    val startTimeMinutes: Int,
    val endTimeMinutes: Int,
    val sessionType: SessionType,
    val room: String,
    val sectionTag: String = "",
    val labGroupTag: String = "",
    val isElective: Boolean = false,
    val isUncertain: Boolean = false,
    val uncertaintyReason: String = ""
)

data class AiTimetableExtractionResult(
    val rawSummary: String,
    val detectedSections: List<String>,
    val detectedLabGroups: List<String>,
    val detectedElectives: List<String>,
    val clarificationQuestions: List<AiClarificationQuestion>,
    val sessionDrafts: List<ExtractedSessionDraft>,
    val ambiguities: List<String>
)

data class ExtractedMealDraft(
    val dayOfWeek: Int,
    val category: MealCategory,
    val startTimeMinutes: Int,
    val endTimeMinutes: Int,
    val items: List<FoodItem>,
    val isUncertain: Boolean = false
)

data class AiMessExtractionResult(
    val summary: String,
    val meals: List<ExtractedMealDraft>,
    val uncertainEntries: List<String>
)
