package com.example.semly.services.notifications

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.semly.domain.model.MealCategory
import com.example.semly.domain.model.NotificationPreference
import java.util.Calendar

interface NotificationScheduler {
    fun ensureChannels()
    fun areSystemNotificationsEnabled(): Boolean
    fun scheduleFromPreferences(pref: NotificationPreference): String
    fun sendImmediatePreviewNotification(title: String, body: String, isMess: Boolean)
}

class AndroidNotificationScheduler(private val context: Context) : NotificationScheduler {

    override fun ensureChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val academicChannel = NotificationChannel(
                CHANNEL_ACADEMIC,
                "Attendance Check-ins & Classes",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Daily attendance check-in reminders and upcoming lecture alerts"
            }
            val messChannel = NotificationChannel(
                CHANNEL_MESS,
                "Mess Meals & Favourite Dishes",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Upcoming hostel meal timings and favourite dish notifications"
            }
            manager.createNotificationChannel(academicChannel)
            manager.createNotificationChannel(messChannel)
        }
    }

    override fun areSystemNotificationsEnabled(): Boolean {
        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        return granted && NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    override fun scheduleFromPreferences(pref: NotificationPreference): String {
        ensureChannels()
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

        // Schedule or cancel Daily Attendance Check-in
        val checkInIntent = buildAlarmPendingIntent(
            requestCode = REQ_DAILY_CHECKIN,
            title = "Daily Attendance Check-in",
            body = "Take 20 seconds to confirm today's scheduled classes in SEMLY.",
            isMess = false
        )
        if (pref.dailyCheckInEnabled) {
            scheduleDailyInexact(alarmManager, pref.dailyCheckInHour, pref.dailyCheckInMinute, checkInIntent)
        } else {
            alarmManager.cancel(checkInIntent)
        }

        // Schedule Meal Reminders independently
        scheduleMealAlarm(alarmManager, REQ_BREAKFAST, MealCategory.BREAKFAST, pref.breakfastReminderEnabled, pref.mealLeadMinutes)
        scheduleMealAlarm(alarmManager, REQ_LUNCH, MealCategory.LUNCH, pref.lunchReminderEnabled, pref.mealLeadMinutes)
        scheduleMealAlarm(alarmManager, REQ_SNACKS, MealCategory.SNACKS, pref.snacksReminderEnabled, pref.mealLeadMinutes)
        scheduleMealAlarm(alarmManager, REQ_DINNER, MealCategory.DINNER, pref.dinnerReminderEnabled, pref.mealLeadMinutes)

        return if (areSystemNotificationsEnabled()) {
            "Local offline schedules updated on device."
        } else {
            "Preferences saved locally. Grant notification permission to receive alerts."
        }
    }

    override fun sendImmediatePreviewNotification(title: String, body: String, isMess: Boolean) {
        ensureChannels()
        if (!areSystemNotificationsEnabled()) return
        val tapIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val contentPending = PendingIntent.getActivity(
            context,
            0,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification = NotificationCompat.Builder(
            context,
            if (isMess) CHANNEL_MESS else CHANNEL_ACADEMIC
        )
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(contentPending)
            .setAutoCancel(true)
            .build()

        runCatching {
            NotificationManagerCompat.from(context)
                .notify((System.currentTimeMillis() % 10_000).toInt(), notification)
        }
    }

    private fun scheduleMealAlarm(
        alarmManager: AlarmManager,
        reqCode: Int,
        category: MealCategory,
        enabled: Boolean,
        leadMinutes: Int
    ) {
        val triggerTotalMinutes = (category.defaultStartMinutes - leadMinutes).coerceAtLeast(0)
        val pi = buildAlarmPendingIntent(
            requestCode = reqCode,
            title = "${category.label} in $leadMinutes min",
            body = "Tap to check today's ${category.label.lowercase()} menu and favourite dishes.",
            isMess = true
        )
        if (enabled) {
            scheduleDailyInexact(alarmManager, triggerTotalMinutes / 60, triggerTotalMinutes % 60, pi)
        } else {
            alarmManager.cancel(pi)
        }
    }

    private fun scheduleDailyInexact(
        alarmManager: AlarmManager,
        hour: Int,
        minute: Int,
        pendingIntent: PendingIntent
    ) {
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) {
                add(Calendar.DAY_OF_MONTH, 1)
            }
        }
        alarmManager.setInexactRepeating(
            AlarmManager.RTC_WAKEUP,
            cal.timeInMillis,
            AlarmManager.INTERVAL_DAY,
            pendingIntent
        )
    }

    private fun buildAlarmPendingIntent(
        requestCode: Int,
        title: String,
        body: String,
        isMess: Boolean
    ): PendingIntent {
        val intent = Intent(context, SemlyReminderReceiver::class.java).apply {
            putExtra(EXTRA_TITLE, title)
            putExtra(EXTRA_BODY, body)
            putExtra(EXTRA_IS_MESS, isMess)
            putExtra(EXTRA_NOTIF_ID, requestCode)
        }
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    companion object {
        const val CHANNEL_ACADEMIC = "semly_academic"
        const val CHANNEL_MESS = "semly_mess"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_IS_MESS = "extra_is_mess"
        const val EXTRA_NOTIF_ID = "extra_notif_id"

        private const val REQ_DAILY_CHECKIN = 1001
        private const val REQ_BREAKFAST = 2001
        private const val REQ_LUNCH = 2002
        private const val REQ_SNACKS = 2003
        private const val REQ_DINNER = 2004
    }
}

class SemlyReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val scheduler = AndroidNotificationScheduler(context)
        scheduler.ensureChannels()
        if (!scheduler.areSystemNotificationsEnabled()) return

        val title = intent.getStringExtra(AndroidNotificationScheduler.EXTRA_TITLE) ?: "SEMLY Reminder"
        val body = intent.getStringExtra(AndroidNotificationScheduler.EXTRA_BODY) ?: "Open SEMLY to review today's schedule."
        val isMess = intent.getBooleanExtra(AndroidNotificationScheduler.EXTRA_IS_MESS, false)
        val notifId = intent.getIntExtra(AndroidNotificationScheduler.EXTRA_NOTIF_ID, 999)

        val tapIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val contentPending = PendingIntent.getActivity(
            context,
            notifId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(
            context,
            if (isMess) AndroidNotificationScheduler.CHANNEL_MESS else AndroidNotificationScheduler.CHANNEL_ACADEMIC
        )
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(contentPending)
            .setAutoCancel(true)
            .build()

        runCatching {
            NotificationManagerCompat.from(context).notify(notifId, notification)
        }
    }
}
