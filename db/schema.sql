-- D1 (SQLite) schema. Run once: wrangler d1 execute pj-site --remote --file=db/schema.sql
-- or paste into the D1 console in the Cloudflare dashboard.

-- App ideas that visitors suggest from the home page.
CREATE TABLE IF NOT EXISTS app_ideas (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  idea       TEXT NOT NULL CHECK (length(idea) BETWEEN 5 AND 500),
  name       TEXT CHECK (name IS NULL OR length(name) <= 80),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Generic per-app usage counter, so each app can record how often it is used.
CREATE TABLE IF NOT EXISTS app_usage (
  app  TEXT NOT NULL,
  day  TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (app, day)
);
