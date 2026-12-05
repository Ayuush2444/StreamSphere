# Assessment 07 · Playback session engine

## Objective and implementation

Transactional per-plan device limits, session expiry and revocation, duplicate-safe watch progress.

## Architecture and source

Primary entry point: `backend/playback.mjs`. [Architecture and boundaries](../../documentation/PROJECT_ARCHITECTURE.md).

## Setup and demonstration

Follow [local setup](../../README.md) and the assessment row in the [demonstration guide](../../FINAL_DEMONSTRATION_GUIDE.md).

## Testing and acceptance

Exercise the relevant suite or verification path: tests/api.test.mjs; tests/e2e/site.spec.ts. Run the documented success case, a failure or boundary case, and inspect the recorded result. Device race, range requests, resume, revocation, and persisted history.

## Evidence and status

See the [evidence index](../../EVIDENCE_INDEX.md) and [requirements matrix](../../documentation/TRACEABILITY.md) for observed results and remaining work.
