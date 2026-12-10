-- SEMLY Phase 4: Multi-period attendance weights, audit trail, and schedule exception timing columns

ALTER TABLE public.timetable_entries
  ADD COLUMN IF NOT EXISTS attendance_weight INTEGER NOT NULL DEFAULT 1 CHECK (attendance_weight BETWEEN 1 AND 10);

ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS weight INTEGER NOT NULL DEFAULT 1 CHECK (weight BETWEEN 1 AND 10),
  ADD COLUMN IF NOT EXISTS audit_trail JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.academic_calendar_events
  ADD COLUMN IF NOT EXISTS start_time_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS end_time_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS room TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS attendance_weight INTEGER NOT NULL DEFAULT 1 CHECK (attendance_weight BETWEEN 1 AND 10);
