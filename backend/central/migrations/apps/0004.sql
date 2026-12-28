CREATE TABLE IF NOT EXISTS players (user_id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 40), av INTEGER NOT NULL DEFAULT 0 CHECK(av BETWEEN 0 AND 11), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS credit_accounts (id TEXT PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0, CHECK(balance>=0 OR id='world')) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS credit_moves (id TEXT PRIMARY KEY, from_id TEXT NOT NULL, to_id TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), kind TEXT NOT NULL CHECK(kind IN ('welcome','buy','sell','back','fee','prize','draw','refund')), game TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=100), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS credit_moves_from ON credit_moves(from_id,created_at);
CREATE INDEX IF NOT EXISTS credit_moves_to ON credit_moves(to_id,created_at);
CREATE INDEX IF NOT EXISTS credit_moves_kind ON credit_moves(kind,created_at);
