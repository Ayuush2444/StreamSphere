# PostgreSQL design

Migrations run on startup inside transactions and use a PostgreSQL advisory lock, so concurrent service starts serialize. Version 1 creates and seeds the domain schema. Version 2 adds the transactional email outbox. The API uses parameterized queries through `pg` to keep explicit ownership checks, row locks, and conflict targets evident.

```mermaid
erDiagram
  USERS ||--o{ USER_ROLES : has
  ROLES ||--o{ USER_ROLES : assigned
  ROLES ||--o{ ROLE_PERMISSIONS : includes
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : grants
  USERS ||--o{ REFRESH_TOKENS : authenticates
  CATEGORIES ||--o{ CONTENT : categorizes
  CONTENT ||--o| CONTENT_METADATA : describes
  CONTENT ||--o{ MEDIA_ASSETS : owns
  MEDIA_ASSETS ||--o{ MEDIA_RENDITIONS : produces
  MEDIA_ASSETS ||--o| UPLOADS : ingested
  MEDIA_ASSETS ||--o| PROCESSING_JOBS : processed
  USERS ||--o| SUBSCRIPTIONS : subscribes
  PLANS ||--o{ SUBSCRIPTIONS : sets
  PLANS ||--o{ ENTITLEMENTS : confers
  USERS ||--o{ DEVICES : registers
  DEVICES ||--o{ PLAYBACK_SESSIONS : opens
  MEDIA_ASSETS ||--o{ PLAYBACK_SESSIONS : serves
  PLAYBACK_SESSIONS ||--o{ PLAYBACK_TOKENS : issues
  USERS ||--o{ WATCH_HISTORY : logs
  USERS ||--o{ WATCH_PROGRESS : resumes
  CONTENT ||--o{ WATCH_PROGRESS : tracks
  USERS ||--o{ PLAYLISTS : owns
  PLAYLISTS ||--o{ PLAYLIST_ITEMS : contains
  CONTENT ||--o{ PLAYLIST_ITEMS : references
  USERS ||--o{ NOTIFICATIONS : receives
  NOTIFICATIONS ||--o| EMAIL_OUTBOX : queues
  USERS ||--o{ AUDIT_LOGS : initiates
```

Webhook event IDs plus digests distinguish a retry from a conflicting duplicate. Progress events are unique per user and event UUID. The latest position upsert runs inside the same transaction as the corresponding history insert. Playback issuance and subscription changes lock the same user row. Concurrent media uploads lock the content row and resolve equal object digests to the same job. The email trigger records a local delivery job in the notification transaction.

The partial session index targets active-device lookups. Published catalog and history indexes support genre browsing and recent progress. The recommendation input caps the catalog at 1,000 published rows and history at 100. Arbitrary substring search uses a scan at this demo scale. No throughput claim is made for a larger catalog.

```sql
SELECT version, applied_at FROM schema_migrations ORDER BY version;
SELECT status, count(*) FROM processing_jobs GROUP BY status;
SELECT conname FROM pg_constraint WHERE conrelid = 'playback_sessions'::regclass;
SELECT indexname FROM pg_indexes WHERE tablename IN ('content','playback_sessions','watch_history');
```
