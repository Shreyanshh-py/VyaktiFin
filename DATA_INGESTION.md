# VyaktiFin — Data Ingestion Pipeline

Entry point: `POST /api/v1/internal/transactions/ingest` (`src/services/transactions/ingestion.ts`).

## Contract (`NormalizedTransaction`)
- `tenantId` (UUID, default demo tenant)
- `customerId`, `accountId` (UUID)
- `sourceTransactionId` (idempotency & reconciliation identifier)
- `amount` (positive finite INR)
- `direction`: `"CREDIT"` | `"DEBIT"`
- `currency`: `"INR"`
- `status`: `"PENDING"` | `"POSTED"` | `"REVERSED"`
- `source`: `"DEMO"` | `"BANK"` | `"ACCOUNT_AGGREGATOR"`
- `transactionTimestamp` (ISO-8601 with offset)
- Optional: `category`, `merchantName`, `description`, `isRecurring`, `isNewMerchant`, `isOwnAccountTransfer`, `isRefund`, `deviceTag`, `locationCity`, `idempotencyKey`.

## Reconciliation
Every call inserts a row into `public.ingestion_batches` recording `received_count`, `accepted_count`, `duplicate_count`, `rejected_count`, `status` (`COMPLETED`/`PARTIAL`/`FAILED`), and `error_summary`.

## Edge Cases Handled
- Duplicate `source_transaction_id` or `idempotency_key` skipped cleanly without double-counting balance.
- `REVERSED` transactions persisted for audit history but excluded from income/expense calculations.
- `isRefund` credits offset expenses instead of inflating income.
- `isOwnAccountTransfer` entries excluded from income/expense totals.
