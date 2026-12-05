# Local deployment and operations

Caddy terminates HTTPS with its own development CA. Loopback mounts and port mappings keep the demo on the host. Prometheus scrapes HTTP counters internally and evaluates availability and 5xx alerts. Request IDs allow a user-facing error to be correlated with structured Express logs. `APP_SECRET` and the database password are generated into a project-local ignored `.env`, supplied by Compose at runtime, and omitted from the build context. Production secret management would provide distinct per-service credentials through a secret store with rotation and access logs.

For a validated database backup run `./scripts/backup.ps1`. It makes a PostgreSQL custom-format dump, lists its archive entries, copies it into `reports/runtime`, and emits a SHA-256 digest. Then use `./scripts/restore-validation.ps1 -Backup <path>`. It restores into a fresh disposable validation database, runs an end-to-end schema/data query, and removes the validation database. Back up `media-storage` separately if retaining uploaded work. Database dump files are runtime data and should be kept local.

An internet deployment would replace the local CA, filesystem, and Caddy authorization simulation with managed TLS, private object storage, and an authorization-aware edge. Cloud hosting and staging are outside this project's local operating scope.
