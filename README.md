# StreamSphere

StreamSphere is a local OTT streaming platform for original synthetic titles. It includes a viewer library and role-based Studio, protected MP4 playback, subscription and device policy, media uploads, FFmpeg processing, recommendations, and an incident drill console.

## Start on Windows

Prerequisites are Node.js 24 with npm, Python 3.11, and a running Docker engine with Compose v2. The initial setup downloads dependencies, browser binaries, and base images. Run from this folder in PowerShell.

```powershell
./setup.ps1
./start.ps1
```

Open [StreamSphere](https://localhost:18443). Caddy issues a local certificate. For a command-line check with certificate validation, pass Caddy's generated CA explicitly.

```powershell
./scripts/check-https.ps1
```

For browser testing Playwright accepts the local certificate in its isolated browser context. Caddy leaves the host trust store alone. The [Swagger UI](https://localhost:18443/api/docs/) and [Prometheus](http://127.0.0.1:9094) are available locally.

## Demo accounts

Use the locally generated `DEMO_PASSWORD` in `.env`. Demo users are seeded on the first migration. Each starts with a time-limited Studio sandbox subscription.

| Account | Access |
|---|---|
| viewer@streamsphere.test | Browse, play, manage own library and subscription |
| editor@streamsphere.test | Edit titles, metadata, and publication status |
| media@streamsphere.test | Upload sources, inspect assets and job status, retry failed jobs |
| support@streamsphere.test | View subscriptions and expire active subscriptions |
| admin@streamsphere.test | All Studio permissions, analytics, role assignment, and incident records |

Register a fresh viewer to demonstrate sandbox checkout from an unsubscribed account. For a repeatable expiry check with isolated accounts run `./scripts/capstone.ps1`.

## Local verification

```powershell
./test.ps1          # core, component, and Python tests
./test.ps1 -Full    # also uses running Docker services and Chromium
./capture-evidence.ps1
./scripts/backup.ps1
./scripts/restore-validation.ps1 -Backup reports/runtime/<backup>.dump
./stop.ps1
```

`./scripts/resilience.ps1` briefly stops this project's Redis and PostgreSQL services and brings each back. Run it on the local demo while nobody is using it. `./build.ps1` performs a host Next.js build followed by container builds.

Generated database state, media, and local reports live in `config/runtime`, `media-storage`, `logs`, and `reports/runtime`. Setup keeps npm, pip, and Playwright data in `.tools` and Python packages in `.venv`. Docker maintains its own image cache through the installed engine.

See [completion status](PROJECT_COMPLETION_REPORT.md), [review walkthrough](FINAL_DEMONSTRATION_GUIDE.md), [evidence](EVIDENCE_INDEX.md), and the [requirements matrix](documentation/TRACEABILITY.md).
