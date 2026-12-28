import type {
  AcademicCalendarEvent,
  AcademicSubject,
  AttendanceRecord,
  FoodPreference,
  MessMeal,
  StudentProfile,
  TimetableEntry,
  TimetableVersion,
  UserPreferences,
} from '@/types/semly';
import { dateKeyOffsetDays, dayOfWeekForDateKey, todayDateKey } from '@/utils/date';
import type { SemlyStorageAdapter } from './storage';

const DEMO_SEED_META_KEY = 'semly_demo_seeded_v1';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  id: 'default',
  themeMode: 'system',
  notificationMode: 'MORNING_DIGEST',
  morningDigestHour: 7,
  morningDigestMinute: 30,
  classLeadMinutes: 10,
  notificationsSilent: true,
  dailyCheckInEnabled: true,
  dailyCheckInHour: 19,
  dailyCheckInMinute: 30,
  incompleteCheckInReminderEnabled: true,
  upcomingClassReminderEnabled: false,
  breakfastReminderEnabled: true,
  lunchReminderEnabled: true,
  snacksReminderEnabled: false,
  dinnerReminderEnabled: true,
  favouriteDishAlertEnabled: true,
  mealLeadMinutes: 30,
  updatedAt: Date.now(),
};

export async function ensureCleanInitialProfile(storage: SemlyStorageAdapter): Promise<void> {
  const existing = await storage.getStudentProfile();
  if (!existing) {
    const now = Date.now();
    await storage.saveStudentProfile({
      id: 'local_student',
      name: '',
      email: '',
      institution: '',
      department: '',
      academicYear: '',
      currentSemester: '',
      section: '',
      defaultThresholdPercent: 75,
      onboardingCompleted: false,
      isDemoData: false,
      updatedAt: now,
    });
  }
  const existingPrefs = await storage.getUserPreferences();
  if (!existingPrefs) {
    await storage.saveUserPreferences({ ...DEFAULT_USER_PREFERENCES, updatedAt: Date.now() });
  }
}

export async function seedDemoDataIfNeeded(storage: SemlyStorageAdapter): Promise<boolean> {
  const alreadySeeded = await storage.getMeta(DEMO_SEED_META_KEY);
  if (alreadySeeded === 'true') {
    return false;
  }
  await writeDemoDataset(storage, { preserveOnboarding: false });
  return true;
}

export async function resetToDemoData(
  storage: SemlyStorageAdapter,
  preserveOnboarding = true
): Promise<void> {
  const existingProfile = await storage.getStudentProfile();
  await storage.clearAllData();
  await writeDemoDataset(storage, {
    preserveOnboarding: preserveOnboarding && Boolean(existingProfile?.onboardingCompleted),
  });
}

