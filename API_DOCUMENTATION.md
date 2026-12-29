# VyaktiFin — API Documentation (`/api/v1/*` & Legacy Compatibility)

All `/api/v1/*` endpoints emit `x-correlation-id` and standardized error envelopes:
```json
{ "error": "Human readable message", "code": "MACHINE_CODE", "correlationId": "vf_..." }
```

## Authentication Endpoints
- `POST /api/auth/customer-login` — Supabase Auth sign-in or allowlisted simulated persona login. Issues `vf_customer_session` + persists `app_sessions`.
- `POST /api/auth/customer-signup` — Real Supabase Auth user creation + masked/hashed KYC profile + initial deposit transaction + outbox event. Issues `vf_customer_session`.
- `POST /api/auth/bank-login` — DB-backed employee login against `public.staff_users` (scrypt verification). Issues `vf_bank_session` + persists `app_sessions`.
- `GET /api/auth/session?scope=customer|bank` — Verifies cookie + active DB session without mixing portal identities.
- `POST /api/auth/logout` — Body `{ "scope": "customer" | "bank" | "all" }`. Revokes DB session and clears only the targeted cookie.

## Consumer APIs (require `vf_customer_session`)
- `GET /api/v1/me?windowDays=180` — Authenticated customer's complete PostgreSQL bundle, transactions, and notifications. Zero internal notes, zero other customers.
- `POST /api/v1/me/simulate` — Body `{ "event": "salary_credit" | "suspicious_debit", "amount"?: number }`. Routes through canonical ingestion pipeline -> outbox -> intelligence orchestrator.
- `GET /api/customer/[id]` — Strictly enforces `session.customerId === id` (`403` otherwise) and DB session validity (`401` if missing/revoked).

## Bank Operations APIs (require `vf_bank_session` + RBAC permission)
- `GET /api/v1/bank/overview` (`customers:read`) — Tenant-scoped live PostgreSQL aggregates.
- `GET /api/v1/bank/customers?search=&locale=&status=&page=1&pageSize=20` (`customers:read`) — Server-side filtered and paginated directory.
- `GET /api/v1/bank/customers/[id]` (`customers:read`) — Customer 360 with internal notes, assignments, feature snapshots, and decision records. Writes `data_access_logs`.
- `POST /api/v1/bank/cases/notes` (`wellness:review` or `fraud:manage`) — Adds bank-only internal reviewer note (never returned by consumer APIs).
- `GET /api/v1/bank/staff` (`staff:manage`) — Staff roster, RBAC role matrix, and active server sessions.
- `GET /api/v1/bank/integrations` (`settings:manage`) — Honest live/simulated/not-configured integration status registry.
- `GET /api/bank/audit?category=&limit=&format=csv` (`audit:read`) — Tenant-scoped audit logs with CSV export.
- `POST /api/bank/stress-review` (`wellness:review`) — Updates wellness review status in Postgres + audit log.
- `POST /api/bank/fraud-cases` (`fraud:manage`) — Updates fraud case status in Postgres + audit log.

## Internal Service APIs (require `x-internal-key` or `SUPER_ADMIN` bank cookie)
- `POST /api/v1/internal/transactions/ingest` — Batch canonical transaction ingestion with dedupe & batch reconciliation.
- `POST /api/v1/internal/features/recalculate` — Recalculates `7d/30d/90d/180d` snapshots & full intelligence pipeline.
- `POST /api/v1/internal/events/process` — Claims and processes `public.event_outbox` batch idempotently.
