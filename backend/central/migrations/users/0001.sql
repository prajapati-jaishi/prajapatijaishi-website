CREATE TABLE users (
 id TEXT PRIMARY KEY, auth_issuer TEXT NOT NULL, auth_subject TEXT NOT NULL,
 display_name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(auth_issuer,auth_subject)
);
CREATE TABLE preferences (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, settings_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(settings_json)));
