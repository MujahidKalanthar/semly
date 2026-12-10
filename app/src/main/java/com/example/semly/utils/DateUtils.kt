package com.example.semly.utils

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

object DateUtils {
    private val displayDateFormat = SimpleDateFormat("EEE, MMM d", Locale.getDefault())
    private val shortDateFormat = SimpleDateFormat("MMM d", Locale.getDefault())
    private val fullDateFormat = SimpleDateFormat("EEE, MMM d, yyyy", Locale.getDefault())

    /**
     * Returns an integer YYYYMMDD representation for a local calendar date,
     * safe across timezones and API 24+ without java.time desugaring.
     */
    fun todayDateKey(): Int = calendarToDateKey(Calendar.getInstance())

    fun dateKeyOffsetDays(daysOffset: Int, baseDateKey: Int = todayDateKey()): Int {
        val cal = dateKeyToCalendar(baseDateKey)
        cal.add(Calendar.DAY_OF_MONTH, daysOffset)
        return calendarToDateKey(cal)
    }

    fun calendarToDateKey(cal: Calendar): Int {
        val y = cal.get(Calendar.YEAR)
        val m = cal.get(Calendar.MONTH) + 1
        val d = cal.get(Calendar.DAY_OF_MONTH)
        return y * 10000 + m * 100 + d
    }

    fun dateKeyToCalendar(dateKey: Int): Calendar {
        val y = dateKey / 10000
        val m = ((dateKey / 100) % 100) - 1
        val d = dateKey % 100
        return Calendar.getInstance().apply {
            set(Calendar.YEAR, y)
            set(Calendar.MONTH, m)
            set(Calendar.DAY_OF_MONTH, d)
            set(Calendar.HOUR_OF_DAY, 12)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
    }

    /**
     * 1 = Monday .. 7 = Sunday
     */
    fun dayOfWeekForDateKey(dateKey: Int): Int {
        val cal = dateKeyToCalendar(dateKey)
        return when (cal.get(Calendar.DAY_OF_WEEK)) {
            Calendar.MONDAY -> 1
            Calendar.TUESDAY -> 2
            Calendar.WEDNESDAY -> 3
            Calendar.THURSDAY -> 4
            Calendar.FRIDAY -> 5
            Calendar.SATURDAY -> 6
            Calendar.SUNDAY -> 7
            else -> 1
        }
    }

    fun todayDayOfWeek(): Int = dayOfWeekForDateKey(todayDateKey())

    fun currentMinutesOfDay(): Int {
        val cal = Calendar.getInstance()
        return cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
    }

    fun currentHourOfDay(): Int = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)

    fun formatDateKey(dateKey: Int): String = displayDateFormat.format(dateKeyToCalendar(dateKey).time)

    fun formatShortDateKey(dateKey: Int): String = shortDateFormat.format(dateKeyToCalendar(dateKey).time)

    fun formatFullDateKey(dateKey: Int): String = fullDateFormat.format(dateKeyToCalendar(dateKey).time)

    fun dayName(dayOfWeek: Int, short: Boolean = false): String = when (dayOfWeek) {
        1 -> if (short) "Mon" else "Monday"
        2 -> if (short) "Tue" else "Tuesday"
        3 -> if (short) "Wed" else "Wednesday"
        4 -> if (short) "Thu" else "Thursday"
        5 -> if (short) "Fri" else "Friday"
        6 -> if (short) "Sat" else "Saturday"
        7 -> if (short) "Sun" else "Sunday"
        else -> if (short) "Mon" else "Monday"
    }

    fun formatMinutes(minutesFromMidnight: Int): String {
        val clamped = minutesFromMidnight.coerceIn(0, 23 * 60 + 59)
        val h24 = clamped / 60
        val m = clamped % 60
        val amPm = if (h24 < 12) "AM" else "PM"
        val h12 = when {
            h24 == 0 -> 12
            h24 > 12 -> h24 - 12
            else -> h24
        }
        return String.format(Locale.getDefault(), "%d:%02d %s", h12, m, amPm)
    }

    fun formatTimeRange(startMinutes: Int, endMinutes: Int): String =
        "${formatMinutes(startMinutes)} – ${formatMinutes(endMinutes)}"
}
