import json
import tempfile
import unittest
from pathlib import Path
import sync_search_index as sync
import price_sanity


def feed(key, ids=("1", "2")):
    return {"key": key, "products": {i: {"name": "품번 " + i, "price": 12300, "brand": "브랜드"} for i in ids},
            "tabs": {"best": {"items": [{"id": i, "rank": n + 1} for n,i in enumerate(ids)]},
                     "weekly": {"items": [{"id": ids[0], "rank": 3}]}}}


class SearchSyncTests(unittest.TestCase):
    def test_overlay_and_idempotence(self):
        ext = {"m": "daiso", "i": "1", "p": 1000, "t": [["daily", 1]]}
        original = {"updatedAt": "2026-12-28T08:10:00+09:00", "count": 1, "items": [ext]}
        mall = {"abcmart": feed("abcmart"), "tenbyten": feed("tenbyten", ("22",))}
        actual = sync.reconcile(original, mall, {})
        self.assertEqual(actual["count"], 4)
        self.assertEqual(actual["updatedAt"], original["updatedAt"])
        self.assertEqual(actual["items"][0], ext)
        self.assertEqual(actual["items"][1]["t"], [["best", 1], ["weekly", 3]])
        self.assertEqual(actual, sync.reconcile(actual, mall, {}))
        self.assertEqual(original["count"], 1)

    def test_collector_failure_retains_previous(self):
        old = sync.reconcile({"items": [], "count": 0}, {"abcmart": feed("abcmart")}, {})
        for bad in ({}, {"products": {}, "tabs": {}}, {"products": {"1": {}}, "tabs": {"best": {"items": [{"id": "missing", "rank": 1}]}}}):
            self.assertEqual(old, sync.reconcile(old, {"abcmart": bad}, {}))
        self.assertEqual(old, sync.reconcile(old, {}, {}))
        updated = sync.reconcile(old, {"abcmart": feed("abcmart", ("3",))}, {})
        self.assertEqual([r["i"] for r in updated["items"]], ["3"])

    def test_quote_only(self):
        source = {"products": {"a": {"price": 9, "basePrice": 12}, "b": {"price": 170000}}}
        price_sanity.clean_mall("hanssem", source)
        normal = {"m": "hanssem", "i": "b", "p": 170000, "d": 10}
        rows = [{"m": "hanssem", "i": "a", "p": 9, "d": 19}, normal,
                {"m": "hanssem", "i": "missing", "p": 12, "d": 10},
                {"m": "daiso", "i": "a", "p": 9, "d": 10}]
        actual = sync.reconcile({"count": 4, "items": rows}, {}, {"hanssem": source})["items"]
        self.assertEqual(actual[0]["p"], 0)
        self.assertEqual(actual[0]["d"], 0)
        self.assertEqual(actual[0]["mx"], "9만원대/자")
        self.assertEqual(actual[1], normal)
        self.assertEqual(actual[2]["p"], 0)
        self.assertNotIn("mx", actual[2])
        self.assertEqual(actual[3], rows[3])

    def test_file_check_does_not_write(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            f = root / "search-index.json"
            f.write_text('{"count":0,"items":[]}')
            (root / "abcmart.json").write_text("{}")
            with self.assertRaises(ValueError):
                sync.sync_file(root, ["abcmart"], lambda _: feed("abcmart"), check=True)
            self.assertEqual(f.read_text(), '{"count":0,"items":[]}')
            self.assertTrue(sync.sync_file(root, ["abcmart"], lambda _: feed("abcmart")))
            self.assertFalse(sync.sync_file(root, ["abcmart"], lambda _: feed("abcmart"), check=True))

    def test_totals_and_real_snapshot(self):
        root = Path(__file__).resolve().parents[1] / "data"
        load = lambda name: json.loads((root / (name+".json")).read_text())
        meta, idx = load("index"), load("search-index")
        local = {k: load(k) for k in ("coupang", "tenbyten", "abcmart") if (root / (k+".json")).exists()}
        sanitized = {k: load(k) for k in price_sanity.UNIT_PRICE_RULES if (root / (k+".json")).exists()}
        for key, mall in sanitized.items():
            price_sanity.clean_mall(key, mall)
        idx = sync.reconcile(idx, local, sanitized)
        meta = sync.sync_totals(dict(meta))
        self.assertEqual(meta["totalProducts"], idx["count"])
        self.assertEqual(idx["count"], len({(x["m"], x["i"]) for x in idx["items"]}))
        for mall in ("tenbyten", "abcmart"):
            if not (root / (mall+".json")).exists():
                continue
            rows = [x for x in idx["items"] if x["m"] == mall]
            for x in rows:
                self.assertEqual(x["p"], load(mall)["products"][x["i"]]["price"])
            self.assertEqual(len(rows), next(m["productCount"] for m in meta["malls"] if m["key"] == mall))
        self.assertFalse(any(x["m"] == "hanssem" and 0 < x["p"] < 1000 for x in idx["items"]))

if __name__ == "__main__":
    unittest.main()
