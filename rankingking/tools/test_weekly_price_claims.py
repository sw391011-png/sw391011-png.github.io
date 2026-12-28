"""Price comparisons require fresh, matched, unambiguous observations."""
from datetime import date
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import build_weekly as w

DAY = date(2026, 12, 28)

class WeeklyClaims(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.old_root = w.ROOT
        w.ROOT = Path(self.tmp.name)
        (w.ROOT / "data/price-history").mkdir(parents=True)
        (w.ROOT / "data/rising.json").write_text('{"items": []}')
    def tearDown(self):
        w.ROOT = self.old_root
        self.tmp.cleanup()
    def add(self, mall="daiso", products=None, history=None, days=None, updated="2026-12-28T08:00:00+09:00", ranked=None):
        products = products if products is not None else {"a": {"name": "정리함", "price": 8000}}
        history = history if history is not None else {"a": [10000, 8000]}
        days = days if days is not None else ["2026-12-23", "2026-12-28"]
        ranked = ranked if ranked is not None else list(products)
        (w.ROOT / f"data/{mall}.json").write_text(json.dumps({
            "meta": {"updatedAt": updated}, "label": mall, "products": products,
            "tabs": {"all": {"items": [{"id": pid, "rank": i+1} for i,pid in enumerate(ranked)]}}
        }))
        (w.ROOT / f"data/price-history/{mall}.json").write_text(json.dumps({"days": days, "series": history}))
    def compute(self, malls=("daiso",)):
        return w.compute(malls, today=DAY)
    def test_actual_dates(self):
        self.add()
        row = self.compute()["drops"][0]
        self.assertEqual((row["since"],row["until"],row["old"],row["now"]),("2026-12-23","2026-12-28",10000,8000))
    def test_stale(self):
        self.add(days=["2026-12-22","2026-12-27"],updated="2026-12-27T08:00:00+09:00")
        self.assertEqual(self.compute()["drops"], [])
    def test_feed_mismatch(self):
        self.add(updated="2026-12-27T08:00:00+09:00")
        self.assertEqual(self.compute()["drops"], [])
        self.add(products={"a":{"name":"상품","price":9000}})
        self.assertEqual(self.compute()["drops"], [])
    def test_foreign(self):
        for k in ("aliexpress","amazonjp","amazonus","naver"):
            self.add(mall=k)
            self.assertEqual(self.compute((k,))["drops"], [])
    def test_product_flags(self):
        for patch in ({"name":"블루베리 2종"}, {"name":"블루베리 (택1)"}, {"priceText":"8000~10000원"},
                      {"currency":"USD"}, {"fxRate":1300}, {"metricText":"견적"}, {"flags":["품절"]}):
            self.add(products={"a":{"name":"상품","price":8000,**patch}})
            self.assertEqual(self.compute()["drops"], [], patch)
    def test_unranked(self):
        self.add(ranked=[])
        self.assertEqual(self.compute()["drops"], [])
    def test_duplicate_date_and_missing(self):
        self.add(days=["2026-12-28","2026-12-28"])
        self.assertEqual(self.compute()["drops"], [])
        self.add(history={"a":[None,8000]})
        self.assertEqual(self.compute()["drops"], [])
    def test_duplicate_title(self):
        self.add(products={"a":{"name":"같은 상품","price":8000},"b":{"name":"같은상품","price":8000}},
                 history={"a":[10000,8000],"b":[10000,8000]})
        self.assertEqual(self.compute()["drop_count"],1)
    def test_boundaries(self):
        for old, new, expected in [(10000,9700,True),(10000,5000,True),(10000,4900,False),(1000,950,False)]:
            self.add(products={"a":{"name":"상품","price":new}},history={"a":[old,new]})
            self.assertEqual(bool(self.compute()["drops"]), expected)
    def test_source_kst(self):
        self.add(updated="2026-12-27T16:00:00Z")
        self.assertTrue(self.compute()["drops"])

if __name__ == "__main__":
    unittest.main()
