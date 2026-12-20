CREATE TABLE security_events (id TEXT PRIMARY KEY, user_id TEXT, event_type TEXT NOT NULL, occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX security_events_time ON security_events(occurred_at);
