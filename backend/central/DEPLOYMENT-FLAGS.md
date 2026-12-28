# Production runtime flags
Cloudflare dashboard is the source of truth for runtime variables. Wrangler keep_vars preserves existing dashboard variables on subsequent deployments; do not hardcode public registration into source control. Secrets remain managed separately. Current intended production flags: ENABLE_PRIVATE_API=true, ENABLE_PUBLIC_REGISTRATION=true, ENABLE_ACCOUNT_PILOT=false, ENABLE_ACCOUNT_DELETION=false. Emergency registration stop: set ENABLE_PUBLIC_REGISTRATION=false and deploy dashboard settings. Full API lockdown: also set ENABLE_PRIVATE_API=false and ensure pilot=false. Do not enable deletion without separate testing. After each deployment check dashboard flags, HTTPS health and unauthenticated /v1/me returns 401 when private API is enabled (503 when locked). Verify actual sign-in separately. Dashboard sync warning may remain because variables are intentionally dashboard-managed.
## Site messages
The Worker secret ADMIN_USER_IDS holds the internal user IDs (comma separated) that may send site messages. Without it nobody can send. IDs come from praz-users; never pick an admin by display name alone. Apply migrations/apps/0002.sql to praz-apps before deploying, and keep the BROADCAST_LIMITER binding.

## Visit counts and the traffic page
Apply migrations/apps/0003.sql to praz-apps before deploying. /v1/visit is public and stores daily totals only; /v1/admin/stats answers only accounts in ADMIN_USER_IDS and feeds /admin/. The AI limit card needs two Worker secrets: CF_ACCOUNT_ID, and ANALYTICS_TOKEN, a Cloudflare API token with only Account Analytics: Read. Without them the card says it is not connected.

## Player credits
Apply migrations/apps/0004.sql to praz-apps before deploying praz-central, praz-marriage or praz-games. The owner's desk in /admin/ answers only accounts in ADMIN_USER_IDS. See docs/credits.md.
