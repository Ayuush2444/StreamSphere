# Test inventory

| Layer | Suite | Checks |
|---|---|---|
| Node core | tests/core.test.mjs | Password hashing, token purpose and expiry, closed entitlement defaults |
| React component | frontend/tests/catalog.test.tsx | Title links, progress indicator, empty state |
| Python API | processing-service/test_app.py | Ranking, bounds, rollup, synthetic benchmark, processing access and failure, explicit passthrough |
| Express and PostgreSQL | tests/api.test.mjs | RBAC, token rotation, current subscription, resource scoping, limits, session expiry, progress dedupe, signed webhook, real pipeline, timeout and incident records |
| Browser | tests/e2e/site.spec.ts | Registration validation, browsing/search, responsive layout, real player, progress, Studio dashboards and Swagger |
| Recovery | scripts/resilience.ps1 | Redis-down behavior, queued work persistence and recovery, PostgreSQL outage and recovery |
| Backup | scripts/backup.ps1 and restore-validation.ps1 | Archive listing, digest, disposable database restore, schema and content check |

The integration suite creates synthetic fixtures. Browser tests use seeded roles and leave synthetic progress for the viewer. All browser evidence comes from a live local Playwright run. The test report links actual execution results. Check the runtime outputs separately from expected response examples.
