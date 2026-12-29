# VyaktiFin — System Design

## 1. Two-Application Modular Monolith
VyaktiFin runs as a single Next.js 15 App Router modular monolith hosting **two strictly isolated applications** backed by shared PostgreSQL storage and domain intelligence services:

1. **VyaktiFin Consumer (`/customer/*`)**
   - Session cookie: `vf_customer_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, DB-revocable via `public.app_sessions`).
   - API namespace: `/api/v1/me/*` (plus hardened legacy `/api/customer/[id]/*`).
   - Zero bank links, zero internal reviewer notes, zero cross-customer visibility.
   - Discreet `SIMULATED BANKING DATA` badge in header.

2. **VyaktiFin Bank Operations Portal (`/bank/*`)**
   - Session cookie: `vf_bank_session` (strictly independent from customer cookie).
   - DB-backed employee login (`public.staff_users` with scrypt password hashing) + tenant-scoped RBAC (`public.staff_roles`, `public.staff_permissions`).
   - API namespace: `/api/v1/bank/*` (plus hardened legacy `/api/bank/*`).
   - Includes `/bank/staff` for staff roster, RBAC matrix, and active session visibility.

3. **Shared Intelligence & Event Core (`src/services/*`, `src/workers/*`, `src/integrations/*`)**
   - Pure TypeScript engines decoupled from React/UI code.
   - Canonical transaction ingestion (`ingestion_batches`, dedupe, refunds, reversals, own-account transfer exclusion).
   - Immutable `feature_snapshots` (`7d/30d/90d/180d`) and `decision_records`.
   - PostgreSQL transactional outbox (`event_outbox` + idempotent `event_inbox`).

## 2. Trust Boundaries
- Browser -> Next.js Route Handlers: cookie-scoped session verified on HMAC signature, expiry, and `public.app_sessions` revocation status.
- Customer cookie **never** authorizes `/api/v1/bank/*` or `/api/bank/*` (`401`).
- Bank cookie **never** authorizes `/api/v1/me/*` (`401`).
- Internal operational routes (`/api/v1/internal/*`) require `x-internal-key` / `CRON_SECRET` or a `SUPER_ADMIN` bank session (`401`).
- Sensitive Bank Customer 360 reads emit `public.data_access_logs`.
