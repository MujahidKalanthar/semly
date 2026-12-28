-- SEMLY: Attendance exemption, separate Theory/Lab category, and notification modes
-- Non-destructive additive migration preserving all existing rows and history.

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS attendance_exempt BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS attendance_category TEXT CHECK (attendance_category IN ('THEORY', 'LAB'));

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS notification_mode TEXT NOT NULL DEFAULT 'MORNING_DIGEST'
    CHECK (notification_mode IN ('MORNING_DIGEST', 'INDIVIDUAL_REMINDERS')),
  ADD COLUMN IF NOT EXISTS morning_digest_hour INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS morning_digest_minute INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS class_lead_minutes INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS notifications_silent BOOLEAN NOT NULL DEFAULT TRUE;
