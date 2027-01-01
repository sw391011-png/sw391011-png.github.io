"""collect_extra_malls 테스트 — 실제 사이트는 부르지 않고 응답을 흉내 낸다(2026-12-27 응답 형식 기준).

실행: python3 -m unittest rankingking/tools/test_collect_extra_malls.py
"""
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import collect_extra_malls as cm  # noqa: E402

TENBYTEN = json.dumps({"status": 200, "code": 0, "message": "success", "result": {"products": [
    {"rank": 1, "brandName": "비온뒤", "itemId": 7755339, "itemName": "[텐텐단독] 레이오버 다이어리_GRAPE",
     "basicImage": "https://webimage.10x10.co.kr/image/basic/775/B007755339-3.jpg", "originPrice": 32500,
     "sellPrice": 27625, "discountRate": 15, "isSoldout": False,
     "badges": [{"name": "텐텐배송"}, {"name": "무료배송"}], "review": {"rating": 4.6, "totalCount": 10},
     "categoryName": None},
    {"rank": 2, "brandName": "루카랩", "itemId": 7669654, "itemName": "2027 메노피스 데일리 다이어리",
     "basicImage": "", "originPrice": 28000, "sellPrice": 28000, "discountRate": 0, "isSoldout": True,
     "badges": [], "review": {"rating": 4.7, "totalCount": 68}},
]}})

ABC = """<ul class="col-list prod-list col-4 ranking-col-list type-2" >
<li class="col-list-item prod-item selling" data-product-no="1010118952"> <div class="prod-item-inner"> <div class="img-wrap">
<img src="https://image.a-rt.com/art/product/2025/09/87770_1758766758418.jpg?shrink=480:480" alt="MAIN"/> <span class="ranking top">1</span></div>
<div class="prod-info-wrap" data-product-chnnl-no="10001"> <span class="prod-brand">크록스</span>
<span class="prod-name"><span class="badge-gender" aria-label="공용">공용</span>클래식 언퍼게터블 스웨이드 클로그</span>
<span class="prod-price"> <span class="price-normal-cost">99,900</span> <span class="price-cost">79,000</span><span class="price-unit">원</span>
<span class="price-sale-percent">[20%]</span> </span></div><a href="/product?prdtNo=1010118952" class="prod-link"></a>
<ol class="prod-size-list "> <li class="prod-size">230</li> </ol></div> </li>
<li class="col-list-item prod-item soldout" data-product-no="1010110440"> <div class="img-wrap">
<img src="https://image.a-rt.com/art/product/2024/10/25009.jpg?shrink=480:480" alt="MAIN"/> <span class="ranking top">2</span></div>
<span class="prod-brand">뉴발란스</span><span class="prod-name">530 &amp; 러닝화</span>
<span class="prod-price"> <span class="price-cost">139,000</span><span class="price-unit">원</span></span> </li>
</ul>"""


class Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def opener(fail=()):
    def op(req, timeout=0):
        if "10x10" in req.full_url:
            if "tenbyten" in fail:
                raise OSError("down")
            return Resp(TENBYTEN.encode())
        if "abcmart" in fail:
            raise OSError("down")
        assert "searchType=V" in req.full_url and req.get_header("X-requested-with") == "XMLHttpRequest"
        return Resp(ABC.encode())
    return op


class ExtraMallsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def read(self, key):
        return json.loads((self.dir / f"{key}.json").read_text())

    def test_parses_both_malls(self):
        self.assertEqual(cm.main(opener=opener(), sleep=lambda s: None, data_dir=self.dir), 0)
        t = self.read("tenbyten")
        self.assertEqual([i["id"] for i in t["tabs"]["best"]["items"]], ["7755339", "7669654"])
        p = t["products"]["7755339"]
        self.assertEqual((p["price"], p["basePrice"], p["rating"], p["reviews"]), (27625, 32500, 4.6, 10))
        self.assertEqual(p["productUrl"], "https://www.10x10.co.kr/shopping/category_prd.asp?itemid=7755339")
        self.assertIn("품절", t["products"]["7669654"]["flags"])
        a = self.read("abcmart")
        first = a["products"]["1010118952"]
        self.assertEqual((first["brand"], first["name"], first["price"], first["basePrice"], first["discountRate"]),
                         ("크록스", "클래식 언퍼게터블 스웨이드 클로그", 79000, 99900, 20))
        self.assertEqual(first["image"], "https://image.a-rt.com/art/product/2025/09/87770_1758766758418.jpg")
        self.assertEqual(a["products"]["1010110440"]["name"], "530 & 러닝화")
        self.assertEqual(a["products"]["1010110440"]["flags"], ["품절"])
        self.assertEqual(a["tabs"]["ranking"]["items"][1]["rank"], 2)
        hist = json.loads((self.dir / "price-history" / "abcmart.json").read_text())
        self.assertEqual(hist["series"]["1010118952"], [79000])

    def test_one_mall_failing_keeps_previous_and_other_still_saves(self):
        cm.main(opener=opener(), sleep=lambda s: None, data_dir=self.dir)
        before = (self.dir / "abcmart.json").read_text()
        self.assertEqual(cm.main(opener=opener(fail={"abcmart"}), sleep=lambda s: None, data_dir=self.dir), 2)
        self.assertEqual((self.dir / "abcmart.json").read_text(), before)
        t = self.read("tenbyten")
        self.assertEqual(t["tabs"]["best"]["items"][0]["delta"], 0)

    def test_all_failing_exits_1(self):
        self.assertEqual(cm.main(opener=opener(fail={"abcmart", "tenbyten"}), sleep=lambda s: None,
                                 data_dir=self.dir), 1)
        self.assertFalse((self.dir / "tenbyten.json").exists())

    def test_retries_after_timeout(self):
        calls, waits = {"abcmart": 0}, []
        base = opener()

        def flaky(req, timeout=0):
            if "a-rt.com" in req.full_url:
                calls["abcmart"] += 1
                if calls["abcmart"] < 3:
                    raise OSError("<urlopen error timed out>")
            return base(req, timeout)

        self.assertEqual(cm.main(opener=flaky, sleep=waits.append, data_dir=self.dir), 0)
        self.assertEqual(calls["abcmart"], 3)
        self.assertEqual(self.read("abcmart")["meta"]["itemCount"], 2)
        self.assertIn(cm.RETRY_WAIT, waits)

    def test_gives_up_after_tries(self):
        self.assertEqual(cm.main(opener=opener(fail={"abcmart"}), sleep=lambda s: None, data_dir=self.dir), 2)
        self.assertFalse((self.dir / "abcmart.json").exists())

    def test_skip_fresh_skips_today_but_collects_stale(self):
        cm.main(opener=opener(), sleep=lambda s: None, data_dir=self.dir)
        old = self.read("tenbyten")
        old["meta"]["updatedAt"] = "2000-01-01T08:40:00+09:00"
        (self.dir / "tenbyten.json").write_text(json.dumps(old))
        before_abc = (self.dir / "abcmart.json").read_text()
        self.assertEqual(cm.main(opener=opener(fail={"abcmart"}), sleep=lambda s: None, data_dir=self.dir,
                                 skip_fresh=True), 0)
        self.assertEqual((self.dir / "abcmart.json").read_text(), before_abc)
        self.assertNotEqual(self.read("tenbyten")["meta"]["updatedAt"][:4], "2000")

    def test_empty_lists_are_failures(self):
        with self.assertRaises(ValueError):
            cm.parse_abcmart("<ul></ul>")
        with self.assertRaises(ValueError):
            cm.parse_tenbyten(json.dumps({"result": {"products": []}}))


if __name__ == "__main__":
    unittest.main()
