# VyaktiFin — Integrations & Honest Status Registry

Source: `src/integrations/index.ts`, exposed via `GET /api/v1/bank/integrations` (`settings:manage`).

- **Core Banking Data Provider (`banking_core`)**: `SIMULATED` — `SupabaseSyntheticLedger` reading/writing PostgreSQL.
- **Account Aggregator (`account_aggregator`)**: `NOT_CONFIGURED` — `AAContractAdapter` interface prepared for future Sahamati FIP/FIU integration.
- **Identity & e-KYC (`kyc_provider`)**: `SIMULATED` — format-checks synthetic identifiers and persists SHA-256 hashes + masked strings only.
- **Conversational LLM (`llm_adapter`)**: `SIMULATED` (grounded EN/HI/GU deterministic fallback) or `CONFIGURED` when `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY` is provided.
- **Server Speech-to-Text (`speech_stt`)**: `NOT_CONFIGURED` — browser Web Speech API runs client-side; Brave disables its backend by default.
- **Notifications (`notifications`)**: `SIMULATED` — persists in-app notifications in `public.notifications`. SMS/Email/WhatsApp gateways not connected.
