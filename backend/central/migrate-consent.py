"""Apply only the two checked-in consent columns after exact schema checks."""
import importlib.util,pathlib,sqlite3,os,json,urllib.request
spec=importlib.util.spec_from_file_location("verify",pathlib.Path(__file__).with_name("verify-d1.py"))
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
def migrate(query):
    want=v.expected("users")
    old={**want,"users":{**want["users"],"columns":want["users"]["columns"][:-2]}}
    actual=v.schema(query)
    if not v.compare(want,actual): return
    # Permit only exact old schema or a verified partial application.
    partial={**old,"users":{**old["users"],"columns":want["users"]["columns"][:-1]}}
    if not v.compare(old,actual): start=0
    elif not v.compare(partial,actual): start=1
    else: raise RuntimeError("Unexpected users schema; no migration applied")
    statements=(v.ROOT/"migrations/users/0005.sql").read_text().strip().splitlines()
    if statements!=["ALTER TABLE users ADD COLUMN consent_version TEXT;","ALTER TABLE users ADD COLUMN consent_at TEXT;"]: raise RuntimeError("Unexpected migration")
    for sql in statements[start:]: query(sql)
    if v.compare(want,v.schema(query)): raise RuntimeError("Consent schema verification failed")
def main():
    base="https://api.cloudflare.com/client/v4/accounts/"+os.environ["CLOUDFLARE_ACCOUNT_ID"]+"/d1/database"
    def api(url,body=None):
        req=urllib.request.Request(url,data=None if body is None else json.dumps(body).encode(),headers={"Authorization":"Bearer "+os.environ["CLOUDFLARE_API_TOKEN"],"Content-Type":"application/json"})
        with urllib.request.urlopen(req,timeout=30) as r: data=json.load(r)
        if not data.get("success"): raise RuntimeError("Cloudflare request failed")
        return data["result"]
    matches=[d for d in api(base+"?name=praz-users") if d["name"]=="praz-users"]
    if len(matches)!=1: raise RuntimeError("Missing or ambiguous users database")
    def query(sql):
        results=api(base+"/"+matches[0]["uuid"]+"/query",{"sql":sql})
        if any(not r.get("success") for r in results): raise RuntimeError("SQL failed")
        return [row for r in results for row in r.get("results",[])]
    migrate(query)
    print("Consent schema verified.")
if __name__=="__main__": main()
