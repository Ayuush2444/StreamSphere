# Troubleshooting

- **Cannot connect to Docker.** Start the already installed Docker engine and confirm access with `docker info`.
- **Browser reports a development certificate warning.** Use the bundled Playwright context or run `./scripts/check-https.ps1` to verify the server with Caddy's development CA.
- **Playback returns ENTITLEMENT_REQUIRED.** Open Plans and activate a sandbox subscription. Then request a fresh playback session.
- **A job remains queued.** Check Redis and worker state with `docker compose ps`. Inspect service logs for queue or processor errors.
- **FFmpeg rejects a source.** Confirm that it contains a decodable MP4 video track, meets the upload and input limits, and plays locally. Try the included sample to establish a baseline.
- **Database credentials changed after the first start.** Retain the initial project-local database password or perform a deliberate backup and database migration. PostgreSQL initializes its credentials when it creates its data directory.
- **A local port is in use.** Update the corresponding Compose loopback mapping and dependent testing scripts together.
