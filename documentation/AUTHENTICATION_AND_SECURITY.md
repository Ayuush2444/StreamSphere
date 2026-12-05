# Authentication and security

Accounts use salted scrypt password hashes. A 15-minute signed access cookie references an active server-side refresh record. Refresh tokens are random, stored by SHA-256 digest, rotated transactionally, and checked for reuse. Reuse revokes the family. Explicit sign-out revokes that same family. Production-like local cookies use Secure, HttpOnly, and SameSite=Strict. Cross-site write requests from browsers that supply Fetch Metadata receive a denial. Authentication and general API routes have separate local rate limits.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express
  participant D as PostgreSQL
  B->>A: Email and password over TLS
  A->>D: Read password hash
  A->>D: Store digest of new refresh token
  A-->>B: HttpOnly access and refresh cookies
  B->>A: Refresh when access expires
  A->>D: Lock viewer and revoke old token
  A->>D: Store replacement in same family
  A-->>B: Rotated cookies
```

Current-role authorization applies before privileged actions. Owned playlist, progress, device, notification, and playback queries are constrained by caller identity. Admin actions record audit events. HTTP logs omit cookies, query parameters, request bodies, and storage paths. Playback logs correlate safe error codes to per-request UUIDs. Process-local rate limits and the shared local application secret are documented trade-offs. Do not reuse the generated local configuration for an internet-facing environment.
