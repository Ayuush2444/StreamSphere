# Local integrations

| Boundary | Local behavior |
|---|---|
| Object storage | A private content-keyed filesystem adapter models bucket/object access. No direct URL to originals or renditions. |
| CDN | Caddy routes media requests to the entitlement-aware Express origin. The same-origin signed grant models a private CDN authorization boundary. Media responses disable caching. |
| Processor | The worker calls real FastAPI and FFmpeg with a bounded service request and durable retries. |
| Payment | Sandbox plan selection changes subscription state without collecting payment details. The webhook verifies a time-bounded HMAC over raw bytes and records a unique event digest. |
| Email | Notification transactions queue an outbox entry. The worker atomically writes one `.eml` artifact per notification to `logs/mail`. Delivery remains in that directory. |

Operational examples are in the Supertest suite and Postman collection. A duplicate delivery with the same event ID and digest returns `duplicate`. Taking Redis down leaves queued jobs persisted. On recovery the worker redelivers them automatically. Taking the processing service down causes retries with a visible error or a popularity fallback depending on the request.
