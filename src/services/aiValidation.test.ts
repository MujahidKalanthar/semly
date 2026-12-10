import { describe, expect, it } from 'vitest';
import {
  AiTimetableExtractionSchema,
  personalizeExtractedTimetable,
  validateMessMeals,
} from './aiValidation';

describe('AI Extraction Validation & Personalisation', () => {
  it('filters sections, lab groups, and electives while retaining shared classes', () => {
    const raw = {
      rawSummary: 'ECE Dept Timetable with Sections A/B and Lab G1/G2',
      detectedSections: ['ECE-A', 'ECE-B'],
      detectedLabGroups: ['G1', 'G2'],
      detectedElectives: ['Applied ML', 'IoT Systems'],
      detectedMinors: [],
      ambiguities: [],
      clarificationQuestions: [
        {
          id: 'q_sec',
          prompt: 'Which section are you in?',
          category: 'SECTION',
          options: ['ECE-A', 'ECE-B'],
          allowMultiple: false,
        },
        {
          id: 'q_lab',
          prompt: 'Which lab group?',
          category: 'LAB_GROUP',
          options: ['G1', 'G2'],
          allowMultiple: false,
        },
        {
          id: 'q_elec',
          prompt: 'Which elective?',
          category: 'ELECTIVE',
          options: ['Applied ML', 'IoT Systems'],
          allowMultiple: true,
        },
      ],
      sessions: [
        // Shared class (no section/lab tag)
        {
          subjectCode: 'EC301',
          subjectName: 'DSP',
          instructor: 'Dr. Menon',
          dayOfWeek: 1,
          startTimeMinutes: 540,
          endTimeMinutes: 600,
          sessionType: 'LECTURE',
          room: 'LH-204',
          sectionTag: '',
          labGroupTag: '',
          electiveTag: '',
          isElective: false,
          isUncertain: false,
        },
        // ECE-A only (should be filtered out)
        {
          subjectCode: 'EC303',
          subjectName: 'VLSI',
          instructor: '',
          dayOfWeek: 1,
          startTimeMinutes: 600,
          endTimeMinutes: 660,
          sessionType: 'LECTURE',
          room: 'LH-101',
          sectionTag: 'ECE-A',
          labGroupTag: '',
          electiveTag: '',
          isElective: false,
          isUncertain: false,
        },
        // ECE-B + Lab G2 (should be kept)
        {
          subjectCode: 'EC307L',
          subjectName: 'Embedded Lab',
          instructor: '',
          dayOfWeek: 1,
          startTimeMinutes: 840,
          endTimeMinutes: 960,
          sessionType: 'LAB',
          room: 'Lab-2',
          sectionTag: 'ECE-B',
          labGroupTag: 'G2',
          electiveTag: '',
          isElective: false,
          isUncertain: false,
        },
        // Elective IoT (should be filtered out when Applied ML chosen)
        {
          subjectCode: 'OE310',
          subjectName: 'IoT Systems',
          instructor: '',
          dayOfWeek: 2,
          startTimeMinutes: 600,
          endTimeMinutes: 660,
          sessionType: 'ELECTIVE',
          room: 'CS-101',
          sectionTag: '',
          labGroupTag: '',
          electiveTag: 'IoT Systems',
          isElective: true,
          isUncertain: false,
        },
      ],
    };

    const parsed = AiTimetableExtractionSchema.parse(raw);
    const report = personalizeExtractedTimetable(parsed, {
      q_sec: ['ECE-B'],
      q_lab: ['G2'],
      q_elec: ['Applied ML'],
    });

    expect(report.drafts.map((d) => d.subjectCode)).toEqual(['EC301', 'EC307L']);
    expect(report.conflicts).toHaveLength(0);
  });

  it('detects overlapping time conflicts and removes duplicates', () => {
    const parsed = AiTimetableExtractionSchema.parse({
      sessions: [
        {
          subjectCode: 'EC301',
          subjectName: 'DSP',
          dayOfWeek: 1,
          startTimeMinutes: 540,
          endTimeMinutes: 630,
          sessionType: 'LECTURE',
        },
        {
          subjectCode: 'EC301',
          subjectName: 'DSP',
          dayOfWeek: 1,
          startTimeMinutes: 540,
          endTimeMinutes: 630,
          sessionType: 'LECTURE',
        },
        {
          subjectCode: 'EC305',
          subjectName: 'Comm',
          dayOfWeek: 1,
          startTimeMinutes: 600,
          endTimeMinutes: 660,
          sessionType: 'LECTURE',
        },
      ],
    });

    const report = personalizeExtractedTimetable(parsed, {});
    expect(report.removedDuplicateCount).toBe(1);
    expect(report.drafts).toHaveLength(2);
    expect(report.conflicts).toHaveLength(1);
  });

  it('validates mess meal durations and empty dish lists', () => {
    const warnings = validateMessMeals([
      {
        dayOfWeek: 1,
        category: 'BREAKFAST',
        startTimeMinutes: 500,
        endTimeMinutes: 450,
        isUncertain: false,
        notes: '',
        items: [],
      },
    ]);
    expect(warnings).toHaveLength(2);
  });
});
