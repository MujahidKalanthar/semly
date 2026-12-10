package com.example.semly.data.local.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface SubjectDao {
    @Query("SELECT * FROM subjects ORDER BY code ASC")
    fun observeAll(): Flow<List<SubjectEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(subject: SubjectEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(subjects: List<SubjectEntity>)

    @Query("DELETE FROM subjects WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("DELETE FROM subjects")
    suspend fun clearAll()
}

@Dao
interface TimetableDao {
    @Query("SELECT * FROM timetable_versions ORDER BY versionNumber DESC")
    fun observeVersions(): Flow<List<TimetableVersionEntity>>

    @Query("SELECT * FROM class_sessions ORDER BY dayOfWeek ASC, startTimeMinutes ASC")
    fun observeAllSessions(): Flow<List<ClassSessionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertVersion(version: TimetableVersionEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertVersions(versions: List<TimetableVersionEntity>)

    @Query("UPDATE timetable_versions SET isActive = 0")
    suspend fun deactivateAllVersions()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSession(session: ClassSessionEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSessions(sessions: List<ClassSessionEntity>)

    @Query("DELETE FROM class_sessions WHERE id = :id")
    suspend fun deleteSessionById(id: String)

    @Query("DELETE FROM class_sessions WHERE subjectId = :subjectId AND timetableVersionId = :versionId")
    suspend fun deleteSessionsForSubjectInVersion(subjectId: String, versionId: String)

    @Query("DELETE FROM class_sessions")
    suspend fun clearAllSessions()

    @Query("DELETE FROM timetable_versions")
    suspend fun clearAllVersions()
}

@Dao
interface AttendanceDao {
    @Query("SELECT * FROM attendance_records ORDER BY dateKey DESC, updatedAtMillis DESC")
    fun observeAll(): Flow<List<AttendanceRecordEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(record: AttendanceRecordEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(records: List<AttendanceRecordEntity>)

    @Query("DELETE FROM attendance_records WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("DELETE FROM attendance_records")
    suspend fun clearAll()
}

@Dao
interface AcademicExceptionDao {
    @Query("SELECT * FROM academic_exceptions ORDER BY startDateKey ASC")
    fun observeAll(): Flow<List<AcademicExceptionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(exception: AcademicExceptionEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(exceptions: List<AcademicExceptionEntity>)

    @Query("DELETE FROM academic_exceptions WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("DELETE FROM academic_exceptions")
    suspend fun clearAll()
}

@Dao
interface MessDao {
    @Query("SELECT * FROM mess_slots ORDER BY dayOfWeek ASC, startTimeMinutes ASC")
    fun observeAllSlots(): Flow<List<MessSlotEntity>>

    @Query("SELECT * FROM food_preferences ORDER BY displayName ASC")
    fun observeFoodPreferences(): Flow<List<FoodPreferenceEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSlot(slot: MessSlotEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSlots(slots: List<MessSlotEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFoodPreference(pref: FoodPreferenceEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFoodPreferences(prefs: List<FoodPreferenceEntity>)

    @Query("DELETE FROM food_preferences WHERE id = :id")
    suspend fun deleteFoodPreferenceById(id: String)

    @Query("DELETE FROM mess_slots")
    suspend fun clearAllSlots()

    @Query("DELETE FROM food_preferences")
    suspend fun clearAllFoodPreferences()
}

@Dao
interface DocumentDao {
    @Query("SELECT * FROM document_references ORDER BY createdAtMillis DESC")
    fun observeAll(): Flow<List<DocumentReferenceEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(doc: DocumentReferenceEntity)

    @Query("DELETE FROM document_references WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("DELETE FROM document_references")
    suspend fun clearAll()
}

@Dao
interface SyncDao {
    @Query("SELECT * FROM sync_operations ORDER BY createdAtMillis DESC")
    fun observeAll(): Flow<List<SyncOperationEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(op: SyncOperationEntity)

    @Query("UPDATE sync_operations SET status = :status")
    suspend fun updateAllStatus(status: String)

    @Query("DELETE FROM sync_operations")
    suspend fun clearAll()
}
