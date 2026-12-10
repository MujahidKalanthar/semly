import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';
import {
  AiMessExtractionSchema,
  AiTimetableExtractionSchema,
  type AiMessExtraction,
  type AiTimetableExtraction,
} from '@/services/aiValidation';
import { prepareDocumentForAi } from '@/services/documentPrep';

export interface AiExtractionMeta {
  provider: string;
}

async function extractTextLocallyWithOcr(blob: Blob): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const {
      data: { text },
    } = await worker.recognize(blob);
    return text.trim();
  } finally {
    await worker.terminate();
  }
}

async function invokeAiExtract(params: {
  mode: 'academic' | 'mess';
  blob: Blob;
  mimeType: string;
  contextHint: string;
}): Promise<{ provider: string; data: unknown }> {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use AI extraction.'
    );
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client unavailable.');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error('Please sign in (Profile -> Sign In) to process documents with AI.');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('You are offline. Connect to the internet to run AI extraction.');
  }

  const prepared = await prepareDocumentForAi(params.blob, params.mimeType);

  const callEdge = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke('ai-extract', { body });
    if (error) {
      let detailedMessage = error.message || 'AI extraction request failed.';
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const errBody = (await ctx.json()) as { error?: string; message?: string };
          if (errBody?.error) {
            detailedMessage = errBody.error;
          } else if (errBody?.message) {
            detailedMessage = errBody.message;
          }
        } catch {
          // Fallback to default error message
        }
      }
      throw new Error(detailedMessage);
    }
    return data;
  };

  let data: unknown;
  try {
    data = await callEdge({
      mode: params.mode,
      mimeType: prepared.mimeType,
      base64Data: prepared.base64Data,
      contextHint: params.contextHint,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('NEEDS_OCR') && params.mimeType !== 'application/pdf') {
      const ocrText = await extractTextLocallyWithOcr(params.blob);
      if (!ocrText) {
        throw new Error(
          'Could not read text from this image using local OCR. Please upload a clearer, higher-contrast screenshot.'
        );
      }
      data = await callEdge({
        mode: params.mode,
        textContent: ocrText,
        contextHint: params.contextHint,
      });
    } else {
      throw err;
    }
  }

  if (!data || typeof data !== 'object' || !('data' in data)) {
    throw new Error('Unexpected response from AI extraction service.');
  }

  const typed = data as { provider?: string; data: unknown; error?: string };
  if (typed.error) {
    throw new Error(typed.error);
  }

  return {
    provider: typed.provider ?? 'groq',
    data: typed.data,
  };
}

export async function extractAcademicTimetableWithAi(params: {
  blob: Blob;
  mimeType: string;
  studentContextHint: string;
}): Promise<{ extraction: AiTimetableExtraction; meta: AiExtractionMeta }> {
  const res = await invokeAiExtract({
    mode: 'academic',
    blob: params.blob,
    mimeType: params.mimeType,
    contextHint: params.studentContextHint,
  });

  const parsed = AiTimetableExtractionSchema.safeParse(res.data);
  if (!parsed.success) {
    throw new Error(
      `AI returned an invalid timetable structure: ${parsed.error.issues[0]?.message ?? 'Validation failed'}`
    );
  }

  return {
    extraction: parsed.data,
    meta: { provider: res.provider },
  };
}

export async function extractMessMenuWithAi(params: {
  blob: Blob;
  mimeType: string;
  contextHint: string;
}): Promise<{ extraction: AiMessExtraction; meta: AiExtractionMeta }> {
  const res = await invokeAiExtract({
    mode: 'mess',
    blob: params.blob,
    mimeType: params.mimeType,
    contextHint: params.contextHint,
  });

  const parsed = AiMessExtractionSchema.safeParse(res.data);
  if (!parsed.success) {
    throw new Error(
      `AI returned an invalid mess menu structure: ${parsed.error.issues[0]?.message ?? 'Validation failed'}`
    );
  }

  return {
    extraction: parsed.data,
    meta: { provider: res.provider },
  };
}
