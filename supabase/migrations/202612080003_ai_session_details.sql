-- Preserve per-session faculty and elective labels from imported timetables.
ALTER TABLE public.timetable_entries
  ADD COLUMN IF NOT EXISTS instructor_override TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS elective_tag TEXT NOT NULL DEFAULT '';
