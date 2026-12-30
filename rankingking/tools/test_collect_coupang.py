"""collect_coupang 테스트 — 실제 API는 부르지 않고 응답을 흉내 낸다.

실행: python3 -m unittest rankingking/tools/test_collect_coupang.py
"""
import hashlib
import hmac
import io
import json
import sys
import tempfile
import unittest
import urllib.error
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import collect_coupang as cc  # noqa: E402


def fake_rows(cid, n=3):
    return [{"categoryName": "생활용품", "isRocket": i % 2 == 0, "isFreeShipping": True,
             "productId": cid * 100 + i, "productImage": f"https://img.example/{cid}/{i}.jpg",
             "productName": f"상품 {cid}-{i}", "productPrice": 1000 * i,
             "productUrl": f"https://link.coupang.com/re/AFFSDP?pageKey={cid * 100 + i}", "rank": i}
            for i in range(1, n + 1)]


class FakeResp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class Opener:
    def __init__(self, fail=()):
        self.calls, self.fail = [], set(fail)

    def __call__(self, req, timeout=0):
        self.calls.append(req)
        cid = int(req.full_url.split("/bestcategories/")[1].split("?")[0])
        if cid in self.fail:
            raise urllib.error.HTTPError(req.full_url, 401, "Unauthorized", {}, None)
        return FakeResp(json.dumps({"rCode": "0", "rMessage": "", "data": fake_rows(cid)}).encode())


class CollectCoupangTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        d = Path(self.tmp.name)
        self.patches = [mock.patch.object(cc, "OUT", d / "coupang.json"),
                        mock.patch.object(cc, "HIST", d / "price-history" / "coupang.json")]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    def test_signature_matches_documented_formula(self):
        when = datetime(2026, 12, 24, 1, 2, 3, tzinfo=timezone.utc)
        auth = cc.authorization("GET", "/p", "limit=50", "AK", "SK", when)
        msg = "261224T010203Z" + "GET" + "/p" + "limit=50"
        sig = hmac.new(b"SK", msg.encode(), hashlib.sha256).hexdigest()
        self.assertEqual(auth, f"CEA algorithm=HmacSHA256, access-key=AK, signed-date=261224T010203Z, signature={sig}")

    def test_no_keys_skips_without_calls(self):
        op = Opener()
        self.assertEqual(cc.main(opener=op, sleep=lambda s: None, env={}), 0)
        self.assertEqual(op.calls, [])
        self.assertFalse(cc.OUT.exists())

    def test_collects_all_tabs_and_paces_calls(self):
        op, slept = Opener(), []
        env = {"COUPANG_ACCESS_KEY": "AK", "COUPANG_SECRET_KEY": "SK"}
        self.assertEqual(cc.main(opener=op, sleep=slept.append, env=env), 0)
        self.assertEqual(len(op.calls), len(cc.CATEGORIES))
        self.assertEqual(slept, [cc.PAUSE_SEC] * (len(cc.CATEGORIES) - 1))
        self.assertTrue(op.calls[0].get_header("Authorization").startswith("CEA algorithm=HmacSHA256, access-key=AK,"))
        obj = json.loads(cc.OUT.read_text())
        self.assertEqual(set(obj["tabs"]), {k for k, _, _ in cc.CATEGORIES})
        first = obj["tabs"]["living"]["items"][0]
        p = obj["products"][first["id"]]
        self.assertEqual(p["productUrl"], "https://link.coupang.com/re/AFFSDP?pageKey=101401")
        self.assertEqual(p["price"], 1000)
        self.assertIn(cc.DISCLOSURE, obj["meta"]["note"])
        hist = json.loads(cc.HIST.read_text())
        self.assertEqual(len(hist["days"]), 1)
        self.assertEqual(hist["series"][first["id"]], [1000])

    def test_failed_tab_keeps_previous_and_all_fail_exits_1(self):
        env = {"COUPANG_ACCESS_KEY": "AK", "COUPANG_SECRET_KEY": "SK"}
        cc.main(opener=Opener(), sleep=lambda s: None, env=env)
        before = json.loads(cc.OUT.read_text())["tabs"]["food"]
        self.assertEqual(cc.main(opener=Opener(fail={1012}), sleep=lambda s: None, env=env), 0)
        after = json.loads(cc.OUT.read_text())
        self.assertEqual(after["tabs"]["food"], before)
        self.assertEqual(after["tabs"]["living"]["items"][0]["delta"], 0)
        every = {cid for _, cid, _ in cc.CATEGORIES}
        snapshot = cc.OUT.read_text()
        self.assertEqual(cc.main(opener=Opener(fail=every), sleep=lambda s: None, env=env), 1)
        self.assertEqual(cc.OUT.read_text(), snapshot)

    def test_api_error_code_is_failure(self):
        def op(req, timeout=0):
            return FakeResp(json.dumps({"rCode": "400", "rMessage": "bad"}).encode())
        with self.assertRaises(RuntimeError):
            cc.fetch_best(1014, "AK", "SK", opener=op)


if __name__ == "__main__":
    unittest.main()
