# SEMLY

SEMLY is a local first student planner with optional Supabase sign in and sync. Academic timetables and mess menus can be extracted from documents with authenticated Gemini processing.

## Run the web app

1. Install Node.js and the Supabase CLI.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the Supabase project's API settings. These are client configuration values; never put provider secrets here.
3. Run `npm install` and `npm run dev`.

The app works locally without document upload or an account. AI extraction requires an online connection and a signed-in Supabase user.

## Gemini document processing

The browser keeps the original file in local storage. It sends a size-limited, compressed copy to the authenticated `ai-extract` Supabase Edge Function for temporary processing. The function calls Gemini and returns validated structured data. Confirmed timetable/menu data is stored through SEMLY's existing local storage and sync pipeline. Original documents are not uploaded to Supabase Storage.

Configure a Gemini API key in Google AI Studio. In the Supabase dashboard for project `flqqreptrsghslxcuqph`, open **Edge Functions → Secrets** and add:

- `GEMINI_API_KEY` — the private key from Google AI Studio
- `AI_PROVIDER` — `gemini` (optional; Gemini is the default)
- `GEMINI_MODEL` — `gemini-3.5-flash-lite` (optional; this is the default model)
- `GEMINI_FALLBACK_MODEL` — `gemini-3.5-flash` (optional; tried after bounded retries on a Gemini 503)

Deploy from the repository root after installing and logging in to the Supabase CLI:

```powershell
supabase login
supabase link --project-ref flqqreptrsghslxcuqph
supabase db push --project-ref flqqreptrsghslxcuqph
supabase functions deploy ai-extract --project-ref flqqreptrsghslxcuqph
```

Migration `202612080003_ai_session_details.sql` adds per-session faculty and elective labels to Supabase timetable entries. The Edge Function has JWT verification enabled in `supabase/config.toml` and also validates the user session itself.

## Verify real AI is configured

Sign in to the app, open **Academic → Upload** or **Mess → Smart Menu Upload**, and process a supported PNG, JPG, WEBP, or PDF. A valid Gemini response will show an editable extraction preview. Missing configuration is returned as a visible `GEMINI_API_KEY is not configured` error; extraction is never replaced with mock data.

The Gemini API receives document contents for processing. Google's current terms say free tier content may be used to improve products, while paid tier prompts/files and responses are not used for that purpose. Review the current [Gemini API tier details](https://ai.google.dev/gemini-api/docs/pricing/) and [API terms](https://ai.google.dev/gemini-api/terms) for the account configured on Supabase before processing sensitive documents.
