import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileText,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InputField,
  SectionHeader,
  SelectField,
} from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { extractAcademicTimetableWithAi } from '@/services/aiClient';
import {
  personalizeExtractedTimetable,
  type AiTimetableExtraction,
  type ExtractedSessionDraft,
  type TimetableValidationReport,
} from '@/services/aiValidation';
import { validateSupportedDocument } from '@/services/documentPrep';
import type { LocalDocumentMetadata, SessionType } from '@/types/semly';
import { dayName, formatBytes, todayDateKey } from '@/utils/date';

type WorkflowStep =
  | { kind: 'idle' }
  | { kind: 'analyzing'; doc: LocalDocumentMetadata; stageIndex: number; statusText: string }
  | {
      kind: 'clarify';
      doc: LocalDocumentMetadata;
      extraction: AiTimetableExtraction;
      answers: Record<string, string[]>;
    }
  | {
      kind: 'preview';
      doc: LocalDocumentMetadata;
      summary: string;
      report: TimetableValidationReport;
      editableDrafts: ExtractedSessionDraft[];
    }
  | { kind: 'error'; doc: LocalDocumentMetadata | null; message: string };

const AI_STAGES = [
  'Preparing document',
  'Extracting schedule',
  'Checking ambiguities',
  'Ready to review',
];

