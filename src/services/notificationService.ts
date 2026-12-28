import { buildDailyScheduleAndCheckIn } from '@/domain/attendanceEngine';
import { findUpcomingFavouriteMatches } from '@/domain/messMatcher';
import { isNativePlatform } from '@/services/platform';
import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceRecord,
  FoodPreference,
  MealCategory,
  MessMeal,
  TimetableEntry,
  TimetableVersion,
  UserPreferences,
} from '@/types/semly';
import { dateKeyToDate, formatMinutes, todayDateKey, todayDayOfWeek } from '@/utils/date';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const DEFAULT_MEAL_START: Record<MealCategory, number> = {
  BREAKFAST: 7 * 60 + 30,
  LUNCH: 12 * 60 + 30,
  SNACKS: 16 * 60 + 45,
  DINNER: 19 * 60 + 30,
};

const ID_MORNING_DIGEST = 1000;
const ID_DAILY_CHECKIN = 1001;
const ID_INCOMPLETE_CHECKIN = 1002;
const ID_MEAL: Record<MealCategory, number> = {
  BREAKFAST: 2001,
  LUNCH: 2002,
  SNACKS: 2003,
  DINNER: 2004,
};
const ID_CLASS_BASE = 4000;
const ID_FAV_BASE = 3000;

export function buildMorningDigestContent(params: {
  dateKey?: number;
  subjects: AcademicSubject[];
  timetableVersions: TimetableVersion[];
  timetableEntries: TimetableEntry[];
  attendanceRecords: AttendanceRecord[];
  messMeals: MessMeal[];
  calendarEvents: AcademicCalendarEvent[];
}): { title: string; body: string } {
  const dateKey = params.dateKey ?? todayDateKey();
  const dow = todayDayOfWeek();

  const sched = buildDailyScheduleAndCheckIn({
    dateKey,
    versions: params.timetableVersions,
    entries: params.timetableEntries,
    subjects: params.subjects,
    records: params.attendanceRecords,
    events: params.calendarEvents,
  });

  const sections: string[] = [];

  if (sched.blockingException) {
    sections.push(`Academic: ${sched.blockingException.title} (no regular classes).`);
  } else {
    const activeClasses = sched.items.filter((i) => !i.isCancelledByException);
    if (activeClasses.length > 0) {
      const classLines = activeClasses.map(
        (c) =>
          `${formatMinutes(c.startTimeMinutes)} — ${c.subject.name}${c.room ? ` (${c.room})` : ''}`
      );
      sections.push(`Classes: ${classLines.join(' · ')}`);
    } else {
      sections.push('Classes: No classes scheduled today.');
    }
  }

  const todayMeals = params.messMeals
    .filter((m) => m.dayOfWeek === dow)
    .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);
  if (todayMeals.length > 0) {
    const mealLines = todayMeals
      .filter((m) => m.items.length > 0)
      .map(
        (m) =>
          `${m.category.charAt(0) + m.category.slice(1).toLowerCase()}: ${m.items
            .slice(0, 3)
            .map((i) => i.name)
            .join(', ')}`
      );
    if (mealLines.length > 0) {
      sections.push(`Mess: ${mealLines.join(' · ')}`);
    }
  }

  return {
    title: "Good morning! Here's your day with SEMLY",
    body: sections.join('\n') || 'Open SEMLY to view your schedule and menu.',
  };
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') return 'granted';
  if (perm === 'denied') return 'denied';
  return 'prompt';
}

export async function sendTestNotification(digestPreview?: {
  title: string;
  body: string;
}): Promise<{ sent: boolean; message: string }> {
  const status = await getNotificationPermissionStatus();
  if (status !== 'granted') {
    return {
      sent: false,
      message: 'Notification permission is not granted yet.',
    };
  }

  const title = digestPreview?.title ?? 'SEMLY Reminders Active';
  const body =
    digestPreview?.body ??
    'Local academic & mess notifications are configured on this device.';

  if (isNativePlatform()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title,
          body,
          schedule: { at: new Date(Date.now() + 1000) },
        },
      ],
    });
    return { sent: true, message: 'Test notification scheduled on device.' };
  }

  new Notification(title, {
    body,
    silent: true,
    icon: '/icons/icon-192.png',
  });
  return { sent: true, message: 'Browser test notification displayed.' };
}

