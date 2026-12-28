CREATE TABLE IF NOT EXISTS family_request_notification (
 user_id TEXT PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
 claim_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 sent_at TIMESTAMPTZ
);
