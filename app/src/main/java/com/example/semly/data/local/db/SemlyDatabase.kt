package com.example.semly.data.local.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        SubjectEntity::class,
        TimetableVersionEntity::class,
        ClassSessionEntity::class,
        AttendanceRecordEntity::class,
        AcademicExceptionEntity::class,
        MessSlotEntity::class,
        FoodPreferenceEntity::class,
        DocumentReferenceEntity::class,
        SyncOperationEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class SemlyDatabase : RoomDatabase() {
    abstract fun subjectDao(): SubjectDao
    abstract fun timetableDao(): TimetableDao
    abstract fun attendanceDao(): AttendanceDao
    abstract fun academicExceptionDao(): AcademicExceptionDao
    abstract fun messDao(): MessDao
    abstract fun documentDao(): DocumentDao
    abstract fun syncDao(): SyncDao

    companion object {
        @Volatile
        private var INSTANCE: SemlyDatabase? = null

        fun getInstance(context: Context): SemlyDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    SemlyDatabase::class.java,
                    "semly_local.db"
                )
                    .fallbackToDestructiveMigration()
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}
