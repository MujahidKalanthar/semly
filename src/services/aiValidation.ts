import { z } from 'zod';
import { dayName, formatMinutes } from '@/utils/date';

export const SessionTypeSchema = z.enum(['LECTURE', 'LAB', 'TUTORIAL', 'ELECTIVE']);
export const MealCategorySchema = z.enum(['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER']);

export const ExtractedSessionDraftSchema = z.object({
  subjectCode: z.string().default(''),
  subjectName: z.string().trim().min(1, 'Subject name is required'),
  instructor: z.string().default(''),
  dayOfWeek: z.number().int().min(1).max(7),
  startTimeMinutes: z.number().int().min(0).max(1439),
  endTimeMinutes: z.number().int().min(1).max(1440),
  sessionType: SessionTypeSchema.catch('LECTURE'),
  room: z.string().default(''),
  sectionTag: z.string().default(''),
  labGroupTag: z.string().default(''),
  electiveTag: z.string().default(''),
  isElective: z.boolean().default(false),
  isUncertain: z.boolean().default(false),
  uncertaintyReason: z.string().default(''),
  notes: z.string().default(''),
});

export const AiClarificationQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  category: z.string().default('OTHER'),
  options: z.array(z.string()).default([]),
  subjectCodes: z.array(z.string()).default([]),
  allowMultiple: z.boolean().default(false),
});

export const AiTimetableExtractionSchema = z.object({
  rawSummary: z.string().default(''),
  detectedSections: z.array(z.string()).default([]),
  detectedLabGroups: z.array(z.string()).default([]),
  detectedElectives: z.array(z.string()).default([]),
  detectedMinors: z.array(z.string()).default([]),
  ambiguities: z.array(z.string()).default([]),
  clarificationQuestions: z.array(AiClarificationQuestionSchema).default([]),
  sessions: z.array(ExtractedSessionDraftSchema).default([]),
});

export const ExtractedFoodItemSchema = z.object({
  name: z.string().trim().min(1),
  isSpecial: z.boolean().default(false),
  isVeg: z.boolean().default(true),
});

export const ExtractedMealDraftSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7),
  category: MealCategorySchema,
  startTimeMinutes: z.number().int().min(0).max(1439),
  endTimeMinutes: z.number().int().min(1).max(1440),
  isUncertain: z.boolean().default(false),
  notes: z.string().default(''),
  items: z.array(ExtractedFoodItemSchema).default([]),
});

export const AiMessExtractionSchema = z.object({
  summary: z.string().default(''),
  uncertainEntries: z.array(z.string()).default([]),
  meals: z.array(ExtractedMealDraftSchema).default([]),
});

export type ExtractedSessionDraft = z.infer<typeof ExtractedSessionDraftSchema>;
export type AiClarificationQuestion = z.infer<typeof AiClarificationQuestionSchema>;
export type AiTimetableExtraction = z.infer<typeof AiTimetableExtractionSchema>;
export type ExtractedMealDraft = z.infer<typeof ExtractedMealDraftSchema>;
export type AiMessExtraction = z.infer<typeof AiMessExtractionSchema>;

