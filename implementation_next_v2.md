# VyaktiFin — Next Roadmap (`implementation_next_v2.md`)

> **Baseline:** After adding separate Customer Auth (`/customer/auth`), 6-language guided Account Opening with simulated PAN/Aadhaar (`/customer/open-account`), separate Employee Bank Portal Login (`/bank/login`), robust `useVoiceSpeech` hook (STT + TTS + Listen-to-Typed), and Framer Motion transitions.

---

## Phase 1: Real Supabase Auth Integration (Replace Demo Scrypt Auth)
- Wire **Supabase Auth** (`@supabase/ssr`) for real email/password sign-up, magic-link / email verification, and password reset on `/customer/auth` and `/bank/login`.
- Store bank employee role inside `raw_app_meta_data.role = 'bank_admin'` (never `user_metadata`!).
- Sync Supabase Auth `auth.uid()` directly to `public.customer_profiles.user_id` and `public.staff_users.user_id` so every RLS policy in `001_initial_schema.sql` & `002_complete_rls_and_indexes.sql` enforces tenant isolation at the database layer.
- Remove demo fallback credentials when `NODE_ENV=production` and `VYAKTIFIN_DATA_PROVIDER=supabase`.

## Phase 2: Full Supabase Persistence Sync & Seeded Transactions
- Seed the full 6 months of deterministic transactions (~300 rows), consents, journeys, and audit logs into Supabase PostgreSQL (`supabase/seed.sql` or a one-time Node seed script).
- Migrate remaining read/write methods inside `src/repositories/supabase-repository.ts` (`getCustomerBundle`, `updateRecommendationStatus`, `updateStressReview`, `respondToFraudAlert`, `appendAssistantExchange`, `upsertJourney`, `addGoal`) directly to Postgres queries.
- Replace `/tmp/vyaktifin-demo-store-v1.json` ephemeral fallback with Postgres or Upstash Redis for Vercel multi-instance deployments.

## Phase 3: Server-Side Vernacular Voice (Works on ALL Browsers, Including Brave & Firefox)
- Current `useVoiceSpeech` uses browser `Web Speech API`, which works natively on Chrome/Edge/Safari but is blocked by default in **Brave** and **Firefox**.
- Add optional server-side audio transcription endpoint (`POST /api/voice/transcribe`) backed by Whisper / Deepgram / Google STT / **Sarvam AI** (best-in-class for Indian accents & code-mixed Hinglish/Gujlish!) using `MediaRecorder` fallback when `SpeechRecognition` is unavailable.
- Add server-side Indian TTS (`en-IN`, `hi-IN`, `gu-IN`, `mr-IN`, `ta-IN`, `te-IN`) with cached MP3 playback for crisp voice quality across every device.

## Phase 4: Regional Language Completeness (Marathi, Tamil, Telugu)
- Extend `src/lib/i18n/translations.ts` and `src/lib/i18n/page-labels.ts` from 3 app languages (`en`, `hi`, `gu`) to all **6 languages** already supported inside `/customer/open-account` (`mr`, `ta`, `te`).
- Add regional number/date phrasing and localized FAQ entries in `src/data/faq-knowledge.ts`.

## Phase 5: Authorised Fintech Sandbox & Production Hardening
- **Account Aggregator (AA) Sandbox**: Integrate Sahamati/Setu/Finvu sandbox consent artefact flows for real FIU bank-statement pulls (replacing synthetic transactions for pilot testers).
- **Video-KYC / DigiLocker Sandbox**: Replace simulated PAN/Aadhaar check with regulated sandbox mock endpoints (never handling live IDs until licensed partner onboarding).
- **Automated Playwright E2E Suite**: Convert `e2e/hackathon-walkthrough.spec.ts` into executable tests covering `/customer/auth` -> `/customer/open-account` -> `/customer/assistant` -> `/bank/login` -> `/bank/fraud`.
- **Observability**: Add structured error tracking (Sentry) and OpenTelemetry latency spans around intelligence calculations and LLM calls (zero PII/PAN/Aadhaar in traces).

## Phase 6: Mobile PWA & Offline First for Tier 2/3 India
- Add Web App Manifest + Service Worker (`next-pwa` or Serwist) so first-time users can install VyaktiFin on low-end Android phones and inspect cached balance/EMI summaries over patchy 3G/4G.
- Add keyboard-only accessibility audit & WCAG AA contrast verification across every chart tooltip and dark/light token.
