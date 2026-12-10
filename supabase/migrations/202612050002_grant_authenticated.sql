-- Fix PostgreSQL table-level permissions for Supabase `authenticated` role.
-- RLS policies still enforce strict per-user ownership (auth.uid() = user_id).

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.user_preferences,
  public.subjects,
  public.timetable_versions,
  public.timetable_entries,
  public.attendance_records,
  public.academic_calendar_events,
  public.mess_meals,
  public.food_preferences
TO authenticated;
