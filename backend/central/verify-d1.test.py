import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location("verify",pathlib.Path(__file__).with_name("verify-d1.py"))
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
class SchemaTests(unittest.TestCase):
 def test_all_migrations(self):
  self.assertEqual(sum(len(v.expected(n)) for n in v.NAMES),13)
 def test_missing_table(self):
  s=v.expected("users");actual=dict(s);actual.pop("account_deletions");self.assertEqual(v.compare(s,actual),["account_deletions"])
 def test_index_drift(self):
  s=v.expected("invest");actual=dict(s);actual["portfolios"]={**s["portfolios"],"indexes":[]};self.assertEqual(v.compare(s,actual),["portfolios"])
if __name__=="__main__":unittest.main()
