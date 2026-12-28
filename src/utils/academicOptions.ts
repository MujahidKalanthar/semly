/**
 * Standardized academic year & semester dropdown options for SEMLY onboarding and settings.
 */

export function getAcademicYearOptions(referenceDate = new Date()): string[] {
  const year = referenceDate.getFullYear();
  const startYear = year - 1;
  const options: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = startYear + i;
    const b = a + 1;
    options.push(`${a}–${b}`);
  }
  return options;
}

export const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
] as const;

export type ContextualTipId =
  | 'dashboard'
  | 'academic'
  | 'attendance'
  | 'mess'
  | 'notifications'
  | 'timetableReview'
  | 'messReview'
  | 'attendanceExemption'
  | 'separateLabAttendance'
  | 'notificationModes';
