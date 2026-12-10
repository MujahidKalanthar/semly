// SEMLY Phase 3: Secure AI Document Intelligence Edge Function
// - Authenticates requests via Supabase Auth JWT
// - Keeps GEMINI_API_KEY strictly server-side
// - Uses a modular AiProvider interface so OpenRouter or other providers can be added cleanly

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from 'npm:zod@3.24.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Max-Age': '86400',
};

type ExtractionMode = 'academic' | 'mess';

interface ExtractRequestBody {
  mode: ExtractionMode;
  mimeType?: string;
  base64Data?: string;
  textContent?: string;
  contextHint?: string;
}

interface AiProvider {
  readonly name: string;
  extractStructuredJson(params: {
    prompt: string;
    mimeType?: string;
    base64Data?: string;
    textContent?: string;
    responseSchema: Record<string, unknown>;
  }): Promise<unknown>;
}

class GeminiFlashProvider implements AiProvider {
  readonly name = 'gemini-flash';
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fallbackModel: string;

  constructor(apiKey: string, model = 'gemini-3.5-flash-lite', fallbackModel = 'gemini-3.5-flash') {
    this.apiKey = apiKey;
    this.model = model;
    this.fallbackModel = fallbackModel;
  }

  async extractStructuredJson(params: {
    prompt: string;
    mimeType?: string;
    base64Data?: string;
    textContent?: string;
    responseSchema: Record<string, unknown>;
  }): Promise<unknown> {
    const models = [...new Set([this.model, this.fallbackModel].filter(Boolean))];
    let lastError: unknown;
    for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await this.callModel(params, model);
        } catch (error) {
          lastError = error;
          const unavailable = error instanceof ProviderError && error.statusCode === 503;
          const timedOut = error instanceof ProviderError && error.statusCode === 504;
          // A timeout is not useful to retry against the same model; try the
          // configured fallback model once instead.
          if (timedOut) break;
          if (!unavailable) throw error;
          if (attempt === 0) {
            const backoffMs = 800 + Math.floor(Math.random() * 400);
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
          }
        }
      }
    }
    if (lastError instanceof ProviderError && lastError.statusCode === 504) {
      throw new ProviderError(`Gemini timed out on the configured model(s) (${models.join(', ')}). Try again shortly; no extra timetable reread was run.`, 504);
    }
    throw new ProviderError(
      `Gemini is temporarily unavailable on both configured models (${models.join(', ')}). Please retry in a few minutes.`,
      503
    );
  }

  private async callModel(params: {
    prompt: string;
    mimeType?: string;
    base64Data?: string;
    textContent?: string;
    responseSchema: Record<string, unknown>;
  }, model: string): Promise<unknown> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45_000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: params.textContent ? `${params.prompt}\n\nDocument OCR text:\n${params.textContent}` : params.prompt },
                ...(params.mimeType && params.base64Data ? [{
                  inlineData: {
                    mimeType: params.mimeType,
                    data: params.base64Data,
                  },
                }] : []),
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
            temperature: 0.1,
            maxOutputTokens: 16384,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        if (response.status === 429) {
          throw new ProviderError('AI rate limit reached. Please wait a moment and try again.', 429);
        }
        throw new ProviderError(
          `Gemini API error (${response.status}): ${errText.slice(0, 240)}`,
          response.status === 503 ? 503 : response.status >= 500 ? 502 : 400
        );
      }

      const payload = await response.json();
      const candidate = payload?.candidates?.[0];
      const finishReason = typeof candidate?.finishReason === 'string' ? candidate.finishReason : 'unknown';
      const responseParts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
      const rawText = responseParts
        .filter((part: { text?: unknown; thought?: unknown }) => typeof part.text === 'string' && part.thought !== true)
        .map((part: { text: string }) => part.text)
        .join('')
        .trim();
      if (!rawText || typeof rawText !== 'string') {
        throw new ProviderError(`Gemini returned no extraction text (finish reason: ${finishReason}). Try another document or retry.`, 502);
      }

      const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
      try {
        return JSON.parse(cleaned);
      } catch {
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
          try {
            return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
          } catch {
            // The diagnostic below distinguishes a truncated response from other invalid JSON.
          }
        }
        console.warn('Gemini extraction JSON parse failed', { model: this.model, finishReason, outputChars: cleaned.length });
        if (finishReason === 'MAX_TOKENS') {
          throw new ProviderError('Gemini stopped before completing the extraction JSON. The document produced more than the 16,384-token output limit; try a smaller document or upload separate timetable pages.', 502);
        }
        throw new ProviderError(`Gemini returned invalid JSON (finish reason: ${finishReason}, output length: ${cleaned.length}). Retry once; if it repeats, use a clearer or smaller document.`, 502);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ProviderError('AI extraction timed out. Try a clearer or smaller file.', 504);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

