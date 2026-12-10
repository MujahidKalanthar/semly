package com.example

import com.example.semly.domain.engine.AttendanceCalculator
import com.example.semly.domain.model.AttendanceHealth
import com.example.semly.domain.model.AttendanceRecord
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.Subject
import org.junit.Assert.assertEquals
import org.junit.Test

class AttendanceCalculatorTest {

    private val dsp = Subject(
        id = "sub_dsp",
        code = "EC301",
        name = "Digital Signal Processing",
        instructor = "Dr. Menon",
        defaultRoom = "LH-204",
        targetAttendancePercent = 75
    )

    @Test
    fun `excludes cancelled and attendance not taken from eligible denominator`() {
        val records = listOf(
            AttendanceRecord("1", "s1", "sub_dsp", 20261201, AttendanceStatus.ATTENDED, true, true, true),
            AttendanceRecord("2", "s2", "sub_dsp", 20261202, AttendanceStatus.ATTENDED, true, true, true),
            AttendanceRecord("3", "s3", "sub_dsp", 20261203, AttendanceStatus.ATTENDED, true, true, true),
            AttendanceRecord("4", "s4", "sub_dsp", 20261204, AttendanceStatus.MISSED, false, true, false),
            AttendanceRecord("5", "s5", "sub_dsp", 20261205, AttendanceStatus.ATTENDANCE_NOT_TAKEN, true, false, false),
            AttendanceRecord("6", "s6", "sub_dsp", 20261206, AttendanceStatus.CANCELLED, false, false, false)
        )

        val summary = AttendanceCalculator.calculateSubjectSummary(dsp, records)
        assertEquals(4, summary.conductedCount)
        assertEquals(3, summary.creditedCount)
        assertEquals(1, summary.missedCount)
        assertEquals(1, summary.notTakenCount)
        assertEquals(1, summary.cancelledCount)
        assertEquals(75.0, summary.percentage, 0.01)
        assertEquals(AttendanceHealth.AT_RISK, summary.health)
        assertEquals(0, summary.classesNeededForThreshold)
        assertEquals(0, summary.classesCanMissSafely)
    }

    @Test
    fun `computes classes needed when below threshold`() {
        val records = listOf(
            AttendanceRecord("1", "s1", "sub_dsp", 20261201, AttendanceStatus.ATTENDED, true, true, true),
            AttendanceRecord("2", "s2", "sub_dsp", 20261202, AttendanceStatus.MISSED, false, true, false)
        )

        val summary = AttendanceCalculator.calculateSubjectSummary(dsp, records)
        assertEquals(50.0, summary.percentage, 0.01)
        assertEquals(AttendanceHealth.CRITICAL, summary.health)
        assertEquals(2, summary.classesNeededForThreshold) // (1+2)/(2+2) = 3/4 = 75%
    }
}
