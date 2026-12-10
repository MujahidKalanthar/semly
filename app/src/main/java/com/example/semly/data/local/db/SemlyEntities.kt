package com.example.semly.data.local.db

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.example.semly.domain.model.AcademicException
import com.example.semly.domain.model.AttendanceRecord
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.ClassSession
import com.example.semly.domain.model.DocumentModule
import com.example.semly.domain.model.DocumentReference
import com.example.semly.domain.model.ExceptionType
import com.example.semly.domain.model.FoodItem
import com.example.semly.domain.model.FoodPreference
import com.example.semly.domain.model.MealCategory
import com.example.semly.domain.model.MealSlot
import com.example.semly.domain.model.SessionType
import com.example.semly.domain.model.Subject
import com.example.semly.domain.model.SyncOperation
import com.example.semly.domain.model.SyncStatus
import com.example.semly.domain.model.TimetableVersion
import org.json.JSONArray
import org.json.JSONObject

@Entity(tableName = "subjects")
data class SubjectEntity(
    @PrimaryKey val id: String,
    val code: String,
    val name: String,
    val instructor: String,
    val defaultRoom: String,
    val targetAttendancePercent: Int,
    val colorIndex: Int
)

@Entity(tableName = "timetable_versions")
data class TimetableVersionEntity(
    @PrimaryKey val id: String,
    val versionNumber: Int,
    val label: String,
    val effectiveFromDateKey: Int,
    val isActive: Boolean,
    val createdAtMillis: Long,
    val sourceDocumentId: String?
)

@Entity(tableName = "class_sessions")
data class ClassSessionEntity(
    @PrimaryKey val id: String,
    val timetableVersionId: String,
    val subjectId: String,
    val dayOfWeek: Int,
    val startTimeMinutes: Int,
    val endTimeMinutes: Int,
    val sessionType: String,
    val room: String,
    val sectionTag: String,
    val labGroupTag: String,
    val isElective: Boolean,
    val isUncertain: Boolean,
    val recurrenceNote: String
)

@Entity(tableName = "attendance_records")
data class AttendanceRecordEntity(
    @PrimaryKey val id: String,
    val sessionId: String,
    val subjectId: String,
    val dateKey: Int,
    val status: String,
    val physicallyAttended: Boolean,
    val attendanceTaken: Boolean,
    val credited: Boolean,
    val notes: String,
    val updatedAtMillis: Long,
    val historySummary: String
)

@Entity(tableName = "academic_exceptions")
data class AcademicExceptionEntity(
    @PrimaryKey val id: String,
    val title: String,
    val type: String,
    val startDateKey: Int,
    val endDateKey: Int,
    val subjectId: String?,
    val note: String
)

@Entity(tableName = "mess_slots")
data class MessSlotEntity(
    @PrimaryKey val id: String,
    val dayOfWeek: Int,
    val category: String,
    val startTimeMinutes: Int,
    val endTimeMinutes: Int,
    val itemsJson: String
)

@Entity(tableName = "food_preferences")
data class FoodPreferenceEntity(
    @PrimaryKey val id: String,
    val dishNameNormalized: String,
    val displayName: String,
    val isFavourite: Boolean,
    val notifyOnAppearance: Boolean
)

@Entity(tableName = "document_references")
data class DocumentReferenceEntity(
    @PrimaryKey val id: String,
    val module: String,
    val displayName: String,
    val mimeType: String,
    val localFilePath: String,
    val sizeBytes: Long,
    val createdAtMillis: Long,
    val aiProcessed: Boolean
)

@Entity(tableName = "sync_operations")
data class SyncOperationEntity(
    @PrimaryKey val id: String,
    val entityType: String,
    val entityId: String,
    val action: String,
    val payloadJson: String,
    val status: String,
    val createdAtMillis: Long
)

fun SubjectEntity.toDomain() = Subject(
    id = id,
    code = code,
    name = name,
    instructor = instructor,
    defaultRoom = defaultRoom,
    targetAttendancePercent = targetAttendancePercent,
    colorIndex = colorIndex
)

fun Subject.toEntity() = SubjectEntity(
    id = id,
    code = code,
    name = name,
    instructor = instructor,
    defaultRoom = defaultRoom,
    targetAttendancePercent = targetAttendancePercent,
    colorIndex = colorIndex
)

fun TimetableVersionEntity.toDomain() = TimetableVersion(
    id = id,
    versionNumber = versionNumber,
    label = label,
    effectiveFromDateKey = effectiveFromDateKey,
    isActive = isActive,
    createdAtMillis = createdAtMillis,
    sourceDocumentId = sourceDocumentId
)

fun TimetableVersion.toEntity() = TimetableVersionEntity(
    id = id,
    versionNumber = versionNumber,
    label = label,
    effectiveFromDateKey = effectiveFromDateKey,
    isActive = isActive,
    createdAtMillis = createdAtMillis,
    sourceDocumentId = sourceDocumentId
)

fun ClassSessionEntity.toDomain() = ClassSession(
    id = id,
    timetableVersionId = timetableVersionId,
    subjectId = subjectId,
    dayOfWeek = dayOfWeek,
    startTimeMinutes = startTimeMinutes,
    endTimeMinutes = endTimeMinutes,
    sessionType = SessionType.entries.firstOrNull { it.name == sessionType } ?: SessionType.LECTURE,
    room = room,
    sectionTag = sectionTag,
    labGroupTag = labGroupTag,
    isElective = isElective,
    isUncertain = isUncertain,
    recurrenceNote = recurrenceNote
)

