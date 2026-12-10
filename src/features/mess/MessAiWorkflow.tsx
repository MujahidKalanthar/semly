import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InputField,
  SectionHeader,
} from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { extractMessMenuWithAi } from '@/services/aiClient';
import { validateMessMeals, type ExtractedMealDraft } from '@/services/aiValidation';
import { validateSupportedDocument } from '@/services/documentPrep';
import type { LocalDocumentMetadata } from '@/types/semly';
import { dayName, formatBytes } from '@/utils/date';

type MessStep =
  | { kind: 'idle' }
  | { kind: 'analyzing'; doc: LocalDocumentMetadata }
  | {
      kind: 'preview';
      doc: LocalDocumentMetadata;
      summary: string;
      uncertainEntries: string[];
      meals: ExtractedMealDraft[];
    }
  | { kind: 'error'; doc: LocalDocumentMetadata | null; message: string };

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

export function MessAiWorkflow({ onSaved }: { onSaved: () => void }) {
  const {
    profile,
    documents,
    uploadLocalDocument,
    deleteLocalDocument,
    getDocumentBlob,
    getDocumentBlobUrl,
    confirmExtractedMessMenu,
    showToast,
  } = useSemlyStore();

  const [step, setStep] = useState<MessStep>({ kind: 'idle' });
  const [newDishInputs, setNewDishInputs] = useState<Record<number, string>>({});

  const messDocs = documents.filter((d) => d.module === 'MESS');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      validateSupportedDocument(file.type, file.size);
      const doc = await uploadLocalDocument(file, 'MESS');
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
    setStep({ kind: 'analyzing', doc });
    try {
      const blob = await getDocumentBlob(doc.id);
      if (!blob) {
        throw new Error('Original mess menu bytes not found on device.');
      }
      const { extraction } = await extractMessMenuWithAi({
        blob,
        mimeType: doc.mimeType,
        contextHint: profile?.institution ?? '',
      });
      setStep({
        kind: 'preview',
        doc,
        summary: extraction.summary,
        uncertainEntries: extraction.uncertainEntries,
        meals: extraction.meals,
      });
    } catch (err) {
      setStep({
        kind: 'error',
        doc,
        message: err instanceof Error ? err.message : 'AI mess extraction failed.',
      });
    }
  };

  const updateMeal = (index: number, patch: Partial<ExtractedMealDraft>) => {
    if (step.kind !== 'preview') return;
    setStep({
      ...step,
      meals: step.meals.map((m, i) => (i === index ? { ...m, ...patch } : m)),
    });
  };

  const removeDish = (mealIdx: number, dishName: string) => {
    if (step.kind !== 'preview') return;
    const meal = step.meals[mealIdx];
    if (!meal) return;
    updateMeal(mealIdx, {
      items: meal.items.filter((it) => it.name !== dishName),
    });
  };

  const addDish = (mealIdx: number) => {
    if (step.kind !== 'preview') return;
    const dish = (newDishInputs[mealIdx] ?? '').trim();
    const meal = step.meals[mealIdx];
    if (!dish || !meal) return;
    updateMeal(mealIdx, {
      items: [...meal.items, { name: dish, isSpecial: false, isVeg: true }],
    });
    setNewDishInputs((prev) => ({ ...prev, [mealIdx]: '' }));
  };

  const handleConfirm = async () => {
    if (step.kind !== 'preview') return;
    await confirmExtractedMessMenu({
      sourceDocumentId: step.doc.id,
      drafts: step.meals,
    });
    setStep({ kind: 'idle' });
    onSaved();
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
                Mess Menu Document Upload
              </h2>
              <p className="mt-1 max-w-[70ch] text-sm text-ink-secondary">
                Upload your hostel mess menu image or PDF to extract weekly meals, timings, and
                dishes into an editable preview.
              </p>
            </div>
            <Badge tone="accent">
              <Sparkles className="h-3 w-3" /> AI Extraction
            </Badge>
          </div>

          <label className="flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-border-control bg-sunken/60 px-4 py-8 text-center transition-colors duration-120 hover:border-accent hover:bg-subtle">
            <Upload className="h-6 w-6 text-accent-text" />
            <span className="mt-2 text-sm font-medium text-ink">
              Select mess menu image or PDF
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
              Original mess menu files remain stored locally on your device and are only sent
              temporarily to the authenticated AI extraction function.
            </span>
          </p>
        </Card>
      )}

      {step.kind === 'analyzing' && (
        <Card className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-accent-text" />
          <div className="font-display text-base font-semibold text-ink">
            Extracting {step.doc.displayName}
          </div>
          <p className="text-xs text-ink-secondary">
            Reading days, meal timings, and dish lists...
          </p>
          <Button size="sm" variant="ghost" onClick={() => setStep({ kind: 'idle' })}>
            Cancel
          </Button>
        </Card>
      )}

      {step.kind === 'error' && (
        <div
          role="alert"
          className="space-y-3 rounded-[14px] border border-danger/30 bg-danger-bg/50 p-5"
        >
          <div className="flex items-center gap-2 font-display text-base font-semibold text-danger">
            <AlertTriangle className="h-5 w-5" /> Mess Extraction Failed
          </div>
          <p className="text-sm text-ink">{step.message}</p>
          <div className="flex gap-2">
            {step.doc && (
              <Button size="sm" onClick={() => void runExtraction(step.doc!)}>
                Retry
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setStep({ kind: 'idle' })}>
              Back
            </Button>
          </div>
        </div>
      )}

      {step.kind === 'preview' && (
        <Card className="space-y-5">
          <div>
            <Badge tone="success">Editable Menu Preview</Badge>
            <h2 className="mt-2 font-display text-lg font-semibold text-ink">
              Extracted Mess Schedule ({step.meals.length} meal slots)
            </h2>
            {step.summary && <p className="mt-1 text-xs text-ink-secondary">{step.summary}</p>}
          </div>

          {(() => {
            const warnings = [...step.uncertainEntries, ...validateMessMeals(step.meals)];
            if (warnings.length === 0) return null;
            return (
              <div className="space-y-1 rounded-[10px] border border-warning/25 bg-warning-bg p-3.5 text-xs text-warning">
                <div className="font-semibold">Review Warnings:</div>
                {warnings.map((w) => (
                  <div key={w}>• {w}</div>
                ))}
              </div>
            );
          })()}

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {step.meals.map((meal, idx) => (
              <div
                key={`${meal.dayOfWeek}-${meal.category}-${idx}`}
                className="space-y-3 rounded-[10px] border border-border-subtle bg-subtle/40 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-sm font-semibold text-ink">
                    {dayName(meal.dayOfWeek)} · {meal.category}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <InputField
                      label="Start"
                      type="time"
                      value={minsToTime(meal.startTimeMinutes)}
                      onChange={(e) =>
                        updateMeal(idx, { startTimeMinutes: timeToMins(e.target.value) })
                      }
                    />
                    <InputField
                      label="End"
                      type="time"
                      value={minsToTime(meal.endTimeMinutes)}
                      onChange={(e) =>
                        updateMeal(idx, { endTimeMinutes: timeToMins(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {meal.items.map((item) => (
                    <span
                      key={item.name}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink"
                    >
                      {item.name}
                      <button
                        type="button"
                        onClick={() => removeDish(idx, item.name)}
                        aria-label={`Remove ${item.name}`}
                        className="text-muted hover:text-danger"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label={`Add dish to ${dayName(meal.dayOfWeek)} ${meal.category}`}
                    value={newDishInputs[idx] ?? ''}
                    onChange={(e) =>
                      setNewDishInputs((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    placeholder="Add dish..."
                    className="min-h-[38px] flex-1 rounded-[8px] border border-border-control bg-sunken px-2.5 py-1 text-base text-ink sm:text-xs"
                  />
                  <Button size="sm" variant="outline" onClick={() => addDish(idx)}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4">
            <Button variant="outline" size="sm" onClick={() => setStep({ kind: 'idle' })}>
              Discard
            </Button>
            <Button
              size="sm"
              disabled={step.meals.length === 0}
              onClick={() => void handleConfirm()}
            >
              <Check className="h-4 w-4" /> Confirm &amp; Save Weekly Menu
            </Button>
          </div>
        </Card>
      )}

      <SectionHeader title="Saved Mess Menu Documents" />
      {messDocs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No mess documents saved"
          description="Uploaded mess menus remain on your device."
        />
      ) : (
        <div className="divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface">
          {messDocs.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-ink">{doc.displayName}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                  <span className="font-mono-data">{formatBytes(doc.sizeBytes)}</span>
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
