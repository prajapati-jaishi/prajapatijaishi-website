CREATE TABLE IF NOT EXISTS google_token_replays (
 token_hash TEXT NOT NULL PRIMARY KEY,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS google_token_replays_expiry ON google_token_replays(expires_at);
