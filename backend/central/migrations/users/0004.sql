CREATE TABLE account_deletions (user_id TEXT PRIMARY KEY, not_before INTEGER NOT NULL);
CREATE INDEX account_deletions_due ON account_deletions(not_before);
