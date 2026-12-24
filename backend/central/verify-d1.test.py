import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location("verify",pathlib.Path(__file__).with_name("verify-d1.py"))
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
class SchemaTests(unittest.TestCase):
 def test_all_migrations(self):
  self.assertEqual(sum(len(v.expected(n)) for n in v.NAMES),14)
 def test_missing_table(self):
  s=v.expected("users");actual=dict(s);actual.pop("account_deletions");self.assertEqual(v.compare(s,actual),["account_deletions"])
 def test_index_drift(self):
  s=v.expected("invest");actual=dict(s);actual["portfolios"]={**s["portfolios"],"indexes":[]};self.assertEqual(v.compare(s,actual),["portfolios"])
 def test_consent_migration(self):
  import sqlite3
  spec=importlib.util.spec_from_file_location("migration",pathlib.Path(__file__).with_name("migrate-consent.py"))
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
  for partial in (False,True):
   with sqlite3.connect(":memory:") as db:
    db.row_factory=sqlite3.Row
    for p in sorted((v.ROOT/"migrations/users").glob("*.sql")):
     if p.name!="0005.sql": db.executescript(p.read_text())
    db.execute("INSERT INTO users(id,auth_issuer,auth_subject,display_name) VALUES('a','g','s','A')")
    if partial: db.execute("ALTER TABLE users ADD COLUMN consent_version TEXT")
    query=lambda sql:[dict(r) for r in db.execute(sql)]
    m.migrate(query);m.migrate(query)
    self.assertEqual(v.compare(v.expected("users"),v.schema(query)),[])
    self.assertEqual(tuple(db.execute("SELECT id,consent_version,consent_at FROM users").fetchone()),("a",None,None))
 def test_deploy_preserves_dashboard_flags(self):
  import ast
  tree=ast.parse((v.ROOT/"prepare-config.py").read_text())
  self.assertTrue(any(isinstance(n,ast.Assign) and any(isinstance(t,ast.Subscript) and isinstance(t.value,ast.Name) and t.value.id=="config" and isinstance(t.slice,ast.Constant) and t.slice.value=="keep_vars" for t in n.targets) and isinstance(n.value,ast.Constant) and n.value.value is True for n in ast.walk(tree)))
  self.assertIn("--keep-vars",(v.ROOT.parent.parent/".github/workflows/praz-central-deploy.yml").read_text())
if __name__=="__main__":unittest.main()
