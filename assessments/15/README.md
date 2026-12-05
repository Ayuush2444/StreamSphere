# Assessment 15 · Streaming incident simulation

## Objective and implementation

Dashboard and five reproducible diagnostic paths with response, root cause and recovery observations.

## Architecture and source

Primary entry point: `backend/incidents.mjs`. [Architecture and boundaries](../../documentation/PROJECT_ARCHITECTURE.md).

## Setup and demonstration

Follow [local setup](../../README.md) and the assessment row in the [demonstration guide](../../FINAL_DEMONSTRATION_GUIDE.md).

## Testing and acceptance

Exercise the relevant suite or verification path: tests/api.test.mjs; scripts/resilience.mjs. Run the documented success case, a failure or boundary case, and inspect the recorded result. Review each scenario log and the written recovery guidance. Drill execution is outside the dashboard.

## Evidence and status

See the [evidence index](../../EVIDENCE_INDEX.md) and [requirements matrix](../../documentation/TRACEABILITY.md) for observed results and remaining work.
