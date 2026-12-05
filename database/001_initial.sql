CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, name text NOT NULL, password text NOT NULL
);
CREATE TABLE roles (key text PRIMARY KEY);
CREATE TABLE permissions (key text PRIMARY KEY);
CREATE TABLE role_permissions (
 role text REFERENCES roles ON DELETE CASCADE, permission text REFERENCES permissions ON DELETE CASCADE, PRIMARY KEY(role,permission)
);
CREATE TABLE user_roles (user_id uuid REFERENCES users ON DELETE CASCADE, role text REFERENCES roles, PRIMARY KEY(user_id,role));
CREATE TABLE refresh_tokens (
 hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, family uuid NOT NULL,
 expires_at timestamptz NOT NULL, revoked_at timestamptz
);
CREATE INDEX refresh_family ON refresh_tokens(family);
CREATE TABLE categories (name text PRIMARY KEY);
CREATE TABLE content (
 id text PRIMARY KEY, title text NOT NULL, description text NOT NULL, genre text NOT NULL REFERENCES categories,
 kind text NOT NULL CHECK(kind IN ('Movie','Series')), year integer NOT NULL CHECK(year BETWEEN 1888 AND 2100),
 art text NOT NULL, published boolean NOT NULL DEFAULT false, premium boolean NOT NULL DEFAULT true,
 popularity integer NOT NULL DEFAULT 0 CHECK(popularity>=0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catalog_browse ON content(genre,popularity DESC,id) WHERE published;
CREATE TABLE content_metadata (content_id text PRIMARY KEY REFERENCES content ON DELETE CASCADE, data jsonb NOT NULL DEFAULT '{}');
CREATE TABLE media_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), content_id text NOT NULL REFERENCES content, storage_key text NOT NULL,
 state text NOT NULL CHECK(state IN ('pending','ready','failed')), metadata jsonb NOT NULL DEFAULT '{}',
 UNIQUE(content_id,storage_key)
);
CREATE TABLE media_renditions (
 asset_id uuid REFERENCES media_assets ON DELETE CASCADE, profile text NOT NULL, storage_key text NOT NULL, PRIMARY KEY(asset_id,profile)
);
CREATE TABLE uploads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), asset_id uuid NOT NULL UNIQUE REFERENCES media_assets, owner_id uuid NOT NULL REFERENCES users,
 digest text NOT NULL, bytes bigint NOT NULL CHECK(bytes>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE processing_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), asset_id uuid NOT NULL UNIQUE REFERENCES media_assets,
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','processing','ready','failed')),
 attempts int NOT NULL DEFAULT 0, error text, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX job_dispatch ON processing_jobs(status,updated_at);
CREATE TABLE plans (id text PRIMARY KEY, name text NOT NULL, cents int NOT NULL CHECK(cents>=0), device_limit int NOT NULL CHECK(device_limit>0));
CREATE TABLE entitlements (plan_id text REFERENCES plans ON DELETE CASCADE, capability text NOT NULL, PRIMARY KEY(plan_id,capability));
CREATE TABLE subscriptions (
 user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE, plan_id text NOT NULL REFERENCES plans,
 status text NOT NULL CHECK(status IN ('active','expired','cancelled')), expires_at timestamptz NOT NULL
);
CREATE TABLE devices (
 user_id uuid REFERENCES users ON DELETE CASCADE, id uuid, seen_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,id)
);
CREATE TABLE playback_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users, device_id uuid NOT NULL,
 asset_id uuid NOT NULL REFERENCES media_assets, expires_at timestamptz NOT NULL, revoked_at timestamptz,
 FOREIGN KEY(user_id,device_id) REFERENCES devices ON DELETE CASCADE
);
CREATE INDEX active_sessions ON playback_sessions(user_id,expires_at) WHERE revoked_at IS NULL;
CREATE TABLE playback_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES playback_sessions ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, consumed_at timestamptz
);
CREATE TABLE watch_progress (
 user_id uuid REFERENCES users ON DELETE CASCADE, content_id text REFERENCES content ON DELETE CASCADE,
 seconds real NOT NULL CHECK(seconds >= 0), duration real NOT NULL CHECK(duration > 0 AND seconds <= duration),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,content_id)
);
CREATE TABLE watch_history (
 user_id uuid REFERENCES users ON DELETE CASCADE, event_id uuid, content_id text NOT NULL REFERENCES content,
 seconds real NOT NULL CHECK(seconds>=0), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,event_id)
);
CREATE INDEX history_recency ON watch_history(user_id,created_at DESC);
CREATE TABLE playlists (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 name text NOT NULL, UNIQUE(user_id,name)
);
CREATE TABLE playlist_items (playlist_id uuid REFERENCES playlists ON DELETE CASCADE, content_id text REFERENCES content, PRIMARY KEY(playlist_id,content_id));
CREATE TABLE notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users, message text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz
);
CREATE TABLE audit_logs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES users, action text NOT NULL,
 target text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE webhook_events (id text PRIMARY KEY, digest text NOT NULL, received_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE incidents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scenario text NOT NULL, state text NOT NULL CHECK(state IN ('open','resolved')),
 details text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz
);
