-- Apply only to the separate FAMILY_DATABASE_URL database, never the main app DB.
CREATE TABLE IF NOT EXISTS family_access (
 user_id TEXT PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
 email TEXT NOT NULL,
 status TEXT NOT NULL CHECK (status IN ('approved','revoked','rejected')),
 decided_by TEXT NOT NULL REFERENCES "user"("id"),
 decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS family_access_audit (
 id BIGSERIAL PRIMARY KEY, user_id TEXT NOT NULL, email TEXT NOT NULL,
 status TEXT NOT NULL, decided_by TEXT NOT NULL, decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS family_asset (
 release TEXT NOT NULL, path TEXT NOT NULL, content_type TEXT NOT NULL,
 content BYTEA NOT NULL, PRIMARY KEY (release,path)
);
CREATE TABLE IF NOT EXISTS family_release (
 singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
 active_release TEXT NOT NULL, activated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS family_rate (
 key TEXT PRIMARY KEY, bucket BIGINT NOT NULL, count INTEGER NOT NULL
);
