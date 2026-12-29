# VyaktiFin — Data Ingestion, Events, Integrations & Security Summary

## Canonical Transaction Ingestion (`src/services/transactions/ingestion.ts`)
Pipeline stages:
1. Zod schema validation (`normalizedTransactionSchema`)
2. Tenant boundary verification
3. Duplicate detection (`tenant_id + source + source_transaction_id` & `idempotency_key`)
4. Normalisation & deterministic categorisation (`inferCategory`)
5. Own-account transfer & refund detection (`detectOwnAccountTransfer`, `detectRefund`)
6. Persistence into `public.transactions` + simulated balance update for `POSTED` rows
7. Outbox emission (`transaction.ingested` / `transaction.reversed`)
8. Reconciliation record in `public.ingestion_batches` + audit log

Accounting invariants enforced in `computeFinancialFeatures`:
- `REVERSED` transactions are excluded from income and expenses.
- `isOwnAccountTransfer` entries are excluded from income and expenditure (savings transfers still tracked separately).
- `isRefund` credits offset expenses rather than inflating income.

## Event-Driven Transactional Outbox (`src/workers/events/processor.ts`)
- Tables: `public.event_outbox` (`PENDING`, `PROCESSING`, `PROCESSED`, `FAILED`, `DEAD_LETTER`) and `public.event_inbox` (`unique (event_id, consumer_name)`).
- Optimistic row claiming, exponential retry backoff (`min(15m, 15s * 2^(attempts-1))`), dead-letter escalation after `max_attempts`, and audit logging.
- Run locally via `npm run worker:events` or trigger `POST /api/v1/internal/events/process` with `x-internal-key`.

## Integration Registry (`src/integrations/index.ts`)
| Integration | Provider | Honest Mode |
| --- | --- | --- |
| Core Banking Data | `SupabaseSyntheticLedger` | `SIMULATED` |
| Account Aggregator (AA) | `AAContractAdapter` | `NOT_CONFIGURED` |
| Identity & e-KYC | `SimulatedKYCAdapter` | `SIMULATED` |
| Conversational LLM | `DeterministicFallbackEngine` / configured provider | `SIMULATED` or `CONFIGURED` |
| Server Speech-to-Text | `ClientWebSpeechOnly` | `NOT_CONFIGURED` |
| Notifications | `InAppPostgresNotifier` | `SIMULATED` |

## Security Notes
- Separate cookies: `vf_customer_session` (24h TTL) and `vf_bank_session` (8h TTL), both HMAC-signed, `HttpOnly`, `SameSite=Lax`, `Secure` in production, and DB-revocable via `public.app_sessions`.
- Staff passwords hashed with per-user salted `scrypt` + timing-safe comparison.
- Enable **Leaked Password Protection** inside Supabase Dashboard Auth Settings for production deployments (surfaced by `get_advisors`).
- Never commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY` to client code.