export function normalizeTimetableClarifications(
  extraction: AiTimetableExtraction,
  profileSection = ''
): AiTimetableExtraction {
  const sections = new Set(extraction.detectedSections.map((value) => value.trim()).filter(Boolean));
  for (const session of extraction.sessions) if (session.sectionTag.trim()) sections.add(session.sectionTag.trim());

  // Recover section labels the model placed at the front of venue strings. Only
  // alpha-suffixed siblings qualify, so numeric group codes such as G1/G2 stay distinct.
  const leadingTokens = extraction.sessions
    .map((session) => session.room.trim().match(/^([A-Z][A-Z0-9-]*)\s+.+$/i)?.[1] ?? '')
    .filter((token) => /[A-Z]$/i.test(token));
  if (sections.size < 2) {
    const stems = new Map<string, Set<string>>();
    for (const token of leadingTokens) {
      const stem = token.slice(0, -1).toUpperCase();
      if (stem.length < 2) continue;
      const variants = stems.get(stem) ?? new Set<string>();
      variants.add(token.toUpperCase());
      stems.set(stem, variants);
    }
    for (const variants of stems.values()) if (variants.size > 1) for (const value of variants) sections.add(value);
  }

  const sessions = extraction.sessions.map((source) => {
    let session = { ...source };
    if (!session.sectionTag.trim()) {
      const section = [...sections].find((value) =>
        session.room.toLowerCase().startsWith(`${value.toLowerCase()} `)
      );
      if (section) {
        session.sectionTag = section;
        session.room = session.room.slice(section.length).trim();
      }
    }
    // Some model outputs copy a group code into both fields. If they are exactly
    // identical, keep it as the group (the source explicitly supplied that field).
    if (session.labGroupTag.trim() && session.room.trim().toUpperCase() === session.labGroupTag.trim().toUpperCase()) {
      session.room = '';
    }
    return session;
  });

  const clarificationQuestions = [...extraction.clarificationQuestions];
  const hasSectionQuestion = clarificationQuestions.some((q) => /section|batch/i.test(`${q.category} ${q.prompt}`));
  if (sections.size > 1 && !hasSectionQuestion) {
    const options = [...sections];
    const exactProfileMatch = options.some((option) => option.toLowerCase() === profileSection.trim().toLowerCase());
    clarificationQuestions.unshift({
      id: 'semly-section-choice',
      category: 'SECTION',
      prompt: exactProfileMatch
        ? `The document has multiple sections. Confirm which applies to you (profile: ${profileSection}).`
        : `The document has multiple sections${profileSection ? ` and your profile says "${profileSection}"` : ''}. Which document section applies to you?`,
      options,
      subjectCodes: [],
      allowMultiple: false,
    });
  }

  const hasLabQuestion = clarificationQuestions.some((q) => /lab|group/i.test(`${q.category} ${q.prompt}`));
  if (!hasLabQuestion) {
    const groupsBySubject = new Map<string, { name: string; groups: Set<string> }>();
    for (const session of sessions) {
      const group = session.labGroupTag.trim();
      const code = session.subjectCode.trim();
      if (!group || !code) continue;
      const record = groupsBySubject.get(code) ?? { name: session.subjectName, groups: new Set<string>() };
      record.groups.add(group);
      groupsBySubject.set(code, record);
    }
    for (const [code, record] of groupsBySubject) {
      if (record.groups.size < 2) continue;
      clarificationQuestions.push({
        id: `semly-lab-${code.toLowerCase()}`,
        category: 'LAB_GROUP',
        prompt: `Which lab group applies to ${record.name} (${code})?`,
        options: [...record.groups],
        subjectCodes: [code],
        allowMultiple: false,
      });
    }
  }

  return {
    ...extraction,
    detectedSections: [...sections],
    detectedLabGroups: extraction.detectedLabGroups,
    clarificationQuestions,
    sessions,
  };
}

export interface TimetableValidationReport {
  drafts: ExtractedSessionDraft[];
  warnings: string[];
  conflicts: string[];
  removedDuplicateCount: number;
}

export function findTimetableConflicts(drafts: ExtractedSessionDraft[]): string[] {
  const conflicts: string[] = [];
  for (let day = 1; day <= 7; day++) {
    const slots = drafts.filter((s) => s.dayOfWeek === day).sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i]!;
      const b = slots[j]!;
      if (a.endTimeMinutes > b.startTimeMinutes && !areMutuallyExclusive(a, b)) conflicts.push(
        `${dayName(day, true)}: "${a.subjectName}"${sessionContext(a)} (${formatMinutes(a.startTimeMinutes)}–${formatMinutes(a.endTimeMinutes)}) overlaps with "${b.subjectName}"${sessionContext(b)} (${formatMinutes(b.startTimeMinutes)}–${formatMinutes(b.endTimeMinutes)}).`
      );
    }
  }
  return conflicts;
}

function sessionContext(session: ExtractedSessionDraft): string {
  const details = [
    session.sectionTag && `section ${session.sectionTag}`,
    session.labGroupTag && `group ${session.labGroupTag}`,
    session.electiveTag && `choice ${session.electiveTag}`,
    session.room && `room ${session.room}`,
  ].filter(Boolean);
  return details.length ? ` [${details.join(', ')}]` : '';
}

function areMutuallyExclusive(a: ExtractedSessionDraft, b: ExtractedSessionDraft): boolean {
  const sectionA = a.sectionTag.trim().toLowerCase();
  const sectionB = b.sectionTag.trim().toLowerCase();
  if (sectionA && sectionB && sectionA !== sectionB) return true;

  const electiveA = a.electiveTag.trim().toLowerCase() || (a.isElective ? a.subjectCode.trim().toLowerCase() : '');
  const electiveB = b.electiveTag.trim().toLowerCase() || (b.isElective ? b.subjectCode.trim().toLowerCase() : '');
  if (a.isElective && b.isElective && electiveA && electiveB && electiveA !== electiveB) return true;

  const sameCourse = (a.subjectCode && b.subjectCode && a.subjectCode.trim().toLowerCase() === b.subjectCode.trim().toLowerCase()) ||
    a.subjectName.trim().toLowerCase() === b.subjectName.trim().toLowerCase();
  const groupA = a.labGroupTag.trim().toLowerCase();
  const groupB = b.labGroupTag.trim().toLowerCase();
  return Boolean(sameCourse && a.sessionType === b.sessionType && groupA && groupB && groupA !== groupB);
}

