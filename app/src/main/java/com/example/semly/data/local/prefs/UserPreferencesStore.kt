package com.example.semly.data.local.prefs

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.semly.domain.model.AcademicProfile
import com.example.semly.domain.model.NotificationPreference
import com.example.semly.domain.model.ThemeMode
import com.example.semly.domain.model.UserProfile
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.semlyDataStore by preferencesDataStore(name = "semly_preferences")

class UserPreferencesStore(private val context: Context) {

    private object Keys {
        val USER_NAME = stringPreferencesKey("user_name")
        val USER_EMAIL = stringPreferencesKey("user_email")
        val ONBOARDING_COMPLETED = booleanPreferencesKey("onboarding_completed")
        val DEMO_SEEDED = booleanPreferencesKey("demo_seeded")

        val INSTITUTION = stringPreferencesKey("institution")
        val DEPARTMENT = stringPreferencesKey("department")
        val ACADEMIC_YEAR = stringPreferencesKey("academic_year")
        val CURRENT_SEMESTER = stringPreferencesKey("current_semester")
        val SECTION = stringPreferencesKey("section")
        val DEFAULT_THRESHOLD = intPreferencesKey("default_threshold")

        val THEME_MODE = stringPreferencesKey("theme_mode")

        val DAILY_CHECKIN_ENABLED = booleanPreferencesKey("daily_checkin_enabled")
        val DAILY_CHECKIN_HOUR = intPreferencesKey("daily_checkin_hour")
        val DAILY_CHECKIN_MINUTE = intPreferencesKey("daily_checkin_minute")
        val INCOMPLETE_REMINDER = booleanPreferencesKey("incomplete_reminder")
        val UPCOMING_CLASS_REMINDER = booleanPreferencesKey("upcoming_class_reminder")

        val BREAKFAST_REMINDER = booleanPreferencesKey("breakfast_reminder")
        val LUNCH_REMINDER = booleanPreferencesKey("lunch_reminder")
        val SNACKS_REMINDER = booleanPreferencesKey("snacks_reminder")
        val DINNER_REMINDER = booleanPreferencesKey("dinner_reminder")
        val FAVOURITE_DISH_ALERT = booleanPreferencesKey("favourite_dish_alert")
        val MEAL_LEAD_MINUTES = intPreferencesKey("meal_lead_minutes")
    }

    val userProfile: Flow<UserProfile> = context.semlyDataStore.data.map { prefs ->
        UserProfile(
            id = "local_student",
            name = prefs[Keys.USER_NAME] ?: "Aarav Nair",
            email = prefs[Keys.USER_EMAIL] ?: "aarav.nair@campus.edu",
            onboardingCompleted = prefs[Keys.ONBOARDING_COMPLETED] ?: false
        )
    }

    val academicProfile: Flow<AcademicProfile> = context.semlyDataStore.data.map { prefs ->
        AcademicProfile(
            institution = prefs[Keys.INSTITUTION] ?: "National Institute of Technology",
            department = prefs[Keys.DEPARTMENT] ?: "Electronics & Communication",
            academicYear = prefs[Keys.ACADEMIC_YEAR] ?: "3rd Year",
            currentSemester = prefs[Keys.CURRENT_SEMESTER] ?: "Semester 5",
            section = prefs[Keys.SECTION] ?: "ECE-B · Lab G2",
            defaultThresholdPercent = prefs[Keys.DEFAULT_THRESHOLD] ?: 75
        )
    }