class OpenRouterProvider implements AiProvider {
  readonly name = 'openrouter';
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string, model = 'google/gemma-4-31b-it:free') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async extractStructuredJson(params: {
    prompt: string;
    mimeType: string;
    base64Data: string;
    responseSchema: Record<string, unknown>;
  }): Promise<unknown> {
    if (params.mimeType === 'application/pdf') {
      throw new ProviderError(
        'OpenRouter vision models only support images (PNG/JPG/WEBP). Use Gemini for PDFs or upload a screenshot.',
        400
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45_000);

    try {
      const makeRequest = (includeResponseFormat: boolean) =>
        fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
            'X-Title': 'SEMLY',
          },
          body: JSON.stringify({
            model: this.model,
            temperature: 0.1,
            ...(includeResponseFormat ? { response_format: { type: 'json_object' } } : {}),
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: `${params.prompt}\n\nReturn ONLY a single valid JSON object (no markdown, no explanation) matching this JSON Schema:\n${JSON.stringify(params.responseSchema)}`,
                  },
                  {
                    type: 'image_url',
                    image_url: {
                      url: `data:${params.mimeType};base64,${params.base64Data}`,
                    },
                  },
                ],
              },
            ],
          }),
        });

      let response = await makeRequest(true);
      if (response.status === 400) {
        // Some free OpenRouter models reject response_format; retry without it.
        response = await makeRequest(false);
      }

      if (!response.ok) {
        const errText = await response.text();
        if (response.status === 429) {
          throw new ProviderError('OpenRouter rate limit reached. Please wait a moment and retry.', 429);
        }
        throw new ProviderError(
          `OpenRouter API error (${response.status}): ${errText.slice(0, 240)}`,
          response.status >= 500 ? 502 : 400
        );
      }

      const payload = await response.json();
      const rawText = payload?.choices?.[0]?.message?.content;
      if (!rawText || typeof rawText !== 'string') {
        throw new ProviderError('OpenRouter returned an empty response.', 502);
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      const jsonSlice =
        firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;

      try {
        return JSON.parse(jsonSlice);
      } catch {
        throw new ProviderError('OpenRouter returned malformed JSON output.', 502);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ProviderError('AI extraction timed out. Try a clearer or smaller image.', 504);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

class GroqProvider implements AiProvider {
  readonly name = 'groq';
  private readonly apiKey: string;
  private readonly visionModel: string;
  private readonly textModel: string;

  constructor(
    apiKey: string,
    visionModel = 'meta-llama/llama-4-scout-17b-16e-instruct',
    textModel = 'openai/gpt-oss-120b'
  ) {
    this.apiKey = apiKey;
    this.visionModel = visionModel;
    this.textModel = textModel;
  }

  async extractStructuredJson(params: {
    prompt: string;
    mimeType?: string;
    base64Data?: string;
    textContent?: string;
    responseSchema: Record<string, unknown>;
  }): Promise<unknown> {
    if (!params.textContent && params.mimeType === 'application/pdf') {
      throw new ProviderError(
        'Groq text/vision pipeline only supports images (PNG/JPG/WEBP). Please screenshot your PDF page and upload the image.',
        400
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45_000);

    try {
      const makeTextRequest = (modelId: string, includeResponseFormat: boolean) =>
        fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: modelId,
            temperature: 0.1,
            max_completion_tokens: 4096,
            ...(includeResponseFormat ? { response_format: { type: 'json_object' } } : {}),
            messages: [
              {
                role: 'user',
                content: `${params.prompt}\n\nDocument OCR Text:\n"""\n${params.textContent}\n"""\n\nReturn ONLY a single valid JSON object (no markdown, no explanation) matching this JSON Schema:\n${JSON.stringify(params.responseSchema)}`,
              },
            ],
          }),
        });

      const makeVisionRequest = (modelId: string, includeResponseFormat: boolean) =>
        fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: modelId,
            temperature: 0.1,
            max_completion_tokens: 4096,
            ...(includeResponseFormat ? { response_format: { type: 'json_object' } } : {}),
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: `${params.prompt}\n\nReturn ONLY a single valid JSON object (no markdown, no explanation) matching this JSON Schema:\n${JSON.stringify(params.responseSchema)}`,
                  },
                  {
                    type: 'image_url',
                    image_url: {
                      url: `data:${params.mimeType};base64,${params.base64Data}`,
                    },
                  },
                ],
              },
            ],
          }),
        });

      const discoverVisionModel = async (): Promise<{ picked: string | null }> => {
        const res = await fetch('https://api.groq.com/openai/v1/models', {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${this.apiKey}` },
        });
        if (!res.ok) return { picked: null };
        const json = (await res.json()) as { data?: Array<{ id: string }> };
        const ids = (json.data ?? []).map((m) => m.id);
        const visionKeywords = ['vision', 'scout', 'maverick', 'llama-4', 'pixtral', 'qwen-vl'];
        const picked =
          ids.find((id) => visionKeywords.some((kw) => id.toLowerCase().includes(kw))) ?? null;
        return { picked };
      };

      let response: Response;
      if (params.textContent) {
        response = await makeTextRequest(this.textModel, true);
        if (response.status === 400) {
          response = await makeTextRequest(this.textModel, false);
        }
      } else {
        let activeModel = this.visionModel;
        response = await makeVisionRequest(activeModel, true);

        if (response.status === 404) {
          const { picked } = await discoverVisionModel();
          if (picked && picked !== activeModel) {
            activeModel = picked;
            response = await makeVisionRequest(activeModel, true);
          } else {
            throw new ProviderError(
              'NEEDS_OCR: No vision model is enabled on this Groq account; client OCR fallback required.',
              422
            );
          }
        }

        if (response.status === 400) {
          response = await makeVisionRequest(activeModel, false);
        }
      }

      if (!response.ok) {
        const errText = await response.text();
        if (response.status === 429) {
          throw new ProviderError('Groq rate limit reached. Please wait a moment and retry.', 429);
        }
        throw new ProviderError(
          `Groq API error (${response.status}): ${errText.slice(0, 240)}`,
          response.status >= 500 ? 502 : 400
        );
      }

      const payload = await response.json();
      const rawText = payload?.choices?.[0]?.message?.content;
      if (!rawText || typeof rawText !== 'string') {
        throw new ProviderError('Groq returned an empty response.', 502);
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      const jsonSlice =
        firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;

      try {
        return JSON.parse(jsonSlice);
      } catch {
        throw new ProviderError('Groq returned malformed JSON output.', 502);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ProviderError('Groq extraction timed out. Try a clearer or smaller image.', 504);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

class ProviderError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
  }
}

function getAiProvider(): AiProvider {
  const providerEnv = Deno.env.get('AI_PROVIDER')?.trim().toLowerCase();
  const groqKey = Deno.env.get('GROQ_API_KEY')?.trim();
  const orKey = Deno.env.get('OPENROUTER_API_KEY')?.trim();
  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();

  if (providerEnv === 'groq') {
    if (!groqKey) {
      throw new ProviderError('GROQ_API_KEY is not configured on the Supabase Edge Function.', 503);
    }
    const groqModel =
      Deno.env.get('GROQ_VISION_MODEL')?.trim() || 'meta-llama/llama-4-scout-17b-16e-instruct';
    const groqTextModel = Deno.env.get('GROQ_TEXT_MODEL')?.trim() || 'openai/gpt-oss-120b';
    return new GroqProvider(groqKey, groqModel, groqTextModel);
  }

  if (providerEnv === 'openrouter') {
    if (!orKey) {
      throw new ProviderError(
        'OPENROUTER_API_KEY is not configured on the Supabase Edge Function.',
        503
      );
    }
    const orModel = Deno.env.get('OPENROUTER_MODEL')?.trim() || 'google/gemma-4-31b-it:free';
    return new OpenRouterProvider(orKey, orModel);
  }

  if (providerEnv && providerEnv !== 'gemini') {
    throw new ProviderError(`Unsupported AI_PROVIDER "${providerEnv}". Use gemini, openrouter, or groq.`, 503);
  }
  if (!geminiKey) {
    throw new ProviderError(
      'GEMINI_API_KEY is not configured on the Supabase Edge Function. Set it with `supabase secrets set GEMINI_API_KEY=...`.',
      503
    );
  }
  const model = Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-3.5-flash-lite';
  const fallbackModel = Deno.env.get('GEMINI_FALLBACK_MODEL')?.trim() || 'gemini-3.5-flash';
  return new GeminiFlashProvider(geminiKey, model, fallbackModel);
}

const timeSchema = z.number().int().min(0).max(1440);
const sessionSchema = z.object({
  subjectCode: z.string().default(''), subjectName: z.string().trim().min(1),
  instructor: z.string().default(''), dayOfWeek: z.number().int().min(1).max(7),
  startTimeMinutes: timeSchema.max(1439), endTimeMinutes: timeSchema.min(1),
  sessionType: z.enum(['LECTURE', 'LAB', 'TUTORIAL', 'ELECTIVE']), room: z.string().default(''),
  sectionTag: z.string().default(''), labGroupTag: z.string().default(''), electiveTag: z.string().default(''),
  isElective: z.boolean().default(false), isUncertain: z.boolean().default(false),
  uncertaintyReason: z.string().default(''), notes: z.string().default(''),
});
const academicResultSchema = z.object({
  rawSummary: z.string().default(''), detectedSections: z.array(z.string()).default([]),
  detectedLabGroups: z.array(z.string()).default([]), detectedElectives: z.array(z.string()).default([]),
  detectedMinors: z.array(z.string()).default([]), ambiguities: z.array(z.string()).default([]),
  clarificationQuestions: z.array(z.object({ id: z.string().min(1), prompt: z.string().min(1),
    category: z.string().default('OTHER'), options: z.array(z.string()).default([]), subjectCodes: z.array(z.string()).default([]), allowMultiple: z.boolean().default(false) })).default([]),
  sessions: z.array(sessionSchema).max(500).default([]),
});
const messResultSchema = z.object({
  summary: z.string().default(''), uncertainEntries: z.array(z.string()).default([]),
  meals: z.array(z.object({ dayOfWeek: z.number().int().min(1).max(7),
    category: z.enum(['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER']),
    startTimeMinutes: timeSchema.max(1439), endTimeMinutes: timeSchema.min(1),
    isUncertain: z.boolean().default(false), notes: z.string().default(''),
    items: z.array(z.object({ name: z.string().trim().min(1), isSpecial: z.boolean().default(false), isVeg: z.boolean().default(true) })).max(40).default([]),
  })).max(28).default([]),
});

function validateExtraction(mode: ExtractionMode, value: unknown): unknown {
  const parsed = (mode === 'academic' ? academicResultSchema : messResultSchema).safeParse(value);
  if (!parsed.success) {
    throw new ProviderError(`AI returned invalid structured data: ${parsed.error.issues[0]?.message ?? 'schema validation failed'}`, 502);
  }
  const entries = mode === 'academic' ? (parsed.data as z.infer<typeof academicResultSchema>).sessions : (parsed.data as z.infer<typeof messResultSchema>).meals;
  for (const entry of entries) {
    if (entry.endTimeMinutes <= entry.startTimeMinutes) {
      throw new ProviderError('AI returned an entry with an invalid duration. Please retry or correct the document.', 502);
    }
  }
  return parsed.data;
}

function payloadMatchesMime(mimeType: string, base64Data: string): boolean {
  try {
    const signature = atob(base64Data.slice(0, 24));
    const bytes = [...signature].map((char) => char.charCodeAt(0));
    if (mimeType === 'application/pdf') return signature.startsWith('%PDF-');
    if (mimeType === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
    if (mimeType === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (mimeType === 'image/webp') return signature.startsWith('RIFF') && signature.slice(8, 12) === 'WEBP';
    return false;
  } catch {
    return false;
  }
}

const ACADEMIC_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    rawSummary: { type: 'STRING' },
    detectedSections: { type: 'ARRAY', items: { type: 'STRING' } },
    detectedLabGroups: { type: 'ARRAY', items: { type: 'STRING' } },
    detectedElectives: { type: 'ARRAY', items: { type: 'STRING' } },
    detectedMinors: { type: 'ARRAY', items: { type: 'STRING' } },
    ambiguities: { type: 'ARRAY', items: { type: 'STRING' } },
    clarificationQuestions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          prompt: { type: 'STRING' },
          category: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          subjectCodes: { type: 'ARRAY', items: { type: 'STRING' } },
          allowMultiple: { type: 'BOOLEAN' },
        },
        required: ['id', 'prompt', 'category', 'options', 'subjectCodes', 'allowMultiple'],
      },
    },
    sessions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          subjectCode: { type: 'STRING' },
          subjectName: { type: 'STRING' },
          instructor: { type: 'STRING' },
          dayOfWeek: { type: 'INTEGER' },
          startTimeMinutes: { type: 'INTEGER' },
          endTimeMinutes: { type: 'INTEGER' },
          sessionType: { type: 'STRING' },
          room: { type: 'STRING' },
          sectionTag: { type: 'STRING' },
          labGroupTag: { type: 'STRING' },
          electiveTag: { type: 'STRING' },
          isElective: { type: 'BOOLEAN' },
          isUncertain: { type: 'BOOLEAN' },
          uncertaintyReason: { type: 'STRING' },
          notes: { type: 'STRING' },
        },
        required: [
          'subjectCode',
          'subjectName',
          'dayOfWeek',
          'startTimeMinutes',
          'endTimeMinutes',
          'sessionType',
          'room',
          'sectionTag',
          'labGroupTag',
          'isElective',
          'isUncertain',
        ],
      },
    },
  },
  required: [
    'rawSummary',
    'detectedSections',
    'detectedLabGroups',
    'detectedElectives',
    'ambiguities',
    'clarificationQuestions',
    'sessions',
  ],
};

const MESS_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    uncertainEntries: { type: 'ARRAY', items: { type: 'STRING' } },
    meals: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          dayOfWeek: { type: 'INTEGER' },
          category: { type: 'STRING' },
          startTimeMinutes: { type: 'INTEGER' },
          endTimeMinutes: { type: 'INTEGER' },
          isUncertain: { type: 'BOOLEAN' },
          notes: { type: 'STRING' },
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                isSpecial: { type: 'BOOLEAN' },
                isVeg: { type: 'BOOLEAN' },
              },
              required: ['name', 'isSpecial', 'isVeg'],
            },
          },
        },
        required: ['dayOfWeek', 'category', 'startTimeMinutes', 'endTimeMinutes', 'isUncertain', 'items'],
      },
    },
  },
  required: ['summary', 'uncertainEntries', 'meals'],
};

function buildPrompt(mode: ExtractionMode, contextHint: string): string {
  if (mode === 'academic') {
    return `
You are analyzing a university academic timetable document (image or PDF). First infer the document's own row/column layout and read its day and time headers. If it has a legend, use it to map course codes, suffixes, and symbols to meanings. Only scheduled cells define meetings; legend workload totals are not additional meetings.
Student context: ${contextHint || 'None provided'}

Extract all visible class sessions and identify ambiguities carefully:
1. For each session, provide dayOfWeek (1=Monday .. 7=Sunday), startTimeMinutes and endTimeMinutes (minutes from midnight, e.g. 9:00 AM = 540, 2:30 PM = 870).
Before extracting sessions, identify every weekday header present in the schedule. For a weekday-by-time grid, map each occupied cell to the weekday of its row (or column, according to the printed layout); never assign every cell to the first weekday. Include all occupied weekdays and leave genuinely empty days without sessions. Verify the weekday distribution against the visual grid before returning JSON.
2. Classify sessionType strictly as one of: LECTURE, LAB, TUTORIAL, ELECTIVE.
3. Treat each distinct course occurrence in a cell as a separate candidate session. Preserve any documented lecture/tutorial/practical suffix. A cell may list parallel section or group alternatives: extract each separately and do not combine distinct courses or groups.
4. Many university tables encode each cell like COURSECODE(TYPE) SECTION ROOM, and provide a subject-code legend elsewhere. Parse each part separately: COURSECODE is the subject code (map its name using the legend); (L) means LECTURE, (T) means TUTORIAL, and (P) means LAB/PRACTICAL; the following department/section token is sectionTag; the final location token is room. The exact tokens and layout vary, so infer their roles from the cell and headings. For practicals, the section/group token can differ from lecture/tutorial sections and the room may be omitted; record that token as labGroupTag (and sectionTag only if the document explicitly identifies it as a section), leaving room blank when absent. Never treat the practical's section/group token as a room or assume it matches the lecture section.
5. Merge adjacent time cells only when the same course, section, group, and meeting type clearly continue across them. Never extend a session into an adjacent cell assigned to another course, section, or group.
6. Detect sections, group splits, elective alternatives, and symbol-defined placeholders only when they actually appear in this document. If the legend explicitly defines a marker as a reserved minor slot, represent it as subjectCode "", subjectName "Minor (confirm details)", notes containing "MINOR_PLACEHOLDER", and isUncertain=true; ask the student what applies and never invent a course name.
7. If multiple lecture/tutorial sections are shown, ask which applies even when student context mentions a section; context is a hint, not confirmation. If practical/lab section tokens differ or multiple lab groups appear, ask a separate lab-section question as well, even if a lecture section was selected. Group assignment can differ by course: set subjectCodes to the affected subject code(s). Ask elective/minor questions only when alternatives or a reserved slot are visible. Include exact course codes in options where useful. Ask only questions supported by this document.
8. Set allowMultiple=true only when multiple choices can actually apply to that question.
9. Never invent missing classes or rooms. If text is blurry or ambiguous, set isUncertain=true and explain in uncertaintyReason.
`.trim();
  }

  return `
You are analyzing a college hostel mess menu document (image or PDF).
Context: ${contextHint || 'None provided'}

Extract the weekly or daily meal schedule:
1. For each meal, provide dayOfWeek (1=Monday .. 7=Sunday) and category strictly as one of: BREAKFAST, LUNCH, SNACKS, DINNER.
2. Convert printed meal timings to minutes from midnight. If timings are not printed, use sensible defaults (Breakfast 450-570, Lunch 750-870, Snacks 1005-1065, Dinner 1170-1290).
3. Extract every dish item with name, isSpecial (true if marked special/festive/dessert), and isVeg (false if chicken, egg, fish, mutton, or meat; otherwise true).
4. Flag blurry, illegible, or ambiguous entries in uncertainEntries and set isUncertain=true on affected meals instead of guessing.
`.trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Use POST for document extraction.' }), { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json', Allow: 'POST, OPTIONS' } });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authentication required.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const contentLength = Number(req.headers.get('content-length') ?? 0);
    if (contentLength > 21 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'Request is too large. Upload a smaller image or compressed PDF (15 MB maximum).'}), { status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const rawBody = await req.text();
    if (rawBody.length > 21 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'Request is too large. Upload a smaller image or compressed PDF (15 MB maximum).'}), { status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    let body: Partial<ExtractRequestBody>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad object');
      body = parsed;
    } catch { throw new ProviderError('Request body must be a JSON object.', 400); }
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    const hasImage = typeof body.mimeType === 'string' && typeof body.base64Data === 'string' && Boolean(body.mimeType && body.base64Data);
    const hasText = typeof body.textContent === 'string' && body.textContent.trim().length > 0;
    if ((body.mimeType || body.base64Data) && (!hasImage || !allowedTypes.includes(body.mimeType!) || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.base64Data!) || body.base64Data!.length > 20 * 1024 * 1024)) {
      throw new ProviderError('Unsupported or invalid document payload. Use a PNG, JPG, WEBP, or PDF up to 15 MB.', 400);
    }
    if (hasImage && !payloadMatchesMime(body.mimeType!, body.base64Data!)) {
      throw new ProviderError('The file contents do not match the selected document format. Re-select a PNG, JPG, WEBP, or PDF.', 400);
    }
    if (hasText && (body.textContent!.length > 100_000 || hasImage)) {
      throw new ProviderError('OCR text is too long or cannot be combined with a file payload.', 400);
    }
    if (body.contextHint !== undefined && (typeof body.contextHint !== 'string' || body.contextHint.length > 1000)) {
      throw new ProviderError('Context hint is too long.', 400);
    }
    if ((body.mode !== 'academic' && body.mode !== 'mess') || (!hasImage && !hasText)) {
      return new Response(
        JSON.stringify({
          error: 'Invalid request payload: mode and either (mimeType + base64Data) or textContent are required.',
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const provider = getAiProvider();
    const extractionParams = {
      prompt: buildPrompt(body.mode, body.contextHint ?? ''),
      mimeType: body.mimeType,
      base64Data: body.base64Data,
      textContent: body.textContent,
      responseSchema: body.mode === 'academic' ? ACADEMIC_RESPONSE_SCHEMA : MESS_RESPONSE_SCHEMA,
    };
    let extracted = await provider.extractStructuredJson(extractionParams);
    let validated = validateExtraction(body.mode, extracted);
    return new Response(
      JSON.stringify({
        provider: provider.name,
        mode: body.mode,
        data: validated,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    if (err instanceof ProviderError) {
      return new Response(
        JSON.stringify({
          error: err.message,
          code: err.message.includes('not configured') ? 'AI_NOT_CONFIGURED' : 'AI_PROVIDER_ERROR',
        }),
        {
          status: err.statusCode,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
