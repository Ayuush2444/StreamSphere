# Protected playback

1. The authenticated browser sends a content ID and an installation UUID. An account-row lock serializes device checks and session creation.
2. Express confirms published content, ready media, and the current required plan entitlement. It issues a 45-second signed single-use ticket tracked by a database row.
3. Redeeming the ticket verifies identity, expiry, current session, and entitlement. An atomic update consumes the ticket once, and the response sets a path-scoped 30-minute stream cookie carrying account, session, and device claims.
4. Every stream request, including partial byte ranges, checks access credentials, stream grant, current session, media state, and current subscription. The response uses private no-store caching. During a long response, periodic checks can terminate the connection when the session loses authorization.
5. Removing a device cascades its sessions. Ending a session sets a revocation timestamp. The browser submits idempotent progress events and resumes from persisted position.

```mermaid
flowchart TD
  A[Authenticated playback request] --> B{Published and ready?}
  B -->|No| X[Reject]
  B -->|Yes| C{Premium title?}
  C -->|No| E[Check available device slot]
  C -->|Yes| D{Active current subscription and capability?}
  D -->|No| X
  D -->|Yes| E
  E --> F[Issue one-use ticket]
  F --> G[Revalidate and redeem]
  G --> H[Set session-bound stream cookie]
  H --> I[Check current entitlement on each media request]
```

Run `./scripts/capstone.ps1`. Its Supertest fixture measures a successful 206 range first, expires the account through the support API, then verifies 403 on both unused prior ticket redemption and a previously working stream request. Access control covers future byte delivery. Data a viewer has already received or buffered cannot be recalled by the server.
