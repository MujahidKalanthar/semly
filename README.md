<div align="center">

<img src="./docs/assets/semly-readme-logo.png" alt="SEMLY Logo" width="596" />

**Local-first student productivity platform for academic timetables, deterministic attendance tracking, academic calendars, and college mess management.**

[![React](https://img.shields.io/badge/React-19-252720?style=flat-square&logo=react&logoColor=F2F0E6)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-252720?style=flat-square&logo=typescript&logoColor=F2F0E6)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-4D5E37?style=flat-square&logo=vite&logoColor=FFFFFF)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-4D5E37?style=flat-square&logo=tailwindcss&logoColor=FFFFFF)](https://tailwindcss.com/)
[![Capacitor](https://img.shields.io/badge/Capacitor-7-4D5E37?style=flat-square&logo=capacitor&logoColor=FFFFFF)](https://capacitorjs.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS_%2B_Edge-285F42?style=flat-square&logo=supabase&logoColor=FFFFFF)](https://supabase.com/)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-8A4F37?style=flat-square)](#deployment)

[Overview](#overview) · [Architecture](#architecture) · [Core Modules](#core-modules) · [AI Extraction Pipeline](#ai-document-intelligence) · [Getting Started](#getting-started) · [Deployment](#deployment)

</div>

---

## Overview

**SEMLY** is a cross-platform academic companion engineered for university students who deal with complex multi-section timetables, strict 75% attendance thresholds, separate theory/lab eligibility requirements, frequent schedule exceptions, and rotating hostel mess menus.

Unlike cloud-only planners that break in lecture halls with poor signal or delegate attendance math to an LLM, SEMLY is built around four non-negotiable engineering principles:

1. **Local-First Operations:** The app reads and writes directly to **IndexedDB** (Web/PWA) or **Capacitor SQLite** (Android/iOS). Internet connectivity is only required for optional cloud sync, AI document extraction, and submitting issue reports.
2. **Privacy-First Document Handling:** Original uploaded timetable and mess-menu images/PDFs **never leave the student's device**. Only student-confirmed structured records are synced to Supabase PostgreSQL.
3. **Deterministic Business Logic:** Attendance percentages, recovery counts, safe-to-miss margins, and eligibility checks are computed strictly by pure TypeScript domain functions—never by an AI model.
4. **Warm Editorial Minimalism:** A calm, high-contrast light/dark design system built around tactile paper surfaces (`#F4F2EB` / `#151712`), olive-sage accents (`#4D5E37`), and accessible typography (`Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`).

---

## Core Modules

| Module | Capabilities |
| :--- | :--- |
| **Home Dashboard** | Daily overview showing today's schedule, next upcoming class, daily attendance check-in status, academic exceptions, at-risk subject alerts (excluding exempt courses), today's mess meals, and favourite dish matches. |
| **Academic & Timetables** | Weekly and daily timetable views, manual subject/session CRUD, **attendance exemption toggle** per subject, AI timetable upload, **versioned timetables with explicit effective dates** (preserving historical attendance across semester changes), and academic calendar exception management (holidays, exams, cancellations, rescheduled & special classes). |
| **Attendance Engine** | Independent subject-wise tracking with a configurable eligibility threshold (default **75%**). Separates **physical attendance** from **institutionally credited attendance**, supports multi-period session weights (e.g., 2-period labs), tracks **Theory** and **Laboratory** attendance independently per subject, keeps a correction audit trail, and surfaces incomplete check-in days without auto-marking absences. |
| **Mess Management** | Separate workflow for Breakfast, Lunch, Snacks, and Dinner. Today and weekly views, AI menu extraction with editable preview, manual dish/timing editing, favourite dish tagging, and automatic matching against upcoming meals. |
| **Notifications** | Two selectable modes powered by Capacitor Local Notifications on native devices: **`MORNING_DIGEST`** (one quiet daily summary generated from the saved timetable and mess menu, respecting holidays/cancellations) or **`INDIVIDUAL_REMINDERS`** (configurable `5/10/15/30 min` lead times before classes and meals). Silent mode is enabled by default. |
| **Profile, Auth & Support** | Academic year (`YYYY–YYYY`) and semester (`Semester 1–8`) setup, visual onboarding carousel (`OnboardingCarousel.tsx`), inline authentication modal with strict 12+ character password policy, bidirectional cloud sync status & conflict resolution, theme switcher (`System / Light / Dark`), contextual onboarding tip reset, and a built-in **Report an Issue** form delivered securely via Resend. |
| **Android In-App Updates** | Custom Capacitor Android APK self-update checker (`AppUpdatePlugin.java` + `appUpdateService.ts`) that strictly validates remote `config.json` via Zod, compares authoritative Android `versionCode`, enforces HTTPS download URLs and SHA-256 digest checks, supports optional or mandatory releases via `UpdateBottomSheet.tsx`, and runs a GitHub Actions manifest validator on every `config.json` change. |

---

## Architecture

SEMLY follows a clean layered architecture separating presentation, deterministic domain logic, platform storage adapters, and optional cloud services.

```mermaid
flowchart TB
  subgraph Client["Cross-Platform Client (Web / PWA / Capacitor Android)"]
    UI["Pages & Feature Modules\nHome · Academic · Attendance · Mess · Profile"]
    Store["State & Actions\nsrc/hooks/useSemlyStore.tsx"]
    Domain["Deterministic Domain Engine\nattendanceEngine.ts · messMatcher.ts"]
    Service["Application Services\nsemlyService.ts · notificationService.ts · aiClient.ts"]
    Sync["Bidirectional Sync Engine\nsyncService.ts (idempotent + conflict detection)"]
    Adapter["Storage Abstraction\nSemlyStorageAdapter"]
    IDB["IndexedDB + Blob Store\n(Web / PWA)"]
    SQLite["Capacitor SQLite + Filesystem\n(Android / iOS)"]
  end

  subgraph Cloud["Supabase Backend (Optional for Offline Use)"]
    Auth["Supabase Auth\nEmail/Password · Brevo SMTP Reset"]
    PG["PostgreSQL + Row Level Security\nComposite FKs (user_id, id)"]
    FnAI["Edge Function: ai-extract\nJWT Verified · Zod Schema"]
    FnSup["Edge Function: support-report\nRate Limited · HTML Sanitized"]
  end

  subgraph External["External Services (Server-Side Only)"]
    AI["AI Provider Abstraction\nGemini Flash / OpenRouter / Groq"]
    Resend["Resend API\nBug & Support Reports"]
    Brevo["Brevo SMTP Relay\nPassword Recovery Emails"]
  end

  UI --> Store
  Store --> Domain
  Store --> Service
  Service --> Adapter
  Adapter --> IDB
  Adapter --> SQLite
  Store --> Sync
  Sync <--> PG
  Store <--> Auth
  Auth --> Brevo
  Service --> FnAI
  UI --> FnSup
  FnAI --> AI
  FnSup --> Resend
```

### Key Architectural Decisions

- **Local-First Single Source of Truth:** All mutations write immediately to the local adapter and enqueue sync metadata. Cloud synchronization pulls remote deltas, pushes queued mutations idempotently, and surfaces explicit **Local vs. Cloud conflict resolution** rather than silently overwriting attendance history.
- **Non-Destructive Timetable Versioning:** Each timetable belongs to a `TimetableVersion` with an `effectiveFromDateKey`. Uploading a revised schedule for next week activates on that future date while keeping past attendance bound to the prior schedule.
- **Safe Historical Classification:** Existing `AttendanceRecord` rows created before separate Theory/Lab tracking was added are classified dynamically via `TimetableEntry.sessionType` (`LAB` vs. non-`LAB`) inside `classifyRecordCategory()`—avoiding destructive retroactive migrations.
- **Original Documents Stay Local:** Uploaded images and PDFs are stored as local blobs (separate from structured metadata tables) and previewed via object URLs with proper `URL.revokeObjectURL` cleanup inside `DocumentPreviewViewer.tsx`.

---

## AI Document Intelligence

Both academic timetables and mess menus run through separate, schema-validated extraction workflows backed by the authenticated `supabase/functions/ai-extract` Edge Function.

```mermaid
flowchart LR
  Upload["Upload Image / PDF\n(Stored Locally Only)"] --> Prep["Client Image Prep\ndocumentPrep.ts"]
  Prep --> Edge["Edge Function\nai-extract (JWT Auth)"]
  Edge --> Provider{"Configured Provider\nGemini / OpenRouter / Groq"}
  Provider -- "422 NEEDS_OCR\n(no vision model)" --> OCR["Local OCR Fallback\ntesseract.js (in-browser)"]
  OCR --> Edge
  Provider --> Zod["Strict Zod Validation\naiValidation.ts"]
  Zod --> Clarify["Dynamic Clarification\n(sections, lab groups, electives)"]
  Clarify --> Review["Side-by-Side Editable Review\nDesktop Split / Mobile Tabs"]
  Review --> Date["Effective Date Selection\n(Timetable Versioning)"]
  Date --> Save["Save to Local DB & Queue Sync"]
```

### Highlights
- **Dynamic Contextual Clarification:** Rather than forcing every student through a static questionnaire, the AI analyzes the actual uploaded document and generates clarification questions only for detected ambiguities (e.g., multiple sections, lab batches, electives, or minors).
- **Provider Abstraction:** `ai-extract` supports **Gemini Flash** (default `gemini-3.5-flash-lite` with fallback `gemini-3.5-flash`), **OpenRouter**, and **Groq** (`openai/gpt-oss-120b` paired with client-side `tesseract.js` OCR fallback when no vision model is enabled on the account).
- **Verification-First Review UI:** Both [AcademicAiWorkflow.tsx](./src/features/academic/AcademicAiWorkflow.tsx) and [MessAiWorkflow.tsx](./src/features/mess/MessAiWorkflow.tsx) display the **original zoomable document** (`50%–300%`, scrollable, PDF viewer) side-by-side with the **editable structured output** on desktop (and tabbed on mobile). Rows with missing subjects, invalid time ranges, missing rooms, or uncertain flags are highlighted, and confirmation is blocked until invalid rows are fixed.

---

## Deterministic Attendance Engine

All attendance math lives in [src/domain/attendanceEngine.ts](./src/domain/attendanceEngine.ts) and is covered by unit tests in [attendanceEngine.test.ts](./src/domain/attendanceEngine.test.ts).

### Tracked States
`ATTENDED` (physically attended & credited) · `ATTENDANCE_NOT_TAKEN` (physically attended, not credited) · `MISSED` · `UNCERTAIN` · `PENDING` · `CANCELLED` · `RESCHEDULED`

### Formulas (per subject & independently per Theory / Lab component)

Given target threshold $T \in (0, 1)$ (default $T = 0.75$), eligible conducted units $C$, and institutionally credited units $A$:

- **Percentage:**
  $$P = \begin{cases} 100\% & \text{if } C = 0 \\ \frac{A}{C} \times 100 & \text{if } C > 0 \end{cases}$$
- **Classes required to reach threshold** (when $P < T \times 100$):
  $$n_{\text{need}} = \left\lceil \frac{T \cdot C - A}{1 - T} \right\rceil$$
- **Maximum additional classes safe to miss** (when $P \ge T \times 100$):
  $$n_{\text{miss}} = \left\lfloor \frac{A - T \cdot C}{T} \right\rfloor$$

### Key Rules
- `ATTENDANCE_NOT_TAKEN`, `CANCELLED`, `UNCERTAIN`, and `PENDING` sessions are **not** silently counted as confirmed absences.
- **Exempt subjects** (`attendanceExempt: true`) remain visible on the timetable and preserve any historical records, but report status `EXEMPT` and are excluded from compliance warnings, at-risk dashboard counts, and incomplete check-in prompts.
- **Separate Theory & Lab compliance:** If a subject has both theory (`LECTURE`/`TUTORIAL`/`ELECTIVE`) and `LAB` sessions, each component is evaluated independently against the threshold. The subject's overall health reflects the stricter (worse) status—e.g., **90% Theory + 60% Lab = `CRITICAL`**.

---

## Security, Privacy & Email Architecture

| Layer | Implementation |
| :--- | :--- |
| **Database Isolation** | Every user-owned table in Supabase has **Row Level Security (RLS)** enabled with `auth.uid() = user_id` policies and composite foreign keys `(user_id, id)` to prevent cross-account ID manipulation. |
| **Secret Isolation** | Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are exposed to the browser. All AI keys, Resend keys, and SMTP credentials stay strictly inside Supabase Edge Function secrets or Auth SMTP settings. |
| **Password Policy** | Enforced in [src/utils/passwordPolicy.ts](./src/utils/passwordPolicy.ts): minimum 12 characters, uppercase, lowercase, number, and special character, with live rule feedback and visibility toggles. |
| **Email Architecture** | Deliberately split into two independent channels so neither interferes with the other: <br>• **Support / Bug Reports:** `supabase/functions/support-report` sends HTML-escaped, rate-limited (5 reports / 10 min per IP) emails via **Resend**. <br>• **Password Recovery:** Supabase Auth uses **Brevo SMTP** (`smtp-relay.brevo.com:587`) with the branded template in [reset-password.html](./supabase/email-templates/reset-password.html). |
| **Client-Side Auth Flow** | Email confirmation has been intentionally removed from the app flow so students can sign up and start immediately (requires toggling off *Confirm email* in Supabase Dashboard). |
| **Logout Safety** | Signing out never deletes locally stored device records. |
| **Security Headers** | [vercel.json](./vercel.json) enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and no-cache headers for `/sw.js`. |

---

## Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), Lucide Icons, `clsx`, `tailwind-merge` |
| **State & Validation** | React Context store (`useSemlyStore`), Zod v4 (client) / Zod v3 (Deno Edge Function) |
| **Local Storage** | IndexedDB (`idb` v8) for Web/PWA, `@capacitor-community/sqlite` v7 & `@capacitor/filesystem` v7 for Native |
| **Cross-Platform / PWA** | Capacitor 7 (`@capacitor/core`, `@capacitor/android`, `@capacitor/local-notifications`, `@capawesome/capacitor-live-update`), `vite-plugin-pwa` (Workbox `generateSW`) |
| **Backend & AI** | Supabase (`@supabase/supabase-js` v2, PostgreSQL, RLS, Auth, Deno Edge Functions), Gemini Flash / OpenRouter / Groq, `tesseract.js` v7 |
| **Email** | Resend (support/bug reports), Brevo SMTP (password recovery) |
| **Testing & Tooling** | Vitest v3, `fake-indexeddb`, TypeScript strict checks (`tsc --noEmit`), Vercel hosting |

---

## Repository Structure

```text
semly/
├── src/
│   ├── components/            # Shared UI & modals
│   │   ├── ui/Primitives.tsx  # Design system components (Card, Button, Modal, Badge, etc.)
│   │   ├── AppUpdateProvider.tsx      # Android APK update lifecycle provider
│   │   ├── AuthModal.tsx      # Inline Sign In / Sign Up / Reset Password modal
│   │   ├── ContextualTip.tsx  # Dismissible first-time guidance tips
│   │   ├── DocumentPreviewViewer.tsx  # Local-first zoomable image & PDF viewer
│   │   ├── OnboardingCarousel.tsx     # First-run visual feature carousel
│   │   ├── PasswordRecovery.tsx       # PASSWORD_RECOVERY listener modal
│   │   ├── SupportModal.tsx   # Report an Issue form -> support-report Edge Function
│   │   └── UpdateBottomSheet.tsx      # Optional / mandatory Android update sheet
│   ├── database/              # Local-first persistence layer
│   │   ├── index.ts           # Platform-aware adapter factory
│   │   ├── storage.ts         # SemlyStorageAdapter interface
│   │   ├── indexedDbAdapter.ts
│   │   ├── capacitorSqliteAdapter.ts
│   │   └── seed.ts            # Clean default preferences & empty initial state
│   ├── domain/                # Pure, deterministic business logic + tests
│   │   ├── attendanceEngine.ts
│   │   ├── messMatcher.ts
│   │   └── journeys.test.ts   # End-to-end domain journey tests
│   ├── features/
│   │   ├── academic/AcademicAiWorkflow.tsx
│   │   └── mess/MessAiWorkflow.tsx
│   ├── hooks/
│   │   └── useSemlyStore.tsx  # Central reactive store, auth, sync & notifications
│   ├── layouts/
│   │   └── AppShell.tsx       # Responsive sidebar (desktop) & bottom dock (mobile)
│   ├── pages/                 # Home, Academic, Attendance, Mess, Onboarding, Profile
│   ├── services/              # AI client, Zod validation, image prep, sync, notifications
│   ├── styles/index.css       # Light/dark tokens, bundled local fonts, elevation & radii
│   ├── types/semly.ts         # Core TypeScript domain contracts
│   └── utils/                 # Date keys, academic year/semester options, password policy
├── .github/workflows/
│   └── validate-update-manifest.yml  # CI schema validator for config.json
├── android/                   # Native Capacitor Android project (incl. AppUpdatePlugin.java)
├── docs/                      # Design guides & branding assets
│   ├── assets/                # SEMLY README & brand logos
│   ├── SEMLY-Comprehensive-Design-Audit.md
│   └── SEMLY-Visual-Identity-Guide.md
├── public/
│   ├── carousel/              # Optimized WebP onboarding slides (slide-0..5.webp)
│   ├── fonts/                 # Bundled local TTF fonts
│   └── icons/                 # PWA manifest icons
├── supabase/
│   ├── config.toml            # Edge function & auth recovery template config
│   ├── email-templates/       # Branded HTML & plain-text password reset templates
│   ├── functions/
│   │   ├── ai-extract/        # JWT-authenticated AI extraction Edge Function
│   │   └── support-report/    # Resend-powered issue reporting Edge Function
│   └── migrations/            # 5 non-destructive, reproducible SQL migrations
├── capacitor.config.ts        # Capacitor app config (com.semly.app)
├── config.json                # Remote Android APK update manifest
├── vercel.json                # SPA rewrites & security/SW headers
├── vite.config.ts             # Vite + Tailwind v4 + PWA manifest & Workbox config
└── package.json
```

---

## Database Schema & Migrations

All cloud schema changes are tracked reproducibly under [`supabase/migrations/`](./supabase/migrations):

| Migration | Purpose |
| :--- | :--- |
| `202612050001_initial_schema.sql` | Core tables (`profiles`, `user_preferences`, `subjects`, `timetable_versions`, `timetable_entries`, `attendance_records`, `academic_events`, `mess_meals`, `favourite_dishes`), indexes, composite FKs, and RLS policies. |
| `202612050002_grant_authenticated.sql` | Explicit PostgreSQL `GRANT`s for the `authenticated` role. |
| `202612080003_ai_session_details.sql` | Extended session metadata fields captured by AI extraction. |
| `202612100001_phase4_weights_and_audit.sql` | Multi-period attendance weights and attendance edit audit trail. |
| `202612270001_exemption_lab_split_notifications.sql` | Adds `subjects.attendance_exempt`, `attendance_records.attendance_category` (`THEORY`/`LAB`), and `user_preferences` notification mode fields (`notification_mode`, `morning_digest_hour`, `morning_digest_minute`, `class_lead_minutes`, `notifications_silent`). |

---

## Design System

SEMLY's visual identity is documented in [SEMLY-Visual-Identity-Guide.md](./docs/SEMLY-Visual-Identity-Guide.md) and [SEMLY-Comprehensive-Design-Audit.md](./docs/SEMLY-Comprehensive-Design-Audit.md), implemented as CSS custom properties in [src/styles/index.css](./src/styles/index.css):

- **Light / Dark Palette:** Warm paper canvas (`#F4F2EB` light / `#151712` dark), elevated ivory surfaces (`#FFFEFA` / `#22251D`), olive-sage primary accent (`#4D5E37`), and terracotta-clay secondary accent (`#8A4F37`).
- **Locally Bundled Typography:** `Space Grotesk` (display & headings), `Plus Jakarta Sans` (UI & body), and `JetBrains Mono` (tabular timestamps, codes, and percentages).
- **Accessible Primitives:** Native `<dialog>` modals, semantic focus styles, explicit `aria-pressed` / `role="alert"` / `role="status"` states, and comfortable mobile touch targets.

---

## Getting Started

### Prerequisites
- **Node.js 20+** and **npm**
- *(Optional)* **Supabase project** for auth, cloud sync, AI extraction, and support emails
- *(Optional)* **Android Studio + JDK** for building the native Capacitor Android app

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd semly
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your public Supabase client keys. *(SEMLY still runs offline in local-first mode if these are left empty.)*

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key

# Optional: Custom HTTPS URL for the Android APK update manifest
# Defaults to https://raw.githubusercontent.com/MujahidKalanthar/semly/main/config.json
# VITE_UPDATE_MANIFEST_URL=
```

> **Never** place `SUPABASE_SERVICE_ROLE_KEY`, AI provider keys, `RESEND_API_KEY`, or SMTP passwords in `.env.local` or any `VITE_*` variable.

### 3. Run Locally

```bash
npm run dev
```

Open `http://localhost:5173`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run the Vitest unit & journey test suite |
| `npm run build` | Type-check (`tsc -b`) and produce production + PWA bundle in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run cap:sync` | Sync web build (`dist/`) into native Capacitor platforms |

---

## Deployment

### Supabase Backend Setup

1. **Apply database migrations** (via CLI or Supabase SQL Editor):
   ```bash
   npx supabase db push
   ```
2. **Set Edge Function secrets** (server-side only):
   ```bash
   # AI Extraction (configure at least one provider key)
   npx supabase secrets set GEMINI_API_KEY=...
   # Optional overrides: AI_PROVIDER, GEMINI_MODEL, GEMINI_FALLBACK_MODEL,
   # OPENROUTER_API_KEY, OPENROUTER_MODEL, GROQ_API_KEY, GROQ_TEXT_MODEL, GROQ_VISION_MODEL

   # Support / Issue Reporting (Resend)
   npx supabase secrets set \
     RESEND_API_KEY=... \
     SUPPORT_TO_EMAIL=you@example.com \
     SUPPORT_FROM_EMAIL="SEMLY Support <onboarding@resend.dev>"
   ```
3. **Deploy Edge Functions:**
   ```bash
   npx supabase functions deploy ai-extract
   npx supabase functions deploy support-report --no-verify-jwt
   ```
4. **Auth Dashboard Configuration:**
   - **Disable email confirmation:** *Authentication → Sign In / Providers → Email → Confirm email* → **OFF**.
   - **Password Recovery SMTP (Brevo):** *Authentication → Emails → SMTP Settings* → Host `smtp-relay.brevo.com`, Port `587`, your verified Brevo sender email, SMTP login, and generated SMTP key.
   - **Reset Email Template:** Paste [supabase/email-templates/reset-password.html](./supabase/email-templates/reset-password.html) into *Authentication → Emails → Templates → Reset Password*.
   - **Redirect URLs:** Add `http://localhost:5173` and your production domain under *Authentication → URL Configuration*.

### Web / PWA Deployment (Vercel)

Import the repository into Vercel. [vercel.json](./vercel.json) is preconfigured for Vite SPA routing, PWA service worker caching, and security headers. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel project environment variables and deploy.

### Android Packaging (Capacitor)

The native `android/` project is already initialized and checked into this repository (including `AppUpdatePlugin.java` for in-app updates):

```bash
npm run build
npm run cap:sync
npx cap open android
```

Before publishing a GitHub Release APK, update [`config.json`](./config.json) with the matching `latestVersion`, `versionCode`, HTTPS `downloadUrl`, and the real 64-character lowercase `sha256` checksum of the release APK (validated automatically by `.github/workflows/validate-update-manifest.yml`).

---

## Testing

The test suite runs with **Vitest** and `fake-indexeddb`, covering storage persistence, deterministic attendance math, mess dish matching, AI Zod validation, password rules, notification digest generation, and end-to-end domain journeys:

| Test File | Coverage |
| :--- | :--- |
| `src/database/indexedDbAdapter.test.ts` | Local-first IndexedDB CRUD & blob separation |
| `src/domain/attendanceEngine.test.ts` | Threshold math, weights, Theory/Lab split, exemptions, incomplete days |
| `src/domain/messMatcher.test.ts` | Favourite dish matching across meal schedules |
| `src/domain/journeys.test.ts` | Integrated multi-step student domain journeys |
| `src/services/aiValidation.test.ts` | Zod schema validation for AI timetable & mess responses |
| `src/services/appUpdateService.test.ts` | Manifest Zod validation, semver/SHA-256 checks & Android update logic |
| `src/services/notificationService.test.ts` | Morning digest content generation & holiday/cancellation suppression |
| `src/utils/passwordPolicy.test.ts` | 12+ character multi-class password policy rules |

```bash
npm test
```

---

## Engineering Notes & Known Limitations

- **Web Background Notifications:** Browsers cannot reliably trigger quiet scheduled alarms when a PWA tab is closed without a Web Push server. Scheduled `MORNING_DIGEST` and `INDIVIDUAL_REMINDERS` alarms execute natively via Capacitor Local Notifications on Android/iOS builds.
- **Groq Vision Fallback:** If using a Groq API key without a vision-capable model enabled, `ai-extract` returns `422 NEEDS_OCR` and the client seamlessly extracts text locally with `tesseract.js` before retrying text parsing server-side.
- **Free Sender Domains & DMARC:** Sending password-reset emails via Brevo with a free `@gmail.com` sender works for testing, though strict DMARC policies may route messages to Spam until a custom sending domain is authenticated.

---

## License

This project is currently maintained as a private/portfolio repository. All rights reserved unless a license file is added.
