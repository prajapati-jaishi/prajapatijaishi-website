# Production readiness gate
Keep private API, pilot, deletion and public registration disabled until verified.
1. Run the read-only D1 verification workflow on main. It compares required columns, indexes and foreign keys with all checked-in migrations and reports available storage metadata. It does not inspect row contents, CHECK expressions, cross-database ownership or backup availability.
2. If account_deletions is missing, apply users/0004.sql separately after confirming backup and migration authorization; rerun verification. Never reset a database.
3. Review Cloudflare storage quotas and backup/Time Travel retention in dashboard; record current Worker version and database recovery points before deployment.
4. Run central security tests and approved staging browser tests: login/logout, expired/replayed token, wrong expected owner, two-account read/write isolation, guest import consent, cricket restore and guest regression. Test deletion only on disposable accounts.
5. Deploy only with explicit approval after checks pass. Keep flags disabled; verify health and locked /v1/me. Roll back Worker to recorded previous version if smoke tests fail; do not roll back database destructively. Registration requires separate approval.
Live schema, storage, backup and browser checks are not established by local tests.