/**
 * Synchronizes scheduled local notifications on native Capacitor platforms.
 * Supports either MORNING_DIGEST (one quiet summary) or INDIVIDUAL_REMINDERS
 * (per-class and per-meal lead-time reminders).
 */
export async function syncLocalNotifications(params: {
  preferences: UserPreferences;
  subjects?: AcademicSubject[];
  timetableVersions?: TimetableVersion[];
  timetableEntries?: TimetableEntry[];
  attendanceRecords?: AttendanceRecord[];
  messMeals: MessMeal[];
  foodPreferences: FoodPreference[];
  calendarEvents: AcademicCalendarEvent[];
}): Promise<{ scheduledCount: number; platformNote: string }> {
  if (!isNativePlatform()) {
    return {
      scheduledCount: 0,
      platformNote:
        'Preferences saved locally. Quiet background alarms run on the native Android/iOS app via Capacitor Local Notifications; web browsers only support foreground notifications without a push server.',
    };
  }

  const perm = await getNotificationPermissionStatus();
  if (perm !== 'granted') {
    return {
      scheduledCount: 0,
      platformNote: 'Grant notification permission to activate local device reminders.',
    };
  }

  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map((n) => ({ id: n.id })),
    });
  }

  const { preferences, messMeals, foodPreferences } = params;
  const mode = preferences.notificationMode ?? 'MORNING_DIGEST';
  const silent = preferences.notificationsSilent ?? true;

  const toSchedule: Array<{
    id: number;
    title: string;
    body: string;
    sound?: string;
    schedule: { on?: { hour: number; minute: number }; at?: Date; repeats?: boolean; allowWhileIdle?: boolean };
  }> = [];

  if (mode === 'MORNING_DIGEST') {
    const digest = buildMorningDigestContent({
      subjects: params.subjects ?? [],
      timetableVersions: params.timetableVersions ?? [],
      timetableEntries: params.timetableEntries ?? [],
      attendanceRecords: params.attendanceRecords ?? [],
      messMeals,
      calendarEvents: params.calendarEvents,
    });
    toSchedule.push({
      id: ID_MORNING_DIGEST,
      title: digest.title,
      body: digest.body,
      ...(silent ? { sound: '' } : {}),
      schedule: {
        on: {
          hour: preferences.morningDigestHour ?? 7,
          minute: preferences.morningDigestMinute ?? 30,
        },
        repeats: true,
        allowWhileIdle: true,
      },
    });
  } else {
    // INDIVIDUAL_REMINDERS mode
    const classLead = Math.max(0, preferences.classLeadMinutes ?? 10);
    if (preferences.upcomingClassReminderEnabled && params.subjects && params.timetableVersions && params.timetableEntries) {
      const todayKey = todayDateKey();
      const sched = buildDailyScheduleAndCheckIn({
        dateKey: todayKey,
        versions: params.timetableVersions,
        entries: params.timetableEntries,
        subjects: params.subjects,
        records: params.attendanceRecords ?? [],
        events: params.calendarEvents,
      });
      const nowMs = Date.now();
      sched.items
        .filter((item) => !item.isCancelledByException)
        .forEach((item, idx) => {
          const triggerMins = Math.max(0, item.startTimeMinutes - classLead);
          const fireDate = dateKeyToDate(todayKey);
          fireDate.setHours(Math.floor(triggerMins / 60), triggerMins % 60, 0, 0);
          if (fireDate.getTime() > nowMs) {
            toSchedule.push({
              id: ID_CLASS_BASE + idx,
              title: `${item.subject.name} in ${classLead} min`,
              body: `${formatMinutes(item.startTimeMinutes)}${item.room ? ` · ${item.room}` : ''}`,
              ...(silent ? { sound: '' } : {}),
              schedule: { at: fireDate, allowWhileIdle: true },
            });
          }
        });
    }

    const todayDow = todayDayOfWeek();
    const lead = Math.max(0, preferences.mealLeadMinutes);
    const mealToggles: Array<[MealCategory, boolean]> = [
      ['BREAKFAST', preferences.breakfastReminderEnabled],
      ['LUNCH', preferences.lunchReminderEnabled],
      ['SNACKS', preferences.snacksReminderEnabled],
      ['DINNER', preferences.dinnerReminderEnabled],
    ];

    for (const [category, enabled] of mealToggles) {
      if (!enabled) continue;
      const mealSlot =
        messMeals.find((m) => m.dayOfWeek === todayDow && m.category === category) ??
        messMeals.find((m) => m.category === category);
      const startMins = mealSlot?.startTimeMinutes ?? DEFAULT_MEAL_START[category];
      const triggerMins = Math.max(0, startMins - lead);

      toSchedule.push({
        id: ID_MEAL[category],
        title: `${category.charAt(0) + category.slice(1).toLowerCase()} in ${lead} min`,
        body: `Starts at ${formatMinutes(startMins)}. Open SEMLY to check today's menu.`,
        ...(silent ? { sound: '' } : {}),
        schedule: {
          on: { hour: Math.floor(triggerMins / 60), minute: triggerMins % 60 },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    }
  }

  // Daily check-in reminders (shared across modes if enabled)
  if (preferences.dailyCheckInEnabled) {
    toSchedule.push({
      id: ID_DAILY_CHECKIN,
      title: 'Daily Attendance Check-in',
      body: "Take 20 seconds to confirm today's classes in SEMLY.",
      ...(silent ? { sound: '' } : {}),
      schedule: {
        on: { hour: preferences.dailyCheckInHour, minute: preferences.dailyCheckInMinute },
        repeats: true,
        allowWhileIdle: true,
      },
    });
  }

  if (preferences.incompleteCheckInReminderEnabled) {
    const followHour = (preferences.dailyCheckInHour + 2) % 24;
    toSchedule.push({
      id: ID_INCOMPLETE_CHECKIN,
      title: 'Incomplete Attendance Check-in',
      body: 'Review any pending or uncertain classes from earlier today.',
      ...(silent ? { sound: '' } : {}),
      schedule: {
        on: { hour: followHour, minute: preferences.dailyCheckInMinute },
        repeats: true,
        allowWhileIdle: true,
      },
    });
  }

  if (preferences.favouriteDishAlertEnabled) {
    const matches = findUpcomingFavouriteMatches(messMeals, foodPreferences, 2);
    const nowMs = Date.now();
    const lead = Math.max(0, preferences.mealLeadMinutes);
    matches.slice(0, 6).forEach((m, idx) => {
      if (!m.preference.notifyOnAppearance) return;
      const triggerMins = Math.max(0, m.startTimeMinutes - lead);
      const fireDate = dateKeyToDate(m.dateKey);
      fireDate.setHours(Math.floor(triggerMins / 60), triggerMins % 60, 0, 0);
      if (fireDate.getTime() > nowMs) {
        toSchedule.push({
          id: ID_FAV_BASE + idx,
          title: `Favourite Dish: ${m.dishName}`,
          body: `${m.dishName} is on the ${m.category.toLowerCase()} menu at ${formatMinutes(m.startTimeMinutes)}.`,
          ...(silent ? { sound: '' } : {}),
          schedule: { at: fireDate, allowWhileIdle: true },
        });
      }
    });
  }

  if (toSchedule.length > 0) {
    await LocalNotifications.schedule({ notifications: toSchedule });
  }

  return {
    scheduledCount: toSchedule.length,
    platformNote: `Scheduled ${toSchedule.length} quiet offline reminder(s) on device (${mode === 'MORNING_DIGEST' ? 'Morning Daily Digest' : 'Individual Reminders'}).`,
  };
}