async function writeDemoDataset(
  storage: SemlyStorageAdapter,
  options: { preserveOnboarding: boolean }
): Promise<void> {
  const now = Date.now();
  const todayKey = todayDateKey();
  const semesterStartKey = dateKeyOffsetDays(-28, todayKey);

  const profile: StudentProfile = {
    id: 'local_student',
    name: 'Aarav Nair',
    email: 'aarav.nair@campus.edu',
    institution: 'National Institute of Technology',
    department: 'Electronics & Communication',
    academicYear: '3rd Year',
    currentSemester: 'Semester 5',
    section: 'ECE-B · Lab G2',
    defaultThresholdPercent: 75,
    onboardingCompleted: options.preserveOnboarding,
    isDemoData: true,
    updatedAt: now,
  };
  await storage.saveStudentProfile(profile);
  await storage.saveUserPreferences({ ...DEFAULT_USER_PREFERENCES, updatedAt: now });

  const subjects: AcademicSubject[] = [
    {
      id: 'sub_dsp',
      code: 'EC301',
      name: 'Digital Signal Processing',
      instructor: 'Dr. Kavita Menon',
      defaultRoom: 'LH-204',
      targetAttendancePercent: 75,
      colorIndex: 0,
      updatedAt: now,
    },
    {
      id: 'sub_vlsi',
      code: 'EC303',
      name: 'CMOS VLSI Design',
      instructor: 'Prof. R. Subramanian',
      defaultRoom: 'LH-108',
      targetAttendancePercent: 75,
      colorIndex: 1,
      updatedAt: now,
    },
    {
      id: 'sub_comm',
      code: 'EC305',
      name: 'Digital Communication',
      instructor: 'Dr. Siddharth Rao',
      defaultRoom: 'LH-204',
      targetAttendancePercent: 75,
      colorIndex: 2,
      updatedAt: now,
    },
    {
      id: 'sub_emb',
      code: 'EC307L',
      name: 'Embedded Systems Lab',
      instructor: 'Prof. Neha Kulkarni',
      defaultRoom: 'ECE Lab-2',
      targetAttendancePercent: 75,
      colorIndex: 3,
      updatedAt: now,
    },
    {
      id: 'sub_ml',
      code: 'OE312',
      name: 'Applied Machine Learning',
      instructor: 'Dr. Vikram Joshi',
      defaultRoom: 'CS-301',
      targetAttendancePercent: 75,
      colorIndex: 4,
      updatedAt: now,
    },
  ];
  await Promise.all(subjects.map((s) => storage.upsertSubject(s)));

  const version: TimetableVersion = {
    id: 'tt_v1',
    versionNumber: 1,
    label: 'Sem 5 Regular Timetable',
    effectiveFromDateKey: semesterStartKey,
    isActive: true,
    sourceDocumentId: null,
    createdAt: now - 86_400_000 * 28,
    updatedAt: now,
  };
  await storage.upsertTimetableVersion(version);

  const sessions: TimetableEntry[] = [
    // Monday (1)
    slot('ses_mon_1', 'sub_dsp', 1, 9 * 60, 10 * 60, 'LECTURE', 'LH-204', 'ECE-B'),
    slot('ses_mon_2', 'sub_vlsi', 1, 10 * 60 + 15, 11 * 60 + 15, 'LECTURE', 'LH-108', 'ECE-B'),
    slot('ses_mon_3', 'sub_ml', 1, 11 * 60 + 30, 12 * 60 + 30, 'ELECTIVE', 'CS-301', 'Open Elective', '', true),
    slot('ses_mon_4', 'sub_emb', 1, 14 * 60, 16 * 60, 'LAB', 'ECE Lab-2', 'ECE-B', 'G2'),
    // Tuesday (2)
    slot('ses_tue_1', 'sub_comm', 2, 9 * 60, 10 * 60, 'LECTURE', 'LH-204', 'ECE-B'),
    slot('ses_tue_2', 'sub_dsp', 2, 10 * 60 + 15, 11 * 60 + 15, 'TUTORIAL', 'LH-204', 'ECE-B'),
    slot('ses_tue_3', 'sub_vlsi', 2, 14 * 60, 15 * 60, 'LECTURE', 'LH-108', 'ECE-B'),
    // Wednesday (3)
    slot('ses_wed_1', 'sub_ml', 3, 9 * 60, 10 * 60, 'ELECTIVE', 'CS-301', 'Open Elective', '', true),
    slot('ses_wed_2', 'sub_comm', 3, 10 * 60 + 15, 11 * 60 + 15, 'LECTURE', 'LH-204', 'ECE-B'),
    slot('ses_wed_3', 'sub_dsp', 3, 11 * 60 + 30, 12 * 60 + 30, 'LECTURE', 'LH-204', 'ECE-B'),
    // Thursday (4)
    slot('ses_thu_1', 'sub_vlsi', 4, 9 * 60, 10 * 60, 'LECTURE', 'LH-108', 'ECE-B'),
    slot('ses_thu_2', 'sub_emb', 4, 10 * 60 + 15, 12 * 60 + 15, 'LAB', 'ECE Lab-2', 'ECE-B', 'G2'),
    slot('ses_thu_3', 'sub_comm', 4, 14 * 60, 15 * 60, 'TUTORIAL', 'LH-204', 'ECE-B'),
    // Friday (5)
    slot('ses_fri_1', 'sub_dsp', 5, 9 * 60, 10 * 60, 'LECTURE', 'LH-204', 'ECE-B'),
    slot('ses_fri_2', 'sub_ml', 5, 10 * 60 + 15, 11 * 60 + 15, 'ELECTIVE', 'CS-301', 'Open Elective', '', true),
    slot('ses_fri_3', 'sub_comm', 5, 11 * 60 + 30, 12 * 60 + 30, 'LECTURE', 'LH-204', 'ECE-B'),
    // Saturday (6)
    slot('ses_sat_1', 'sub_vlsi', 6, 10 * 60, 11 * 60, 'TUTORIAL', 'LH-108', 'ECE-B'),
  ];
  await Promise.all(sessions.map((s) => storage.upsertTimetableEntry(s)));

  // Seed realistic past attendance records across the last 21 days
  const records: AttendanceRecord[] = [];
  for (let offset = -21; offset <= -1; offset++) {
    const dKey = dateKeyOffsetDays(offset, todayKey);
    const dow = dayOfWeekForDateKey(dKey);
    const daySessions = sessions.filter((s) => s.dayOfWeek === dow);

    daySessions.forEach((ses, idx) => {
      let status: AttendanceRecord['status'] = 'ATTENDED';
      let physicallyAttended = true;
      let attendanceTaken = true;
      let credited = true;
      let notes = '';

      if (ses.subjectId === 'sub_vlsi' && Math.abs(offset) % 3 === 0) {
        status = 'MISSED';
        physicallyAttended = false;
        credited = false;
        notes = 'Overslept morning lecture';
      } else if (ses.subjectId === 'sub_comm' && Math.abs(offset) % 4 === 1) {
        status = 'MISSED';
        physicallyAttended = false;
        credited = false;
      } else if (ses.subjectId === 'sub_dsp' && offset === -5) {
        status = 'ATTENDANCE_NOT_TAKEN';
        physicallyAttended = true;
        attendanceTaken = false;
        credited = false;
        notes = 'Attended class, lecturer skipped roll call';
      } else if (ses.subjectId === 'sub_ml' && offset === -3) {
        status = 'CANCELLED';
        physicallyAttended = false;
        attendanceTaken = false;
        credited = false;
        notes = 'Faculty on conference travel';
      } else if (offset === -1 && idx === daySessions.length - 1) {
        status = 'UNCERTAIN';
        physicallyAttended = true;
        attendanceTaken = false;
        credited = false;
        notes = 'Need to confirm if proxy/roll sheet was updated';
      }

      records.push({
        id: `rec_${dKey}_${ses.id}`,
        sessionId: ses.id,
        subjectId: ses.subjectId,
        dateKey: dKey,
        status,
        physicallyAttended,
        attendanceTaken,
        credited,
        notes,
        historySummary: `Demo entry (${status})`,
        updatedAt: now + offset * 86_400_000,
      });
    });
  }
  await Promise.all(records.map((r) => storage.upsertAttendanceRecord(r)));

  // Academic calendar exceptions
  const events: AcademicCalendarEvent[] = [
    {
      id: 'ex_1',
      title: 'TechFest Cultural Holiday',
      type: 'COLLEGE_HOLIDAY',
      startDateKey: dateKeyOffsetDays(4, todayKey),
      endDateKey: dateKeyOffsetDays(5, todayKey),
      subjectId: null,
      note: 'All regular classes suspended across campus.',
      updatedAt: now,
    },
    {
      id: 'ex_2',
      title: 'Mid-Semester Examinations',
      type: 'MID_SEM_EXAM',
      startDateKey: dateKeyOffsetDays(14, todayKey),
      endDateKey: dateKeyOffsetDays(19, todayKey),
      subjectId: null,
      note: 'Regular timetable paused during exam week.',
      updatedAt: now,
    },
    {
      id: 'ex_3',
      title: 'EC305 Extra Problem-Solving Session',
      type: 'SPECIAL_CLASS',
      startDateKey: dateKeyOffsetDays(2, todayKey),
      endDateKey: dateKeyOffsetDays(2, todayKey),
      subjectId: 'sub_comm',
      note: 'Optional revision session at 4:30 PM in LH-204.',
      updatedAt: now,
    },
  ];
  await Promise.all(events.map((e) => storage.upsertCalendarEvent(e)));

  // Full 7-day mess menu
  const weeklyMeals: MessMeal[] = [
    ...dayMeals(1, ['Masala Dosa', 'Sambar & Chutney', 'Boiled Egg', 'Filter Coffee'], ['Jeera Rice', 'Dal Tadka', 'Paneer Butter Masala', 'Roti', 'Curd'], ['Samosa', 'Mint Chutney', 'Masala Chai'], ['Phulka', 'Rajma Masala', 'Aloo Gobhi', 'Gulab Jamun']),
    ...dayMeals(2, ['Poha & Sev', 'Sprouts', 'Bread Omelette', 'Tea'], ['Steamed Rice', 'Sambar', 'Bhindi Fry', 'Chapati', 'Buttermilk'], ['Veg Puff', 'Cold Coffee'], ['Chapati', 'Chicken Curry', 'Mix Veg', 'Dal Fry', 'Rice']),
    ...dayMeals(3, ['Aloo Paratha', 'Curd', 'Pickle', 'Milk'], ['Veg Pulao', 'Chole Masala', 'Boondi Raita', 'Papad'], ['Bhel Puri', 'Lemon Tea'], ['Roti', 'Palak Paneer', 'Dal Makhani', 'Jeera Rice', 'Ice Cream']),
    ...dayMeals(4, ['Idli Vada', 'Coconut Chutney', 'Sambar', 'Coffee'], ['Rice', 'Kadi Pakoda', 'Aloo Jeera', 'Chapati'], ['Bread Pakoda', 'Ginger Chai'], ['Phulka', 'Egg Curry', 'Chana Dal', 'Cabbage Poriyal', 'Rice']),
    ...dayMeals(5, ['Upma', 'Banana', 'Cornflakes & Milk', 'Tea'], ['Hyderabadi Veg Biryani', 'Mirchi Ka Salan', 'Onion Raita'], ['Onion Bhajiya', 'Filter Coffee'], ['Chapati', 'Kadai Paneer', 'Toor Dal', 'Steamed Rice', 'Kheer']),
    ...dayMeals(6, ['Chole Bhature', 'Pickle', 'Sweet Lassi'], ['Rice', 'Dal Palak', 'Aloo Matar', 'Roti'], ['Pav Bhaji', 'Masala Chai'], ['Phulka', 'Butter Chicken', 'Paneer Tikka Masala', 'Jeera Rice']),
    ...dayMeals(7, ['Rava Dosa', 'Tomato Chutney', 'Boiled Egg', 'Coffee'], ['Special Veg Thali', 'Pulao', 'Paneer Do Pyaza', 'Raita', 'Papad'], ['Pasta', 'Iced Tea'], ['Chapati', 'Mix Dal', 'Aloo Methi', 'Rice', 'Fruit Custard']),
  ];
  await Promise.all(weeklyMeals.map((m) => storage.upsertMessMeal(m)));

  const favs: FoodPreference[] = [
    {
      id: 'fp_1',
      dishNameNormalized: 'masala dosa',
      displayName: 'Masala Dosa',
      isFavourite: true,
      notifyOnAppearance: true,
      updatedAt: now,
    },
    {
      id: 'fp_2',
      dishNameNormalized: 'paneer butter masala',
      displayName: 'Paneer Butter Masala',
      isFavourite: true,
      notifyOnAppearance: true,
      updatedAt: now,
    },
    {
      id: 'fp_3',
      dishNameNormalized: 'hyderabadi veg biryani',
      displayName: 'Hyderabadi Veg Biryani',
      isFavourite: true,
      notifyOnAppearance: true,
      updatedAt: now,
    },
  ];
  await Promise.all(favs.map((f) => storage.upsertFoodPreference(f)));

  await storage.setMeta(DEMO_SEED_META_KEY, 'true');
}

