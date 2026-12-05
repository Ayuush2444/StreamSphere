# Assessment 04 · Streaming security

## Objective and implementation

Server-side RBAC, session refresh rotation and revocation, one-use tickets, current entitlement and signed stream grants.

## Architecture and source

Primary entry point: `backend/auth.mjs`. [Architecture and boundaries](../../documentation/PROJECT_ARCHITECTURE.md).

## Setup and demonstration

Follow [local setup](../../README.md) and the assessment row in the [demonstration guide](../../FINAL_DEMONSTRATION_GUIDE.md).

## Testing and acceptance

Exercise the relevant suite or verification path: tests/core.test.mjs; tests/api.test.mjs. Run the documented success case, a failure or boundary case, and inspect the recorded result. Verify successful range before expiry and 403 on retained authorization after expiry.

## Evidence and status

See the [evidence index](../../EVIDENCE_INDEX.md) and [requirements matrix](../../documentation/TRACEABILITY.md) for observed results and remaining work.
