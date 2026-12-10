-- SEMLY Phase 2: Initial PostgreSQL Schema & Row Level Security
-- Reproducible migration for Supabase PostgreSQL.
-- All user-owned tables enforce strict ownership via auth.uid() = user_id.

-- 1. Student Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  current_semester TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT '',
  default_threshold_percent INTEGER NOT NULL DEFAULT 75 CHECK (default_threshold_percent BETWEEN 1 AND 100),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Preferences
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('system', 'light', 'dark')),
  daily_checkin_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  daily_checkin_hour INTEGER NOT NULL DEFAULT 19,
  daily_checkin_minute INTEGER NOT NULL DEFAULT 30,
  incomplete_checkin_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  upcoming_class_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  breakfast_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  lunch_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  snacks_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  dinner_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  favourite_dish_alert_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  meal_lead_minutes INTEGER NOT NULL DEFAULT 30,
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Academic Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  instructor TEXT NOT NULL DEFAULT '',
  default_room TEXT NOT NULL DEFAULT '',
  target_attendance_percent INTEGER NOT NULL DEFAULT 75 CHECK (target_attendance_percent BETWEEN 1 AND 100),
  color_index INTEGER NOT NULL DEFAULT 0,
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_subjects_user ON public.subjects (user_id);

-- 4. Timetable Versions
CREATE TABLE IF NOT EXISTS public.timetable_versions (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  label TEXT NOT NULL,
  effective_from_date_key INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  source_document_id TEXT,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_tt_versions_user_active ON public.timetable_versions (user_id, is_active);

-- 5. Timetable Entries (composite FKs prevent cross-user ID manipulation)
CREATE TABLE IF NOT EXISTS public.timetable_entries (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  timetable_version_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time_minutes INTEGER NOT NULL CHECK (start_time_minutes BETWEEN 0 AND 1439),
  end_time_minutes INTEGER NOT NULL CHECK (end_time_minutes BETWEEN 1 AND 1440),
  session_type TEXT NOT NULL CHECK (session_type IN ('LECTURE', 'LAB', 'TUTORIAL', 'ELECTIVE')),
  room TEXT NOT NULL DEFAULT '',
  section_tag TEXT NOT NULL DEFAULT '',
  lab_group_tag TEXT NOT NULL DEFAULT '',
  is_elective BOOLEAN NOT NULL DEFAULT FALSE,
  is_uncertain BOOLEAN NOT NULL DEFAULT FALSE,
  recurrence_note TEXT NOT NULL DEFAULT 'Weekly',
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, timetable_version_id)
    REFERENCES public.timetable_versions(user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, subject_id)
    REFERENCES public.subjects(user_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tt_entries_version_day
  ON public.timetable_entries (user_id, timetable_version_id, day_of_week);

-- 6. Attendance Records (unique per user_id, date_key, session_id to prevent duplicates)
CREATE TABLE IF NOT EXISTS public.attendance_records (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  date_key INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (
    status IN (
      'ATTENDED',
      'MISSED',
      'ATTENDANCE_NOT_TAKEN',
      'UNCERTAIN',
      'PENDING',
      'CANCELLED',
      'RESCHEDULED'
    )
  ),
  physically_attended BOOLEAN NOT NULL DEFAULT FALSE,
  attendance_taken BOOLEAN NOT NULL DEFAULT FALSE,
  credited BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NOT NULL DEFAULT '',
  history_summary TEXT NOT NULL DEFAULT '',
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, date_key, session_id),
  FOREIGN KEY (user_id, subject_id)
    REFERENCES public.subjects(user_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attendance_user_subject_date
  ON public.attendance_records (user_id, subject_id, date_key DESC);

-- 7. Academic Calendar Events
CREATE TABLE IF NOT EXISTS public.academic_calendar_events (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (
    type IN (
      'COLLEGE_HOLIDAY',
      'NATIONAL_HOLIDAY',
      'DEPARTMENT_HOLIDAY',
      'MID_SEM_EXAM',
      'END_SEM_EXAM',
      'CLASS_CANCELLED',
      'RESCHEDULED_LECTURE',
      'SPECIAL_CLASS'
    )
  ),
  start_date_key INTEGER NOT NULL,
  end_date_key INTEGER NOT NULL,
  subject_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_calendar_events_user_dates
  ON public.academic_calendar_events (user_id, start_date_key, end_date_key);

-- 8. Mess Meals (with structured items JSONB)
CREATE TABLE IF NOT EXISTS public.mess_meals (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  category TEXT NOT NULL CHECK (category IN ('BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER')),
  start_time_minutes INTEGER NOT NULL,
  end_time_minutes INTEGER NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, day_of_week, category)
);

-- 9. Favourite Food Preferences
CREATE TABLE IF NOT EXISTS public.food_preferences (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  dish_name_normalized TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_favourite BOOLEAN NOT NULL DEFAULT TRUE,
  notify_on_appearance BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, dish_name_normalized)
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mess_meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_preferences ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'user_preferences',
    'subjects',
    'timetable_versions',
    'timetable_entries',
    'attendance_records',
    'academic_calendar_events',
    'mess_meals',
    'food_preferences'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_select_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (auth.uid() = user_id)', tbl || '_select_own', tbl);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_insert_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id)', tbl || '_insert_own', tbl);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_update_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)', tbl || '_update_own', tbl);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_delete_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE USING (auth.uid() = user_id)', tbl || '_delete_own', tbl);
  END LOOP;
END $$;
