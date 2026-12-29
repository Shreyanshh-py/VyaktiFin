# VyaktiFin — Event Processing (Transactional Outbox)

Implementation: `src/workers/events/processor.ts` + `POST /api/v1/internal/events/process` + `scripts/worker-events.mjs`.

## Supported Event Types
- `transaction.ingested`
- `transaction.reversed`
- `features.recalculated`
- `recommendation.generated`
- `recommendation.suppressed`
- `stress.alert.created`
- `stress.alert.resolved`
- `fraud.anomaly.detected`
- `fraud.case.updated`
- `consent.granted`
- `consent.withdrawn`
- `journey.completed`

## Delivery Semantics
- **At-least-once outbox + idempotent inbox**: Each event is claimed optimistically (`PENDING`/`FAILED` -> `PROCESSING`). Consumer executions record `(event_id, consumer_name)` in `public.event_inbox` so duplicate deliveries are safely skipped.
- **Retry & Dead-Letter**: Failing events enter `FAILED` with exponential backoff (`min(15m, 15s * 2^(attempts-1))`). After `max_attempts` (default `5`), events transition to `DEAD_LETTER`.
- **Local Worker**: Set `VYAKTIFIN_INTERNAL_API_KEY` (16+ chars) and run `npm run worker:events`.
