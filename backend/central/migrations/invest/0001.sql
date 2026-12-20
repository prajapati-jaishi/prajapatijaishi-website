CREATE TABLE portfolios (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, market TEXT NOT NULL CHECK(market IN ('NEPAL','GLOBAL')), currency TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX portfolios_owner ON portfolios(user_id);
CREATE TABLE transactions (id TEXT PRIMARY KEY, portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE, symbol TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('BUY','SELL','CASH_DIVIDEND','BONUS','RIGHTS','SPLIT')), quantity_decimal TEXT NOT NULL, unit_price_decimal TEXT NOT NULL, fee_decimal TEXT NOT NULL DEFAULT '0', currency TEXT NOT NULL, trade_date TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX transactions_history ON transactions(portfolio_id,trade_date,id);
CREATE TABLE snapshots (portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE, as_of TEXT NOT NULL, value_decimal TEXT NOT NULL, currency TEXT NOT NULL, PRIMARY KEY(portfolio_id,as_of));
CREATE TABLE watchlist (portfolio_id TEXT NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE, symbol TEXT NOT NULL, PRIMARY KEY(portfolio_id,symbol));
