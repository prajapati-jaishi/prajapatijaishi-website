import json, os, urllib.request
from pathlib import Path
account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
token = os.environ["CLOUDFLARE_API_TOKEN"]
bindings = []
for name in ("users", "invest", "cricket", "apps", "audit"):
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database?name=praz-{name}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=20) as response:
        data = json.load(response)
    matches = [x for x in data["result"] if x["name"] == f"praz-{name}"]
    if not data["success"] or len(matches) != 1:
        raise RuntimeError(f"Cannot resolve praz-{name}")
    bindings.append({"binding": name.upper(), "database_name": f"praz-{name}", "database_id": matches[0]["uuid"]})
config = {"name": "praz-central", "main": "api.mjs", "compatibility_date": "2026-12-01", "workers_dev": True, "d1_databases": bindings}
config["keep_vars"] = True  # Preserve dashboard-managed runtime flags, including emergency lockdown.
config["triggers"] = {"crons": ["17 * * * *"]}
config["routes"] = [{"pattern": "api.prajapatijaishi.com.np", "custom_domain": True}]
config["ratelimits"] = [{"name": "AUTH_LIMITER", "namespace_id": "1001", "simple": {"limit": 30, "period": 60}}]
config["ratelimits"].append({"name": "REGISTRATION_LIMITER", "namespace_id": "1002", "simple": {"limit": 3, "period": 60}})
config["ratelimits"].append({"name": "BROADCAST_LIMITER", "namespace_id": "1003", "simple": {"limit": 120, "period": 60}})
# Private link to Break time's lists in the prazbot Worker; its "admin" entry is not reachable from the internet.
config["services"] = [{"binding": "BREAKTIME", "service": "prazbot", "entrypoint": "admin"}]
Path(__file__).with_name("wrangler.generated.json").write_text(json.dumps(config, indent=2))
print("Resolved five existing database bindings.")