function matchesAnyOption(tag: string, selectedOptions: string[]): boolean {
  const normTag = tag.trim().toLowerCase();
  if (!normTag) return true;
  return selectedOptions.some((opt) => {
    const normOpt = opt.trim().toLowerCase();
    return normTag === normOpt || normTag.includes(normOpt) || normOpt.includes(normTag);
  });
}

/**
 * Combines extracted sessions with student clarification answers,
 * removes non-matching sections/lab groups/electives while retaining shared classes,
 * deduplicates identical slots, and detects time-overlap conflicts & invalid durations.
 */
export function personalizeExtractedTimetable(
  extraction: AiTimetableExtraction,
  answers: Record<string, string[]>
): TimetableValidationReport {
  const warnings: string[] = [];
  const conflicts: string[] = [];

  const sectionAnswers: string[] = [];
  const labAnswers: string[] = [];
  const electiveAnswers: string[] = [];
  const minorAnswers: string[] = [];
  let declinesMinor = false;
  const scopedLabAnswers = new Map<string, string[]>();
  const scopedElectiveAnswers = new Map<string, string[]>();

  for (const q of extraction.clarificationQuestions) {
    const ans = answers[q.id] ?? [];
    const cat = q.category.toUpperCase();
    if (cat.includes('SECTION') || cat.includes('BATCH')) {
      sectionAnswers.push(...ans);
    } else if (cat.includes('LAB')) {
      const codes = q.subjectCodes.map((code) => code.trim().toLowerCase()).filter(Boolean);
      if (codes.length) for (const code of codes) scopedLabAnswers.set(code, [...(scopedLabAnswers.get(code) ?? []), ...ans]);
      else labAnswers.push(...ans);
    } else if (cat.includes('MINOR') && !cat.includes('ELECTIVE')) {
      const negative = ans.filter((value) => /^(no|none|n\/a|no minor|i\s*don't take a minor)$/i.test(value.trim()));
      declinesMinor ||= negative.length > 0;
      minorAnswers.push(...ans.filter((value) => !negative.includes(value)));
    } else if (cat.includes('ELECTIVE')) {
      const codes = q.subjectCodes.map((code) => code.trim().toLowerCase()).filter(Boolean);
      if (codes.length) for (const code of codes) scopedElectiveAnswers.set(code, [...(scopedElectiveAnswers.get(code) ?? []), ...ans]);
      else electiveAnswers.push(...ans);
    } else {
      sectionAnswers.push(...ans);
      labAnswers.push(...ans);
      electiveAnswers.push(...ans);
    }
  }

  const hasLabAnswer = labAnswers.length > 0 || [...scopedLabAnswers.values()].some((values) => values.length > 0);
  const hasElectiveAnswer = electiveAnswers.length > 0 || [...scopedElectiveAnswers.values()].some((values) => values.length > 0);
  for (const ambiguity of extraction.ambiguities) {
    const text = ambiguity.toLowerCase();
    const unresolved =
      ((text.includes('section') || text.includes('batch')) && sectionAnswers.length === 0) ||
      ((text.includes('lab') || text.includes('group')) && !hasLabAnswer) ||
      (text.includes('elective') && !hasElectiveAnswer) ||
      (text.includes('minor') && minorAnswers.length === 0 && !declinesMinor) ||
      (!/section|batch|lab|group|elective|minor/i.test(ambiguity));
    if (unresolved) warnings.push(ambiguity);
  }

  const filtered = extraction.sessions.filter((s) => {
    const placeholder = `${s.subjectCode} ${s.subjectName} ${s.notes} ${s.uncertaintyReason}`.toLowerCase();
    if (declinesMinor && (placeholder.includes('minor_placeholder') || /minor.*confirm details|use for minor/.test(placeholder))) return false;
    if (s.subjectName.trim().toLowerCase() === 'no') return false;
    const subjectCode = s.subjectCode.trim().toLowerCase();
    const sessionLabAnswers = scopedLabAnswers.get(subjectCode) ?? labAnswers;
    const sessionElectiveAnswers = scopedElectiveAnswers.get(subjectCode) ?? electiveAnswers;
    const sectionOk =
      !s.sectionTag.trim() ||
      sectionAnswers.length === 0 ||
      matchesAnyOption(s.sectionTag, sectionAnswers);
    const labOk =
      !s.labGroupTag.trim() ||
      sessionLabAnswers.length === 0 ||
      matchesAnyOption(s.labGroupTag, sessionLabAnswers);
    const electiveKey = s.electiveTag.trim() || (s.isElective ? s.subjectName : '');
    const electiveOk =
      !s.isElective ||
      sessionElectiveAnswers.length === 0 ||
      matchesAnyOption(electiveKey, sessionElectiveAnswers) ||
      matchesAnyOption(s.subjectCode, sessionElectiveAnswers);

    return sectionOk && labOk && electiveOk;
  }).map((session) => {
    const placeholder = `${session.subjectName} ${session.notes} ${session.uncertaintyReason}`.toLowerCase();
    if (minorAnswers.length && (placeholder.includes('minor_placeholder') || placeholder.includes('use for minor'))) {
      return {
        ...session,
        subjectName: minorAnswers[0]!,
        isUncertain: false,
        uncertaintyReason: '',
        notes: [session.notes, 'Minor session label supplied by student'].filter(Boolean).join('; '),
      };
    }
    return session;
  });

  // Deduplicate identical slots
  const seenKeys = new Map<string, ExtractedSessionDraft>();
  const deduped: ExtractedSessionDraft[] = [];
  let removedDuplicateCount = 0;

  for (const s of filtered) {
    const courseKey = s.subjectCode.trim().toLowerCase() || s.subjectName.trim().toLowerCase();
    const key = `${s.dayOfWeek}_${s.startTimeMinutes}_${s.endTimeMinutes}_${courseKey}_${s.sessionType}`;
    const duplicate = seenKeys.get(key);
    if (duplicate) {
      if (duplicate.room !== s.room || duplicate.sectionTag !== s.sectionTag || duplicate.labGroupTag !== s.labGroupTag || duplicate.electiveTag !== s.electiveTag) {
        warnings.push(`Parallel versions of ${s.subjectName} remain in the same slot after clarification. Verify its section, lab group, and room.`);
      }
      removedDuplicateCount++;
      continue;
    }
    seenKeys.set(key, s);

    if (s.endTimeMinutes <= s.startTimeMinutes) {
      warnings.push(
        `Invalid duration on ${dayName(s.dayOfWeek, true)} for ${s.subjectName}: end time must be after start time.`
      );
    }
    if (s.isUncertain) {
      warnings.push(
        `Uncertain entry (${s.subjectName} on ${dayName(s.dayOfWeek, true)}): ${s.uncertaintyReason || 'Review details'}`
      );
    }
    deduped.push(s);
  }

  const merged: ExtractedSessionDraft[] = [];
  for (const session of deduped.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTimeMinutes - b.startTimeMinutes)) {
    const previous = merged.at(-1);
    if (previous && previous.dayOfWeek === session.dayOfWeek && previous.endTimeMinutes === session.startTimeMinutes &&
      previous.subjectCode.trim().toLowerCase() === session.subjectCode.trim().toLowerCase() &&
      previous.subjectName.trim().toLowerCase() === session.subjectName.trim().toLowerCase() &&
      previous.sessionType === session.sessionType && previous.room === session.room &&
      previous.sectionTag === session.sectionTag && previous.labGroupTag === session.labGroupTag &&
      previous.electiveTag === session.electiveTag) {
      previous.endTimeMinutes = session.endTimeMinutes;
      previous.notes = [previous.notes, session.notes].filter(Boolean).join('; ');
    } else {
      merged.push(session);
    }
  }

  conflicts.push(...findTimetableConflicts(merged));

  return {
    drafts: merged,
    warnings: Array.from(new Set(warnings)),
    conflicts,
    removedDuplicateCount,
  };
}

export function validateMessMeals(meals: ExtractedMealDraft[]): string[] {
  const warnings: string[] = [];
  const seen = new Set<string>();

  for (const meal of meals) {
    const key = `${meal.dayOfWeek}_${meal.category}`;
    if (seen.has(key)) {
      warnings.push(`Duplicate ${meal.category.toLowerCase()} entry on ${dayName(meal.dayOfWeek)}.`);
    }
    seen.add(key);

    if (meal.endTimeMinutes <= meal.startTimeMinutes) {
      warnings.push(
        `Invalid meal duration for ${dayName(meal.dayOfWeek, true)} ${meal.category.toLowerCase()}.`
      );
    }
    if (meal.items.length === 0) {
      warnings.push(
        `No dishes extracted for ${dayName(meal.dayOfWeek, true)} ${meal.category.toLowerCase()}.`
      );
    }
  }
  return warnings;
}