function slot(
  id: string,
  subjectId: string,
  dayOfWeek: number,
  startTimeMinutes: number,
  endTimeMinutes: number,
  sessionType: TimetableEntry['sessionType'],
  room: string,
  sectionTag = '',
  labGroupTag = '',
  isElective = false
): TimetableEntry {
  return {
    id,
    timetableVersionId: 'tt_v1',
    subjectId,
    dayOfWeek,
    startTimeMinutes,
    endTimeMinutes,
    sessionType,
    room,
    sectionTag,
    labGroupTag,
    isElective,
    isUncertain: false,
    recurrenceNote: 'Weekly',
    updatedAt: Date.now(),
  };
}

function dayMeals(
  dayOfWeek: number,
  breakfast: string[],
  lunch: string[],
  snacks: string[],
  dinner: string[]
): MessMeal[] {
  const now = Date.now();
  const toItems = (names: string[]) =>
    names.map((name) => {
      const lower = name.toLowerCase();
      const isNonVeg =
        lower.includes('egg') ||
        lower.includes('chicken') ||
        lower.includes('fish') ||
        lower.includes('mutton') ||
        lower.includes('omelette');
      const isSpecial =
        lower.includes('biryani') ||
        lower.includes('special') ||
        lower.includes('gulab') ||
        lower.includes('ice cream') ||
        lower.includes('butter');
      return { name, isSpecial, isVeg: !isNonVeg };
    });

  return [
    {
      id: `mess_${dayOfWeek}_breakfast`,
      dayOfWeek,
      category: 'BREAKFAST',
      startTimeMinutes: 7 * 60 + 30,
      endTimeMinutes: 9 * 60 + 30,
      items: toItems(breakfast),
      updatedAt: now,
    },
    {
      id: `mess_${dayOfWeek}_lunch`,
      dayOfWeek,
      category: 'LUNCH',
      startTimeMinutes: 12 * 60 + 30,
      endTimeMinutes: 14 * 60 + 30,
      items: toItems(lunch),
      updatedAt: now,
    },
    {
      id: `mess_${dayOfWeek}_snacks`,
      dayOfWeek,
      category: 'SNACKS',
      startTimeMinutes: 16 * 60 + 45,
      endTimeMinutes: 17 * 60 + 45,
      items: toItems(snacks),
      updatedAt: now,
    },
    {
      id: `mess_${dayOfWeek}_dinner`,
      dayOfWeek,
      category: 'DINNER',
      startTimeMinutes: 19 * 60 + 30,
      endTimeMinutes: 21 * 60 + 30,
      items: toItems(dinner),
      updatedAt: now,
    },
  ];
}
