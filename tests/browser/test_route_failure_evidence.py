"""Regression for route-failure evidence; synthetic UI, no game-state writes.
Engineering layer; depends on unittest and route_failure_evidence. Run directly.
Checks successful capture, empty samples, diagnostic failure and preservation of records.
"""
import unittest
from route_failure_evidence import capture_route_failure

class Evidence:
    def __init__(self): self.report={}; self.saved=0; self.images=[]
    def screenshot(self,name): self.images.append(name)
    def save(self): self.saved+=1
class UI:
    def __init__(self,fail=False): self.fail=fail; self.closed=False
    def diagnostics(self):
        if self.fail: raise RuntimeError("drawer unavailable")
        return {"Active Surface":"BUILDING_ENTRY"}
    def close_dev(self): self.closed=True
class Tests(unittest.TestCase):
    def test_capture(self):
        e=Evidence();u=UI();r=capture_route_failure(u,e,{"lat":1,"lon":2},[{"alt_m":3}])
        self.assertEqual(r["diagnostics"]["Active Surface"],"BUILDING_ENTRY")
        self.assertEqual(r["last"]["alt_m"],3);self.assertTrue(u.closed)
        self.assertEqual(e.saved,1);self.assertEqual(e.images,["route_failure_1"])
    def test_unavailable(self):
        e=Evidence();u=UI(True);r=capture_route_failure(u,e,{},[])
        self.assertIsNone(r["last"]);self.assertIsNone(r["diagnostics"])
        self.assertIn("drawer unavailable",r["errors"][0]);self.assertTrue(u.closed)
        self.assertEqual(e.report["route_failures"],[r])
if __name__=="__main__": unittest.main()
