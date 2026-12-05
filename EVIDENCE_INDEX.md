# Evidence index

50 locally generated evidence artifacts. Screenshots were captured against the running application. Backup archives and live service data remain in the ignored runtime directories. The assessment status and limitations appear in the [traceability matrix](documentation/TRACEABILITY.md).

| Assessment | Evidence | Description | Related requirement | Verification method | Observed result | Status |
|---|---|---|---|---|---|---|
| 01 | [account.png](evidence/01/account.png) | account | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [browser-tests.log](evidence/01/browser-tests.log) | Playwright navigation, playback, Studio, Swagger, and monitoring results | Streaming frontend | Observed local command output | Four passed | VERIFIED |
| 01 | [catalog-desktop.png](evidence/01/catalog-desktop.png) | catalog desktop | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [component-tests.log](evidence/01/component-tests.log) | React component checks and result | Streaming frontend | Observed local command output | Two passed | VERIFIED |
| 01 | [landing-desktop.png](evidence/01/landing-desktop.png) | landing desktop | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [landing-mobile.png](evidence/01/landing-mobile.png) | landing mobile | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [playlists.png](evidence/01/playlists.png) | playlists | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [playwright.json](evidence/01/playwright.json) | Playwright machine-readable report | Streaming frontend | Playwright JSON reporter | Four tests passed | VERIFIED |
| 01 | [registration.png](evidence/01/registration.png) | registration | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [search-results.png](evidence/01/search-results.png) | search results | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [sign-in.png](evidence/01/sign-in.png) | sign in | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [studio-catalog.png](evidence/01/studio-catalog.png) | studio catalog | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [subscription-plans.png](evidence/01/subscription-plans.png) | subscription plans | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [title-details.png](evidence/01/title-details.png) | title details | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [viewer-home.png](evidence/01/viewer-home.png) | viewer home | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 01 | [watch-history.png](evidence/01/watch-history.png) | watch history | Streaming frontend | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 02 | [api-tests.log](evidence/02/api-tests.log) | Express and PostgreSQL integration test results and API line coverage | Streaming backend APIs | Observed local command output | Eleven passed; 86.80% line coverage | VERIFIED |
| 02 | [live-catalog-response.json](evidence/02/live-catalog-response.json) | Filtered, paginated live API response | Streaming backend APIs | Request with the project CA | HTTP 200, one documented title | VERIFIED |
| 03 | [schema-and-indexes.log](evidence/03/schema-and-indexes.log) | PostgreSQL migration versions and indexes from live queries | Media database | Observed local command output | Schema versions 1 and 2, plus live database indexes | VERIFIED |
| 04 | [capstone.log](evidence/04/capstone.log) | Observed 206 before expiry and 403 for both old credentials after expiry | Streaming security | Observed local command output | 206 before expiry; 403 with both previous grants; 206 following renewal | VERIFIED |
| 04 | [token-policy-tests.log](evidence/04/token-policy-tests.log) | Token purpose, expiry, password, and entitlement policy tests | Streaming security | Observed local command output | Three passed | VERIFIED |
| 04 | [viewer-studio-denial.png](evidence/04/viewer-studio-denial.png) | viewer studio denial | Streaming security | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 05 | [generated-thumbnail.jpg](evidence/05/generated-thumbnail.jpg) | First frame generated from synthetic MP4 | Python media processing | FFmpeg via live FastAPI | JPEG thumbnail generated | VERIFIED |
| 05 | [processing-benchmark.log](evidence/05/processing-benchmark.log) | Measured FFmpeg correctness benchmark on three real local runs | Python media processing | Observed local command output | Three 12-second runs passed; 2078–2139 ms | VERIFIED |
| 05 | [processing-console.png](evidence/05/processing-console.png) | processing console | Python media processing | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 05 | [sample-output.json](evidence/05/sample-output.json) | Measured sample dimensions and output identifiers | Python media processing | FFmpeg via live FastAPI | 960 × 540 and 12 seconds | VERIFIED |
| 06 | [python-tests.log](evidence/06/python-tests.log) | FastAPI recommendations, validation, analytics, and benchmark plus Python line coverage | FastAPI recommendations | Observed local command output | Eight passed; 84% app line coverage | VERIFIED |
| 06 | [viewing-analytics.png](evidence/06/viewing-analytics.png) | viewing analytics | FastAPI recommendations | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 07 | [protected-playback.png](evidence/07/protected-playback.png) | protected playback | Playback session engine | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 07 | [session-lifecycle.jsonl](evidence/07/session-lifecycle.jsonl) | Playback interruption, reauthorization, and revocation | Playback session engine | Express integration run | 403, 206, and 403 respectively | VERIFIED |
| 08 | [dependency-recovery.log](evidence/08/dependency-recovery.log) | Redis outage, durable queue recovery, and PostgreSQL failure and recovery | Media integrations | Observed local command output | Redis recovered a queued upload; PostgreSQL responses recovered from 503 to 200 | VERIFIED |
| 08 | [sandbox-notification.eml](evidence/08/sandbox-notification.eml) | A generated sandbox subscription email | Media integrations | PostgreSQL outbox and worker | Synthetic EML present in the local spool | VERIFIED |
| 08 | [subscription-support.png](evidence/08/subscription-support.png) | subscription support | Media integrations | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 09 | [containers.json](evidence/09/containers.json) | Compose service state and local port mappings | Docker media infrastructure | Observed local command output | Eight Compose services observed | VERIFIED |
| 09 | [startup.log](evidence/09/startup.log) | Build and startup evidence for the local Compose stack | Docker media infrastructure | Observed local command output | Successful build and startup | VERIFIED |
| 09 | [stop-and-restart.log](evidence/09/stop-and-restart.log) | Full environment lifecycle | Docker media infrastructure | Windows stop script and Compose restart | Stopped and returned to healthy/running | VERIFIED |
| 10 | [local-history.log](evidence/10/local-history.log) | Initial commit and local review branch | Git media workflow | Local Git log and branch list | Local baseline and review branch recorded | VERIFIED |
| 10 | [main-guard.log](evidence/10/main-guard.log) | Commit guard behavior on main and a feature branch | Git media workflow | Local Git hook execution | Exit 1 on main; exit 0 on feature branch | VERIFIED |
| 11 | [frontend-build.log](evidence/11/frontend-build.log) | Production Next.js build and TypeScript output | Streaming CI/CD | Observed local command output | Optimized build passed | TESTED |
| 11 | [npm-audit.json](evidence/11/npm-audit.json) | npm advisory scan report | Streaming CI/CD | Observed local command output | Zero known vulnerabilities returned | TESTED |
| 11 | [pip-audit.json](evidence/11/pip-audit.json) | Python advisory scan after updating affected dependencies | Streaming CI/CD | Observed local command output | Zero known vulnerabilities after dependency updates | TESTED |
| 12 | [full-verification.log](evidence/12/full-verification.log) | Execution of the documented full Windows verification | Streaming testing | Observed local command output | 28 automated checks passed; HTTPS and evidence files validated | VERIFIED |
| 13 | [swagger.png](evidence/13/swagger.png) | swagger | Streaming API documentation | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 14 | [backup.log](evidence/14/backup.log) | PostgreSQL dump archive and SHA-256 output | Streaming deployment | Observed local command output | Dump archive generated with SHA-256 digest | VERIFIED |
| 14 | [https.log](evidence/14/https.log) | CA-validated HTTPS request to the loopback proxy | Streaming deployment | Observed local command output | Local CA trusted; API returned 200 | VERIFIED |
| 14 | [prometheus-target.png](evidence/14/prometheus-target.png) | prometheus target | Streaming deployment | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 14 | [restore.log](evidence/14/restore.log) | Successful restore into a separate validation database | Streaming deployment | Observed local command output | Restored eight titles and migration version 2 | VERIFIED |
| 15 | [incident-dashboard.png](evidence/15/incident-dashboard.png) | incident dashboard | Streaming incident simulation | Local Playwright browser capture | Rendered and captured | VERIFIED |
| 15 | [recovery-scenarios.jsonl](evidence/15/recovery-scenarios.jsonl) | Incident paths and observed recovery results | Streaming incident simulation | Express fault and recovery tests | Five incident cases exercised | VERIFIED |
| 15 | [service-events.log](evidence/15/service-events.log) | Live structured API, processor, and worker events | Streaming incident simulation | Observed local command output | Observed Express, processor, and worker events | VERIFIED |
