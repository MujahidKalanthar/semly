package com.example.semly.domain.engine

import com.example.semly.domain.model.AcademicException
import com.example.semly.domain.model.AttendanceHealth
import com.example.semly.domain.model.AttendanceRecord
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.ClassSession
import com.example.semly.domain.model.DailyCheckInItem
import com.example.semly.domain.model.ExceptionType
import com.example.semly.domain.model.Subject
import com.example.semly.domain.model.SubjectAttendanceSummary
import com.example.semly.domain.model.TimetableVersion
import com.example.semly.utils.DateUtils
import kotlin.math.ceil
import kotlin.math.floor

/**
 * Pure deterministic attendance and schedule calculation engine.
 * Never delegates attendance calculation to AI.
 */
object AttendanceCalculator {

    fun calculateSubjectSummary(
        subject: Subject,
        records: List<AttendanceRecord>
    ): SubjectAttendanceSummary {
        val subjectRecords = records.filter { it.subjectId == subject.id }

        var conducted = 0
        var credited = 0
        var missed = 0
        var notTaken = 0
        var cancelled = 0
        var pending = 0

        for (record in subjectRecords) {
            when (record.status) {
                AttendanceStatus.ATTENDED -> {
                    conducted++
                    if (record.credited) {
                        credited++
                    }
                }
                AttendanceStatus.MISSED -> {
                    conducted++
                    missed++
                }
                AttendanceStatus.ATTENDANCE_NOT_TAKEN -> {
                    // Student may have physically attended, but lecturer did not take attendance.
                    // Not counted against or toward credited ratio denominator.
                    notTaken++
                }
                AttendanceStatus.CANCELLED -> {
                    cancelled++
                }
                AttendanceStatus.UNCERTAIN, AttendanceStatus.PENDING -> {
                    pending++
                }
                AttendanceStatus.RESCHEDULED -> {
                    if (record.credited) {
                        conducted++
                        credited++
                    } else if (!record.physicallyAttended && record.attendanceTaken) {
                        conducted++
                        missed++
                    }
                }
            }
        }

        val percentage = if (conducted == 0) {
            100.0
        } else {
            (credited * 100.0) / conducted
        }

        val threshold = subject.targetAttendancePercent.coerceIn(1, 100)
        val t = threshold / 100.0

        val classesNeeded = if (conducted == 0 || percentage >= threshold) {
            0
        } else if (t >= 1.0) {
            conducted - credited
        } else {
            ceil((t * conducted - credited) / (1.0 - t)).toInt().coerceAtLeast(0)
        }

        val classesCanMiss = if (conducted == 0 || percentage < threshold) {
            0
        } else {
            floor((credited - t * conducted) / t).toInt().coerceAtLeast(0)
        }

        val health = when {
            conducted == 0 -> AttendanceHealth.SAFE
            percentage < threshold -> AttendanceHealth.CRITICAL
            percentage < threshold + 4.0 -> AttendanceHealth.AT_RISK
            else -> AttendanceHealth.SAFE
        }

        return SubjectAttendanceSummary(
            subject = subject,
            conductedCount = conducted,
            creditedCount = credited,
            missedCount = missed,
            notTakenCount = notTaken,
            cancelledCount = cancelled,
            pendingCount = pending,
            percentage = percentage,
            health = health,
            classesNeededForThreshold = classesNeeded,
            classesCanMissSafely = classesCanMiss
        )
    }

    fun activeVersionForDate(
        versions: List<TimetableVersion>,
        dateKey: Int
    ): TimetableVersion? {
        val eligible = versions
            .filter { it.effectiveFromDateKey <= dateKey }
            .sortedWith(compareByDescending<TimetableVersion> { it.effectiveFromDateKey }.thenByDescending { it.versionNumber })
        return eligible.firstOrNull() ?: versions.firstOrNull { it.isActive } ?: versions.firstOrNull()
    }

    fun dayBlockingException(
        exceptions: List<AcademicException>,
        dateKey: Int
    ): AcademicException? {
        return exceptions.firstOrNull { ex ->
            ex.type.blocksRegularClasses && dateKey in ex.startDateKey..ex.endDateKey
        }
    }

    fun sessionException(
        exceptions: List<AcademicException>,
        dateKey: Int,
        subjectId: String
    ): AcademicException? {
        return exceptions.firstOrNull { ex ->
            dateKey in ex.startDateKey..ex.endDateKey &&
                (ex.subjectId == null || ex.subjectId == subjectId) &&
                (ex.type == ExceptionType.CLASS_CANCELLED || ex.type == ExceptionType.RESCHEDULED_LECTURE)
        }
    }

    fun buildDailyCheckInItems(
        dateKey: Int,
        versions: List<TimetableVersion>,
        sessions: List<ClassSession>,
        subjects: List<Subject>,
        records: List<AttendanceRecord>,
        exceptions: List<AcademicException>
    ): List<DailyCheckInItem> {
        val blocking = dayBlockingException(exceptions, dateKey)
        if (blocking != null) {
            return emptyList()
        }

        val version = activeVersionForDate(versions, dateKey) ?: return emptyList()
        val dow = DateUtils.dayOfWeekForDateKey(dateKey)
        val subjectMap = subjects.associateBy { it.id }

        val daySessions = sessions
            .filter { it.timetableVersionId == version.id && it.dayOfWeek == dow }
            .sortedBy { it.startTimeMinutes }

        return daySessions.mapNotNull { session ->
            val subject = subjectMap[session.subjectId] ?: return@mapNotNull null
            val existing = records.firstOrNull { it.sessionId == session.id && it.dateKey == dateKey }
            val ex = sessionException(exceptions, dateKey, subject.id)
            DailyCheckInItem(
                session = session,
                subject = subject,
                existingRecord = existing,
                dayException = ex
            )
        }
    }
}
