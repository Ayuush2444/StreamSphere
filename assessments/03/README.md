# Assessment 03 · Media database

## Objective and implementation

Relational catalog, media, subscription, devices, sessions and progress. Migrations, indexes and locked transactions.

## Architecture and source

Primary entry point: `database/001_initial.sql`. [Architecture and boundaries](../../documentation/PROJECT_ARCHITECTURE.md).

## Setup and demonstration

Follow [local setup](../../README.md) and the assessment row in the [demonstration guide](../../FINAL_DEMONSTRATION_GUIDE.md).

## Testing and acceptance

Exercise the relevant suite or verification path: tests/api.test.mjs; scripts/restore-validation.ps1. Run the documented success case, a failure or boundary case, and inspect the recorded result. Schema versions, indexes, PostgreSQL integration, and restore validation.

## Evidence and status

See the [evidence index](../../EVIDENCE_INDEX.md) and [requirements matrix](../../documentation/TRACEABILITY.md) for observed results and remaining work.