function minsToTime(mins: number): string {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, '0');
  const m = (mins % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function timeToMins(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function AcademicAiWorkflow({ onActivated }: { onActivated: () => void }) {
  const {
    profile,
    documents,
    uploadLocalDocument,
    deleteLocalDocument,
    getDocumentBlob,
    getDocumentBlobUrl,
    confirmExtractedTimetable,
    showToast,
  } = useSemlyStore();

  const [step, setStep] = useState<WorkflowStep>({ kind: 'idle' });
  const [versionLabel, setVersionLabel] = useState('AI Extracted Timetable');
  const [effectiveDate, setEffectiveDate] = useState(() => {
    const k = todayDateKey().toString();
    return `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`;
  });

  const academicDocs = documents.filter((d) => d.module === 'ACADEMIC');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      validateSupportedDocument(file.type, file.size);
      const doc = await uploadLocalDocument(file, 'ACADEMIC');
      if (doc) {
        await runExtraction(doc);
      }
    } catch (err) {
      setStep({
        kind: 'error',
        doc: null,
        message: err instanceof Error ? err.message : 'Unable to read selected file.',
      });
    }
  };

  const runExtraction = async (doc: LocalDocumentMetadata) => {
    setStep({
      kind: 'analyzing',
      doc,
      stageIndex: 0,
      statusText: 'Preparing document locally on your device...',
    });

    try {
      const blob = await getDocumentBlob(doc.id);
      if (!blob) {
        throw new Error('Original document bytes are missing from local device storage.');
      }

      setStep({
        kind: 'analyzing',
        doc,
        stageIndex: 1,
        statusText: 'Extracting timetable structure via authenticated backend...',
      });

      const hint = [
        profile?.institution,
        profile?.department,
        profile?.currentSemester,
        profile?.section ? `Section: ${profile.section}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      const { extraction } = await extractAcademicTimetableWithAi({
        blob,
        mimeType: doc.mimeType,
        studentContextHint: hint,
      });

      if (extraction.clarificationQuestions.length > 0) {
        setStep({
          kind: 'clarify',
          doc,
          extraction,
          answers: {},
        });
      } else {
        const report = personalizeExtractedTimetable(extraction, {});
        setStep({
          kind: 'preview',
          doc,
          summary: extraction.rawSummary,
          report,
          editableDrafts: report.drafts,
        });
      }
    } catch (err) {
      setStep({
        kind: 'error',
        doc,
        message: err instanceof Error ? err.message : 'AI extraction failed.',
      });
    }
  };

  const toggleAnswer = (questionId: string, option: string, allowMultiple: boolean) => {
    if (step.kind !== 'clarify') return;
    const prev = step.answers[questionId] ?? [];
    const next = allowMultiple
      ? prev.includes(option)
        ? prev.filter((o) => o !== option)
        : [...prev, option]
      : [option];

    setStep({
      ...step,
      answers: { ...step.answers, [questionId]: next },
    });
  };

  const applyClarifications = () => {
    if (step.kind !== 'clarify') return;
    const report = personalizeExtractedTimetable(step.extraction, step.answers);
    setStep({
      kind: 'preview',
      doc: step.doc,
      summary: step.extraction.rawSummary,
      report,
      editableDrafts: report.drafts,
    });
  };

  const updateDraft = (index: number, patch: Partial<ExtractedSessionDraft>) => {
    if (step.kind !== 'preview') return;
    const next = step.editableDrafts.map((d, i) => (i === index ? { ...d, ...patch } : d));
    setStep({ ...step, editableDrafts: next });
  };

  const removeDraft = (index: number) => {
    if (step.kind !== 'preview') return;
    setStep({
      ...step,
      editableDrafts: step.editableDrafts.filter((_, i) => i !== index),
    });
  };

  const handleConfirm = async () => {
    if (step.kind !== 'preview') return;
    const effectiveKey = Number(effectiveDate.replaceAll('-', ''));
    await confirmExtractedTimetable({
      versionLabel: versionLabel.trim() || 'AI Extracted Timetable',
      effectiveFromDateKey: effectiveKey,
      sourceDocumentId: step.doc.id,
      drafts: step.editableDrafts,
    });
    setStep({ kind: 'idle' });
    onActivated();
  };

  const handleOpenDoc = async (docId: string) => {
    const url = await getDocumentBlobUrl(docId);
    if (!url) {
      showToast('Document bytes not found on device.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {step.kind === 'idle' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-ink">
                Timetable Document Upload
              </h2>
              <p className="mt-1 max-w-[70ch] text-sm text-ink-secondary">
                Upload a department timetable image, screenshot, or PDF. SEMLY extracts classes,
                detects sections or lab groups, and lets you review before saving.
              </p>
            </div>
            <Badge tone="accent">
              <Sparkles className="h-3 w-3" /> AI Extraction
            </Badge>
          </div>

          <label className="flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-border-control bg-sunken/60 px-4 py-8 text-center transition-colors duration-120 hover:border-accent hover:bg-subtle">
            <Upload className="h-6 w-6 text-accent-text" />
            <span className="mt-2 text-sm font-medium text-ink">
              Select timetable image or PDF
            </span>
            <span className="mt-1 text-xs text-muted">
              PNG, JPG, WEBP, or PDF (max 15 MB)
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </label>

          <p className="flex items-start gap-2.5 rounded-[10px] bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" />
            <span>
              Original files remain stored locally on your device. For extraction, a temporary
              copy is sent through SEMLY&apos;s authenticated backend and is not saved to cloud
              storage.
            </span>
          </p>
        </Card>
      )}

      {step.kind === 'analyzing' && (
        <Card className="space-y-4 py-8">
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-accent-text" />
            <div className="font-display text-base font-semibold text-ink">
              Analyzing {step.doc.displayName}
            </div>
            <p className="max-w-md text-xs text-ink-secondary">{step.statusText}</p>
          </div>
          <div className="mx-auto flex max-w-lg flex-wrap items-center justify-center gap-2 text-xs">
            {AI_STAGES.map((stage, i) => (
              <span
                key={stage}
                className={`rounded-[6px] px-2.5 py-1 font-medium ${
                  i === step.stageIndex
                    ? 'bg-accent-subtle text-accent-text'
                    : i < step.stageIndex
                      ? 'bg-success-bg text-success'
                      : 'bg-subtle text-muted'
                }`}
              >
                {stage}
              </span>
            ))}
          </div>
          <div className="flex justify-center">
            <Button size="sm" variant="ghost" onClick={() => setStep({ kind: 'idle' })}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      {step.kind === 'error' && (
        <div
          role="alert"
          className="space-y-3 rounded-[14px] border border-danger/30 bg-danger-bg/50 p-5"
        >
          <div className="flex items-center gap-2 font-display text-base font-semibold text-danger">
            <AlertTriangle className="h-5 w-5" /> Extraction Could Not Complete
          </div>
          <p className="text-sm text-ink">{step.message}</p>
          <p className="text-xs text-ink-secondary">
            Your original document remains saved locally. You can retry extraction or choose a
            clearer image.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {step.doc && (
              <Button size="sm" onClick={() => void runExtraction(step.doc!)}>
                Retry Extraction
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setStep({ kind: 'idle' })}>
              Choose Another File
            </Button>
          </div>
        </div>
      )}

      {step.kind === 'clarify' && (
        <Card className="space-y-5">
          <div>
            <Badge tone="accent">Clarification Needed</Badge>
            <h2 className="mt-2 font-display text-lg font-semibold text-ink">
              Personalise Your Timetable
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {step.extraction.rawSummary ||
                'SEMLY detected multiple tracks in this document. Answer the questions below to filter your classes.'}
            </p>
          </div>

          <div className="space-y-4">
            {step.extraction.clarificationQuestions.map((q) => {
              const selected = step.answers[q.id] ?? [];
              return (
                <div
                  key={q.id}
                  className="space-y-2.5 rounded-[10px] border border-border-subtle bg-subtle/50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">{q.prompt}</span>
                    <Badge tone="neutral">{q.category}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const active = selected.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleAnswer(q.id, opt, q.allowMultiple)}
                          className={`min-h-[38px] rounded-[10px] border px-3 py-1.5 text-[13px] font-medium transition-colors duration-120 ${
                            active
                              ? 'border-accent bg-accent text-on-accent'
                              : 'border-border-control bg-surface text-ink hover:bg-subtle'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4">
            <Button variant="outline" size="sm" onClick={() => setStep({ kind: 'idle' })}>
              Cancel
            </Button>
            <Button size="sm" onClick={applyClarifications}>
              Generate Personalised Preview
            </Button>
          </div>
        </Card>
      )}

      {step.kind === 'preview' && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Badge tone="success">Ready to Review</Badge>
              <h2 className="mt-2 font-display text-lg font-semibold text-ink">
                Timetable Preview ({step.editableDrafts.length} classes)
              </h2>
              {step.summary && <p className="mt-1 text-xs text-ink-secondary">{step.summary}</p>}
            </div>
            {step.report.removedDuplicateCount > 0 && (
              <Badge tone="neutral">
                Removed {step.report.removedDuplicateCount} duplicate(s)
              </Badge>
            )}
          </div>

          {step.report.conflicts.length > 0 && (
            <div
              role="alert"
              className="space-y-1 rounded-[10px] border border-danger/25 bg-danger-bg p-3.5 text-xs text-danger"
            >
              <div className="font-semibold">Detected Time Conflicts (edit or remove below):</div>
              {step.report.conflicts.map((c) => (
                <div key={c}>• {c}</div>
              ))}
            </div>
          )}

          {step.report.warnings.length > 0 && (
            <div className="space-y-1 rounded-[10px] border border-warning/25 bg-warning-bg p-3.5 text-xs text-warning">
              <div className="flex items-center gap-1 font-semibold">
                <Info className="h-3.5 w-3.5" /> Items to Review:
              </div>
              {step.report.warnings.map((w) => (
                <div key={w}>• {w}</div>
              ))}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              label="New Timetable Version Label"
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
            />
            <InputField
              label="Effective From Date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {step.editableDrafts.map((draft, idx) => (
              <div
                key={`${idx}-${draft.subjectName}`}
                className={`space-y-3 rounded-[10px] border p-3.5 ${
                  draft.isUncertain
                    ? 'border-warning/40 bg-warning-bg/30'
                    : 'border-border-subtle bg-subtle/40'
                }`}
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <InputField
                    label="Code"
                    value={draft.subjectCode}
                    onChange={(e) => updateDraft(idx, { subjectCode: e.target.value })}
                  />
                  <div className="sm:col-span-2">
                    <InputField
                      label="Subject Name"
                      value={draft.subjectName}
                      onChange={(e) => updateDraft(idx, { subjectName: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <SelectField
                    label="Day"
                    value={draft.dayOfWeek}
                    onChange={(e) => updateDraft(idx, { dayOfWeek: Number(e.target.value) })}
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        {dayName(d, true)}
                      </option>
                    ))}
                  </SelectField>
                  <InputField
                    label="Start"
                    type="time"
                    value={minsToTime(draft.startTimeMinutes)}
                    onChange={(e) =>
                      updateDraft(idx, { startTimeMinutes: timeToMins(e.target.value) })
                    }
                  />
                  <InputField
                    label="End"
                    type="time"
                    value={minsToTime(draft.endTimeMinutes)}
                    onChange={(e) =>
                      updateDraft(idx, { endTimeMinutes: timeToMins(e.target.value) })
                    }
                  />
                  <SelectField
                    label="Type"
                    value={draft.sessionType}
                    onChange={(e) =>
                      updateDraft(idx, { sessionType: e.target.value as SessionType })
                    }
                  >
                    <option value="LECTURE">Lecture</option>
                    <option value="LAB">Lab</option>
                    <option value="TUTORIAL">Tutorial</option>
                    <option value="ELECTIVE">Elective</option>
                  </SelectField>
                  <div className="flex items-end gap-1.5">
                    <div className="min-w-0 flex-1">
                      <InputField
                        label="Room"
                        value={draft.room}
                        onChange={(e) => updateDraft(idx, { room: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${draft.subjectName}`}
                      onClick={() => removeDraft(idx)}
                      className="mb-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-muted transition-colors duration-120 hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4">
            <Button variant="outline" size="sm" onClick={() => setStep({ kind: 'idle' })}>
              Discard Preview
            </Button>
            <Button
              size="sm"
              disabled={step.editableDrafts.length === 0}
              onClick={() => void handleConfirm()}
            >
              <Check className="h-4 w-4" /> Confirm &amp; Activate Timetable
            </Button>
          </div>
        </Card>
      )}

      {/* Saved Local Documents */}
      <SectionHeader title="Saved Timetable Documents" />
      {academicDocs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No documents saved locally"
          description="Uploaded timetable files stay on your device."
        />
      ) : (
        <div className="divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface">
          {academicDocs.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-ink">{doc.displayName}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="font-mono-data">{formatBytes(doc.sizeBytes)}</span>
                  <span>·</span>
                  <span>{doc.storageBackend}</span>
                  <Badge tone={doc.aiProcessed ? 'success' : 'neutral'}>
                    {doc.aiProcessed ? 'Extracted' : 'Not extracted'}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => void runExtraction(doc)}>
                  <Sparkles className="h-3.5 w-3.5" /> Extract
                </Button>
                <Button size="sm" variant="outline" onClick={() => void handleOpenDoc(doc.id)}>
                  Preview
                </Button>
                <button
                  type="button"
                  aria-label={`Delete ${doc.displayName}`}
                  onClick={() => void deleteLocalDocument(doc.id)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-muted transition-colors duration-120 hover:bg-danger-bg hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