    val notificationPreference: Flow<NotificationPreference> = context.semlyDataStore.data.map { prefs ->
        NotificationPreference(
            dailyCheckInEnabled = prefs[Keys.DAILY_CHECKIN_ENABLED] ?: true,
            dailyCheckInHour = prefs[Keys.DAILY_CHECKIN_HOUR] ?: 19,
            dailyCheckInMinute = prefs[Keys.DAILY_CHECKIN_MINUTE] ?: 30,
            incompleteCheckInReminderEnabled = prefs[Keys.INCOMPLETE_REMINDER] ?: true,
            upcomingClassReminderEnabled = prefs[Keys.UPCOMING_CLASS_REMINDER] ?: false,
            breakfastReminderEnabled = prefs[Keys.BREAKFAST_REMINDER] ?: true,
            lunchReminderEnabled = prefs[Keys.LUNCH_REMINDER] ?: true,
            snacksReminderEnabled = prefs[Keys.SNACKS_REMINDER] ?: false,
            dinnerReminderEnabled = prefs[Keys.DINNER_REMINDER] ?: true,
            favouriteDishAlertEnabled = prefs[Keys.FAVOURITE_DISH_ALERT] ?: true,
            mealLeadMinutes = prefs[Keys.MEAL_LEAD_MINUTES] ?: 30
        )
    }

    val themeMode: Flow<ThemeMode> = context.semlyDataStore.data.map { prefs ->
        val raw = prefs[Keys.THEME_MODE] ?: ThemeMode.SYSTEM.name
        ThemeMode.entries.firstOrNull { it.name == raw } ?: ThemeMode.SYSTEM
    }

    val isDemoSeeded: Flow<Boolean> = context.semlyDataStore.data.map { prefs ->
        prefs[Keys.DEMO_SEEDED] ?: false
    }

    suspend fun markDemoSeeded(seeded: Boolean) {
        context.semlyDataStore.edit { it[Keys.DEMO_SEEDED] = seeded }
    }

    suspend fun updateUserProfile(profile: UserProfile) {
        context.semlyDataStore.edit { prefs ->
            prefs[Keys.USER_NAME] = profile.name
            prefs[Keys.USER_EMAIL] = profile.email
            prefs[Keys.ONBOARDING_COMPLETED] = profile.onboardingCompleted
        }
    }

    suspend fun updateAcademicProfile(profile: AcademicProfile) {
        context.semlyDataStore.edit { prefs ->
            prefs[Keys.INSTITUTION] = profile.institution
            prefs[Keys.DEPARTMENT] = profile.department
            prefs[Keys.ACADEMIC_YEAR] = profile.academicYear
            prefs[Keys.CURRENT_SEMESTER] = profile.currentSemester
            prefs[Keys.SECTION] = profile.section
            prefs[Keys.DEFAULT_THRESHOLD] = profile.defaultThresholdPercent.coerceIn(50, 95)
        }
    }

    suspend fun updateNotificationPreference(pref: NotificationPreference) {
        context.semlyDataStore.edit { prefs ->
            prefs[Keys.DAILY_CHECKIN_ENABLED] = pref.dailyCheckInEnabled
            prefs[Keys.DAILY_CHECKIN_HOUR] = pref.dailyCheckInHour
            prefs[Keys.DAILY_CHECKIN_MINUTE] = pref.dailyCheckInMinute
            prefs[Keys.INCOMPLETE_REMINDER] = pref.incompleteCheckInReminderEnabled
            prefs[Keys.UPCOMING_CLASS_REMINDER] = pref.upcomingClassReminderEnabled
            prefs[Keys.BREAKFAST_REMINDER] = pref.breakfastReminderEnabled
            prefs[Keys.LUNCH_REMINDER] = pref.lunchReminderEnabled
            prefs[Keys.SNACKS_REMINDER] = pref.snacksReminderEnabled
            prefs[Keys.DINNER_REMINDER] = pref.dinnerReminderEnabled
            prefs[Keys.FAVOURITE_DISH_ALERT] = pref.favouriteDishAlertEnabled
            prefs[Keys.MEAL_LEAD_MINUTES] = pref.mealLeadMinutes
        }
    }

    suspend fun updateThemeMode(mode: ThemeMode) {
        context.semlyDataStore.edit { it[Keys.THEME_MODE] = mode.name }
    }
}
