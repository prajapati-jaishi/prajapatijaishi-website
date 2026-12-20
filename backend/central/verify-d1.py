"""Read-only production schema verification against checked-in migrations."""
import json, os, pathlib, sqlite3, urllib.request
ROOT=pathlib.Path(__file__).parent
NAMES=("users","invest","cricket","apps","audit")
def schema(query):
    tables=query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name")
    out={}
    for row in tables:
        name=row["name"]
        quoted="'"+name.replace("'","''")+"'"
        cols=query("PRAGMA table_info("+quoted+")")
        indexes=query("PRAGMA index_list("+quoted+")")
        foreign=query("PRAGMA foreign_key_list("+quoted+")")
        out[name]={"columns":[(r["name"],r["type"],r["notnull"],r["pk"],r["dflt_value"]) for r in cols],
          "indexes":sorted((r["name"],r["unique"],r["partial"],[(c["name"],c["desc"]) for c in query("PRAGMA index_xinfo('"+r["name"].replace("'","''")+"')") if c["key"]]) for r in indexes),
          "foreign":sorted((r["table"],r["from"],r["to"],r["on_delete"]) for r in foreign)}
    return out
def expected(name):
    with sqlite3.connect(":memory:") as db:
        db.row_factory=sqlite3.Row
        for path in sorted((ROOT/"migrations"/name).glob("*.sql")):
            db.executescript(path.read_text())
        return schema(lambda sql:[dict(r) for r in db.execute(sql)])
def compare(want,actual):
    return sorted(k for k,v in want.items() if actual.get(k)!=v)
def main():
    base="https://api.cloudflare.com/client/v4/accounts/"+os.environ["CLOUDFLARE_ACCOUNT_ID"]+"/d1/database"
    def api(url,body=None):
        req=urllib.request.Request(url,data=None if body is None else json.dumps(body).encode(),headers={"Authorization":"Bearer "+os.environ["CLOUDFLARE_API_TOKEN"],"Content-Type":"application/json"})
        with urllib.request.urlopen(req,timeout=30) as response: data=json.load(response)
        if not data.get("success"): raise RuntimeError("Cloudflare request failed")
        return data["result"]
    failures=[]
    for name in NAMES:
        matches=[d for d in api(base+"?name=praz-"+name) if d["name"]=="praz-"+name]
        if len(matches)!=1: raise RuntimeError("Missing or ambiguous database: "+name)
        db=matches[0]
        def query(sql):
            result=api(base+"/"+db["uuid"]+"/query",{"sql":sql})
            if any(not r.get("success") for r in result): raise RuntimeError("Schema query failed")
            return [row for r in result for row in r.get("results",[])]
        want=expected(name)
        mismatches=compare(want,schema(query))
        if mismatches: failures.append(name);print(name+": schema mismatch: "+", ".join(mismatches))
        else: print(name+": verified "+str(len(want))+" required tables")
        print(name+": reported storage bytes: "+str(db.get("file_size","unavailable")))
    if failures: raise SystemExit("Schema verification failed; do not deploy.")
if __name__=="__main__": main()