fun ClassSession.toEntity() = ClassSessionEntity(
    id = id,
    timetableVersionId = timetableVersionId,
    subjectId = subjectId,
    dayOfWeek = dayOfWeek,
    startTimeMinutes = startTimeMinutes,
    endTimeMinutes = endTimeMinutes,
    sessionType = sessionType.name,
    room = room,
    sectionTag = sectionTag,
    labGroupTag = labGroupTag,
    isElective = isElective,
    isUncertain = isUncertain,
    recurrenceNote = recurrenceNote
)

fun AttendanceRecordEntity.toDomain() = AttendanceRecord(
    id = id,
    sessionId = sessionId,
    subjectId = subjectId,
    dateKey = dateKey,
    status = AttendanceStatus.entries.firstOrNull { it.name == status } ?: AttendanceStatus.PENDING,
    physicallyAttended = physicallyAttended,
    attendanceTaken = attendanceTaken,
    credited = credited,
    notes = notes,
    updatedAtMillis = updatedAtMillis,
    historySummary = historySummary
)

fun AttendanceRecord.toEntity() = AttendanceRecordEntity(
    id = id,
    sessionId = sessionId,
    subjectId = subjectId,
    dateKey = dateKey,
    status = status.name,
    physicallyAttended = physicallyAttended,
    attendanceTaken = attendanceTaken,
    credited = credited,
    notes = notes,
    updatedAtMillis = updatedAtMillis,
    historySummary = historySummary
)

fun AcademicExceptionEntity.toDomain() = AcademicException(
    id = id,
    title = title,
    type = ExceptionType.entries.firstOrNull { it.name == type } ?: ExceptionType.COLLEGE_HOLIDAY,
    startDateKey = startDateKey,
    endDateKey = endDateKey,
    subjectId = subjectId,
    note = note
)

fun AcademicException.toEntity() = AcademicExceptionEntity(
    id = id,
    title = title,
    type = type.name,
    startDateKey = startDateKey,
    endDateKey = endDateKey,
    subjectId = subjectId,
    note = note
)

fun MessSlotEntity.toDomain(): MealSlot {
    val items = runCatching {
        val arr = JSONArray(itemsJson)
        (0 until arr.length()).map { i ->
            val obj = arr.getJSONObject(i)
            FoodItem(
                name = obj.optString("name", ""),
                isSpecial = obj.optBoolean("isSpecial", false),
                isVeg = obj.optBoolean("isVeg", true)
            )
        }.filter { it.name.isNotBlank() }
    }.getOrDefault(emptyList())

    return MealSlot(
        id = id,
        dayOfWeek = dayOfWeek,
        category = MealCategory.entries.firstOrNull { it.name == category } ?: MealCategory.BREAKFAST,
        startTimeMinutes = startTimeMinutes,
        endTimeMinutes = endTimeMinutes,
        items = items
    )
}

fun MealSlot.toEntity(): MessSlotEntity {
    val arr = JSONArray()
    items.forEach { item ->
        arr.put(
            JSONObject().apply {
                put("name", item.name)
                put("isSpecial", item.isSpecial)
                put("isVeg", item.isVeg)
            }
        )
    }
    return MessSlotEntity(
        id = id,
        dayOfWeek = dayOfWeek,
        category = category.name,
        startTimeMinutes = startTimeMinutes,
        endTimeMinutes = endTimeMinutes,
        itemsJson = arr.toString()
    )
}

fun FoodPreferenceEntity.toDomain() = FoodPreference(
    id = id,
    dishNameNormalized = dishNameNormalized,
    displayName = displayName,
    isFavourite = isFavourite,
    notifyOnAppearance = notifyOnAppearance
)

fun FoodPreference.toEntity() = FoodPreferenceEntity(
    id = id,
    dishNameNormalized = dishNameNormalized,
    displayName = displayName,
    isFavourite = isFavourite,
    notifyOnAppearance = notifyOnAppearance
)

fun DocumentReferenceEntity.toDomain() = DocumentReference(
    id = id,
    module = DocumentModule.entries.firstOrNull { it.name == module } ?: DocumentModule.ACADEMIC,
    displayName = displayName,
    mimeType = mimeType,
    localFilePath = localFilePath,
    sizeBytes = sizeBytes,
    createdAtMillis = createdAtMillis,
    aiProcessed = aiProcessed
)

fun DocumentReference.toEntity() = DocumentReferenceEntity(
    id = id,
    module = module.name,
    displayName = displayName,
    mimeType = mimeType,
    localFilePath = localFilePath,
    sizeBytes = sizeBytes,
    createdAtMillis = createdAtMillis,
    aiProcessed = aiProcessed
)

fun SyncOperationEntity.toDomain() = SyncOperation(
    id = id,
    entityType = entityType,
    entityId = entityId,
    action = action,
    payloadJson = payloadJson,
    status = SyncStatus.entries.firstOrNull { it.name == status } ?: SyncStatus.PENDING,
    createdAtMillis = createdAtMillis
)

fun SyncOperation.toEntity() = SyncOperationEntity(
    id = id,
    entityType = entityType,
    entityId = entityId,
    action = action,
    payloadJson = payloadJson,
    status = status.name,
    createdAtMillis = createdAtMillis
)
