import { findUpcomingFavouriteMatches } from '@/domain/messMatcher';
import { isNativePlatform } from '@/services/platform';
import type {
  AcademicCalendarEvent,
  FoodPreference,
  MealCategory,
  MessMeal,
  UserPreferences,
} from '@/types/semly';
import { dateKeyToDate, formatMinutes, todayDayOfWeek } from '@/utils/date';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const DEFAULT_MEAL_START: Record<MealCategory, number> = {
  BREAKFAST: 7 * 60 + 30,
  LUNCH: 12 * 60 + 30,
  SNACKS: 16 * 60 + 45,
  DINNER: 19 * 60 + 30,
};

const ID_DAILY_CHECKIN = 1001;
const ID_INCOMPLETE_CHECKIN = 1002;
const ID_MEAL: Record<MealCategory, number> = {
  BREAKFAST: 2001,
  LUNCH: 2002,
  SNACKS: 2003,
  DINNER: 2004,
};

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

export async function sendTestNotification(): Promise<{ sent: boolean; message: string }> {
  const status = await getNotificationPermissionStatus();
  if (status !== 'granted') {
    return {
      sent: false,
      message: 'Notification permission is not granted yet.',
    };
  }

  if (isNativePlatform()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title: 'SEMLY Reminders Active',
          body: 'Local academic & mess notifications are configured on this device.',
          schedule: { at: new Date(Date.now() + 1000) },
        },
      ],
    });
    return { sent: true, message: 'Test notification scheduled on device.' };
  }

  new Notification('SEMLY Reminders Active', {
    body: 'Browser notifications are enabled. Note: background scheduled alarms require the Android/iOS app.',
    icon: '/icons/icon-192.png',
  });
  return { sent: true, message: 'Browser test notification displayed.' };
}

/**
 * Synchronizes scheduled local notifications on native Capacitor platforms.
 * Cancels obsolete pending notifications before scheduling deterministic IDs
 * so duplicate reminders are never created.
 */
export async function syncLocalNotifications(params: {
  preferences: UserPreferences;
  messMeals: MessMeal[];
  foodPreferences: FoodPreference[];
  calendarEvents: AcademicCalendarEvent[];
}): Promise<{ scheduledCount: number; platformNote: string }> {
  if (!isNativePlatform()) {
    return {
      scheduledCount: 0,
      platformNote:
        'Preferences saved locally. Background scheduled alarms run on the native Android/iOS app via Capacitor Local Notifications; web browsers only support foreground notifications without a push server.',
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
  const toSchedule: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { on?: { hour: number; minute: number }; at?: Date; repeats?: boolean; allowWhileIdle?: boolean };
  }> = [];

  if (preferences.dailyCheckInEnabled) {
    toSchedule.push({
      id: ID_DAILY_CHECKIN,
      title: 'Daily Attendance Check-in',
      body: "Take 20 seconds to confirm today's classes in SEMLY.",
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
      schedule: {
        on: { hour: followHour, minute: preferences.dailyCheckInMinute },
        repeats: true,
        allowWhileIdle: true,
      },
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
      schedule: {
        on: { hour: Math.floor(triggerMins / 60), minute: triggerMins % 60 },
        repeats: true,
        allowWhileIdle: true,
      },
    });
  }

  // Favourite dish alerts for the next 48 hours
  if (preferences.favouriteDishAlertEnabled) {
    const matches = findUpcomingFavouriteMatches(messMeals, foodPreferences, 2);
    const nowMs = Date.now();
    matches.slice(0, 6).forEach((m, idx) => {
      if (!m.preference.notifyOnAppearance) return;
      const triggerMins = Math.max(0, m.startTimeMinutes - lead);
      const fireDate = dateKeyToDate(m.dateKey);
      fireDate.setHours(Math.floor(triggerMins / 60), triggerMins % 60, 0, 0);
      if (fireDate.getTime() > nowMs) {
        toSchedule.push({
          id: 3000 + idx,
          title: `Favourite Dish: ${m.dishName}`,
          body: `${m.dishName} is on the ${m.category.toLowerCase()} menu at ${formatMinutes(m.startTimeMinutes)}.`,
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
    platformNote: `Scheduled ${toSchedule.length} local offline reminder(s) on device.`,
  };
}
